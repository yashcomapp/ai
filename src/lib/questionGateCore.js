// src/lib/questionGateCore.js
// Single Canonical Question Validation Gate (CommonJS + ES interop safe).
// Consumed by BOTH:
//   - src/lib/psychometricGuard.ts (Next.js API: Create QB AI, Copy-Paste JSON, Bulk Import, Single Edit)
//   - scripts/populate-topic-questions.js (CLI / Agent direct population)
//
// Zero external dependencies so every ingestion path passes through the EXACT same rules.

const GATE_VERSION = '2026-12-22.v2';

const DEFAULT_ASSERTION_REASON_OPTIONS = [
  'Both Assertion (A) and Reason (R) are true, and Reason (R) is the correct explanation of Assertion (A).',
  'Both Assertion (A) and Reason (R) are true, but Reason (R) is NOT the correct explanation of Assertion (A).',
  'Assertion (A) is true, but Reason (R) is false.',
  'Assertion (A) is false, but Reason (R) is true.',
];

const BOILERPLATE_OPTION_PATTERNS = [
  { rx: /\bCentral\s+(?:biological|scientific)\s+element\s+in\s+Chapter\b/i, reason: 'chapter boilerplate' },
  { rx: /^\s*(?:Supports|Associated with)\s*:/i, reason: 'template prefix ("Supports:" / "Associated with:")' },
  { rx: /\bdead metal\b/i, reason: 'non-academic filler ("dead metal")' },
  { rx: /\brandom guess\b/i, reason: 'non-academic filler ("random guess")' },
  { rx: /\bgrowth-irrelevant\b/i, reason: 'non-standard filler ("growth-irrelevant")' },
  { rx: /\bcoaching franchise\b/i, reason: 'non-academic filler ("coaching franchise")' },
  { rx: /\bforeign-currency\b/i, reason: 'non-academic filler ("foreign-currency")' },
];

const COST_FILLER_RX = /\b(cheaper|more expensive|less expensive|least expensive|too expensive|construction costs)\b/i;
const FINANCIAL_STEM_RX = /\b(cost|price|rupee|₹|rs\.?|profit|loss|discount|tax|income|budget|interest|80c|salary|wage|buy|sell)\b/i;
const AI_DRAFT_LEAK_RX = /\b(?:wait\s*[,:\-—–]+\s*(?:let'?s|let\s+us|no|actually|from|check|that|i\b|the\b|\d)|wait\s+(?:let'?s|let\s+us)\b|let'?s\s+(?:recalculate|check|re-?check|adjust|fix|make|set|change|use\s+clean|rewrite|pick|modify|replace)\s*(?:option|options|assertion|reason|the\s+answer|the\s+question|a|b|c|d|this|it|that)?|let\s+us\s+(?:change|use\s+clean|rewrite|recheck)|oops|good\s+catch|my\s+mistake|i\s+made\s+an?\s+error)\b/i;

const UNCLOSED_TEXT_BRACE_RX = /\\text\{[^}]*\\\)/;
const BROKEN_WRAP_MACRO_RX = /\\\(\\(?:text|frac|sqrt)\\\)\s*\{|\\\(n\\\)\(|\\sqrtThey\b/;
const BARE_CARET_CIRC_RX = /\^\{?circ\}?(?![a-zA-Z])/;
const RAW_SET_LOGIC_RX = /\\\{\{?|\\\}\}?|\\(?:dots|cap|cup|setminus|land|sim)\b/;
const OPT_NOSPACE_RX = /\bOption([A-D])\b/;
const SOL_OPT_NUM_RX = /\bOption\s+([1-4])\s+is\s+correct\b/i;
const OMC_FIRST_THREE_RX = /\bfirst\s+three\b/i;
const OMC_FIRST_TWO_RX = /\bfirst\s+two\b/i;

function hasOptionScratchpadLeak(opt) {
  const s = String(opt || '').trim();
  if (!s.endsWith(')') || !/(?<!<)=>/.test(s)) return false;
  let depth = 0;
  let openIdx = -1;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] === ')') depth++;
    else if (s[i] === '(') {
      depth--;
      if (depth === 0) {
        openIdx = i;
        break;
      }
    }
  }
  return openIdx > 0 && s[openIdx - 1] !== '\\' && /(?<!<)=>/.test(s.slice(openIdx + 1, -1));
}
const CORRUPTED_FRAC_RX = /\\frac\s*[^\{\d\s]/;
const BOILERPLATE_STEM_RX = /\(variant\s+\d+\)|\*\*\s*(?:concept|derivation|explanation|answer|solution)\s*:\s*\*\*/i;
const DANGLING_REF_PATTERNS = [
  { rx: /\b(?:in|from|using|of|for)\s+the\s+(?:problem|question|example|circuit|scenario|situation|case|calculation|exercise|experiment)\s+above\b/i, reason: 'references "the problem/question above"' },
  { rx: /\b(?:in|from|using|of|for|refer(?:ring)?\s+to)\s+the\s+(?:previous|preceding|earlier|prior|last)\s+(?:question|problem|example|part|item|step|exercise|circuit|experiment)\b/i, reason: 'references "the previous/preceding question"' },
  { rx: /\b(?:from|using|based\s+on)\s+the\s+(?:above|previous|preceding)\s+(?:answer|result|value|data|information|solution|equation|formula|setup)\b/i, reason: 'depends on a previous/above result' },
  { rx: /\b(?:in|for|using)\s+the\s+same\s+(?:circuit|problem|question|example|setup|experiment|scenario|battery|pentagon|hexagon|triangle|polygon|quadrilateral)\b/i, reason: 'depends on "the same <object/problem>" from another question' },
  { rx: /\b(?:in|from|refer\s+to|using)\s+(?:question\s+\d+|Q\.\s*\d+)\b/i, reason: 'references another question by number' },
];
const SUBJECTIVE_TYPES = new Set(['SDF', 'SLP', 'SSA', 'SSR', 'SSN', 'SLA', 'SLN']);

function getOptionText(opt) {
  if (typeof opt === 'object' && opt !== null) {
    return String(opt.text ?? opt.value ?? opt.label ?? '').trim();
  }
  return String(opt ?? '').trim();
}

function stripOptionPrefix(s) {
  return String(s || '').replace(/^\s*(?:\([A-Da-d]\)|[A-Da-d][.):])\s*/, '').trim();
}

function getVisibleOptionText(s) {
  return String(s || '')
    .replace(/\\(?:text|mathrm|mathbf|textbf|textit)\s*\{([^}]*)\}/g, '$1')
    .replace(/\\frac\s*\{([^}]*)\}\s*\{([^}]*)\}/g, '$1/$2')
    .replace(/\\sqrt\s*\{([^}]*)\}/g, '√$1')
    .replace(/\\(?:left|right|displaystyle|quad|qquad)\b/g, '')
    .replace(/\\times\b/g, '×')
    .replace(/\\div\b/g, '÷')
    .replace(/\\pm\b/g, '±')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\triangle\b/g, '△')
    .replace(/\\angle\b/g, '∠')
    .replace(/\^?\\circ\b/g, '°')
    .replace(/\\(?:le|leq)\b/g, '≤')
    .replace(/\\(?:ge|geq)\b/g, '≥')
    .replace(/\\neq\b/g, '≠')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/[{}\\^_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNumericOrMathOption(s) {
  const vis = getVisibleOptionText(s);
  if (/^[-+]?\d+(?:\.\d+)?(?:\s*[a-zA-Z%°/²³^]+)?$/.test(vis)) return true;
  const longWords = vis.match(/[a-zA-Z]{4,}/g) || [];
  return longWords.length <= 1 && /[\d√π°/=<>±×÷:]/.test(vis);
}

function normalizeCompareText(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\,/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePureNumeric(s) {
  const cleaned = String(s || '')
    .replace(/,/g, '')
    .replace(/\\(?:text|mathrm|mathbf|textbf|textit)\s*\{[^}]*\}/g, '')
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/\^\{\\circ\}|\^\\circ|\\circ|°/g, '')
    .replace(/\\%/g, '%')
    .replace(/\\approx|≈/g, '')
    .trim();
  const m = cleaned.match(/^\s*(-?\d+(?:\.\d+)?)\s*(?:[a-zA-Z°%²³/\s\\{}^]*)?$/);
  return m ? m[1] : null;
}

function numsEqual(a, b) {
  if (a === null || b === null) return false;
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isFinite(na) || !Number.isFinite(nb)) return false;
  return Math.abs(na - nb) <= 1e-5;
}

function extractAssertionAndReasonText(text) {
  const m = String(text || '').match(/assertion\s*\(a\)\s*:\s*([\s\S]*?)\s*reason\s*\(r\)\s*:\s*([\s\S]*)/i);
  if (!m) return { assertion: '', reason: '' };
  return { assertion: m[1].trim(), reason: m[2].trim() };
}

function checkBalancedKatex(str, label, errors) {
  const s = String(str || '');
  const openInline = (s.match(/\\\(/g) || []).length;
  const closeInline = (s.match(/\\\)/g) || []).length;
  if (openInline !== closeInline) {
    errors.push(`Unbalanced inline KaTeX \\( \\) delimiters in ${label}.`);
  }
  const openDisp = (s.match(/\\\[/g) || []).length;
  const closeDisp = (s.match(/\\\]/g) || []).length;
  if (openDisp !== closeDisp) {
    errors.push(`Unbalanced display KaTeX \\[ \\] delimiters in ${label}.`);
  }
  const unescapedDollar = (s.match(/(?<!\\)\$/g) || []).length;
  if (unescapedDollar > 0) {
    errors.push(`Raw $ delimiter found in ${label}. Use \\( ... \\) for inline math.`);
  }
}

/**
 * Strict SSOT Answer-Key, Solution, KaTeX & Canonical OAR Validator.
 */
function validateCoreAnswerKeyIntegrity(q, cType, opts = {}) {
  const errors = [];
  const isSubjective = SUBJECTIVE_TYPES.has(cType);
  if (isSubjective) return errors;

  const textStr = String(q.text || '').trim();
  const sol = String(q.solution || q.explanation || '').trim();

  if (textStr && AI_DRAFT_LEAK_RX.test(textStr)) {
    errors.push('AI draft-leak wording detected in question stem. Rewrite cleanly.');
  }
  if (textStr && CORRUPTED_FRAC_RX.test(textStr)) {
    errors.push('Corrupted \\frac syntax detected in question stem.');
  }
  if (textStr && BOILERPLATE_STEM_RX.test(textStr)) {
    errors.push('Boilerplate heading or "(Variant N)" suffix detected in question stem.');
  }
  if (textStr) {
    for (const { rx, reason } of DANGLING_REF_PATTERNS) {
      if (rx.test(textStr)) {
        errors.push(`Dangling cross-question reference detected (${reason}). Every question must be 100% self-contained.`);
        break;
      }
    }
  }
  if (textStr) checkBalancedKatex(textStr, 'stem', errors);

  if (sol && AI_DRAFT_LEAK_RX.test(sol)) {
    errors.push('AI draft-leak wording detected in solution (e.g. "let\'s make option", "wait, let\'s recalculate", "oops"). Rewrite a clean final solution.');
  }
  if (sol && BOILERPLATE_STEM_RX.test(sol)) {
    errors.push('Boilerplate heading detected in solution.');
  }
  if (sol) checkBalancedKatex(sol, 'solution', errors);

  if (opts.minSolutionLength && sol.length < opts.minSolutionLength) {
    errors.push(`Solution too short (${sol.length} chars; minimum ${opts.minSolutionLength} required for competitive quality).`);
  }

  const rawOptions = Array.isArray(q.options) ? q.options : [];
  const optTexts = rawOptions.map((o) => stripOptionPrefix(getOptionText(o)));
  const normOpts = optTexts.map(normalizeCompareText);

  optTexts.forEach((t, i) => {
    if (t) {
      checkBalancedKatex(t, `option ${String.fromCharCode(65 + i)}`, errors);
      if (AI_DRAFT_LEAK_RX.test(t)) {
        errors.push(`AI draft-leak wording detected in option ${String.fromCharCode(65 + i)}.`);
      }
      if (CORRUPTED_FRAC_RX.test(t)) {
        errors.push(`Corrupted \\frac syntax detected in option ${String.fromCharCode(65 + i)}.`);
      }
    }
  });

  const rawKey = q.correctAnswer ?? q.answer ?? null;
  const keyStr = rawKey === null || rawKey === undefined
    ? ''
    : (Array.isArray(rawKey) ? rawKey.join(',') : String(rawKey).trim());
  const keyUpper = keyStr.toUpperCase();
  const hasPluralKey = Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0;

  if (!keyStr && !hasPluralKey) {
    errors.push('Missing answer key: neither correctAnswer nor correctAnswers is populated.');
    return errors;
  }

  if (cType === 'OAR') {
    const hasFields = Boolean(String(q.assertion || '').trim() && String(q.reason || '').trim());
    const extracted = extractAssertionAndReasonText(textStr);
    if (!hasFields && !(extracted.assertion && extracted.reason)) {
      errors.push('OAR question must contain both Assertion (A) and Reason (R).');
    }
    if (rawOptions.length === 4) {
      const canonicalNorm = DEFAULT_ASSERTION_REASON_OPTIONS.map(normalizeCompareText);
      const allCanonical = normOpts.every((o, i) => o === canonicalNorm[i]);
      if (!allCanonical) {
        errors.push('OAR options must match canonical DEFAULT_ASSERTION_REASON_OPTIONS verbatim in exact order A-D.');
      }
    }
  }

  if (cType === 'OTF') {
    if (!['TRUE', 'FALSE', 'T', 'F', 'A', 'B'].includes(keyUpper)) {
      errors.push(`Invalid OTF answer key "${keyStr}". Must be TRUE, FALSE, A, or B.`);
    }
    return errors;
  }

  if (cType === 'OFB' && rawOptions.length < 2) {
    return errors;
  }

  if (rawOptions.length < 2) {
    errors.push(`Objective ${cType} question must have at least 2 options (found ${rawOptions.length}).`);
    return errors;
  }

  if (optTexts.some((t) => !t)) {
    errors.push('One or more options have empty text.');
  }

  // Literal placeholder options ("Option 1", "Option 2", "Option A", etc.)
  const placeholderIdx = optTexts.findIndex((t) => /^\s*Option\s+[1-4A-D]\s*$/i.test(t));
  if (placeholderIdx >= 0) {
    errors.push(`Placeholder option detected at Option ${String.fromCharCode(65 + placeholderIdx)}: "${optTexts[placeholderIdx]}". Replace with a real distractor.`);
  }

  // Trailing balanced (...) scratchpad containing => inside options (ignores chemistry <=>)
  const scratchIdx = optTexts.findIndex(hasOptionScratchpadLeak);
  if (scratchIdx >= 0) {
    errors.push(`Scratchpad draft leak (=> inside parenthetical) in Option ${String.fromCharCode(65 + scratchIdx)}.`);
  }

  // Strict KaTeX/prose checks synced with scripts/audit-bank.js
  for (const [label, val] of [['stem', textStr], ['solution', sol], ...optTexts.map((t, i) => [`Option ${String.fromCharCode(65 + i)}`, t])]) {
    const cleanVal = String(val || '').replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
    if (UNCLOSED_TEXT_BRACE_RX.test(cleanVal)) {
      errors.push(`Unclosed \\text{...\\) brace in ${label}.`);
    }
    if (BROKEN_WRAP_MACRO_RX.test(cleanVal)) {
      errors.push(`Corrupted wrapped LaTeX macro or \\sqrtThey in ${label}.`);
    }
    if (BARE_CARET_CIRC_RX.test(cleanVal)) {
      errors.push(`Bare ^circ (missing backslash) in ${label}.`);
    }
    const outsideMath = cleanVal.replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g, ' ');
    if (RAW_SET_LOGIC_RX.test(outsideMath)) {
      errors.push(`Raw set/logic LaTeX outside math delimiters in ${label}.`);
    }
  }

  if (sol && OPT_NOSPACE_RX.test(sol)) {
    errors.push('Missing space in "OptionX" inside solution (use "Option A–D").');
  }
  if (sol && (sol.trim().endsWith(',') || /\n\n\d+\.\s*$/.test(sol.trim()))) {
    errors.push('Truncated solution detected (ends with comma or bare step number).');
  }

  // questionCode type-token must agree with stored type
  const qCodeStr = String(q.questionCode || q.id || '').trim();
  const qCodeTypeMatch = qCodeStr.match(/-([A-Z]{3})-\d+$/);
  if (qCodeTypeMatch && ['OMC', 'OAR', 'OTF', 'OFB', 'ONE'].includes(qCodeTypeMatch[1]) && qCodeTypeMatch[1] !== cType) {
    errors.push(`Type mismatch: questionCode encodes "${qCodeTypeMatch[1]}" but question type is "${cType}".`);
  }

  // Multi-select wording cannot be stored as non-OMC
  if (cType !== 'OMC' && /\b(select all that apply|choose all that apply|mark all that apply|tick all that apply|more than one option|multiple correct)\b/i.test(textStr)) {
    errors.push(`Multi-select wording detected in stem, but question type is "${cType}" instead of "OMC".`);
  }

  // Single-choice questions must never store multiple entries in correctAnswers[]
  if (cType !== 'OMC' && hasPluralKey && new Set(q.correctAnswers.map((x) => String(x || '').trim()).filter(Boolean)).size >= 2) {
    errors.push(`Single-choice ${cType} question has multiple entries in correctAnswers[]: ${JSON.stringify(q.correctAnswers)}.`);
  }

  if (normOpts.every(Boolean) && new Set(normOpts).size < normOpts.length) {
    errors.push('Duplicate option texts detected. Every option must be distinct.');
  }

  if (cType === 'OMC') {
    const parts = hasPluralKey
      ? q.correctAnswers.map((x) => String(x || '').trim()).filter(Boolean)
      : keyStr.split(',').map((x) => x.trim()).filter(Boolean);
    const letterSet = new Set(parts.map((x) => x.toUpperCase()));
    if (letterSet.size < 2) {
      errors.push(`OMC (multi-select) question must have at least 2 distinct correct answers (found ${parts.length}).`);
    }
    if (sol && OMC_FIRST_THREE_RX.test(sol) && !(letterSet.size === 3 && letterSet.has('A') && letterSet.has('B') && letterSet.has('C'))) {
      errors.push(`OMC solution says "first three" but correctAnswer set is ${Array.from(letterSet).sort().join(', ')}.`);
    }
    if (sol && OMC_FIRST_TWO_RX.test(sol) && !(letterSet.size === 2 && letterSet.has('A') && letterSet.has('B'))) {
      errors.push(`OMC solution says "first two" but correctAnswer set is ${Array.from(letterSet).sort().join(', ')}.`);
    }
    return errors;
  }

  // Resolve single-choice answer letter (OSC, OAR, ONE)
  let keyLetter = null;
  if (/^[A-E]$/.test(keyUpper)) {
    const idx = keyUpper.charCodeAt(0) - 65;
    if (idx >= rawOptions.length) {
      errors.push(`Answer key "${keyUpper}" is out of bounds for ${rawOptions.length} options.`);
    } else {
      keyLetter = keyUpper;
    }
  } else {
    const nk = normalizeCompareText(keyStr);
    const matchIdx = normOpts.findIndex((x) => x === nk);
    if (matchIdx >= 0) {
      keyLetter = String.fromCharCode(65 + matchIdx);
    } else {
      const nKey = parsePureNumeric(keyStr);
      const numIdx = nKey ? optTexts.findIndex((t) => numsEqual(parsePureNumeric(t), nKey)) : -1;
      if (numIdx >= 0) {
        keyLetter = String.fromCharCode(65 + numIdx);
      }
    }
  }

  // Verify options[].isCorrect parity if flags are present
  const hasFlags = rawOptions.some((o) => o && typeof o === 'object' && typeof o.isCorrect === 'boolean');
  if (hasFlags) {
    const trueIdxs = rawOptions
      .map((o, i) => (o && o.isCorrect === true ? i : -1))
      .filter((i) => i >= 0);
    if (trueIdxs.length === 0) {
      errors.push('options[].isCorrect flags are present, but none is marked true.');
    } else if (trueIdxs.length > 1) {
      errors.push(`Single-choice ${cType} question has ${trueIdxs.length} options marked isCorrect: true.`);
    } else if (keyLetter) {
      const flagLetter = String.fromCharCode(65 + trueIdxs[0]);
      if (flagLetter !== keyLetter) {
        errors.push(`options[].isCorrect marks Option ${flagLetter} as true, but correctAnswer resolves to Option ${keyLetter}.`);
      }
    }
  }

  // Explicit Option-letter conclusion check in solution
  if (keyLetter && sol) {
    const optNumMatch = sol.match(SOL_OPT_NUM_RX);
    if (optNumMatch) {
      const numLetter = String.fromCharCode(64 + Number(optNumMatch[1]));
      if (numLetter !== keyLetter) {
        errors.push(`Solution says "Option ${optNumMatch[1]} is correct" (${numLetter}), which contradicts correctAnswer "${keyLetter}".`);
      }
    }
    const optConclusionRx = /(?:correct\s+(?:answer|option|choice)\s+is|corresponding\s+to|this\s+aligns\s+with|matches|matching|which\s+is|yields)\s*(?:\*\*)?\s*[Oo]ption\s*\(?([A-D])\)?(?:\*\*)?(?:\s*[.,):]|\s*$)/g;
    let lastLetter = null;
    let m;
    while ((m = optConclusionRx.exec(sol)) !== null) {
      lastLetter = m[1].toUpperCase();
    }
    if (lastLetter && lastLetter !== keyLetter) {
      errors.push(`Solution concludes "Option ${lastLetter}", which contradicts correctAnswer "${keyLetter}".`);
    }
  }

  // Unique numeric final-result check for OSC, ONE, and OFB (whenever options[] are present)
  if (keyLetter && sol && rawOptions.length >= 2 && (cType === 'ONE' || cType === 'OSC' || cType === 'OFB')) {
    const optNums = optTexts.map(parsePureNumeric);
    if (optNums.every((n) => n !== null)) {
      const cleanSol = sol
        .replace(/\\(?:text|mathrm|mathbf|textbf|textit)\s*\{[^}]*\}/g, '')
        .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, ' ')
        .replace(/\\approx|≈|\\simeq/g, '=')
        .replace(/\\implies|\\Rightarrow/g, '=>')
        .replace(/\^\{\\circ\}|\^\\circ|\\circ/g, '°')
        .replace(/\\%/g, '%')
        .replace(/,/g, '')
        .replace(/\([^)]*\)\s*\.?\s*$/, '');
      const lastSentence = cleanSol.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean).pop() || '';
      const eqMatches = Array.from(
        lastSentence.matchAll(/=\s*(-?\d+(?:\.\d+)?)\s*(?:cm|m|mm|km|meters|metres|sq\s*cm|sq\s*m|cm\^2|m\^2|cm²|m²|°|deg|degrees|%|kg|g|s|hr|hrs|L|mL|Pa|N|J|W|Ω|V|A|units)?(?:\s*\.|\s*$|\s*\)|\s*,|\s*;)/gi)
      );
      if (eqMatches.length > 0) {
        const val = eqMatches[eqMatches.length - 1][1];
        const hits = optNums
          .map((n, i) => (numsEqual(n, val) ? String.fromCharCode(65 + i) : null))
          .filter(Boolean);
        // Guard against "leaves 177 m" / "which ends in 2" / "giving 900 = 30^2" when the '=' is not the final number
        const tailAfterEq = lastSentence.slice(eqMatches[eqMatches.length - 1].index + eqMatches[eqMatches.length - 1][0].length);
        const keyNum = optNums[keyLetter.charCodeAt(0) - 65];
        const lastSentenceHasKey = keyNum !== null && Array.from(lastSentence.matchAll(/-?\d+(?:\.\d+)?/g)).some((m) => numsEqual(m[0], keyNum));
        if (hits.length === 1 && hits[0] !== keyLetter && !lastSentenceHasKey && !/\d/.test(tailAfterEq)) {
          errors.push(`Solution ends with "${val}" (Option ${hits[0]}), which contradicts correctAnswer "${keyLetter}" (${optTexts[keyLetter.charCodeAt(0) - 65]}).`);
        }
      }
    }
  }

  return errors;
}

/**
 * Core psychometric gate: option-length bias, odd-one-out, SVG answer leak,
 * boilerplate/cost-filler distractors, and strict answer-key/solution integrity.
 */
function evaluateCorePsychometrics(q, cType, opts = {}) {
  const errors = [];
  const rawOptions = Array.isArray(q.options) ? q.options : [];
  const options = rawOptions.map((o) => stripOptionPrefix(getOptionText(o)));
  const ca = String(q.correctAnswer || '').trim().toUpperCase();

  let isLengthBiased = false;
  let isOddOneOut = false;
  let hasFigureLeak = false;
  let hasNonAcademicOption = false;
  let lengthRatio;
  let oarAnswer;

  if (cType === 'OAR' && /^[A-D]$/.test(ca)) {
    oarAnswer = ca;
  }

  // 1. Relative comparative option-length check (OSC / OMC)
  if ((cType === 'OSC' || cType === 'OMC') && options.length >= 3 && !options.every(isNumericOrMathOption)) {
    const lens = options.map((s) => getVisibleOptionText(s).length);
    let maxRatio = 0;
    let outlierIdx = -1;
    let outlierOtherAvg = 0;

    for (let i = 0; i < lens.length; i++) {
      const otherLens = lens.filter((_, j) => j !== i);
      const otherAvg = otherLens.reduce((a, b) => a + b, 0) / otherLens.length;
      if (otherAvg > 0) {
        const ratio = lens[i] / otherAvg;
        if (ratio > maxRatio) maxRatio = ratio;
        if (
          ratio >= 2.5 &&
          lens[i] >= 75 &&
          lens[i] - otherAvg >= 45 &&
          (outlierIdx === -1 || lens[i] > lens[outlierIdx])
        ) {
          outlierIdx = i;
          outlierOtherAvg = otherAvg;
        }
      }
    }

    if (maxRatio > 0) lengthRatio = Number(maxRatio.toFixed(2));
    if (outlierIdx !== -1) {
      isLengthBiased = true;
      errors.push(
        `Option length cheat/imbalance: Option ${String.fromCharCode(65 + outlierIdx)} (${lens[outlierIdx]} chars) is ${(lens[outlierIdx] / outlierOtherAvg).toFixed(2)}x longer than the other options (avg ${outlierOtherAvg.toFixed(1)} chars). Keep all options balanced in relative length (< 2.5x).`
      );
    }
  }

  // 1b. Odd-one-out advisory flag (OSC)
  if (cType === 'OSC' && options.length === 4 && /^[A-D]$/.test(ca)) {
    const cIdx = ca.charCodeAt(0) - 65;
    const wordCounts = options.map((s) => getVisibleOptionText(s).split(/\s+/).filter(Boolean).length);
    const distWords = wordCounts.filter((_, i) => i !== cIdx);
    const cWords = wordCounts[cIdx];
    const maxDistWords = Math.max(...distWords);
    const isNumericOpt = options.map(isNumericOrMathOption);
    const distNums = isNumericOpt.filter((_, i) => i !== cIdx);
    if ((cWords >= 6 && maxDistWords <= 2) || (distNums.every(Boolean) && !isNumericOpt[cIdx]) || (distNums.every((v) => !v) && isNumericOpt[cIdx])) {
      isOddOneOut = true;
    }
  }

  // 2. Figure / SVG label leakage check
  const textStr = String(q.text || '');
  const svgStr = String(q.figureSvg || '') + (textStr.match(/<svg[\s\S]*?<\/svg>/gi) || []).join(' ');
  if (svgStr.trim()) {
    const svgTextNodes = [];
    const re = /<text[^>]*>([^<]+)<\/text>/gi;
    let m;
    while ((m = re.exec(svgStr)) !== null) svgTextNodes.push(m[1].trim().toLowerCase());
    let ansText = '';
    if (/^[A-D]$/.test(ca) && options.length === 4) ansText = options[ca.charCodeAt(0) - 65].toLowerCase();
    else ansText = String(q.correctAnswer || '').trim().toLowerCase();

    if (ansText.length >= 3 && svgTextNodes.some((t) => t === ansText || (ansText.length >= 5 && t.includes(ansText)))) {
      hasFigureLeak = true;
      errors.push(`Figure SVG answer leakage: Diagram <text> label contains the correct answer ("${ansText}"). Replace leaked figure labels with '?' or unknown markers.`);
    }
  }

  // 3. Non-academic / boilerplate / cost-filler option guard
  if (cType !== 'OAR' && cType !== 'OTF' && options.length > 0) {
    const isFinancialQuestion = FINANCIAL_STEM_RX.test(textStr);
    for (let i = 0; i < options.length; i++) {
      const opt = options[i];
      for (const { rx, reason } of BOILERPLATE_OPTION_PATTERNS) {
        if (rx.test(opt)) {
          hasNonAcademicOption = true;
          errors.push(`Non-academic/boilerplate option ${String.fromCharCode(65 + i)} (${reason}): "${opt.slice(0, 70)}". Rewrite as a genuine domain-specific misconception.`);
          break;
        }
      }
      if (!isFinancialQuestion && COST_FILLER_RX.test(opt)) {
        hasNonAcademicOption = true;
        errors.push(`Non-academic cost filler in Option ${String.fromCharCode(65 + i)}: "${opt.slice(0, 70)}". Use a conceptual scientific/mathematical misconception instead of cost/price.`);
      }
    }
  }

  // 4. Strict answer-key, solution, KaTeX & canonical OAR integrity
  const keyIntegrityErrors = validateCoreAnswerKeyIntegrity(q, cType, opts);
  if (keyIntegrityErrors.length > 0) errors.push(...keyIntegrityErrors);

  return {
    passed: errors.length === 0,
    errors,
    isLengthBiased,
    isOddOneOut,
    hasFigureLeak,
    hasNonAcademicOption,
    oarAnswer,
    lengthRatio,
  };
}

/**
 * Batch-level OAR answer-key skew guard (<= 50% 'A' when >= 4 OARs per topic).
 */
function validateCoreBatchOarBalance(questions, getType) {
  const errors = [];
  const byTopic = {};
  for (const q of questions) {
    const cType = getType(q);
    if (cType !== 'OAR') continue;
    const tc = String(q.topicCode || 'UNKNOWN');
    const ca = String(q.correctAnswer || '').trim().toUpperCase();
    if (!byTopic[tc]) byTopic[tc] = { A: 0, B: 0, C: 0, D: 0 };
    if (byTopic[tc][ca] !== undefined) byTopic[tc][ca]++;
  }
  for (const [tc, dist] of Object.entries(byTopic)) {
    const total = dist.A + dist.B + dist.C + dist.D;
    if (total >= 4 && dist.A / total > 0.5) {
      errors.push(`OAR answer-key skew in ${tc}: ${dist.A}/${total} (${Math.round((dist.A / total) * 100)}%) OAR questions have answer 'A'. At most 50% of OAR questions in a batch may be 'A'; balance across B, C, and D.`);
    }
  }
  return errors;
}

const PRESERVE_UPPER = new Set(['AND', 'OR', 'NOT', 'ALL', 'ANY', 'FOR', 'IF', 'IS', 'ARE', 'TRUE', 'FALSE', 'IN', 'ON', 'AT', 'TO', 'OF', 'BY', 'THE', 'WHO', 'WHY', 'HOW']);

function getLoopTemplateSkeleton(q) {
  const raw = String(q.text || '');
  if (!raw) return '';
  return raw
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\\(?:text|mathrm|mathbf|textbf|textit|displaystyle|left|right|quad|qquad|frac|sqrt|times|div|pm|circ|triangle|angle|neq|leq|geq)\b/g, ' ')
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\b/g, '#')
    .replace(/\b([A-Z]{1,4})\b/g, (full, word) => (PRESERVE_UPPER.has(word) ? full : '@'))
    .toLowerCase()
    .replace(/[^a-z0-9#@]+/g, ' ')
    .trim();
}

/**
 * Mechanical loop-template clone blocker.
 * Flags any batch where > maxPerTemplate questions share the same structural stem skeleton
 * after masking numbers (#) and short variable symbols (@).
 */
function validateCoreBatchLoopTemplates(questions, maxPerTemplate = 2) {
  const errors = [];
  const byTopicSkel = new Map();
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const tc = String(q.topicCode || 'UNKNOWN');
    const skel = getLoopTemplateSkeleton(q);
    if (!skel || skel.split(' ').length < 4) continue;
    const key = `${tc}::${skel}`;
    if (!byTopicSkel.has(key)) byTopicSkel.set(key, []);
    byTopicSkel.get(key).push(i);
  }
  for (const [key, idxs] of byTopicSkel.entries()) {
    if (idxs.length > maxPerTemplate) {
      const [tc, skel] = key.split('::');
      errors.push(`Loop-template clone detected in ${tc}: ${idxs.length} questions (indices ${idxs.join(', ')}) share skeleton "${skel.slice(0, 90)}..." (max allowed: ${maxPerTemplate}).`);
    }
  }
  return errors;
}

module.exports = {
  GATE_VERSION,
  DEFAULT_ASSERTION_REASON_OPTIONS,
  extractAssertionAndReasonText,
  checkBalancedKatex,
  hasOptionScratchpadLeak,
  normalizeCompareText,
  getLoopTemplateSkeleton,
  evaluateCorePsychometrics,
  validateCoreAnswerKeyIntegrity,
  validateCoreBatchOarBalance,
  validateCoreBatchLoopTemplates,
};
