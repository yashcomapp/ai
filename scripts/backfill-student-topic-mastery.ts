/**
 * One-time Historical `studentTopicMastery` Backfill & Cache Purge Script
 *
 * Usage:
 *   npx tsx scripts/backfill-student-topic-mastery.ts --dry-run
 *   npx tsx scripts/backfill-student-topic-mastery.ts --execute
 *
 * Safeguards (Rule Q):
 * - Creates a local point-in-time JSON snapshot of `studentTopicMastery` in `backups/snapshots/`
 *   and logs it in `_systemBackups` prior to any mutation.
 * - Processes active, non-demo students in throttled batches of 10 to respect Firestore write limits.
 * - Purges stale `reportCache` entries after completion.
 */

import fs from 'node:fs';
import path from 'node:path';

// Load .env.local before importing firebase/admin
const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const idx = trimmed.indexOf('=');
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        let val = trimmed.slice(idx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) process.env[key] = val;
      }
    }
  });
}

async function main() {
  const purgeCacheOnly = process.argv.includes('--purge-cache-only');
  const isExecute = process.argv.includes('--execute');
  const isDryRun = !isExecute && !purgeCacheOnly;

  const { adminDb } = await import('@/lib/firebase/admin');
  const { MasteryService } = await import('@/services/mastery.service');
  const { deriveTopicCodeFromQuestionCode } = await import('@/lib/questionTypes');
  const { isDemoUser } = await import('@/lib/studentDb');

  if (purgeCacheOnly) {
    const cacheRefs = await adminDb.collection('reportCache').listDocuments();
    if (cacheRefs.length > 0) {
      const CHUNK_SIZE = 200;
      for (let i = 0; i < cacheRefs.length; i += CHUNK_SIZE) {
        const batch = adminDb.batch();
        cacheRefs.slice(i, i + CHUNK_SIZE).forEach(ref => batch.delete(ref));
        await batch.commit();
      }
    }
    console.log(`✓ Purged ${cacheRefs.length} stale Firestore reportCache documents.`);
    return;
  }

  console.log(`=== studentTopicMastery Backfill (${isDryRun ? 'DRY RUN' : 'LIVE EXECUTE'}) ===`);

  // 1. Fetch active non-demo students
  const studentsSnap = await adminDb.collection('users').where('role', '==', 'student').get();
  const activeStudents = studentsSnap.docs
    .map(d => ({ id: d.id, ...d.data() } as any))
    .filter(s => s.status !== 'inactive' && !isDemoUser(s) && typeof s.studentCode === 'string' && s.studentCode.startsWith('ST-'));

  console.log(`Found ${activeStudents.length} active non-demo students.`);

  // 2. Mandatory Pre-Mutation Snapshot (Rule Q)
  if (isExecute) {
    const snapshotDir = path.join(process.cwd(), 'backups', 'snapshots');
    fs.mkdirSync(snapshotDir, { recursive: true });
    const tsLabel = new Date().toISOString().replace(/[:.]/g, '-');
    const snapshotPath = path.join(snapshotDir, `studentTopicMastery_${tsLabel}.json`);

    const allMasterySnap = await adminDb.collection('studentTopicMastery').get();
    const snapshotRecords = allMasterySnap.docs.map(d => ({ id: d.id, data: d.data() }));
    fs.writeFileSync(snapshotPath, JSON.stringify({
      createdAt: new Date().toISOString(),
      reason: 'Pre-backfill snapshot for historical studentTopicMastery rebuild',
      count: snapshotRecords.length,
      docs: snapshotRecords
    }, null, 2));

    await adminDb.collection('_systemBackups').add({
      type: 'pre_mutation_snapshot',
      collection: 'studentTopicMastery',
      docCount: snapshotRecords.length,
      filePath: snapshotPath,
      createdAt: new Date()
    });
    console.log(`✓ Saved pre-mutation snapshot (${snapshotRecords.length} docs) to ${snapshotPath}`);
  }

  // 3. Process in throttled batches of 10
  const BATCH_SIZE = 10;
  let totalUpdated = 0;
  let totalDeleted = 0;
  let totalErrors = 0;

  for (let i = 0; i < activeStudents.length; i += BATCH_SIZE) {
    const chunk = activeStudents.slice(i, i + BATCH_SIZE);
    await Promise.all(chunk.map(async (student) => {
      const studentCode: string = student.studentCode;
      try {
        const [masterySnap, reviewsSnap, evalsSnap, practicesSnap] = await Promise.all([
          adminDb.collection('studentTopicMastery').where('studentCode', '==', studentCode).get(),
          adminDb.collection('reviews').where('studentCode', '==', studentCode).get(),
          adminDb.collection('evaluations').where('studentCode', '==', studentCode).get(),
          adminDb.collection('parentReviews').where('studentCode', '==', studentCode).where('type', '==', 'practice').get()
        ]);

        const candidateTopics = new Set<string>();
        masterySnap.docs.forEach(d => {
          const tc = d.data().topicCode;
          if (tc) candidateTopics.add(tc);
        });
        reviewsSnap.docs.forEach(d => {
          (d.data().questionDetails || []).forEach((qd: any) => {
            const tc = qd.topicCode || deriveTopicCodeFromQuestionCode(qd.questionCode);
            if (tc) candidateTopics.add(tc);
          });
        });
        evalsSnap.docs.forEach(d => {
          (d.data().questionReviews || []).forEach((qr: any) => {
            const tc = qr.topicCode || deriveTopicCodeFromQuestionCode(qr.questionCode || qr.questionId);
            if (tc) candidateTopics.add(tc);
          });
        });
        practicesSnap.docs.forEach(d => {
          const tc = d.data().topicCode;
          if (tc) candidateTopics.add(tc);
        });

        if (candidateTopics.size === 0) return;

        if (isDryRun) {
          console.log(`[DRY RUN] ${studentCode}: ${candidateTopics.size} candidate topics (${masterySnap.size} existing mastery docs)`);
          return;
        }

        const res = await MasteryService.recalculateOrPurgeTopicsForStudent({
          studentCode,
          excludedExamId: '__NONE_BACKFILL__',
          candidateTopicCodes: Array.from(candidateTopics)
        });
        totalUpdated += res.updatedCount;
        totalDeleted += res.deletedCount;
      } catch (err: any) {
        totalErrors++;
        console.error(`Error backfilling ${studentCode}:`, err?.message || err);
      }
    }));

    if (i + BATCH_SIZE < activeStudents.length) {
      await new Promise(r => setTimeout(r, 250));
    }
  }

  // 4. Purge stale Firestore reportCache entries in chunked batches
  if (isExecute) {
    try {
      const cacheRefs = await adminDb.collection('reportCache').listDocuments();
      if (cacheRefs.length > 0) {
        const CHUNK_SIZE = 200;
        for (let i = 0; i < cacheRefs.length; i += CHUNK_SIZE) {
          const batch = adminDb.batch();
          cacheRefs.slice(i, i + CHUNK_SIZE).forEach(ref => batch.delete(ref));
          await batch.commit();
        }
        console.log(`✓ Purged ${cacheRefs.length} stale Firestore reportCache documents.`);
      }
    } catch (err: any) {
      console.warn('Non-fatal reportCache purge error:', err?.message || err);
    }
  }

  console.log(`=== Backfill Complete: updated=${totalUpdated}, deleted=${totalDeleted}, errors=${totalErrors} ===`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
