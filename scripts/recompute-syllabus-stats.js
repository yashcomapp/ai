// scripts/recompute-syllabus-stats.js
// Recomputes syllabusStats for a specific subject or all subjects
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { SYLLABUS_STATS_COLLECTION, SYLLABUS_STATS_VERSION } = require('../src/lib/syllabusStats.ts');
const { getCanonicalBoardCode, getCanonicalClass, getCanonicalSubjectCode } = require('../src/lib/syllabusUtils.ts');

async function recomputeStatsForSubject(docId) {
  const sylSnap = await adminDb.collection('syllabus').doc(docId).get();
  if (!sylSnap.exists) {
    console.error('Syllabus doc not found:', docId);
    return;
  }
  const sylData = sylSnap.data();
  const bCode = getCanonicalBoardCode(sylData.boardCode || sylData.board || '');
  const cls = getCanonicalClass(sylData.class);
  const sCode = getCanonicalSubjectCode(bCode, cls, sylData.subjectCode || sylData.subject || '');
  const canonicalTopicPrefix = `${bCode}-${cls}-${sCode}`;

  console.log(`Recomputing syllabusStats for ${docId} (${canonicalTopicPrefix})...`);

  // Query all questions for this board, class, subject
  const qSnap = await adminDb.collection('questions')
    .where('class', '==', cls)
    .where('subjectCode', '==', sCode)
    .get();

  console.log(`Found ${qSnap.size} total questions.`);

  const questionsList = [];
  qSnap.forEach(d => {
    const q = d.data();
    questionsList.push({
      id: d.id,
      topicCode: q.topicCode || '',
      isObjective: q.type !== 'SDF' && q.type !== 'SSA' && q.type !== 'SLA' && q.type !== 'SLN' && q.type !== 'SLP' && q.type !== 'SSR' && q.type !== 'SSN',
      vault: q.vault || 'exam'
    });
  });

  const topicsStatsMap = {};
  const chaptersStatsMap = {};

  (sylData.chapters || []).forEach(chap => {
    const chapNumStr = String(chap.number ?? '').trim();
    let chapObjExam = 0, chapSubjExam = 0;
    let chapObjPrac = 0, chapSubjPrac = 0;
    let chapObjFoun = 0, chapSubjFoun = 0;

    (chap.topics || []).forEach(top => {
      const topNumStr = String(top.number ?? '').trim();
      const topCode = `${canonicalTopicPrefix}-${chapNumStr}-${topNumStr}`;
      const subtopics = Array.isArray(top.subtopics) ? top.subtopics : [];

      if (subtopics.length > 0) {
        let aggObjExam = 0, aggSubjExam = 0;
        let aggObjPrac = 0, aggSubjPrac = 0;
        let aggObjFoun = 0, aggSubjFoun = 0;

        subtopics.forEach((sub, sIdx) => {
          const subNumStr = `${topNumStr}.${sIdx + 1}`;
          const subCode = `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`;
          const subQs = questionsList.filter(q => q.topicCode === subCode);

          const sObjExam = subQs.filter(q => q.isObjective && q.vault === 'exam').length;
          const sSubjExam = subQs.filter(q => !q.isObjective && q.vault === 'exam').length;
          const sObjPrac = subQs.filter(q => q.isObjective && q.vault === 'practice').length;
          const sSubjPrac = subQs.filter(q => !q.isObjective && q.vault === 'practice').length;
          const sObjFoun = subQs.filter(q => q.isObjective && q.vault === 'foundation').length;
          const sSubjFoun = subQs.filter(q => !q.isObjective && q.vault === 'foundation').length;

          const entry = {
            vaultCounts: {
              exam: { objective: sObjExam, subjective: sSubjExam },
              practice: { objective: sObjPrac, subjective: sSubjPrac },
              foundation: { objective: sObjFoun, subjective: sSubjFoun }
            },
            testsCount: 0
          };
          topicsStatsMap[subCode] = entry;
          topicsStatsMap[`${chapNumStr}:${subNumStr}`] = entry;

          aggObjExam += sObjExam; aggSubjExam += sSubjExam;
          aggObjPrac += sObjPrac; aggSubjPrac += sSubjPrac;
          aggObjFoun += sObjFoun; aggSubjFoun += sSubjFoun;
        });

        // Parent topic gets aggregated counts
        const parentEntry = {
          vaultCounts: {
            exam: { objective: aggObjExam, subjective: aggSubjExam },
            practice: { objective: aggObjPrac, subjective: aggSubjPrac },
            foundation: { objective: aggObjFoun, subjective: aggSubjFoun }
          },
          testsCount: 0
        };
        topicsStatsMap[topCode] = parentEntry;
        topicsStatsMap[`${chapNumStr}:${topNumStr}`] = parentEntry;

        chapObjExam += aggObjExam; chapSubjExam += aggSubjExam;
        chapObjPrac += aggObjPrac; chapSubjPrac += aggSubjPrac;
        chapObjFoun += aggObjFoun; chapSubjFoun += aggSubjFoun;
      } else {
        const topQs = questionsList.filter(q => q.topicCode === topCode);
        const tObjExam = topQs.filter(q => q.isObjective && q.vault === 'exam').length;
        const tSubjExam = topQs.filter(q => !q.isObjective && q.vault === 'exam').length;
        const tObjPrac = topQs.filter(q => q.isObjective && q.vault === 'practice').length;
        const tSubjPrac = topQs.filter(q => !q.isObjective && q.vault === 'practice').length;
        const tObjFoun = topQs.filter(q => q.isObjective && q.vault === 'foundation').length;
        const tSubjFoun = topQs.filter(q => !q.isObjective && q.vault === 'foundation').length;

        const entry = {
          vaultCounts: {
            exam: { objective: tObjExam, subjective: tSubjExam },
            practice: { objective: tObjPrac, subjective: tSubjPrac },
            foundation: { objective: tObjFoun, subjective: tSubjFoun }
          },
          testsCount: 0
        };
        topicsStatsMap[topCode] = entry;
        topicsStatsMap[`${chapNumStr}:${topNumStr}`] = entry;

        chapObjExam += tObjExam; chapSubjExam += tSubjExam;
        chapObjPrac += tObjPrac; chapSubjPrac += tSubjPrac;
        chapObjFoun += tObjFoun; chapSubjFoun += tSubjFoun;
      }
    });

    chaptersStatsMap[chapNumStr] = {
      vaultCounts: {
        exam: { objective: chapObjExam, subjective: chapSubjExam },
        practice: { objective: chapObjPrac, subjective: chapSubjPrac },
        foundation: { objective: chapObjFoun, subjective: chapSubjFoun }
      },
      totalTopicsCount: (chap.topics || []).length,
      conductedTopicsCount: 0,
      examStatus: 'unconducted',
      testsCount: 0
    };
  });

  const statsDoc = {
    version: SYLLABUS_STATS_VERSION,
    docId: docId,
    boardCode: bCode,
    class: cls,
    subjectCode: sCode,
    questionsStale: false,
    examsStale: false,
    updatedAt: Date.now(),
    chapters: chaptersStatsMap,
    topics: topicsStatsMap
  };

  await adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(docId).set(statsDoc);
  console.log(`Successfully recomputed and saved ${SYLLABUS_STATS_COLLECTION}/${docId}!`);
}

async function main() {
  const targetId = process.argv[2] || 'mh_8_sci';
  await recomputeStatsForSubject(targetId);
  if (process.argv[2] === '--all') {
    const allSnaps = await adminDb.collection('syllabus').get();
    for (const d of allSnaps.docs) {
      if (d.id !== targetId) {
        await recomputeStatsForSubject(d.id);
      }
    }
  }
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
