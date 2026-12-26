// src/lib/questionGateCore.js
// Single Canonical Question Validation Gate (CommonJS + ES interop safe).
// Consumed by:
//   - src/lib/psychometricGuard.ts (Next.js API: Create QB AI, Copy-Paste JSON, Bulk Import, Single Edit)
//   - scripts/populate-topic-questions.js (CLI / Agent direct population)
//   - scripts/audit-bank.js (Full-bank mirror / Firestore quality audit)
//
// Zero external dependencies so every ingestion AND audit path runs the EXACT same rules.

const GATE_VERSION = '2026-12-26.v2';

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

// Exclude valid materials-chemistry comparisons like "protects the cheaper, stronger steel underneath"
const COST_FILLER_RX = /\b(more\s+expensive|less\s+expensive|least\s+expensive|too\s+expensive|construction\s+costs)\b|\bcheaper\b(?!.{0,25}\b(?:steel|iron|metal|alloy|ore|aluminum|aluminium|copper|plastic|material)\b)/i;
const FINANCIAL_STEM_RX = /\b(cost|price|rupee|₹|rs\.?|profit|loss|discount|tax|income|budget|interest|80c|salary|wage|buy|sell|econom|bill|money)\b/i;

// Tightened AI draft / CoT leak blocker:
// - Catches all "Wait:" / "Wait—" / "Wait!" interjections & author "Wait, let's/no/if..."
// - Requires a target object for "let's make/set/change/adjust/fix/pick/modify/replace" so valid teaching prose ("Let's check (A):") passes
const AI_DRAFT_LEAK_RX = /(?:\bwait\s*[:—–\-!]|\bwait,\s*(?:let'?s|let\s+us|no\b|actually\b|from\b|check\b|that'?s?\b|i\b|the\b|if\s+[a-z0-9]|class\s+\d)|\bwait\s+(?:let'?s|let\s+us)\b|\blet'?s\s+(?:recalculate|re-?check|use\s+clean|rewrite)\b|\blet'?s\s+(?:adjust|fix|make|set|change|pick|modify|replace)\s+(?:option|options|choice|choices|assertion|reason|the\s+answer|the\s+question|the\s+second|the\s+first|it\s+to|[a-d]\b|this\b|that\b)|\blet\s+us\s+(?:change|use\s+clean|rewrite|recheck)\b|\b(?:oops|good\s+catch|good\s+thing\s+we\s+checked|my\s+mistake|i\s+made\s+an?\s+error|none\s+of\s+the\s+(?:given\s+)?options|no\s+correct\s+option|typo\s+in\s+(?:the\s+)?question)\b)/i;
const SVG_COMMENT_LEAK_RX = /<!--[\s\S]*?(?:\blet'?s\s+(?:make|put|place|try|use|adjust|change|set)\b|\bwait\s*[:—–\-!])[\s\S]*?-->/i;

// KaTeX, control-char, escape & formatting regexes (unified with audit-bank.js)
const CTRL_CHAR_RX = /[\x00-\x08\x0b\x0c\x0e-\x1f]/;
const TAB_CORRUPT_TEX_RX = /\t(?:imes|ext|heta|riangle|an|au|o\b)/;
const DOUBLE_ESCAPED_TEX_RX = /\\\\(?:[\[\]()]|(?:frac|sqrt|times|text|angle|triangle|circ|pi|le|ge|neq|cdot|ce|alpha|beta|theta|sum|implies|rightarrow|left|right|sin|cos|tan|vec)\b)/;
const LITERAL_NEWLINE_RX = /(?<!\\)\\n(?=[A-Z0-9\s(*•\-\n])/;
const UNCLOSED_TEXT_BRACE_RX = /\\text\{[^}]*\\\)/;
const BROKEN_WRAP_MACRO_RX = /\\\(\\(?:text|frac|sqrt)\\\)\s*\{|\\\(n\\\)\(|\\sqrtThey\b/;
const BARE_CARET_CIRC_RX = /\^\{?circ\}?(?![a-zA-Z])/;
const RAW_OUTSIDE_LATEX_RX = /\\(?:frac|sqrt|times|text|circ|angle|triangle|cdot|div|pm|approx|neq|le|ge|implies|rightarrow|theta|pi|alpha|beta|sum|ce|Omega|Delta|mu|lambda|propto|cap|cup|setminus|dots|land|sim|in|notin|subset|subseteq|emptyset)\b|\\\{\{?|\\\}\}?/;
const DANGLING_BS_OUTSIDE_RX = /(?<!\\)\\(?:,|\s)|(?<!\\)\\[A-Za-z0-9_^{}.,+\-= ]{1,25}\\(?!\s*$)/;
const CORRUPTED_FRAC_RX = /\\frac\s*[^\{\d\s]/;
const OPT_NOSPACE_RX = /\bOption([A-D])\b/;
const SOL_OPT_NUM_RX = /\bOption\s+([1-4])\s+is\s+correct\b/i;
const OMC_FIRST_THREE_RX = /\bfirst\s+three\b/i;
const OMC_FIRST_TWO_RX = /\bfirst\s+two\b/i;

// Python / template / placeholder leaks
const PYTHON_TEMPLATE_LEAK_RX = /\{[a-zA-Z_][a-zA-Z0-9_]*\[\d+\]\}|\[\s*\(\s*-?\d+\s*,\s*-?\d+\s*\)(?:\s*,\s*\(\s*-?\d+\s*,\s*-?\d+\s*\))*\s*\]|exponents of prime factors are\s*\[|\b(?:TODO|TBD|FIXME|Lorem\s+ipsum|NaN)\b|\[insert\b|\[cite:/i;

// Prose / math sign hygiene
const DUP_WORD_RX = /\b([a-z]{3,15})\s+\1\b/gi;
const VALID_DUP_WORDS = new Set(['that', 'had', 'very', 'can', 'will', 'not', 'one', 'two', 'second', 'hba', 'bye']);
const UGLY_DOUBLE_SIGN_RX = /(?:\+\s*-\s*\d|-\s*-\s*\d|(?<!<)--\d)/;

const BOILERPLATE_STEM_RX = /\(variant\s+\d+\)|\*\*\s*(?:concept|derivation|explanation|answer|solution)\s*:\s*\*\*/i;
const BOILERPLATE_SOLUTION_STEP_RX = /\*\*\s*Step\s*\d+[^*\n]{0,120}\*\*|(?:^|[\n\r])\s*Step\s*\d+\s*[:.)]\s*/im;
const DANGLING_REF_PATTERNS = [
  { rx: /\b(?:in|from|using|of|for)\s+the\s+(?:problem|question|example|circuit|scenario|situation|case|calculation|exercise|experiment)\s+above\b/i, reason: 'references "the problem/question above"' },
  { rx: /\b(?:in|from|using|of|for|refer(?:ring)?\s+to)\s+the\s+(?:previous|preceding|earlier|prior|last)\s+(?:question|problem|example|part|item|step|exercise|circuit|experiment)\b/i, reason: 'references "the previous/preceding question"' },
  { rx: /\b(?:from|using|based\s+on)\s+the\s+(?:above|previous|preceding)\s+(?:answer|result|value|data|information|solution|equation|formula|setup)\b/i, reason: 'depends on a previous/above result' },
  { rx: /\b(?:in|for|using)\s+the\s+same\s+(?:circuit|problem|question|example|setup|experiment|scenario|battery|pentagon|hexagon|triangle|polygon|quadrilateral)\b/i, reason: 'depends on "the same <object/problem>" from another question' },
  { rx: /\b(?:in|from|refer\s+to|using)\s+(?:question\s+\d+|Q\.\s*\d+)\b/i, reason: 'references another question by number' },
];
const SUBJECTIVE_TYPES = new Set(['SDF', 'SLP', 'SSA', 'SSR', 'SSN', 'SLA', 'SLN']);

function stripSvg(s) {
  return String(s || '').replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ');
}

function getOptionText(opt) {
  if (typeof opt === 'object' && opt !== null) {
    return String(opt.text ?? opt.value ?? opt.label ?? '').trim();
  }
  return String(opt ?? '').trim();
}

function stripOptionPrefix(s) {
  return String(s || '').replace(/^\s*(?:\([A-Da-d]\)|[A-Da-d][.):])\s*/, '').trim();
}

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

function getVisibleOptionText(s) {
  return stripSvg(s)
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
  return stripSvg(s)
    .toLowerCase()
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\,/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses standalone integers, decimals (including comma-grouped), LaTeX \frac{a}{b},
 * plain a/b fractions, and numbers with standard SI/geometry units (including cm^2, m^3, deg, %, ₹).
 * Returns a finite JS Number (or null if non-numeric / compound expression).
 */
function parsePureNumeric(s) {
  let cleaned = stripSvg(s)
    .replace(/\\\(|\\\)|\\\[|\\\]|\$/g, '')
    .replace(/\\(?:text|mathrm|mathbf|textbf|textit)\s*\{[^}]*\}(?:\^\{?[23]\}?)?/g, '')
    .replace(/\^\{\\circ\}|\^\\circ|\\circ|°|\\%|%|₹|Rs\.?/gi, '')
    .replace(/\b(?:cm|mm|km|kg|gm|g|mg|ml|mL|L|m|s|sec|min|hr|hrs|hours|days|years|deg|degrees|units?|sq\.?\s*units?|cu\.?\s*units?|N|J|W|V|A|Hz|Pa|kWh|Ohms?|Ω|m\/s|km\/h|cm\^?2|m\^?2|cm\^?3|m\^?3|cm²|m²|cm³|m³)\b(?:\^\{?[23]\}?)?/gi, '')
    .replace(/\\Omega|\\,|\\;|\\approx|≈/g, '')
    .replace(/^\s*[a-zA-Z]\s*=\s*/, '')
    .trim()
    .replace(/\.$/, '')
    .trim();

  // Strip thousands commas (both Western 1,000 and Indian 1,20,000)
  cleaned = cleaned.replace(/(?<=\d),(?=\d{2,3}\b)/g, '');

  if (/^[+-]?\d+(?:\.\d+)?$/.test(cleaned)) {
    const v = Number(cleaned);
    return Number.isFinite(v) ? v : null;
  }

  const mFrac = cleaned.match(/^([+-]?)\s*\\frac\s*\{\s*([+-]?\d+)\s*\}\s*\{\s*([+-]?\d+)\s*\}$/);
  if (mFrac) {
    const den = Number(mFrac[3]);
    if (den !== 0) {
      const val = Number(mFrac[2]) / den;
      return mFrac[1] === '-' ? -val : val;
    }
  }

  const mSlash = cleaned.match(/^([+-]?\d+)\s*\/\s*(\d+)$/);
  if (mSlash) {
    const den = Number(mSlash[2]);
    if (den !== 0) return Number(mSlash[1]) / den;
  }

  return null;
}

function numsEqual(a, b, relTol = 1e-5) {
  if (a === null || b === null) return false;
  const na = Number(a);
  const nb = Number(b);
  if (!Number.isFinite(na) || !Number.isFinite(nb)) return false;
  if (na === nb) return true;
  const scale = Math.max(Math.abs(na), Math.abs(nb));
  if (scale === 0) return true;
  const absTol = scale < 1 ? relTol * scale : 1e-5;
  return Math.abs(na - nb) <= absTol;
}

function getNumericOptionUnitSig(s) {
  const s2 = stripSvg(s).replace(/\\\(|\\\)|\\\[|\\\]/g, '');
  const tokens = [];
  const rx = /\\text\{([^}]*)\}|\b(cm\^?[23]|m\^?[23]|cm²|m²|cm³|m³|cm|mm|km|kg|gm|g|mg|ml|mL|L|m|s|sec|min|hr|hrs|N|J|W|V|A|Hz|Pa|kWh|dynes?|newtons?|seconds?|minutes?|hours?|days?|years?|meters?|metres?)\b/gi;
  let m;
  while ((m = rx.exec(s2)) !== null) {
    const tok = (m[1] || m[2] || '').trim().toLowerCase();
    if (tok) tokens.push(tok);
  }
  const varMatch = s2.trim().match(/^([a-zA-Z])\s*=/);
  const varPrefix = varMatch ? `var:${varMatch[1].toLowerCase()}` : '';
  return `${varPrefix}|${Array.from(new Set(tokens)).sort().join(',')}`;
}

function extractAssertionAndReasonText(text) {
  const m = String(text || '').match(/assertion\s*\(a\)\s*:\s*([\s\S]*?)\s*reason\s*\(r\)\s*:\s*([\s\S]*)/i);
  if (!m) return { assertion: '', reason: '' };
  return { assertion: m[1].trim(), reason: m[2].trim() };
}

/**
 * Stack-based KaTeX validator + LaTeX escaping & hygiene verifier.
 * Strips <svg> blocks first so SVG text/attributes never false-trigger math rules.
 */
function checkBalancedKatex(str, label, errors) {
  const clean = stripSvg(str);
  if (!clean) return;

  if (CTRL_CHAR_RX.test(clean) || TAB_CORRUPT_TEX_RX.test(clean)) {
    errors.push(`Control character or tab-corrupted LaTeX (e.g. \\times -> <TAB>imes) in ${label}.`);
  }
  if (DOUBLE_ESCAPED_TEX_RX.test(clean)) {
    errors.push(`Double-escaped LaTeX command or delimiter in ${label}.`);
  }
  if (LITERAL_NEWLINE_RX.test(clean)) {
    errors.push(`Literal \\n escape sequence found in ${label}.`);
  }
  if (/(?<!\\)\$/.test(clean)) {
    errors.push(`Raw $ delimiter found in ${label}. Use \\( ... \\) for inline math.`);
  }
  if (CORRUPTED_FRAC_RX.test(clean)) {
    errors.push(`Corrupted \\frac syntax detected in ${label}.`);
  }
  if (UNCLOSED_TEXT_BRACE_RX.test(clean)) {
    errors.push(`Unclosed \\text{...\\) brace in ${label}.`);
  }
  if (BROKEN_WRAP_MACRO_RX.test(clean)) {
    errors.push(`Corrupted wrapped LaTeX macro or \\sqrtThey in ${label}.`);
  }
  if (BARE_CARET_CIRC_RX.test(clean)) {
    errors.push(`Bare ^circ (missing backslash) in ${label}.`);
  }

  // Stack walk for \(...\) and \[...\] (catches misordering like \) ... \( AND nesting)
  const stack = [];
  let unbalanced = false;
  let nested = false;
  const tokRx = /\\\(|\\\)|\\\[|\\\]/g;
  let m;
  while ((m = tokRx.exec(clean)) !== null) {
    const t = m[0];
    if (t === '\\(' || t === '\\[') {
      if (stack.length > 0) nested = true;
      stack.push(t);
    } else {
      const expected = t === '\\)' ? '\\(' : '\\[';
      if (stack.length === 0 || stack[stack.length - 1] !== expected) {
        unbalanced = true;
      } else {
        stack.pop();
      }
    }
  }
  if (stack.length > 0) unbalanced = true;

  if (unbalanced) {
    errors.push(`Unbalanced or misordered KaTeX delimiters in ${label}.`);
  }
  if (nested) {
    errors.push(`Nested KaTeX delimiters detected in ${label}.`);
  }

  // Inside math spans
  if (!unbalanced) {
    const spanRx = /\\\(([\s\S]*?)\\\)|\\\[([\s\S]*?)\\\]/g;
    while ((m = spanRx.exec(clean)) !== null) {
      const span = m[1] !== undefined ? m[1] : (m[2] || '');
      if (/(?<!\\)%/.test(span)) {
        errors.push(`Unescaped % inside KaTeX span in ${label} (use \\%).`);
        break;
      }
      const openSet = (span.match(/\\\{/g) || []).length;
      const closeSet = (span.match(/\\\}/g) || []).length;
      if (openSet !== closeSet) {
        errors.push(`Mismatched \\{ and \\} set braces inside KaTeX span in ${label}.`);
        break;
      }
      if (/\\sqrt\d{2,}/.test(span)) {
        errors.push(`\\sqrt missing braces around multi-digit radicand in ${label}.`);
        break;
      }
      if (/\\text\{[^}]*$/.test(span)) {
        errors.push(`Unclosed \\text{ brace inside KaTeX span in ${label}.`);
        break;
      }
    }

    // Outside math spans
    const outsideMath = clean.replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]/g, ' ');
    if (RAW_OUTSIDE_LATEX_RX.test(outsideMath)) {
      errors.push(`Raw LaTeX command or set/logic brace outside math delimiters in ${label}.`);
    }
    if (DANGLING_BS_OUTSIDE_RX.test(outsideMath)) {
      errors.push(`Dangling or single-backslash math delimiter outside KaTeX in ${label}.`);
    }
  }
}

/**
 * Zero-dependency SVG XML & media-honesty validator.
 * Checks unclosed <svg>, raw unescaped '&' entities, leaked SVG comments,
 * requiresFigure honesty, and optional label-overlap clearance.
 */
function checkSvgIntegrity(q, textStr, errors, opts = {}) {
  const combinedSvgSrc = `${textStr} ${String(q.figureSvg || '')}`;
  const openCount = (combinedSvgSrc.match(/<svg\b/gi) || []).length;
  const closeCount = (combinedSvgSrc.match(/<\/svg\s*>/gi) || []).length;
  const hasSvg = openCount > 0;

  if (openCount !== closeCount) {
    errors.push(`Unclosed <svg> tag mismatch (open=${openCount}, close=${closeCount}).`);
  }

  const svgs = combinedSvgSrc.match(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi) || [];
  for (const blk of svgs) {
    if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-f]+;)/i.test(blk)) {
      errors.push('SVG contains raw unescaped "&" entity (invalid XML; use &amp;).');
      break;
    }
    if (SVG_COMMENT_LEAK_RX.test(blk)) {
      errors.push('SVG contains leaked author/AI draft comment (<!-- ... -->). Strip comments.');
      break;
    }
    if (opts.checkSvgOverlap) {
      const pts = [];
      const textTagRx = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
      let m;
      while ((m = textTagRx.exec(blk)) !== null) {
        const mx = m[1].match(/\bx\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
        const my = m[1].match(/\by\s*=\s*['"](-?\d+(?:\.\d+)?)['"]/i);
        if (mx && my) pts.push([Number(mx[1]), Number(my[1])]);
      }
      let overlap = false;
      for (let i = 0; i < pts.length && !overlap; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < 16) {
            overlap = true;
            break;
          }
        }
      }
      if (overlap) {
        errors.push('SVG <text> label overlap detected (< 16px center clearance).');
        break;
      }
    }
  }

  const hasAnyMedia = Boolean(
    hasSvg ||
    q.imageUrl ||
    q.figureSvg ||
    /<img\b|<table\b/i.test(textStr) ||
    /\|---/.test(textStr)
  );
  if (q.requiresFigure === true && !hasAnyMedia) {
    errors.push('requiresFigure is true, but question has no SVG, imageUrl, figureSvg, or table.');
  }
}

/**
 * OAR Solution-vs-Key truth-table verifier & "Both A and R are False" blocker.
 */
function checkOarSolutionParity(sol, keyLetter, errors) {
  if (!sol || !keyLetter) return;
  const low = stripSvg(sol).toLowerCase();

  const bothFalse = /both\s+(?:assertion\s*(?:\(a\))?\s+and\s+reason\s*(?:\(r\))?|\(a\)\s+and\s+\(r\)|a\s+and\s+r|statements?)\s+are\s+\*{0,2}(?:false|incorrect)\b/.test(low);
  const bothTrue = /both\s+(?:assertion\s*(?:\(a\))?\s+and\s+reason\s*(?:\(r\))?|\(a\)\s+and\s+\(r\)|a\s+and\s+r|statements?)\s+are\s+\*{0,2}(?:true|correct)\b/.test(low);

  let aT = /(?:assertion\s*(?:\(a\)|a)?|\(a\))\s*(?:is|:|\*\*:?\*\*)\s*\*{0,2}(?:true|correct)\b/.test(low);
  const aF = /(?:assertion\s*(?:\(a\)|a)?|\(a\))\s*(?:is|:|\*\*:?\*\*)\s*\*{0,2}(?:false|incorrect|wrong)\b/.test(low);
  let rT = /(?:reason\s*(?:\(r\)|r)?|\(r\))\s*(?:is|:|\*\*:?\*\*)\s*\*{0,2}(?:true|correct)\b/.test(low);
  const rF = /(?:reason\s*(?:\(r\)|r)?|\(r\))\s*(?:is|:|\*\*:?\*\*)\s*\*{0,2}(?:false|incorrect|wrong)\b/.test(low);

  if (bothFalse && !bothTrue) {
    errors.push('OAR solution states both Assertion (A) and Reason (R) are false — no canonical option A–D represents Both False.');
    return;
  }
  if (bothTrue) {
    aT = true;
    rT = true;
  }
  if ((aT && aF) || (rT && rF)) return;

  if (aF && rF) {
    errors.push('OAR solution states both Assertion (A) and Reason (R) are false — no canonical option A–D represents Both False.');
  } else if (aT && rF && keyLetter !== 'C') {
    errors.push(`OAR solution states Assertion is true and Reason is false (expects C), contradicting correctAnswer "${keyLetter}".`);
  } else if (aF && rT && keyLetter !== 'D') {
    errors.push(`OAR solution states Assertion is false and Reason is true (expects D), contradicting correctAnswer "${keyLetter}".`);
  } else if (aT && rT) {
    const notExp = /(?:does\s+not|doesn't|do\s+not|not\s+(?:the|a)\s+(?:correct|right|valid)|fails\s+to)\s+explain|not\s+(?:the|a)\s+correct\s+explanation|independent\s+(?:fact|statement)|unrelated\s+(?:fact|statement|concept)/.test(low);
    const yesExp = /(?:is\s+(?:the|a)\s+(?:correct|right|valid|direct)\s+explanation|correctly\s+explains|directly\s+explains|accurately\s+explains|properly\s+explains|(?:r|\(r\)|reason)\s+explains\s+(?:a|\(a\)|assertion))/.test(low);
    if (notExp && !yesExp && keyLetter !== 'B') {
      errors.push(`OAR solution states both are true and R does NOT explain A (expects B), contradicting correctAnswer "${keyLetter}".`);
    } else if (yesExp && !notExp && keyLetter !== 'A') {
      errors.push(`OAR solution states both are true and R explains A (expects A), contradicting correctAnswer "${keyLetter}".`);
    }
  }
}

/**
 * OTF Solution-vs-Key verdict verifier (avoids chemistry "True solutions...").
 */
function checkOtfSolutionParity(sol, keyUpper, errors) {
  if (!sol) return;
  const low = stripSvg(sol).trim().toLowerCase();
  if (!low || low.startsWith('true solution')) return;

  const keyedBool = (keyUpper === 'TRUE' || keyUpper === 'T' || keyUpper === 'A') ? 'TRUE' : 'FALSE';
  const votes = new Set();

  const mStart = low.match(/^\*{0,2}(true|false)\b(?!\s+solution)/);
  if (mStart) votes.add(mStart[1].toUpperCase());

  const mEnd = low.match(/(?:verdict|answer|statement|assertion|claim|conclusion)\s*(?:is|:|\*\*:\*\*|\*\*\s+is)\s*\*{0,2}(true|false)\b/);
  if (mEnd) votes.add(mEnd[1].toUpperCase());

  const mFinal = low.match(/\b(?:therefore|hence|thus|so),?\s*(?:the\s+(?:given\s+)?(?:statement|assertion|claim)\s+is\s+|it\s+is\s+)?\*{0,2}(true|false)\b(?!\s+solution)/);
  if (mFinal) votes.add(mFinal[1].toUpperCase());

  if (votes.size === 1) {
    const inferred = Array.from(votes)[0];
    if (inferred !== keyedBool) {
      errors.push(`OTF solution concludes "${inferred}", which contradicts correctAnswer "${keyUpper}" (${keyedBool}).`);
    }
  }
}

/**
 * Checks whether a 3-step solution repeats the exact same text across Step 1, Step 2, and Step 3.
 */
function hasTripleRepeatedSteps(sol) {
  const clean = stripSvg(sol);
  const m = clean.match(/\*\*Step\s*1[^*]*\*\*\s*([\s\S]+?)\n+\*\*Step\s*2[^*]*\*\*\s*([\s\S]+?)\n+\*\*Step\s*3[^*]*\*\*\s*([\s\S]+)/i);
  if (!m) return false;
  const s1 = m[1].trim();
  const s2 = m[2].trim();
  const s3 = m[3].trim();
  return s1.length > 5 && s1 === s2 && s2 === s3;
}

/**
 * Strict SSOT Answer-Key, Solution, KaTeX, SVG & Canonical OAR/OTF Validator.
 *
 * Supported opts:
 *   - minSolutionLength?: number
 *   - allowLegacyCodeMismatch?: boolean (default false; pass true in audit-bank.js for migrated legacy OFB/ONE->OSC IDs)
 *   - strictSingleChoiceSchema?: boolean (default false; if true, rejects ANY non-empty correctAnswers[] on single-choice)
 *   - checkSvgOverlap?: boolean (default false; if true, flags <16px SVG text label proximity)
 */
function validateCoreAnswerKeyIntegrity(q, cType, opts = {}) {
  const errors = [];
  const isSubjective = SUBJECTIVE_TYPES.has(cType);
  if (isSubjective) return errors;

  const textStr = String(q.text || '').trim();
  const sol = String(q.solution || q.explanation || '').trim();
  const stemNoSvg = stripSvg(textStr);
  const solNoSvg = stripSvg(sol);

  // 1. Stem, Solution & SVG global checks (run BEFORE any OTF/OFB early returns)
  if (!textStr) {
    errors.push('Question stem (text) is empty.');
  }
  if (textStr && AI_DRAFT_LEAK_RX.test(stemNoSvg)) {
    errors.push('AI draft-leak wording detected in question stem. Rewrite cleanly.');
  }
  if (textStr && PYTHON_TEMPLATE_LEAK_RX.test(stemNoSvg)) {
    errors.push('Python/template placeholder leak detected in question stem.');
  }
  if (textStr && BOILERPLATE_STEM_RX.test(stemNoSvg)) {
    errors.push('Boilerplate heading or "(Variant N)" suffix detected in question stem.');
  }
  if (textStr && UGLY_DOUBLE_SIGN_RX.test(stemNoSvg)) {
    errors.push('Ugly double math sign (e.g. "+ -5" or "--5") detected in question stem.');
  }
  if (textStr) {
    let mDup;
    DUP_WORD_RX.lastIndex = 0;
    while ((mDup = DUP_WORD_RX.exec(stemNoSvg)) !== null) {
      if (!VALID_DUP_WORDS.has(mDup[1].toLowerCase())) {
        errors.push(`Duplicate consecutive word ("${mDup[0]}") detected in question stem.`);
        break;
      }
    }
    for (const { rx, reason } of DANGLING_REF_PATTERNS) {
      if (rx.test(stemNoSvg)) {
        errors.push(`Dangling cross-question reference detected (${reason}). Every question must be 100% self-contained.`);
        break;
      }
    }
    checkBalancedKatex(textStr, 'stem', errors);
    checkSvgIntegrity(q, textStr, errors, opts);
  }

  if (sol) {
    if (AI_DRAFT_LEAK_RX.test(solNoSvg)) {
      errors.push('AI draft-leak wording detected in solution (e.g. "Wait:", "let\'s make option", "oops"). Rewrite a clean final solution.');
    }
    if (PYTHON_TEMPLATE_LEAK_RX.test(solNoSvg)) {
      errors.push('Python/template placeholder leak detected in solution.');
    }
    if (BOILERPLATE_STEM_RX.test(solNoSvg)) {
      errors.push('Boilerplate heading detected in solution.');
    }
    if (BOILERPLATE_SOLUTION_STEP_RX.test(solNoSvg)) {
      errors.push('Boilerplate "Step 1 / Step 2 / Step 3" heading detected in solution.');
    }
    if (OPT_NOSPACE_RX.test(solNoSvg)) {
      errors.push('Missing space in "OptionX" inside solution (use "Option A–D").');
    }
    if (sol.endsWith(',') || /\n\n\d+\.\s*$/.test(sol)) {
      errors.push('Truncated solution detected (ends with comma or bare step number).');
    }
    if (hasTripleRepeatedSteps(sol)) {
      errors.push('Triple-repeated boilerplate detected across Step 1, Step 2, and Step 3 of solution.');
    }
    checkBalancedKatex(sol, 'solution', errors);
  }

  if (opts.minSolutionLength && sol.length < opts.minSolutionLength) {
    errors.push(`Solution too short (${sol.length} chars; minimum ${opts.minSolutionLength} required for competitive quality).`);
  }

  // 2. Global Schema & Type-Token checks (run for ALL objective types including OTF & OFB)
  const qCodeStr = String(q.questionCode || q.id || '').trim();
  const qCodeTypeMatch = qCodeStr.match(/-([A-Z]{3})-\d+$/);
  if (
    !opts.allowLegacyCodeMismatch &&
    qCodeTypeMatch &&
    ['OMC', 'OAR', 'OTF', 'OFB', 'ONE'].includes(qCodeTypeMatch[1]) &&
    qCodeTypeMatch[1] !== cType
  ) {
    errors.push(`Type mismatch: questionCode encodes "${qCodeTypeMatch[1]}" but question type is "${cType}".`);
  }

  if (cType !== 'OMC' && /\b(select all that apply|choose all that apply|mark all that apply|tick all that apply|more than one option|multiple correct)\b/i.test(stemNoSvg)) {
    errors.push(`Multi-select wording detected in stem, but question type is "${cType}" instead of "OMC".`);
  }

  const rawOptions = Array.isArray(q.options) ? q.options : [];
  const optTexts = rawOptions.map((o) => stripOptionPrefix(getOptionText(o)));
  const normOpts = optTexts.map(normalizeCompareText);

  optTexts.forEach((t, i) => {
    const label = `Option ${String.fromCharCode(65 + i)}`;
    if (t) {
      const cleanT = stripSvg(t);
      checkBalancedKatex(t, label, errors);
      if (AI_DRAFT_LEAK_RX.test(cleanT)) {
        errors.push(`AI draft-leak wording detected in ${label}.`);
      }
      if (PYTHON_TEMPLATE_LEAK_RX.test(cleanT)) {
        errors.push(`Python/template placeholder leak detected in ${label}.`);
      }
      if (UGLY_DOUBLE_SIGN_RX.test(cleanT)) {
        errors.push(`Ugly double math sign detected in ${label}.`);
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

  // Single-choice correctAnswers[] hygiene
  if (cType !== 'OMC' && hasPluralKey) {
    const uniqPlural = Array.from(new Set(q.correctAnswers.map((x) => String(x || '').trim()).filter(Boolean)));
    if (uniqPlural.length >= 2) {
      errors.push(`Single-choice ${cType} question has multiple entries in correctAnswers[]: ${JSON.stringify(q.correctAnswers)}.`);
    } else if (opts.strictSingleChoiceSchema && uniqPlural.length > 0) {
      errors.push(`Single-choice ${cType} question must not populate correctAnswers[] (use correctAnswer only).`);
    }
  }

  // 3. OTF validation (canonical ['True', 'False'], valid key, solution parity)
  if (cType === 'OTF') {
    if (!['TRUE', 'FALSE', 'T', 'F', 'A', 'B'].includes(keyUpper)) {
      errors.push(`Invalid OTF answer key "${keyStr}". Must be TRUE, FALSE, A, or B.`);
    } else {
      checkOtfSolutionParity(sol, keyUpper, errors);
    }
    if (rawOptions.length > 0) {
      const lowerOpts = optTexts.map((t) => t.toLowerCase());
      if (lowerOpts.length !== 2 || lowerOpts[0] !== 'true' || lowerOpts[1] !== 'false') {
        errors.push(`OTF options must be canonical ["True", "False"] (found ${JSON.stringify(optTexts)}).`);
      }
    }
    if (hasPluralKey && q.correctAnswers.some((x) => !['A', 'B'].includes(String(x || '').trim()))) {
      errors.push(`OTF correctAnswers[] contains non-letter values: ${JSON.stringify(q.correctAnswers)}.`);
    }
    return errors;
  }

  // 4. OFB without options (pure fill-in-the-blank)
  if (cType === 'OFB' && rawOptions.length < 2) {
    return errors;
  }

  // 5. Option-based objective types (OSC, OMC, OAR, ONE, option-based OFB)
  if (cType === 'OAR') {
    const hasFields = Boolean(String(q.assertion || '').trim() && String(q.reason || '').trim());
    const extracted = extractAssertionAndReasonText(stemNoSvg);
    if (!hasFields && !(extracted.assertion && extracted.reason)) {
      errors.push('OAR question must contain both Assertion (A) and Reason (R).');
    }
    if (rawOptions.length !== 4) {
      errors.push(`OAR question must have exactly 4 canonical options (found ${rawOptions.length}).`);
    } else {
      const canonicalNorm = DEFAULT_ASSERTION_REASON_OPTIONS.map(normalizeCompareText);
      const allCanonical = normOpts.every((o, i) => o === canonicalNorm[i]);
      if (!allCanonical) {
        errors.push('OAR options must match canonical DEFAULT_ASSERTION_REASON_OPTIONS verbatim in exact order A-D.');
      }
    }
  }

  if (rawOptions.length < 2) {
    errors.push(`Objective ${cType} question must have at least 2 options (found ${rawOptions.length}).`);
    return errors;
  }

  if (optTexts.some((t) => !t)) {
    errors.push('One or more options have empty text.');
  }

  const placeholderIdx = optTexts.findIndex((t) => /^\s*(?:Option\s+[1-4A-D]\s*$|Option\s*[A-D1-4]\s*[:\-]|Distractor\s*\d|Sample\s+option)/i.test(t));
  if (placeholderIdx >= 0) {
    errors.push(`Placeholder option detected at Option ${String.fromCharCode(65 + placeholderIdx)}: "${optTexts[placeholderIdx]}". Replace with a real distractor.`);
  }

  const scratchIdx = optTexts.findIndex(hasOptionScratchpadLeak);
  if (scratchIdx >= 0) {
    errors.push(`Scratchpad draft leak (=> inside parenthetical) in Option ${String.fromCharCode(65 + scratchIdx)}.`);
  }

  if (normOpts.every(Boolean) && new Set(normOpts).size < normOpts.length) {
    errors.push('Duplicate option texts detected. Every option must be distinct.');
  }

  // Pure-numeric disguised-duplicate check (e.g. "0.5" vs "\frac{1}{2}", "5 sq units" vs "5.0 sq units")
  // Skips OMC (multi-select questions intentionally include multiple equivalent representations).
  const parsedOptNums = optTexts.map(parsePureNumeric);
  if (
    cType !== 'OMC' &&
    rawOptions.length >= 2 &&
    parsedOptNums.every((n) => n !== null) &&
    !/\b(standard\s+form|simplest|equivalent|lowest\s+terms|si\s+convention|notation)\b/i.test(stemNoSvg)
  ) {
    const unitSigs = optTexts.map(getNumericOptionUnitSig);
    let foundEquiv = false;
    for (let i = 0; i < parsedOptNums.length && !foundEquiv; i++) {
      for (let j = i + 1; j < parsedOptNums.length; j++) {
        if (unitSigs[i] === unitSigs[j] && numsEqual(parsedOptNums[i], parsedOptNums[j])) {
          errors.push(`Mathematically equivalent duplicate options detected: Option ${String.fromCharCode(65 + i)} ("${optTexts[i]}") and Option ${String.fromCharCode(65 + j)} ("${optTexts[j]}").`);
          foundEquiv = true;
          break;
        }
      }
    }
  }

  // 6. OMC multi-select validation
  if (cType === 'OMC') {
    const parts = hasPluralKey
      ? q.correctAnswers.map((x) => String(x || '').trim()).filter(Boolean)
      : keyStr.split(',').map((x) => x.trim()).filter(Boolean);
    const letterSet = new Set(parts.map((x) => x.toUpperCase()));
    if (letterSet.size < 2 || !Array.from(letterSet).every((l) => /^[A-E]$/.test(l) && (l.charCodeAt(0) - 65) < rawOptions.length)) {
      errors.push(`OMC (multi-select) question must have at least 2 distinct valid answer letters (found "${parts.join(', ')}").`);
    }
    if (sol && OMC_FIRST_THREE_RX.test(solNoSvg) && !(letterSet.size === 3 && letterSet.has('A') && letterSet.has('B') && letterSet.has('C'))) {
      errors.push(`OMC solution says "first three" but correctAnswer set is ${Array.from(letterSet).sort().join(', ')}.`);
    }
    if (sol && OMC_FIRST_TWO_RX.test(solNoSvg) && !(letterSet.size === 2 && letterSet.has('A') && letterSet.has('B'))) {
      errors.push(`OMC solution says "first two" but correctAnswer set is ${Array.from(letterSet).sort().join(', ')}.`);
    }
    return errors;
  }

  // 7. Single-choice answer letter resolution (OSC, OAR, ONE, option-OFB)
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
      const numIdx = nKey !== null ? parsedOptNums.findIndex((v) => numsEqual(v, nKey)) : -1;
      if (numIdx >= 0) {
        keyLetter = String.fromCharCode(65 + numIdx);
      }
    }
    if (!keyLetter) {
      errors.push(`Unmapped answer key "${keyStr}": does not resolve to any option A–${String.fromCharCode(64 + rawOptions.length)}.`);
    }
  }

  // Stale single-element correctAnswers[0] conflict check
  if (keyLetter && hasPluralKey && q.correctAnswers.length === 1) {
    const c0 = String(q.correctAnswers[0] || '').trim();
    const expectedText = optTexts[keyLetter.charCodeAt(0) - 65];
    if (c0 && c0.toUpperCase() !== keyLetter && normalizeCompareText(c0) !== normalizeCompareText(expectedText)) {
      errors.push(`Stale correctAnswers[0] ("${c0}") conflicts with correctAnswer "${keyLetter}".`);
    }
  }

  // Verify options[].isCorrect parity if object flags are present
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

  // OAR truth-table solution parity
  if (cType === 'OAR' && keyLetter && sol) {
    checkOarSolutionParity(sol, keyLetter, errors);
  }

  // Explicit Option-letter conclusion check in solution
  if (keyLetter && sol) {
    const optNumMatch = solNoSvg.match(SOL_OPT_NUM_RX);
    if (optNumMatch) {
      const numLetter = String.fromCharCode(64 + Number(optNumMatch[1]));
      if (numLetter !== keyLetter) {
        errors.push(`Solution says "Option ${optNumMatch[1]} is correct" (${numLetter}), which contradicts correctAnswer "${keyLetter}".`);
      }
    }
    const optConclusionRx = /(?:correct\s+(?:answer|option|choice)\s+is|corresponding\s+to|this\s+aligns\s+with|matches|matching|which\s+is|yields|(?:hence|therefore|thus),?\s*)\s*(?:\*\*)?\s*[Oo]ption\s*\(?([A-D])\)?(?:\*\*)?(?:\s+is\s+(?:the\s+)?(?:correct|right|true)|\s*[.,):]|\s*$)/gi;
    let lastLetter = null;
    let m;
    while ((m = optConclusionRx.exec(solNoSvg)) !== null) {
      lastLetter = m[1].toUpperCase();
    }
    if (lastLetter && lastLetter !== keyLetter) {
      errors.push(`Solution concludes "Option ${lastLetter}", which contradicts correctAnswer "${keyLetter}".`);
    }
  }

  // Unique numeric final-result check for OSC, ONE, and OFB (handles decimals, fractions, cm^2/cm^3, strips distractor side-notes)
  if (keyLetter && sol && rawOptions.length >= 2 && (cType === 'ONE' || cType === 'OSC' || cType === 'OFB')) {
    if (parsedOptNums.every((n) => n !== null)) {
      const lines = solNoSvg.split(/\n+/).map((ln) => ln.trim()).filter(Boolean);
      let tail = lines[lines.length - 1] || '';
      if (/^(?:option\s*[A-D]\s+is\s+correct|hence,?\s*option\s*[A-D])/i.test(tail) && lines.length >= 2) {
        tail = lines[lines.length - 2];
      }
      // Strip trailing distractor analysis & parenthetical side-notes like "(and y = 6)", "whereas...", "Forgetting -2ab gives 20"
      tail = tail
        .split(/\b(?:whereas|while\s+option|not\s+option|distractor|common\s+error|mistake|forgetting|option\s+[A-D]\s+is\s+the)\b/i)[0]
        .replace(/\(\s*(?:and\s+[a-z]\s*=|length\s+is|width\s+is|breadth\s+is|note\s*:|since\s+)[^)]*\)/gi, '')
        .replace(/\b(?:hence,?\s*)?option\s*[A-D1-4]\s+is\s+correct\.?\s*$/i, '')
        .trim();

      const sents = tail.split(/(?<=[.!?;])\s+(?=[A-Z*\\])/).map((s) => s.trim()).filter(Boolean);
      let lastSentence = sents[sents.length - 1] || tail;
      if (/\b(?:holds\s+only\s+for|shows\s+why)\b/i.test(lastSentence) && sents.length >= 2) {
        lastSentence = sents[sents.length - 2];
      }

      const eqRx = /(?:=|\\approx|≈|\\simeq)\s*₹?\s*(?:\\\()?\s*([+-]?\s*\\frac\s*\{[+-]?\d+\}\s*\{[+-]?\d+\}|[+-]?\d{1,3}(?:,\d{2,3})*(?:\.\d+)?(?:\/\d+)?|[+-]?\d+(?:\.\d+)?(?:\/\d+)?)(?!\s*(?:\\times|\*|x|\^|\+|\-|\\cdot|\d))/gi;
      const eqMatches = Array.from(lastSentence.matchAll(eqRx));
      if (eqMatches.length > 0) {
        const lastEq = eqMatches[eqMatches.length - 1];
        const tailAfterEq = lastSentence.slice(lastEq.index + lastEq[0].length);
        // Skip if immediately followed by \sqrt, \pi, or a variable (e.g. "= 12\sqrt{3}" or "= 36\pi")
        if (!/^\s*(?:\\sqrt|\\pi|\\times|[xyabn]\b|\(|\\cdot)/.test(tailAfterEq)) {
          const valNum = parsePureNumeric(lastEq[1]);
          if (valNum !== null) {
            const hits = parsedOptNums
              .map((n, i) => (numsEqual(n, valNum, 0.005) ? String.fromCharCode(65 + i) : null))
              .filter(Boolean);
            const keyNum = parsedOptNums[keyLetter.charCodeAt(0) - 65];
            const lastSentenceNums = Array.from(
              lastSentence.replace(/(?<=\d),(?=\d{2,3}\b)/g, '').matchAll(/[+-]?\s*\\frac\s*\{[+-]?\d+\}\s*\{[+-]?\d+\}|[+-]?\d+(?:\.\d+)?(?:\/\d+)?/g)
            ).map((m) => parsePureNumeric(m[0]));
            const lastSentenceHasKey = keyNum !== null && lastSentenceNums.some((n) => numsEqual(n, keyNum, 0.005));
            if (hits.length === 1 && hits[0] !== keyLetter && !lastSentenceHasKey && !/\d/.test(tailAfterEq.replace(/\^\{?[23]\}?|cm²|m²|cm³|m³/gi, ''))) {
              errors.push(`Solution concludes "${lastEq[1].trim()}" (Option ${hits[0]}), which contradicts correctAnswer "${keyLetter}" (${optTexts[keyLetter.charCodeAt(0) - 65]}).`);
            }
          }
        }
      }
    }
  }

  return errors;
}

/**
 * Core psychometric gate: option-length bias, odd-one-out, SVG visible answer leak,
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

  // 2. Figure / SVG visible-answer leakage check
  // Uses getVisibleOptionText so LaTeX-wrapped answers are checked, strips <tspan>,
  // and ignores values already stated verbatim as givens in the stem (e.g., 45° triangle / equal-height sides) or Venn diagrams.
  const textStr = String(q.text || '');
  const stemVisibleLower = getVisibleOptionText(textStr).toLowerCase();
  const svgStr = String(q.figureSvg || '') + (textStr.match(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi) || []).join(' ');
  if (svgStr.trim() && !/\bvenn\s+diagram\b/i.test(stemVisibleLower)) {
    const svgTextNodes = [];
    const re = /<text\b[^>]*>([\s\S]*?)<\/text>/gi;
    let m;
    while ((m = re.exec(svgStr)) !== null) {
      const nodeText = m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (nodeText) svgTextNodes.push(nodeText);
    }
    let ansText = '';
    if (/^[A-D]$/.test(ca) && options.length === 4) {
      ansText = getVisibleOptionText(options[ca.charCodeAt(0) - 65]).toLowerCase();
    } else {
      ansText = getVisibleOptionText(q.correctAnswer || '').toLowerCase();
    }

    const ansAlreadyGivenInStem = ansText.length > 0 && stemVisibleLower.includes(ansText);
    if (
      ansText.length >= 4 &&
      !ansAlreadyGivenInStem &&
      svgTextNodes.some((t) => t === ansText || (ansText.length >= 6 && t.includes(ansText)))
    ) {
      hasFigureLeak = true;
      errors.push(`Figure SVG answer leakage: Diagram <text> label contains the correct answer ("${ansText}"). Replace leaked figure labels with '?' or unknown markers.`);
    }
  }

  // 3. Non-academic / boilerplate / cost-filler option guard
  if (cType !== 'OAR' && cType !== 'OTF' && options.length > 0) {
    const isFinancialQuestion = FINANCIAL_STEM_RX.test(stripSvg(textStr));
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

  // 4. Strict answer-key, solution, KaTeX, SVG & canonical OAR/OTF integrity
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
 * Batch-level OAR answer-key skew guard (<= 50% on any single letter A–D when >= 4 OARs per topic).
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
    if (total < 4) continue;
    for (const letter of ['A', 'B', 'C', 'D']) {
      if (dist[letter] / total > 0.5) {
        errors.push(`OAR answer-key skew in ${tc}: ${dist[letter]}/${total} (${Math.round((dist[letter] / total) * 100)}%) OAR questions have answer '${letter}'. At most 50% of OAR questions in a batch may share the same key.`);
        break;
      }
    }
  }
  return errors;
}

/**
 * Batch-level OSC answer-key skew guard (<= maxShare on any single letter A–D when >= minCount OSCs per topic).
 */
function validateCoreBatchOscBalance(questions, getType, maxShare = 0.55, minCount = 10) {
  const errors = [];
  const byTopic = {};
  for (const q of questions) {
    const cType = getType(q);
    if (cType !== 'OSC') continue;
    const tc = String(q.topicCode || 'UNKNOWN');
    const ca = String(q.correctAnswer || '').trim().toUpperCase();
    if (!byTopic[tc]) byTopic[tc] = { A: 0, B: 0, C: 0, D: 0 };
    if (byTopic[tc][ca] !== undefined) byTopic[tc][ca]++;
  }
  for (const [tc, dist] of Object.entries(byTopic)) {
    const total = dist.A + dist.B + dist.C + dist.D;
    if (total < minCount) continue;
    for (const letter of ['A', 'B', 'C', 'D']) {
      if (dist[letter] / total > maxShare) {
        errors.push(`OSC answer-key skew in ${tc}: ${dist[letter]}/${total} (${Math.round((dist[letter] / total) * 100)}%) OSC questions have answer '${letter}' (max allowed: ${Math.round(maxShare * 100)}%).`);
        break;
      }
    }
  }
  return errors;
}

const PRESERVE_UPPER = new Set(['AND', 'OR', 'NOT', 'ALL', 'ANY', 'FOR', 'IF', 'IS', 'ARE', 'TRUE', 'FALSE', 'IN', 'ON', 'AT', 'TO', 'OF', 'BY', 'THE', 'WHO', 'WHY', 'HOW']);

function getLoopTemplateSkeleton(q) {
  const raw = String(q.text || '');
  if (!raw) return '';
  return raw
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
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

/**
 * Computes a deterministic SHA-256 hash over a question's student-facing content
 * (text, options, correctAnswer/correctAnswers, solution).
 * Any post-review edit invalidates the hash and forces re-checking.
 */
function computeHandCheckHash(q) {
  const crypto = require('crypto');
  const norm = (s) => String(s || '').replace(/\r\n/g, '\n').replace(/\s+/g, ' ').trim();
  const opts = Array.isArray(q.options) ? q.options.map((o) => norm(getOptionText(o))) : [];
  const ca = q.correctAnswer === null || q.correctAnswer === undefined
    ? ''
    : (Array.isArray(q.correctAnswer) ? q.correctAnswer.map(norm).join(',') : norm(q.correctAnswer));
  const cas = Array.isArray(q.correctAnswers) ? q.correctAnswers.map(norm).sort().join(',') : '';
  const payload = JSON.stringify({
    text: norm(q.text || ''),
    options: opts,
    correctAnswer: ca,
    correctAnswers: cas,
    solution: norm(q.solution || q.explanation || ''),
  });
  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

const AUTO_REVIEWER_RX = /^(?:auto|bot|script|ai|system|gemini|gpt|claude|llm|batch|migration)$/i;

/**
 * Validates the mandatory human hand-check stamp on a question.
 * If requireStamp is false, only validates the hash when a stamp is already present.
 */
function validateHandCheckStamp(q, { requireStamp = true } = {}) {
  const errors = [];
  const status = String(q.reviewStatus || '').trim().toLowerCase();
  const by = String(q.handCheckedBy || '').trim();
  const at = String(q.handCheckedAt || '').trim();
  const hash = String(q.handCheckHash || '').trim();
  const hasAnyStamp = Boolean(status || by || at || hash);

  if (!requireStamp && !hasAnyStamp) return errors;

  if (requireStamp && status !== 'approved') {
    errors.push(`Hand-check gate: reviewStatus must be "approved" (found "${q.reviewStatus || 'missing'}"). New/edited questions must stay "draft" until manually reviewed.`);
  }
  if ((requireStamp || by) && (!by || by.length < 2 || AUTO_REVIEWER_RX.test(by))) {
    errors.push(`Hand-check gate: valid human handCheckedBy is required (found "${by || 'missing'}").`);
  }
  if ((requireStamp || at) && (!at || Number.isNaN(Date.parse(at)))) {
    errors.push(`Hand-check gate: valid ISO handCheckedAt timestamp is required (found "${at || 'missing'}").`);
  }
  if (requireStamp || hash) {
    const expected = computeHandCheckHash(q);
    if (!hash) {
      errors.push('Hand-check gate: missing handCheckHash (SHA-256 of text, options, answer, solution).');
    } else if (hash !== expected) {
      errors.push('Hand-check gate: handCheckHash mismatch — question content was modified after its last hand check. Re-review and re-stamp.');
    }
  }
  return errors;
}

// Preflight rules distilled from the 56,199-question manual audit.
const PREFLIGHT_BOILERPLATE_SOL_RX = /(?:According to the Class\s+\d+[^:]{0,60}curriculum:|\*\*Part\s+\d+:[^*]+\*\*|This demonstrates how Earth's interconnected systems maintain conditions favorable for life\.|Hence,\s*the first option is correct\.|Therefore,\s*the correct answer is\s+[^.]{1,80}\.\s*$)/i;
const PREFLIGHT_POSITIONAL_SOL_RX = /\((?:Option\s+[A-D])\)\.?$|\b(?:first|second|third|fourth)\s+(?:option|statement)\b/i;
const PREFLIGHT_DRAFT_ARTIFACT_RX = /\bChoice\s+\d+:\s*|\bWrong\s*:\s*|\(Standard\s+\d+\)\s*$|;\s*this choice\s*\.|\(\s*\)/i;
const PREFLIGHT_KATEX_DEFECT_RX = /\\text\{[^}]*\\mu[^}]*\}|\\ce\{(?:kg|g|m|cm|mm|km|s|N|J|W|V|A|Hz|Pa)\b|\(\\\[[\s\S]*?\\\]\)/;

/**
 * Preflight quality check catching systemic defects before human review.
 */
function evaluatePreflightQuality(q) {
  const errors = [];
  const text = stripSvg(String(q.text || '')).trim();
  const sol = stripSvg(String(q.solution || q.explanation || '')).trim();
  const opts = Array.isArray(q.options) ? q.options.map((o) => stripSvg(getOptionText(o))) : [];

  if (PREFLIGHT_BOILERPLATE_SOL_RX.test(sol)) {
    errors.push('Preflight: boilerplate template prose detected in solution.');
  }
  if (PREFLIGHT_POSITIONAL_SOL_RX.test(sol)) {
    errors.push('Preflight: fragile positional/option-letter reference detected in solution (breaks on option shuffle).');
  }
  if (PREFLIGHT_DRAFT_ARTIFACT_RX.test(text) || PREFLIGHT_DRAFT_ARTIFACT_RX.test(sol) || opts.some((o) => PREFLIGHT_DRAFT_ARTIFACT_RX.test(o))) {
    errors.push('Preflight: author/draft artifact detected (e.g. "Choice N:", "Wrong:", "(Standard N)", empty "()", or "; this choice.").');
  }
  if (PREFLIGHT_KATEX_DEFECT_RX.test(text) || PREFLIGHT_KATEX_DEFECT_RX.test(sol) || opts.some((o) => PREFLIGHT_KATEX_DEFECT_RX.test(o))) {
    errors.push('Preflight: KaTeX defect detected (\\mu inside \\text{}, \\ce{} on physical unit, or inline \\[...\\] in prose).');
  }
  return errors;
}

module.exports = {
  GATE_VERSION,
  DEFAULT_ASSERTION_REASON_OPTIONS,
  extractAssertionAndReasonText,
  checkBalancedKatex,
  checkSvgIntegrity,
  checkOarSolutionParity,
  checkOtfSolutionParity,
  hasOptionScratchpadLeak,
  normalizeCompareText,
  parsePureNumeric,
  getLoopTemplateSkeleton,
  evaluateCorePsychometrics,
  validateCoreAnswerKeyIntegrity,
  validateCoreBatchOarBalance,
  validateCoreBatchOscBalance,
  validateCoreBatchLoopTemplates,
  computeHandCheckHash,
  validateHandCheckStamp,
  evaluatePreflightQuality,
};
