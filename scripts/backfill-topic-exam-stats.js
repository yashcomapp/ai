// scripts/backfill-topic-exam-stats.js
// Historical SSOT Backfill: Computes exact proctored exam stats (examCorrect, examWrong, examTotal)
// from `reviews.questionDetails` and writes them onto existing `studentTopicMastery` docs
// and `studentMasterySummaries` docs so QuotientService & ReportService match Student/Parent 100%.
// Mandatory pre-mutation snapshot saved to backups/snapshots/ and logged in _systemBackups (Rule Q).

const fs = require('fs');
const path = require('path');
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();
const { adminDb } = require('../src/lib/firebase/admin.ts');
const { STUDENT_MASTERY_SUMMARIES_COLLECTION } = require('../src/lib/studentMasterySummary.ts');
const { deriveTopicCodeFromQuestionCode, normalizeTopicCode } = require('../src/lib/questionTypes.ts');

async function main() {
  const startedAt = new Date();
  console.log('\n=== BACKFILL: studentTopicMastery examCorrect / examWrong / examTotal ===');

  // 1. Read all studentTopicMastery docs & save mandatory pre-mutation snapshot
  console.log('1. Reading studentTopicMastery & reviews...');
  const [masterySnap, reviewsSnap] = await Promise.all([
    adminDb.collection('studentTopicMastery').get(),
    adminDb.collection('reviews').get(),
  ]);
  console.log(`   Loaded ${masterySnap.size} studentTopicMastery docs and ${reviewsSnap.size} review docs.`);

  const snapshotDir = path.join(process.cwd(), 'backups', 'snapshots');
  fs.mkdirSync(snapshotDir, { recursive: true });
  const ts = startedAt.toISOString().replace(/[:.]/g, '-');
  const snapshotPath = path.join(snapshotDir, `pre_exam_stats_backfill_${ts}.json`);

  const snapshotData = {
    reason: 'Historical backfill of examCorrect/examWrong/examTotal on studentTopicMastery from reviews.questionDetails',
    createdAt: startedAt.toISOString(),
    collections: {
      studentTopicMastery: {
        count: masterySnap.size,
        docs: masterySnap.docs.map(d => ({ id: d.id, data: d.data() })),
      },
    },
  };
  fs.writeFileSync(snapshotPath, JSON.stringify(snapshotData), 'utf8');
  console.log(`2. Saved pre-mutation snapshot: ${snapshotPath}`);

  await adminDb.collection('_systemBackups').add({
    reason: snapshotData.reason,
    snapshotPath,
    collections: { studentTopicMastery: masterySnap.size },
    createdAt: startedAt,
  });

  // 2. Build per-(studentCode -> topicCode -> { c, w, t }) map from reviews.questionDetails
  const byStudent = new Map();
  reviewsSnap.docs.forEach(doc => {
    const rev = doc.data();
    const sc = String(rev.studentCode || '').trim();
    if (!sc) return;
    if (rev.examType === 'practice' || rev.type === 'practice' || rev.isPractice === true) return;
    if (rev.examType === 'entrance' || rev.type === 'entrance' || rev.isEntrance === true || rev.examCategory === 'entrance') return;
    const details = Array.isArray(rev.questionDetails) ? rev.questionDetails : [];
    if (!byStudent.has(sc)) byStudent.set(sc, new Map());
    const tMap = byStudent.get(sc);

    details.forEach(qd => {
      if (!qd || qd.isDisputed) return;
      const rawTc = qd.topicCode || (qd.questionCode ? deriveTopicCodeFromQuestionCode(String(qd.questionCode)) : '');
      const tc = rawTc ? normalizeTopicCode(String(rawTc).trim()) : '';
      if (!tc) return;
      const cur = tMap.get(tc) || { c: 0, w: 0, t: 0 };
      cur.t += 1;
      if (qd.isCorrect) cur.c += 1;
      else cur.w += 1;
      tMap.set(tc, cur);
    });
  });

  // 3. Match exact + child subtopic exam stats for every existing studentTopicMastery doc
  let updatedDocs = 0;
  let unchangedDocs = 0;
  let batch = adminDb.batch();
  let batchOps = 0;
  const summaryPatches = new Map(); // studentCode -> { [topicCode]: { examCorrect, examWrong, examTotal } }

  for (const doc of masterySnap.docs) {
    const m = doc.data();
    const sc = String(m.studentCode || '').trim();
    const tc = normalizeTopicCode(String(m.topicCode || '').trim());
    if (!sc || !tc) continue;

    const tMap = byStudent.get(sc);
    let examCorrect = 0;
    let examWrong = 0;
    let examTotal = 0;
    if (tMap) {
      for (const [k, st] of tMap.entries()) {
        if (k === tc || k.startsWith(tc + '.')) {
          examCorrect += st.c;
          examWrong += st.w;
          examTotal += st.t;
        }
      }
    }

    const prevC = Number(m.examCorrect ?? -1);
    const prevW = Number(m.examWrong ?? -1);
    const prevT = Number(m.examTotal ?? -1);
    if (prevC === examCorrect && prevW === examWrong && prevT === examTotal) {
      unchangedDocs++;
      continue;
    }

    batch.set(doc.ref, { examCorrect, examWrong, examTotal }, { merge: true });
    batchOps++;
    updatedDocs++;

    if (!summaryPatches.has(sc)) summaryPatches.set(sc, {});
    summaryPatches.get(sc)[m.topicCode] = { ...m, examCorrect, examWrong, examTotal };

    if (batchOps >= 400) {
      await batch.commit();
      batch = adminDb.batch();
      batchOps = 0;
    }
  }
  if (batchOps > 0) {
    await batch.commit();
  }
  console.log(`3. Updated ${updatedDocs} studentTopicMastery docs (${unchangedDocs} already synced).`);

  // 4. Sync studentMasterySummaries docs for touched students
  let summaryUpdated = 0;
  const studentCodes = Array.from(summaryPatches.keys());
  for (const sc of studentCodes) {
    const sRef = adminDb.collection(STUDENT_MASTERY_SUMMARIES_COLLECTION).doc(sc);
    const sSnap = await sRef.get();
    if (!sSnap.exists) continue;
    const existingTopics = sSnap.data()?.topics || {};
    const patch = summaryPatches.get(sc);
    const mergedTopics = { ...existingTopics };
    for (const [tCode, tData] of Object.entries(patch)) {
      if (mergedTopics[tCode]) {
        mergedTopics[tCode] = {
          ...mergedTopics[tCode],
          examCorrect: tData.examCorrect,
          examWrong: tData.examWrong,
          examTotal: tData.examTotal,
        };
      }
    }
    await sRef.set({ topics: mergedTopics, updatedAt: Date.now() }, { merge: true });
    summaryUpdated++;
  }
  console.log(`4. Synced ${summaryUpdated} studentMasterySummaries docs.`);
  console.log('\n=== BACKFILL COMPLETE ===\n');
  process.exit(0);
}

main().catch(err => {
  console.error('Backfill failed:', err);
  process.exit(1);
});
