// scripts/apply_figure_augmentations.js
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const fs = require('fs');
const path = require('path');

const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');

async function main() {
  const jsonPath = path.join(__dirname, 'figure_augmentations.json');
  if (!fs.existsSync(jsonPath)) {
    console.error('figure_augmentations.json not found!');
    process.exit(1);
  }
  const svgMap = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const questionIds = Object.keys(svgMap);
  console.log(`Found ${questionIds.length} questions to augment with SVG figures.`);

  // 1. Rule Q Snapshot
  const targetDir = path.join(__dirname, '..', 'backups', 'snapshots');
  if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotId = `snapshot_${timestamp}_augment_figures_mth2_ch5`;
  const snapshotFile = path.join(targetDir, `${snapshotId}.json`);

  const prevDocs = [];
  for (const qid of questionIds) {
    const docSnap = await adminDb.collection('questions').doc(qid).get();
    if (docSnap.exists) {
      prevDocs.push({ id: docSnap.id, ...docSnap.data() });
    }
  }

  fs.writeFileSync(snapshotFile, JSON.stringify({
    snapshotId,
    timestamp: new Date().toISOString(),
    reason: `Rule Q backup before augmenting ${questionIds.length} questions with SVG figures in MH-9-MTH2-5`,
    count: prevDocs.length,
    documents: prevDocs
  }, null, 2));

  await adminDb.collection('_systemBackups').doc(snapshotId).set({
    snapshotId,
    timestamp: new Date().toISOString(),
    reason: `Rule Q backup before augmenting ${questionIds.length} questions with SVG figures in MH-9-MTH2-5`,
    count: prevDocs.length,
    snapshotFile
  });
  console.log(`Snapshot saved: ${snapshotId} (${prevDocs.length} original documents)`);

  // 2. Batch update questions
  let batch = adminDb.batch();
  let updatedCount = 0;
  let batchOps = 0;

  for (const docData of prevDocs) {
    const qid = docData.id;
    const svgContent = svgMap[qid];
    if (!svgContent) continue;

    const ref = adminDb.collection('questions').doc(qid);

    // Strip any existing svg if already present
    let cleanText = (docData.text || '').replace(/<svg[\s\S]*?<\/svg>\n?/g, '').trim();
    let cleanQText = (docData.questionText || cleanText).replace(/<svg[\s\S]*?<\/svg>\n?/g, '').trim();

    const newText = `${svgContent}\n${cleanText}`;
    const newQText = `${svgContent}\n${cleanQText}`;

    batch.update(ref, {
      text: newText,
      questionText: newQText,
      hasFigure: true,
      updatedAt: Date.now()
    });

    updatedCount++;
    batchOps++;

    if (batchOps >= 400) {
      await batch.commit();
      batch = adminDb.batch();
      batchOps = 0;
    }
  }

  if (batchOps > 0) {
    await batch.commit();
  }

  console.log(`Successfully augmented ${updatedCount} questions with SVG figures and set hasFigure: true.`);
}

main().then(() => process.exit(0)).catch(err => {
  console.error(err);
  process.exit(1);
});
