// scripts/audit-bank.js
// Single mandatory full-bank audit gate (zero Firestore reads, runs locally on backups/questions_mirror.ndjson).
// Run after ANY question-bank mutation before claiming completion.
// Usage: node scripts/audit-bank.js [--strict]
const fs = require('fs');
const path = require('path');
const { validateCoreAnswerKeyIntegrity, DEFAULT_ASSERTION_REASON_OPTIONS } = require('../src/lib/questionGateCore.js');

const MIRROR = path.resolve(__dirname, '../backups/questions_mirror.ndjson');
if (!fs.existsSync(MIRROR)) {
  console.error('Mirror not found:', MIRROR);
  process.exit(1);
}

const isQuarantined = (d) =>
  d.isQuarantined === true ||
  d.quarantined === true ||
  d.flaggedDefective === true ||
  d.status === 'quarantined' ||
  d.archived === true;

const getText = (o) =>
  o && typeof o === 'object' ? String(o.text ?? o.value ?? o.label ?? '').trim() : String(o ?? '').trim();

const lines = fs.readFileSync(MIRROR, 'utf8').split(/\r?\n/).filter(Boolean);
const strict = process.argv.includes('--strict');

const summary = {
  total: lines.length,
  active: 0,
  quarantined: 0,
  critical: {
    swappedOptionIds: 0,
    oarIsCorrectMismatch: 0,
    missingIsCorrectBool: 0,
    otfNonCanonical: 0,
    omcUnsortedOrDuplicate: 0,
    solExpMismatch: 0,
    legacyOneOfbWith4Opts: 0,
    staleNumericalValue: 0,
    doubleEscapedKatex: 0,
    nonCanonicalOarOpts: 0,
    svgUnescapedAmp: 0,
    cotLeakInSolution: 0,
    pythonOrFstringLeak: 0,
    omcOptionsNot4: 0,
    omcBadKeyFormat: 0,
  },
  advisory: {
    objectOptionsLegacyShape: 0,
    legacyQuestionCodeTypeToken: 0,
    rawDollarDelimiter: 0,
    numericFinalSentenceCheck: 0,
    oscNonLetterKey: 0,
  },
};

for (const l of lines) {
  const r = JSON.parse(l);
  const d = r.data || {};
  if (isQuarantined(d)) {
    summary.quarantined++;
    continue;
  }
  summary.active++;

  const type = String(d.type || '').trim().toUpperCase();
  const opts = Array.isArray(d.options) ? d.options : [];
  const isObj = opts.length > 0 && typeof opts[0] === 'object' && opts[0] !== null;
  const optTexts = opts.map(getText);
  const ca = String(d.correctAnswer ?? '').trim();
  const caUp = ca.toUpperCase();
  const sol = String(d.solution || '');
  const exp = String(d.explanation || '');
  const combined = `${d.text || ''} ${sol}`;

  if (isObj) {
    summary.advisory.objectOptionsLegacyShape++;
    if (opts.length === 4 && (type === 'OSC' || type === 'OAR' || type === 'ONE')) {
      const ids = opts.map((o) => String(o.id || '').toUpperCase()).join(',');
      if (ids !== 'A,B,C,D') summary.critical.swappedOptionIds++;
      const hasBool = opts.some((o) => typeof o.isCorrect === 'boolean');
      const posIdx = ['A', 'B', 'C', 'D'].indexOf(caUp);
      const tIdxs = opts.map((o, i) => (o.isCorrect === true ? i : -1)).filter((i) => i >= 0);
      if (!hasBool && posIdx >= 0) summary.critical.missingIsCorrectBool++;
      if (type === 'OAR' && tIdxs.length === 1 && posIdx >= 0 && tIdxs[0] !== posIdx) {
        summary.critical.oarIsCorrectMismatch++;
      }
    }
  }

  if (type === 'OAR' && opts.length === 4 && !optTexts.every((t, i) => t === DEFAULT_ASSERTION_REASON_OPTIONS[i])) {
    summary.critical.nonCanonicalOarOpts++;
  }
  if (type === 'OTF' && opts.length === 2) {
    const t0 = String(optTexts[0] || '').toLowerCase();
    const t1 = String(optTexts[1] || '').toLowerCase();
    if ((t0 === 'false' && t1 === 'true') || !['A', 'B'].includes(caUp)) {
      summary.critical.otfNonCanonical++;
    }
  }
  if (type === 'OMC') {
    if (opts.length !== 4) summary.critical.omcOptionsNot4++;
    const rawArr = Array.isArray(d.correctAnswers) ? d.correctAnswers : ca.split(',');
    const cleanArr = rawArr.map((x) => String(x || '').trim()).filter(Boolean);
    const uniq = Array.from(new Set(cleanArr));
    const letters = uniq.map((x) => x.toUpperCase()).filter((x) => /^[A-D]$/.test(x));
    if (uniq.length < cleanArr.length) summary.critical.omcUnsortedOrDuplicate++;
    else if (letters.length === uniq.length && uniq.length >= 2 && ca !== [...letters].sort().join(', ')) {
      summary.critical.omcUnsortedOrDuplicate++;
    }
    const caLetters = ca.split(',').map((x) => x.trim()).filter(Boolean);
    const caValid = caLetters.length >= 1 && caLetters.every((x) => /^[A-D]$/.test(x)) && ca === [...new Set(caLetters)].sort().join(', ');
    if (!caValid || (Array.isArray(d.correctAnswers) && d.correctAnswers.some((x) => !/^[A-D]$/.test(String(x || '').trim().toUpperCase())))) {
      summary.critical.omcBadKeyFormat++;
    }
  }
  if (type === 'OSC' && !/^[A-D]$/.test(caUp)) {
    summary.advisory.oscNonLetterKey++;
  }
  if ((type === 'ONE' || type === 'OFB') && opts.length === 4) {
    summary.critical.legacyOneOfbWith4Opts++;
  }
  if (type === 'ONE' && d.numericalValue !== undefined) {
    summary.critical.staleNumericalValue++;
  }
  if (sol.trim() && exp.trim() && sol.trim() !== exp.trim()) {
    summary.critical.solExpMismatch++;
  }
  if (/\\\\(?:frac|sqrt|times|div|pi|theta|angle|triangle|text|mathrm|circ|le|ge|neq|approx)\b/.test(combined)) {
    summary.critical.doubleEscapedKatex++;
  }
  if (/\b(?:wait\s*[—\-:,]|let'?s\s+(?:make\s+option|check\s+all\s+4|recalculate|adjust\s+option|fix\s+option))\b/i.test(sol)) {
    summary.critical.cotLeakInSolution++;
  }
  if (/\{tri\[|\[\(\d+,\s*\d+\),\s*\(\d+,\s*\d+\)\]|\\frac\{\\\(/.test(combined)) {
    summary.critical.pythonOrFstringLeak++;
  }
  const svgs = (String(d.figureSvg || '') + ' ' + String(d.text || '')).match(/<svg[\s\S]*?<\/svg>/gi) || [];
  for (const s of svgs) {
    if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/.test(s)) {
      summary.critical.svgUnescapedAmp++;
      break;
    }
  }

  const gateErrs = validateCoreAnswerKeyIntegrity({ ...d, questionCode: d.questionCode || r.id, id: r.id }, type);
  for (const e of gateErrs) {
    if (e.startsWith('Type mismatch: questionCode encodes')) summary.advisory.legacyQuestionCodeTypeToken++;
    else if (e.startsWith('Raw $ delimiter')) summary.advisory.rawDollarDelimiter++;
    else if (e.startsWith('Solution ends with')) summary.advisory.numericFinalSentenceCheck++;
  }
}

const totalCritical = Object.values(summary.critical).reduce((a, b) => a + b, 0);
console.log(JSON.stringify({ ...summary, totalCritical }, null, 2));
if (totalCritical > 0) {
  console.error(`AUDIT FAILED: ${totalCritical} critical defect(s) detected.`);
  process.exit(1);
}
if (strict && summary.advisory.objectOptionsLegacyShape > 0) {
  console.error(`STRICT AUDIT FAILED: ${summary.advisory.objectOptionsLegacyShape} docs still use legacy object options[].`);
  process.exit(1);
}
console.log('AUDIT PASSED: 0 critical structural/key-sync defects across', summary.active, 'active docs.');
