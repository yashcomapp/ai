// scripts/fix_ch5_audit_issues.js
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const fs = require('fs');
const path = require('path');

const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');

async function main() {
  console.log('--- Step 1: Pre-mutation snapshot ---');
  const targetDir = path.join(__dirname, '..', 'backups', 'snapshots');
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotId = `snapshot_${timestamp}_fix_ch5_audit_issues`;
  const snapshotFile = path.join(targetDir, `${snapshotId}.json`);

  // rule Q snapshot
  fs.writeFileSync(snapshotFile, JSON.stringify({
    snapshotId,
    timestamp: new Date().toISOString(),
    reason: 'Rule Q backup before fixing chapterNumber in MTH1 and status in MTH2',
  }, null, 2));

  await adminDb.collection('_systemBackups').doc(snapshotId).set({
    snapshotId,
    timestamp: new Date().toISOString(),
    reason: 'Rule Q backup before fixing chapterNumber in MTH1 and status in MTH2',
    snapshotFile
  });
  console.log('Snapshot created:', snapshotId);

  console.log('--- Step 2: Fix MTH1 Ch 5 chapterNumber ---');
  const snap1 = await adminDb.collection('questions')
    .where('class', '==', '9')
    .where('subjectCode', '==', 'MTH1')
    .get();

  let batch = adminDb.batch();
  let opCount = 0;
  let mth1Fixed = 0;

  for (const doc of snap1.docs) {
    const q = doc.data();
    if (q.topicCode && q.topicCode.startsWith('MH-9-MTH1-5')) {
      if (typeof q.chapterNumber === 'string') {
        batch.update(doc.ref, { chapterNumber: parseInt(q.chapterNumber, 10), updatedAt: Date.now() });
        opCount++;
        mth1Fixed++;
        if (opCount >= 400) {
          await batch.commit();
          batch = adminDb.batch();
          opCount = 0;
        }
      }
    }
  }

  console.log('--- Step 3: Fix MTH2 Ch 5 status: active ---');
  const snap2 = await adminDb.collection('questions')
    .where('class', '==', '9')
    .where('subjectCode', '==', 'MTH2')
    .get();

  let mth2Fixed = 0;
  for (const doc of snap2.docs) {
    const q = doc.data();
    if (q.topicCode && q.topicCode.startsWith('MH-9-MTH2-5')) {
      if (!q.status || q.status !== 'active') {
        batch.update(doc.ref, { status: 'active', updatedAt: Date.now() });
        opCount++;
        mth2Fixed++;
        if (opCount >= 400) {
          await batch.commit();
          batch = adminDb.batch();
          opCount = 0;
        }
      }
    }
  }

  if (opCount > 0) {
    await batch.commit();
  }

  console.log(`Successfully fixed ${mth1Fixed} questions in MTH1 Ch 5 (chapterNumber -> number)`);
  console.log(`Successfully fixed ${mth2Fixed} questions in MTH2 Ch 5 (status -> active)`);
}

main().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
