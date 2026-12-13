// scripts/tier2_psychometric_pipeline.js
// Tier 2 Psychometric Remediation Pipeline (Practice Vault OSC/OMC length-bias & odd-one-out)
// Usage:
//   node scripts/tier2_psychometric_pipeline.js export --subject MH-10-MTH2
//   node scripts/tier2_psychometric_pipeline.js apply audit_reads/tier2_MH-10-MTH2_fixed.json [--dry-run]
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { isQuestionInVault, validateQuestion } = require('../src/lib/questionTypes.ts');
const { evaluateQuestionPsychometrics } = require('../src/lib/psychometricGuard.ts');

async function exportSubject(subjectPrefix) {
  if (!subjectPrefix) {
    throw new Error('Missing --subject <PREFIX>, e.g. --subject MH-10-MTH2');
  }
  console.log(`\n=== TIER 2 EXPORT: ${subjectPrefix} (Practice Vault) ===`);
  const snap = await adminDb.collection('questions')
    .where('topicCode', '>=', subjectPrefix)
    .where('topicCode', '<=', subjectPrefix + '\uf8ff')
    .get();

  const items = [];
  for (const doc of snap.docs) {
    const q = doc.data();
    if (q.status === 'quarantined' || q.status === 'deleted') continue;
    if (!isQuestionInVault(q, 'practice')) continue;

    const p = evaluateQuestionPsychometrics(q);
    if (!p.isLengthBiased && !p.isOddOneOut && !p.hasNonAcademicOption) continue;

    items.push({
      id: doc.id,
      questionCode: q.questionCode || doc.id,
      topicCode: q.topicCode,
      type: q.type || 'OSC',
      text: q.text || '',
      options: q.options || [],
      correctAnswer: q.correctAnswer || '',
      solution: q.solution || q.explanation || '',
      defects: {
        isLengthBiased: p.isLengthBiased,
        isOddOneOut: p.isOddOneOut,
        hasNonAcademicOption: p.hasNonAcademicOption,
        lengthRatio: p.lengthRatio || null,
      },
    });
  }

  const outDir = path.join(__dirname, '..', 'audit_reads');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `tier2_${subjectPrefix}.json`);
  fs.writeFileSync(outFile, JSON.stringify(items, null, 2), 'utf8');
  console.log(`✅ Exported ${items.length} Tier 2 question(s) to ${outFile}`);
}

async function applyFixes(filePath, dryRun) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Input file not found: ${filePath}`);
  }
  const fixedItems = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(fixedItems) || fixedItems.length === 0) {
    throw new Error('Input JSON must be a non-empty array.');
  }

  console.log(`\n=== TIER 2 APPLY (${dryRun ? 'DRY RUN' : 'LIVE'}) ===`);
  console.log(`Validating ${fixedItems.length} item(s)...`);

  const ids = fixedItems.map(i => i.id).filter(Boolean);
  const refs = ids.map(id => adminDb.collection('questions').doc(id));
  const snaps = [];
  for (let i = 0; i < refs.length; i += 100) {
    const chunk = refs.slice(i, i + 100);
    const res = await adminDb.getAll(...chunk);
    snaps.push(...res);
  }
  const existingMap = new Map();
  snaps.forEach(s => { if (s.exists) existingMap.set(s.id, s.data()); });

  const errors = [];
  const validUpdates = [];

  for (let i = 0; i < fixedItems.length; i++) {
    const item = fixedItems[i];
    const orig = existingMap.get(item.id);
    if (!orig) {
      errors.push(`#${i + 1} (${item.id}): Document not found in Firestore.`);
      continue;
    }
    if (!Array.isArray(item.options) || item.options.length !== 4) {
      errors.push(`#${i + 1} (${item.id}): Must have exactly 4 options.`);
      continue;
    }

    const candidate = { ...orig, options: item.options };
    const vErrs = validateQuestion(candidate, 'objective');
    if (vErrs.length > 0) {
      errors.push(`#${i + 1} (${item.id}): validateQuestion failed: ${vErrs.join('; ')}`);
      continue;
    }
    const psych = evaluateQuestionPsychometrics(candidate);
    if (!psych.passed) {
      errors.push(`#${i + 1} (${item.id}): Psychometric gate failed: ${psych.errors.join('; ')}`);
      continue;
    }

    validUpdates.push({
      ref: adminDb.collection('questions').doc(item.id),
      id: item.id,
      original: orig,
      options: item.options,
    });
  }

  if (errors.length > 0) {
    throw new Error(`Validation failed (${errors.length} error(s)):\n  - ${errors.slice(0, 15).join('\n  - ')}`);
  }

  console.log(`✅ All ${validUpdates.length} item(s) passed validateQuestion + evaluateQuestionPsychometrics.`);
  if (dryRun) {
    console.log('Dry-run complete. Zero Firestore writes performed.');
    return;
  }

  // Mandatory Pre-Mutation Snapshot (Rule 2.Q)
  const snapshotDir = path.join(__dirname, '..', 'backups', 'snapshots');
  fs.mkdirSync(snapshotDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotFile = path.join(snapshotDir, `tier2_options_${ts}.json`);
  const snapshotPayload = {
    reason: `Tier 2 option parity remediation (${path.basename(filePath)})`,
    createdAt: new Date().toISOString(),
    collection: 'questions',
    documentCount: validUpdates.length,
    docs: validUpdates.map(u => ({ id: u.id, data: u.original })),
  };
  fs.writeFileSync(snapshotFile, JSON.stringify(snapshotPayload, null, 2), 'utf8');
  console.log(`✅ Pre-mutation snapshot saved: ${snapshotFile}`);

  await adminDb.collection('_systemBackups').add({
    reason: snapshotPayload.reason,
    createdAt: new Date(),
    snapshotFile: path.basename(snapshotFile),
    collections: { questions: validUpdates.length },
  });

  for (let i = 0; i < validUpdates.length; i += 400) {
    const chunk = validUpdates.slice(i, i + 400);
    const batch = adminDb.batch();
    for (const u of chunk) {
      batch.update(u.ref, {
        options: u.options,
        updatedAt: new Date(),
      });
    }
    await batch.commit();
  }
  console.log(`✅ Successfully updated ${validUpdates.length} question(s) in Firestore.`);
}

async function main() {
  const cmd = process.argv[2];
  if (cmd === 'export') {
    const idx = process.argv.indexOf('--subject');
    const subj = idx !== -1 ? process.argv[idx + 1] : '';
    await exportSubject(subj);
  } else if (cmd === 'apply') {
    const filePath = process.argv[3];
    const dryRun = process.argv.includes('--dry-run');
    await applyFixes(filePath, dryRun);
  } else {
    console.error('Usage: node scripts/tier2_psychometric_pipeline.js <export --subject CODE | apply FILE [--dry-run]>');
    process.exit(1);
  }
}

main().then(() => process.exit(0)).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
