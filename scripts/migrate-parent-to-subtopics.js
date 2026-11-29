// scripts/migrate-parent-to-subtopics.js
// Migrates the 137 questions from parent container topics in MH-9-SCIT-1
// to their exact canonical leaf subtopics, creates a backup snapshot,
// and re-syncs syllabus and syllabusStats.

const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { syncTopicCountsToSyllabus } = require('../src/lib/syllabusSync.ts');
const { markSyllabusStatsStale } = require('../src/lib/syllabusStats.ts');

async function migrate() {
  const parentTopics = [
    'MH-9-SCIT-1-1.1',
    'MH-9-SCIT-1-1.2',
    'MH-9-SCIT-1-1.3',
    'MH-9-SCIT-1-1.5',
    'MH-9-SCIT-1-1.6'
  ];

  console.log('Fetching questions attached to parent topics...');
  const questionsToMigrate = [];

  for (const pt of parentTopics) {
    const snap = await adminDb.collection('questions').where('topicCode', '==', pt).get();
    snap.docs.forEach(doc => {
      questionsToMigrate.push({
        id: doc.id,
        ref: doc.ref,
        data: doc.data()
      });
    });
  }

  console.log(`Found ${questionsToMigrate.length} questions to migrate.`);
  if (questionsToMigrate.length === 0) {
    console.log('No questions found to migrate.');
    process.exit(0);
  }

  // 1. Snapshot backup
  const backupDir = path.resolve(__dirname, '../backups/snapshots');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `pre-migration-parent-topics-${Date.now()}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(questionsToMigrate.map(q => ({ id: q.id, data: q.data })), null, 2), 'utf8');
  console.log(`Backup created at: ${backupFile}`);

  // 2. Determine target subtopic for each question
  const updates = [];
  const affectedTopicCodes = new Set();

  for (const item of questionsToMigrate) {
    const { id, data } = item;
    const qc = data.questionCode || id;
    const parts = qc.split('-');

    // E.g. MH-9-SCIT-1-1.1.1-OSC-512 -> parts[4] = '1.1.1'
    let subNum = data.subtopicNumber;
    if (!subNum && parts.length >= 5 && parts[4].match(/^1\.\d+\.\d+$/)) {
      subNum = parts[4];
    }

    if (!subNum) {
      throw new Error(`Unable to determine subtopic for question ${id} (${qc})`);
    }

    const targetSubtopicCode = `MH-9-SCIT-1-${subNum}`;
    affectedTopicCodes.add(targetSubtopicCode);
    affectedTopicCodes.add(data.topicCode); // old parent code

    updates.push({
      ref: item.ref,
      id,
      oldTopicCode: data.topicCode,
      newTopicCode: targetSubtopicCode,
      subtopicNumber: subNum
    });
  }

  console.log(`Prepared ${updates.length} question updates across ${affectedTopicCodes.size} topic codes.`);

  // 3. Batch write in chunks of 400
  for (let i = 0; i < updates.length; i += 400) {
    const chunk = updates.slice(i, i + 400);
    const batch = adminDb.batch();
    chunk.forEach(u => {
      batch.update(u.ref, {
        topicCode: u.newTopicCode,
        topicNumber: u.subtopicNumber,
        subtopicNumber: u.subtopicNumber,
        updatedAt: new Date().toISOString()
      });
    });
    await batch.commit();
    console.log(`Committed ${Math.min(i + 400, updates.length)} / ${updates.length} updates...`);
  }

  // 4. Sync topic counts in syllabus and syllabusTopicIndex
  console.log('Syncing syllabus counts...');
  const codesArr = Array.from(affectedTopicCodes);
  for (let i = 0; i < codesArr.length; i += 100) {
    await syncTopicCountsToSyllabus(codesArr.slice(i, i + 100));
  }
  console.log('Syllabus topic counts synced.');

  // 5. Invalidate syllabusStats
  await markSyllabusStatsStale({ type: 'questions', docId: 'mh_9_scit' });
  console.log('Marked mh_9_scit stale.');

  console.log('Migration completed successfully!');
}

migrate()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
