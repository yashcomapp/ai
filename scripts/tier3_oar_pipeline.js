// scripts/tier3_oar_pipeline.js
// Tier 3 Psychometric Remediation Pipeline (OAR Assertion & Reason A-Skew Rebalancing)
// Usage:
//   node scripts/tier3_oar_pipeline.js export --prefix CBSE-9-
//   node scripts/tier3_oar_pipeline.js apply audit_reads/tier3_oar_CBSE-9-_fixed.json [--dry-run]
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { isQuestionInVault, toCanonicalQuestionType, validateQuestion, canonicalizeQuestionAnswers, extractAssertionAndReason } = require('../src/lib/questionTypes.ts');
const { evaluateQuestionPsychometrics } = require('../src/lib/psychometricGuard.ts');

async function exportOarPrefix(prefix) {
  if (!prefix) {
    throw new Error('Missing --prefix <PREFIX>, e.g. --prefix CBSE-9- or --prefix MH-9-');
  }
  console.log(`\n=== TIER 3 OAR EXPORT: ${prefix} (Practice Vault) ===`);
  const snap = await adminDb.collection('questions')
    .where('topicCode', '>=', prefix)
    .where('topicCode', '<=', prefix + '\uf8ff')
    .get();

  const byTopic = new Map();
  for (const doc of snap.docs) {
    const q = doc.data();
    if (q.status === 'quarantined' || q.status === 'deleted') continue;
    if (!isQuestionInVault(q, 'practice')) continue;
    if (toCanonicalQuestionType(q.type || '') !== 'OAR') continue;

    const tc = q.topicCode || 'UNKNOWN';
    if (!byTopic.has(tc)) byTopic.set(tc, []);
    byTopic.get(tc).push({ id: doc.id, ...q });
  }

  const exportItems = [];
  const topicSummary = [];
  const targetRotation = ['B', 'C', 'D'];
  let rotIdx = 0;

  for (const [tc, list] of [...byTopic.entries()].sort()) {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    const aItems = [];
    for (const q of list) {
      const ca = String(q.correctAnswer || '').trim().toUpperCase();
      if (counts[ca] !== undefined) counts[ca]++;
      if (ca === 'A') aItems.push(q);
    }
    const total = list.length;
    if (total < 2 || counts.A / total <= 0.45) continue;

    // Keep at most floor(total * 0.35) (min 1 if total >= 3) as 'A'; convert excess A's to B/C/D
    const maxAllowedA = total >= 3 ? Math.max(1, Math.floor(total * 0.35)) : 1;
    const toConvertCount = Math.max(0, counts.A - maxAllowedA);
    if (toConvertCount === 0) continue;

    topicSummary.push({ topicCode: tc, total, currentCounts: counts, toConvert: toConvertCount });

    for (let i = 0; i < toConvertCount && i < aItems.length; i++) {
      const q = aItems[i];
      const extracted = extractAssertionAndReason(q);
      // Pick least-represented among B, C, D
      const sortedTargets = [...targetRotation].sort((x, y) => counts[x] - counts[y]);
      const suggestedTarget = sortedTargets[0] || targetRotation[rotIdx++ % 3];
      counts[suggestedTarget]++;

      exportItems.push({
        id: q.id,
        questionCode: q.questionCode || q.id,
        topicCode: tc,
        assertion: q.assertion || extracted.assertion || '',
        reason: q.reason || extracted.reason || '',
        currentCorrectAnswer: 'A',
        targetCorrectAnswer: suggestedTarget,
        solution: q.solution || q.explanation || '',
      });
    }
  }

  const outDir = path.join(__dirname, '..', 'audit_reads');
  fs.mkdirSync(outDir, { recursive: true });
  const safeName = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const outFile = path.join(outDir, `tier3_oar_${safeName}.json`);
  fs.writeFileSync(outFile, JSON.stringify({ prefix, skewedTopics: topicSummary.length, totalToConvert: exportItems.length, topicSummary, items: exportItems }, null, 2), 'utf8');
  console.log(`✅ Exported ${exportItems.length} OAR items across ${topicSummary.length} skewed topic(s) to ${outFile}`);
}

async function applyOarFixes(filePath, dryRun) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Input file not found: ${filePath}`);
  }
  const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const items = Array.isArray(parsed) ? parsed : (parsed.items || []);
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Input JSON must be a non-empty array or { items: [...] }.');
  }

  console.log(`\n=== TIER 3 OAR APPLY (${dryRun ? 'DRY RUN' : 'LIVE'}) ===`);
  const refs = items.map(i => adminDb.collection('questions').doc(i.id));
  const snaps = [];
  for (let i = 0; i < refs.length; i += 100) {
    snaps.push(...await adminDb.getAll(...refs.slice(i, i + 100)));
  }
  const origMap = new Map();
  snaps.forEach(s => { if (s.exists) origMap.set(s.id, s.data()); });

  const errors = [];
  const validUpdates = [];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const orig = origMap.get(it.id);
    if (!orig) {
      errors.push(`#${i + 1} (${it.id}): Not found in Firestore.`);
      continue;
    }
    const ca = String(it.correctAnswer || '').trim().toUpperCase();
    if (!['B', 'C', 'D'].includes(ca)) {
      errors.push(`#${i + 1} (${it.id}): Rebalanced correctAnswer must be B, C, or D (got "${ca}").`);
      continue;
    }
    const assertion = String(it.assertion || '').trim();
    const reason = String(it.reason || '').trim();
    const solution = String(it.solution || '').trim();
    if (assertion.length < 10 || reason.length < 10 || solution.length < 20) {
      errors.push(`#${i + 1} (${it.id}): Assertion, reason, or solution is too short.`);
      continue;
    }

    const formattedText = `Assertion (A): ${assertion}\nReason (R): ${reason}`;
    const canonical = canonicalizeQuestionAnswers({ ...orig, type: 'OAR', correctAnswer: ca, correctAnswers: [ca] });
    const candidate = {
      ...orig,
      text: formattedText,
      assertion,
      reason,
      solution,
      correctAnswer: canonical.correctAnswer,
      correctAnswers: canonical.correctAnswers,
    };

    const vErrs = validateQuestion(candidate, 'objective');
    if (vErrs.length > 0) {
      errors.push(`#${i + 1} (${it.id}): validateQuestion failed: ${vErrs.join('; ')}`);
      continue;
    }
    const psych = evaluateQuestionPsychometrics(candidate);
    if (!psych.passed) {
      errors.push(`#${i + 1} (${it.id}): Psychometric gate failed: ${psych.errors.join('; ')}`);
      continue;
    }

    validUpdates.push({
      ref: adminDb.collection('questions').doc(it.id),
      id: it.id,
      original: orig,
      fields: {
        text: formattedText,
        assertion,
        reason,
        solution,
        correctAnswer: canonical.correctAnswer,
        correctAnswers: canonical.correctAnswers,
        updatedAt: new Date(),
      },
    });
  }

  if (errors.length > 0) {
    throw new Error(`Validation failed (${errors.length}):\n  - ${errors.slice(0, 15).join('\n  - ')}`);
  }

  console.log(`✅ All ${validUpdates.length} OAR item(s) passed validateQuestion + evaluateQuestionPsychometrics.`);
  if (dryRun) {
    console.log('Dry-run complete. Zero Firestore writes performed.');
    return;
  }

  const snapshotDir = path.join(__dirname, '..', 'backups', 'snapshots');
  fs.mkdirSync(snapshotDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotFile = path.join(snapshotDir, `tier3_oar_${ts}.json`);
  fs.writeFileSync(snapshotFile, JSON.stringify({
    reason: `Tier 3 OAR A-skew rebalancing (${path.basename(filePath)})`,
    createdAt: new Date().toISOString(),
    collection: 'questions',
    documentCount: validUpdates.length,
    docs: validUpdates.map(u => ({ id: u.id, data: u.original })),
  }, null, 2), 'utf8');
  console.log(`✅ Pre-mutation snapshot saved: ${snapshotFile}`);

  await adminDb.collection('_systemBackups').add({
    reason: `Tier 3 OAR A-skew rebalancing (${path.basename(filePath)})`,
    createdAt: new Date(),
    snapshotFile: path.basename(snapshotFile),
    collections: { questions: validUpdates.length },
  });

  for (let i = 0; i < validUpdates.length; i += 400) {
    const chunk = validUpdates.slice(i, i + 400);
    const batch = adminDb.batch();
    for (const u of chunk) {
      batch.update(u.ref, u.fields);
    }
    await batch.commit();
  }
  console.log(`✅ Successfully rebalanced ${validUpdates.length} OAR question(s) in Firestore.`);
}

async function main() {
  const cmd = process.argv[2];
  if (cmd === 'export') {
    const idx = process.argv.indexOf('--prefix');
    const prefix = idx !== -1 ? process.argv[idx + 1] : '';
    await exportOarPrefix(prefix);
  } else if (cmd === 'apply') {
    const filePath = process.argv[3];
    const dryRun = process.argv.includes('--dry-run');
    await applyOarFixes(filePath, dryRun);
  } else {
    console.error('Usage: node scripts/tier3_oar_pipeline.js <export --prefix PREFIX | apply FILE [--dry-run]>');
    process.exit(1);
  }
}

main().then(() => process.exit(0)).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
