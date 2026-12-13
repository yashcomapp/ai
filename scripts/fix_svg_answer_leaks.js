// scripts/fix_svg_answer_leaks.js
// Tier 1 Psychometric Remediation: Masks leaked correct answers inside SVG <text> nodes.
// Usage: node scripts/fix_svg_answer_leaks.js [--dry-run]
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const fs = require('fs');
const path = require('path');
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { evaluateQuestionPsychometrics } = require('../src/lib/psychometricGuard.ts');

function getOptText(opt) {
  if (typeof opt === 'object' && opt !== null) {
    return String(opt.text ?? opt.value ?? opt.label ?? '').trim();
  }
  return String(opt ?? '').trim();
}

function stripOptionPrefix(s) {
  return s.replace(/^\s*(?:\([A-Da-d]\)|[A-Da-d][.):])\s*/, '').trim();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function resolveAnswerText(q) {
  const options = Array.isArray(q.options) ? q.options.map(o => stripOptionPrefix(getOptText(o))) : [];
  const ca = String(q.correctAnswer || '').trim().toUpperCase();
  if (/^[A-D]$/.test(ca) && options.length === 4) {
    return options[ca.charCodeAt(0) - 65].trim();
  }
  return String(q.correctAnswer || '').trim();
}

function maskLeakInSvg(svgStr, ansText) {
  if (!svgStr || !ansText || ansText.length < 3) return svgStr;
  const ansLower = ansText.toLowerCase();
  const ansRx = new RegExp(escapeRegex(ansText), 'gi');

  return svgStr.replace(/(<text[^>]*>)([\s\S]*?)(<\/text>)/gi, (full, open, inner, close) => {
    const trimmedLower = inner.trim().toLowerCase();
    if (trimmedLower === ansLower) {
      return `${open}?${close}`;
    }
    if (ansLower.length >= 5 && trimmedLower.includes(ansLower)) {
      const masked = inner.replace(ansRx, '?');
      return `${open}${masked}${close}`;
    }
    return full;
  });
}

function maskLeaksInQuestion(q) {
  const ansText = resolveAnswerText(q);
  const updates = {};

  if (typeof q.figureSvg === 'string' && q.figureSvg.trim()) {
    const fixedSvg = maskLeakInSvg(q.figureSvg, ansText);
    if (fixedSvg !== q.figureSvg) {
      updates.figureSvg = fixedSvg;
    }
  }

  if (typeof q.text === 'string' && q.text.includes('<svg')) {
    const fixedText = q.text.replace(/<svg[\s\S]*?<\/svg>/gi, (svgBlock) => maskLeakInSvg(svgBlock, ansText));
    if (fixedText !== q.text) {
      updates.text = fixedText;
    }
  }

  return updates;
}

async function run() {
  const dryRun = process.argv.includes('--dry-run');
  console.log(`\n=== TIER 1 SVG ANSWER-LEAK REMEDIATION (${dryRun ? 'DRY RUN' : 'LIVE'}) ===`);

  const snap = await adminDb.collection('questions').get();
  const targets = [];

  for (const doc of snap.docs) {
    const q = doc.data();
    if (q.status === 'quarantined' || q.status === 'deleted') continue;

    const psych = evaluateQuestionPsychometrics(q);
    if (!psych.hasFigureLeak) continue;

    const updates = maskLeaksInQuestion(q);
    if (Object.keys(updates).length === 0) {
      console.warn(`⚠️  Could not auto-mask ${doc.id} (${q.questionCode || ''})`);
      continue;
    }

    const postDoc = { ...q, ...updates };
    const postPsych = evaluateQuestionPsychometrics(postDoc);
    if (postPsych.hasFigureLeak) {
      console.warn(`⚠️  Post-fix still flagged as leaking: ${doc.id} (${q.questionCode || ''})`);
      continue;
    }

    targets.push({ ref: doc.ref, id: doc.id, original: q, updates });
  }

  console.log(`Found & verified ${targets.length} SVG-leaking question(s) ready to mask.`);
  if (targets.length === 0 || dryRun) {
    console.log(dryRun ? 'Dry-run complete. Zero Firestore writes performed.' : 'Nothing to update.');
    return;
  }

  // Mandatory Pre-Mutation Snapshot (Rule 2.Q)
  const snapshotDir = path.join(__dirname, '..', 'backups', 'snapshots');
  fs.mkdirSync(snapshotDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapshotFile = path.join(snapshotDir, `tier1_svg_leaks_${ts}.json`);
  const snapshotPayload = {
    reason: 'Tier 1 SVG answer-leak remediation (mask leaked <text> labels with ?)',
    createdAt: new Date().toISOString(),
    collection: 'questions',
    documentCount: targets.length,
    docs: targets.map(t => ({ id: t.id, data: t.original })),
  };
  fs.writeFileSync(snapshotFile, JSON.stringify(snapshotPayload, null, 2), 'utf8');
  console.log(`✅ Pre-mutation snapshot saved: ${snapshotFile}`);

  await adminDb.collection('_systemBackups').add({
    reason: snapshotPayload.reason,
    createdAt: new Date(),
    snapshotFile: path.basename(snapshotFile),
    collections: { questions: targets.length },
  });

  // Chunked batch updates (<= 400 per batch)
  let updatedCount = 0;
  for (let i = 0; i < targets.length; i += 400) {
    const chunk = targets.slice(i, i + 400);
    const batch = adminDb.batch();
    for (const item of chunk) {
      batch.update(item.ref, {
        ...item.updates,
        updatedAt: new Date(),
      });
    }
    await batch.commit();
    updatedCount += chunk.length;
  }

  console.log(`✅ Successfully masked SVG answer leaks in ${updatedCount} question(s).`);
}

run().then(() => process.exit(0)).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
