// scripts/strip-step-boilerplates.js
// Strips boilerplate "**Step 1:**", "**Step 2:**", "**Step 3:**", "**Step N: ...**",
// and line-start "Step N:" headers from solution/explanation fields across the entire Question Bank.
//
// Zero Firestore reads: operates directly on backups/questions_mirror.ndjson and,
// with --commit, applies targeted BulkWriter.update() writes (skipping NOT_FOUND docs).
//
// Mandatory pre-mutation snapshot saved to backups/snapshots/ (Rule Q).
//
// Usage:
//   node scripts/strip-step-boilerplates.js --dry-run
//   node scripts/strip-step-boilerplates.js --local-only
//   node scripts/strip-step-boilerplates.js --commit

const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const MIRROR_PATH = path.resolve(process.cwd(), 'backups/questions_mirror.ndjson');
const SNAPSHOT_DIR = path.resolve(process.cwd(), 'backups/snapshots');

const BOILERPLATE_STEP_RX = /\*\*\s*Step\s*\d+[^*\n]{0,120}\*\*|(?:^|[\n\r])\s*Step\s*\d+\s*[:.)]\s*/im;

function cleanStepBoilerplate(raw) {
  let s = String(raw || '');
  if (!BOILERPLATE_STEP_RX.test(s)) return s;

  // 1. Remove bold **Step N ...** headings (including trailing colon/whitespace)
  s = s.replace(/\*\*\s*Step\s*\d+[^*\n]{0,120}\*\*\s*:?\s*/gi, (match, offset) => {
    if (offset > 0 && s[offset - 1] !== '\n') return ' ';
    return '';
  });

  // 2. Remove plain line-start 'Step N:' / 'Step N)' / 'Step N.' labels
  s = s.replace(/(^|[\n\r])\s*Step\s*\d+\s*[:.)]\s*/gi, '$1');

  // 3. Remove any remaining inline bold/plain 'Step N:' artifacts
  s = s.replace(/\s+\*\*\s*Step\s*\d+\s*:?\s*\*\*\s*/gi, ' ');

  // 4. Remove redundant boilerplate headings that often follow Step labels
  s = s.replace(/(^|[\n\r])\s*\*\*\s*(?:Concept|Derivation|Explanation|Answer|Solution|Final Answer|Conclusion|Key Principle)\s*:\s*\*\*\s*/gi, '$1');

  // 5. Collapse excessive spaces/newlines
  s = s
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return s;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const doCommit = args.has('--commit');
  const localOnly = args.has('--local-only');
  const dryRun = !doCommit && !localOnly;

  if (!fs.existsSync(MIRROR_PATH)) {
    console.error(`Mirror not found: ${MIRROR_PATH}`);
    process.exit(1);
  }

  console.log(`\n=== STRIP STEP BOILERPLATES (${doCommit ? 'LIVE FIRESTORE COMMIT' : localOnly ? 'LOCAL MIRROR ONLY' : 'DRY RUN'}) ===`);

  const linesOut = [];
  const updates = []; // { id, patch }
  const snapshotDocs = []; // original fields for rollback
  let total = 0;
  let remainingAfter = 0;
  let tooShortAfter = 0;
  const bySubject = {};

  const rl = readline.createInterface({
    input: fs.createReadStream(MIRROR_PATH, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    total++;
    const row = JSON.parse(line);
    const d = row.data || row;
    const id = row.id || d.questionCode;

    let changed = false;
    const patch = {};
    const orig = { id };

    if (typeof d.solution === 'string' && BOILERPLATE_STEP_RX.test(d.solution)) {
      const cleaned = cleanStepBoilerplate(d.solution);
      if (BOILERPLATE_STEP_RX.test(cleaned)) remainingAfter++;
      if (cleaned.length < 25) tooShortAfter++;
      orig.solution = d.solution;
      d.solution = cleaned;
      patch.solution = cleaned;
      changed = true;
    }

    if (typeof d.explanation === 'string' && BOILERPLATE_STEP_RX.test(d.explanation)) {
      const cleaned = cleanStepBoilerplate(d.explanation);
      if (BOILERPLATE_STEP_RX.test(cleaned)) remainingAfter++;
      if (cleaned.length < 25) tooShortAfter++;
      orig.explanation = d.explanation;
      d.explanation = cleaned;
      patch.explanation = cleaned;
      changed = true;
    }

    if (changed) {
      snapshotDocs.push(orig);
      updates.push({ id, patch });
      const subj = String(id || '').split('-').slice(0, 3).join('-');
      bySubject[subj] = (bySubject[subj] || 0) + 1;
    }

    linesOut.push(JSON.stringify(row));
  }

  console.log(`Scanned: ${total.toLocaleString()} | To clean: ${updates.length.toLocaleString()} | Remaining matches: ${remainingAfter} | <25 chars: ${tooShortAfter}`);
  console.log('By subject:', bySubject);

  if (remainingAfter > 0) {
    console.error('ABORTING: Some solutions still matched BOILERPLATE_STEP_RX after cleaning.');
    process.exit(1);
  }

  if (dryRun) {
    console.log('Dry run complete. No files or Firestore documents modified.');
    return;
  }

  if (updates.length === 0) {
    console.log('Nothing to clean.');
    return;
  }

  // 1. Mandatory pre-mutation snapshot (Rule Q)
  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotPath = path.join(SNAPSHOT_DIR, `snapshot_${ts}_strip_step_boilerplates.json`);
  fs.writeFileSync(
    snapshotPath,
    JSON.stringify({
      reason: 'strip_step_boilerplates_entire_bank',
      createdAt: new Date().toISOString(),
      collections: { questions: snapshotDocs.length },
      docs: snapshotDocs,
    }),
    'utf8'
  );
  console.log(`Saved pre-mutation snapshot (${snapshotDocs.length.toLocaleString()} docs): ${snapshotPath}`);

  // 2. Atomically update local mirror
  const tmpPath = `${MIRROR_PATH}.tmp`;
  fs.writeFileSync(tmpPath, linesOut.join('\n') + '\n', 'utf8');
  fs.renameSync(tmpPath, MIRROR_PATH);
  console.log(`Updated local mirror atomically: ${MIRROR_PATH}`);

  if (!doCommit) {
    console.log('Local-only mode complete. Run with --commit to sync updates to Firestore.');
    return;
  }

  // 3. Apply targeted BulkWriter.update() writes to Firestore (0 reads)
  const { registerTsHook } = require('./ts-loader.js');
  registerTsHook();
  const { adminDb } = require('../src/lib/firebase/admin.ts');

  const bulkWriter = adminDb.bulkWriter();
  let updated = 0;
  let notFound = 0;
  let failed = 0;

  bulkWriter.onWriteError((err) => {
    // gRPC NOT_FOUND = 5 (doc already removed/quarantined in Firestore)
    if (err.code === 5) {
      notFound++;
      return false;
    }
    if (err.failedAttempts < 3) {
      return true;
    }
    failed++;
    console.error(`Failed update ${err.documentRef.id}: ${err.message}`);
    return false;
  });

  // @question-gate-allow: bulk boilerplate-label strip update on existing validated docs via BulkWriter.update (0 reads, snapshot-backed)
  const questionsCol = adminDb.collection('questions');
  for (const { id, patch } of updates) {
    bulkWriter.update(questionsCol.doc(id), patch).then(() => {
      updated++;
    }).catch(() => {});
  }

  await bulkWriter.close();

  console.log(`\n=== FIRESTORE SYNC COMPLETE (0 READS) ===`);
  console.log(`  Updated:   ${updated.toLocaleString()}`);
  console.log(`  Not found: ${notFound.toLocaleString()} (already deleted/quarantined in Firestore)`);
  console.log(`  Failed:    ${failed.toLocaleString()}`);

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
