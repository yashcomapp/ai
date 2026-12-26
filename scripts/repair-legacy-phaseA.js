// scripts/repair-legacy-phaseA.js
// 1. Snapshots all 3,226 defective legacy docs (Rule Q).
// 2. Repairs foundation_easy -> medium and malformed LaTeX delimiters.
// 3. Exports remaining (OMC, Fig, Other, Curr, DupOpts) to scratch/legacy_remaining.json.
const fs = require('fs');
const path = require('path');
const { registerTsHook } = require('./ts-loader.js');
registerTsHook();

const { adminDb } = require('../src/lib/firebase/admin.ts');
const { validateQuestion } = require('../src/lib/questionTypes.ts');
const { validateQuestionCurriculum } = require('../src/lib/curriculumGuard.ts');

function fixLatexString(str) {
  if (typeof str !== 'string') return str;
  let s = str;
  // Fix premature \) before LaTeX commands
  s = s.replace(/\\\)\s*,?\s*(\\mu|\\text|\\approx|\\times|\\cdot|\\frac|\\sqrt|\\le|\\ge|\\neq|\\circ|\\degree)/g, ' $1');
  // Fix $...$ delimiters if any slipped in (convert paired $...$ to \(...\))
  if (s.includes('$') && !s.includes('\\$')) {
    s = s.replace(/\$\$([\s\S]+?)\$\$/g, '\\[$1\\]');
    s = s.replace(/\$([^$\n]+?)\$/g, '\\($1\\)');
  }
  const openCount = (s.match(/\\\(/g) || []).length;
  const closeCount = (s.match(/\\\)/g) || []).length;
  if (closeCount > openCount) {
    let diff = closeCount - openCount;
    while (diff > 0) {
      const idx = s.indexOf('\\)');
      const nextOpen = s.indexOf('\\(', idx + 2);
      const nextClose = s.indexOf('\\)', idx + 2);
      if (nextClose !== -1 && (nextOpen === -1 || nextClose < nextOpen)) {
        s = s.slice(0, idx) + s.slice(idx + 2);
      } else {
        const lastIdx = s.lastIndexOf('\\)');
        if (lastIdx === -1) break;
        s = s.slice(0, lastIdx) + s.slice(lastIdx + 2);
      }
      diff--;
    }
  } else if (openCount > closeCount) {
    let diff = openCount - closeCount;
    while (diff > 0) {
      s = s + '\\)';
      diff--;
    }
  }
  // Balance \[ and \]
  const openDisp = (s.match(/\\\[/g) || []).length;
  const closeDisp = (s.match(/\\\]/g) || []).length;
  if (openDisp > closeDisp) {
    s += '\\]'.repeat(openDisp - closeDisp);
  }
  return s;
}

function fixLatexInObj(q) {
  const patch = {};
  if (q.text) {
    const t = fixLatexString(q.text);
    if (t !== q.text) patch.text = t;
  }
  if (typeof q.solution === 'string') {
    const sol = fixLatexString(q.solution);
    if (sol !== q.solution) patch.solution = sol;
  }
  if (Array.isArray(q.options)) {
    let changed = false;
    const newOpts = q.options.map(o => {
      if (typeof o === 'string') {
        const fo = fixLatexString(o);
        if (fo !== o) changed = true;
        return fo;
      }
      if (o && typeof o === 'object' && typeof o.text === 'string') {
        const fo = fixLatexString(o.text);
        if (fo !== o.text) { changed = true; return { ...o, text: fo }; }
      }
      return o;
    });
    if (changed) patch.options = newOpts;
  }
  return patch;
}

(async () => {
  const report = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'scratch', 'legacy_audit_report.json'), 'utf8'));
  const defectIds = report.defectDocs.map(d => d.id);
  console.log(`Fetching ${defectIds.length} defective docs for Rule Q snapshot and Phase A repair...`);

  const docs = [];
  for (let i = 0; i < defectIds.length; i += 200) {
    const chunk = defectIds.slice(i, i + 200);
    const refs = chunk.map(id => adminDb.collection('questions').doc(id));
    const snaps = await adminDb.getAll(...refs);
    for (const s of snaps) {
      if (s.exists) docs.push({ id: s.id, data: s.data() });
    }
  }

  // Rule Q Snapshot
  const snapId = 'snapshot_2026-12-02_global_legacy_3226';
  const snapPath = path.join(__dirname, '..', 'backups', 'snapshots', `${snapId}.json`);
  fs.mkdirSync(path.dirname(snapPath), { recursive: true });
  fs.writeFileSync(snapPath, JSON.stringify(docs, null, 2));
  await adminDb.collection('_systemBackups').doc(snapId).set({
    snapshotId: snapId,
    timestamp: new Date().toISOString(),
    reason: `Rule Q backup before repairing ${docs.length} legacy defective questions`,
    count: docs.length,
    snapshotFile: snapPath,
  });
  console.log(`Saved Rule Q snapshot (${docs.length} docs) to ${snapPath}`);

  const updates = [];
  const remaining = [];
  let fixedFoundEasy = 0;
  let fixedLatex = 0;

  for (const { id, data: q } of docs) {
    const patch = {};
    if (q.vault === 'foundation' && q.difficulty === 'easy') {
      patch.difficulty = 'medium';
      fixedFoundEasy++;
    }
    const latexPatch = fixLatexInObj(q);
    if (Object.keys(latexPatch).length > 0) {
      Object.assign(patch, latexPatch);
      fixedLatex++;
    }

    const updated = { ...q, ...patch };
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = new Date().toISOString();
      updates.push({ id, patch });
    }

    // Re-check remaining defects after Phase A
    const remErrs = [];
    if (updated.vault === 'foundation' && updated.difficulty === 'easy') remErrs.push('foundation_easy');
    const cErr = validateQuestionCurriculum(updated);
    if (cErr && !cErr.valid) remErrs.push('curr:' + (cErr.reason || 'out_of_syllabus'));
    let vErr = validateQuestion(updated) || [];
    if (['OFB', 'ONE', 'SUB', 'SDF', 'SLP', 'SSA', 'SSR', 'SSN', 'SLA', 'SLN'].includes(updated.type)) {
      vErr = vErr.filter(e => !e.includes('Correct answer does not match any items in options list'));
    }
    remErrs.push(...vErr);

    if (remErrs.length > 0) {
      remaining.push({ id, topicCode: updated.topicCode, type: updated.type, vault: updated.vault, difficulty: updated.difficulty, text: updated.text, options: updated.options, correctAnswer: updated.correctAnswer, correctAnswers: updated.correctAnswers, solution: updated.solution, errs: remErrs });
    }
  }

  for (let i = 0; i < updates.length; i += 400) {
    const chunk = updates.slice(i, i + 400);
    const batch = adminDb.batch();
    for (const u of chunk) {
      // @question-gate-allow: legacy Phase A remediation script (pre-v2)
      batch.update(adminDb.collection('questions').doc(u.id), u.patch);
    }
    await batch.commit();
    console.log(`Committed Phase A updates: ${Math.min(i + 400, updates.length)} / ${updates.length}`);
  }

  const remPath = path.join(__dirname, '..', 'scratch', 'legacy_remaining.json');
  fs.writeFileSync(remPath, JSON.stringify(remaining, null, 2));
  console.log(`\nPhase A complete: fixedFoundEasy=${fixedFoundEasy}, fixedLatex=${fixedLatex}, totalUpdated=${updates.length}`);
  console.log(`Remaining defective docs: ${remaining.length} (saved to ${remPath})`);
})();
