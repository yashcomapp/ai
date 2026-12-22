// src/lib/canonicalQuestion.js
// Single Canonical Question Normalizer (zero dependencies, CommonJS + TS interop safe).
// Enforces ONE source of truth per question so duplicate fields can NEVER drift apart:
//   - options: plain string[] in exact A, B, C, D positional order (OTF: ["True", "False"]; OAR: DEFAULT_ASSERTION_REASON_OPTIONS)
//   - correctAnswer: canonical "A"|"B"|"C"|"D" (OTF: "A"|"B"; OMC: sorted "A, B, C")
//   - correctAnswers: present ONLY on OMC (sorted letter array), deleted on single-choice types
//   - numericalValue: deleted on non-type-in questions
//   - solution: single canonical solution/explanation text (reconciled with KaTeX preservation)
//   - explanation: deleted after reconciliation into solution

const { DEFAULT_ASSERTION_REASON_OPTIONS, GATE_VERSION } = require('./questionGateCore.js');

const SUBJECTIVE_TYPES = new Set(['SDF', 'SLP', 'SSA', 'SSR', 'SSN', 'SLA', 'SLN']);

function getOptionText(opt) {
  if (opt && typeof opt === 'object') {
    return String(opt.text ?? opt.value ?? opt.label ?? '').trim();
  }
  return String(opt ?? '').trim();
}

function normVisibleForCompare(s) {
  return String(s || '')
    .replace(/\\\\([{}%,; ])/g, '$1')
    .replace(/\\([{}%,; ])/g, '$1')
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasIntactKatex(s) {
  return /\\\{|\\\}|\\%|\\,|\\text\{|\\frac\{/.test(String(s || ''));
}

function unescapeDoubleKatex(s) {
  return String(s || '').replace(
    /\\\\(frac|sqrt|times|div|pi|theta|angle|triangle|text|mathrm|circ|le|ge|neq|approx)\b/g,
    '\\$1'
  );
}

function escapeSvgAmpersands(s) {
  return String(s || '').replace(/<svg[\s\S]*?<\/svg>/gi, (block) =>
    block.replace(/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g, '&amp;')
  );
}

function reconcileSolution(sol, exp) {
  const s = String(sol || '').trim();
  const e = String(exp || '').trim();
  if (!s && !e) return '';
  if (!s) return e;
  if (!e || s === e) return s;
  if (normVisibleForCompare(s) === normVisibleForCompare(e) && hasIntactKatex(e) && !hasIntactKatex(s)) {
    return e;
  }
  return s;
}

/**
 * Returns { doc, deletes } where `doc` is the canonicalized question object
 * and `deletes` lists legacy duplicate fields that should be removed via FieldValue.delete().
 */
function canonicalizeQuestion(raw) {
  const d = { ...raw };
  const deletes = [];
  let type = String(d.type || '').trim().toUpperCase();

  // Reconcile solution & drop redundant explanation
  const reconciledSol = unescapeDoubleKatex(reconcileSolution(d.solution, d.explanation));
  if (reconciledSol) d.solution = reconciledSol;
  if ('explanation' in d) {
    delete d.explanation;
    deletes.push('explanation');
  }

  // Clean stem KaTeX & SVG ampersands
  if (typeof d.text === 'string') {
    d.text = escapeSvgAmpersands(unescapeDoubleKatex(d.text));
  }
  if (typeof d.figureSvg === 'string') {
    d.figureSvg = escapeSvgAmpersands(d.figureSvg);
  }

  // Standardize chapterNumber (int), status, and stamp gateVersion
  if (d.chapterNumber !== undefined && d.chapterNumber !== null && d.chapterNumber !== '') {
    const chNum = parseInt(String(d.chapterNumber), 10);
    if (!Number.isNaN(chNum)) d.chapterNumber = chNum;
  }
  if (!d.status) d.status = 'active';
  d.gateVersion = GATE_VERSION;

  // Standardize quarantine flags
  if (d.isQuarantined === true || d.quarantined === true || d.flaggedDefective === true || d.status === 'quarantined') {
    d.status = 'quarantined';
    d.isQuarantined = true;
    d.flaggedDefective = true;
  }

  if (SUBJECTIVE_TYPES.has(type)) {
    return { doc: d, deletes };
  }

  const rawOpts = Array.isArray(d.options) ? d.options : [];
  const optTexts = rawOpts.map(getOptionText);
  const ca = String(d.correctAnswer ?? '').trim();
  const caUp = ca.toUpperCase();

  // Convert 4-option legacy ONE/OFB to OSC and drop stale numericalValue
  if ((type === 'ONE' || type === 'OFB') && optTexts.length === 4) {
    type = 'OSC';
    d.type = 'OSC';
  }
  if ('numericalValue' in d && type !== 'ONE') {
    delete d.numericalValue;
    deletes.push('numericalValue');
  }

  // Canonicalize options[] to flat string[]
  if (type === 'OAR') {
    d.options = [...DEFAULT_ASSERTION_REASON_OPTIONS];
    if (/^[A-D]$/.test(caUp)) d.correctAnswer = caUp;
    if ('correctAnswers' in d) {
      delete d.correctAnswers;
      deletes.push('correctAnswers');
    }
  } else if (type === 'OTF') {
    const t0 = String(optTexts[0] || '').toLowerCase();
    let truth = null;
    if (caUp === 'TRUE' || caUp === 'T') truth = true;
    else if (caUp === 'FALSE' || caUp === 'F') truth = false;
    else if (caUp === 'A') truth = t0 === 'true';
    else if (caUp === 'B') truth = t0 === 'false';
    d.options = ['True', 'False'];
    if (truth !== null) d.correctAnswer = truth ? 'A' : 'B';
    if ('correctAnswers' in d) {
      delete d.correctAnswers;
      deletes.push('correctAnswers');
    }
  } else if (type === 'OMC') {
    d.options = optTexts;
    const rawList = Array.isArray(d.correctAnswers) && d.correctAnswers.length > 0
      ? d.correctAnswers
      : ca.split(',');
    const letters = Array.from(
      new Set(
        rawList
          .map((x) => {
            const trimmed = String(x || '').trim();
            if (!trimmed) return null;
            const up = trimmed.toUpperCase();
            if (/^[A-D]$/.test(up)) return up;
            const idx = optTexts.findIndex((t) => t.toLowerCase() === trimmed.toLowerCase());
            return idx >= 0 && idx < 4 ? String.fromCharCode(65 + idx) : null;
          })
          .filter(Boolean)
      )
    ).sort();
    if (letters.length >= 2) {
      d.correctAnswer = letters.join(', ');
      d.correctAnswers = letters;
    } else if (letters.length === 1) {
      d.correctAnswer = letters[0];
      d.correctAnswers = letters;
    }
  } else {
    // OSC (single choice)
    d.options = optTexts;
    if (/^[A-D]$/.test(caUp)) {
      d.correctAnswer = caUp;
    } else if (ca) {
      const idx = optTexts.findIndex((t) => t.toLowerCase() === ca.toLowerCase());
      if (idx >= 0) d.correctAnswer = String.fromCharCode(65 + idx);
    }
    if ('correctAnswers' in d) {
      delete d.correctAnswers;
      deletes.push('correctAnswers');
    }
  }

  return { doc: d, deletes };
}

module.exports = {
  canonicalizeQuestion,
  reconcileSolution,
  unescapeDoubleKatex,
  escapeSvgAmpersands,
};
