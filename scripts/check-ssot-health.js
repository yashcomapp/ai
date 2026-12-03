// scripts/check-ssot-health.js
// Reads ONLY the 16 syllabusStats docs (16 Firestore reads total) to report live Quantity & Quality SSOT status.
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();
const { adminDb } = require('../src/lib/firebase/admin.ts');
const { SYLLABUS_STATS_COLLECTION } = require('../src/lib/syllabusStats.ts');

async function main() {
  const snap = await adminDb.collection(SYLLABUS_STATS_COLLECTION).get();
  console.log(`\n=== LIVE SSOT HEALTH CHECK (${snap.size} Firestore reads) ===`);

  let grandLeaf = 0;
  let grandQtyOk = 0;
  let grandDefDocs = 0;
  let grandDefTopics = 0;

  const docs = snap.docs
    .map(d => d.data())
    .sort((a, b) => String(a.docId).localeCompare(String(b.docId)));

  for (const d of docs) {
    const sum = d.ssotSummary || {};
    const leaf = sum.totalLeafTopics ?? 0;
    const qtyOk = sum.qtyCompliantTopics ?? 0;
    const qtyMiss = Math.max(0, leaf - qtyOk);
    const defDocs = sum.qualityDefectDocs ?? 0;
    const defTopics = sum.qualityDefectTopics ?? 0;
    const stale = d.questionsStale ? 'STALE' : 'LIVE';

    grandLeaf += leaf;
    grandQtyOk += qtyOk;
    grandDefDocs += defDocs;
    grandDefTopics += defTopics;

    console.log(
      `${String(d.docId).padEnd(14)} | ${stale.padEnd(5)} | Leaf: ${String(leaf).padStart(4)} | QtyOK: ${String(qtyOk).padStart(4)} | QtyMiss: ${String(qtyMiss).padStart(4)} | QualDefects: ${String(defDocs).padStart(4)} (${defTopics} topics)`
    );
  }

  console.log('----------------------------------------------------------------------------------------');
  console.log(
    `TOTAL          |       | Leaf: ${String(grandLeaf).padStart(4)} | QtyOK: ${String(grandQtyOk).padStart(4)} | QtyMiss: ${String(grandLeaf - grandQtyOk).padStart(4)} | QualDefects: ${String(grandDefDocs).padStart(4)} (${grandDefTopics} topics)\n`
  );
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
