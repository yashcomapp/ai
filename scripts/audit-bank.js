// scripts/audit-bank.js
// Single mandatory 7-layer full-bank audit gate (zero Firestore reads, runs on backups/questions_mirror.ndjson).
// Usage: node scripts/audit-bank.js [--strict]
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  GATE_VERSION,
  validateCoreAnswerKeyIntegrity,
  DEFAULT_ASSERTION_REASON_OPTIONS,
} = require('../src/lib/questionGateCore.js');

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

const SVG_BLOCK_RE = /<svg\b[^>]*>[\s\S]*?<\/svg>/gi;
const SVG_OPEN_RE = /<svg\b/gi;
const SVG_CLOSE_RE = /<\/svg\s*>/gi;
const KATEX_INLINE_RE = /\\\([\s\S]*?\\\)/g;
const KATEX_DISPLAY_RE = /\\\[[\s\S]*?\\\]/g;
const CTRL_CHAR_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f]/;
const TAB_TEX_RE = /\t(?:imes|ext|heta|riangle|an|au|o\b)/;
const DOUBLE_ESC_RE = /\\\\[\[\]()]|\\\\(?:frac|sqrt|times|text|angle|triangle|circ|pi|le|ge|neq|cdot|ce|alpha|beta|theta|sum|implies|rightarrow|left|right|sin|cos|tan|vec|mathrm|approx|div)\b/;
const BARE_CIRC_RE = /\^\{?circ\}?(?![a-zA-Z])/;
const SOL_LETTER_ANY_RE = /(?:option|choice)\s+([A-D])\s+(?:is\s+(?:the\s+)?(?:correct|right|true|accurate|best)|accurately|correctly|represents)|(?:hence|therefore|thus|so|correct\s+(?:option|answer|choice)\s+is)\s*[,:]?\s*(?:option|choice)\s+([A-D])\b|\*\*Correct\s+(?:Option|Answer)\s*:?\*\*\s*(?:Option\s+)?([A-D])\b/i;
const OPT_NOSPACE_RE = /\bOption([A-D])\b/;
const BROKEN_MACRO_RE = /\\\(\\(?:text|frac|sqrt)\\\)\s*\{|\\\(n\\\)\(|\\sqrtThey/;
const RAW_SET_LOGIC_RE = /\\\{\{?|\\\}\}?|\\(?:dots|cap|cup|setminus|land|sim)\b/;
const SOL_OPT_NUM_RE = /\bOption\s+([1-4])\s+is\s+correct\b/i;
const UNCLOSED_TEXT_RE = /\\text\{[^{}]*?\\\)/;
const DOLLAR_RE = /(?<!\\)\$[^$\n]{1,120}\$/;
const OUTSIDE_TEX_RE = /\\(?:frac|sqrt|times|text|circ|angle|triangle|cdot|div|pm|approx|neq|le|ge|implies|rightarrow|theta|pi|alpha|beta|sum|ce|Omega|Delta|mu|lambda|propto)\b/;
const LITERAL_BS_N_RE = /(?<!\\)\\n(?=[A-Z0-9\s(*•\-])/;
const PLACEHOLDER_STRICT_RE = /^\s*option\s*[a-d1-4]\s*:/i;
const REAL_PY_LEAK_RE = /\{[a-zA-Z_][a-zA-Z0-9_]*\[\d+\]\}|\[\s*\(\s*-?\d+\s*,\s*-?\d+\s*\)(?:\s*,\s*\(\s*-?\d+\s*,\s*-?\d+\s*\))*\s*\]|exponents of prime factors are\s*\[|\b(?:TODO|TBD|Lorem ipsum|NaN)\b|\[insert|\[cite:|\\frac\{\\\(/i;
const COT_LEAK_RE = /\b(?:wait\s*[—\-:,!]|let'?s\s+(?:make\s+option|check\s+all\s+4|recalculate|adjust\s+option|fix\s+option|verify\s+all\s+4|use\s+clean|recheck)|good\s+catch|let\s+us\s+change)\b/i;
const UGLY_SIGN_RE = /(?:\+\s*-\s*\d|-\s*-\s*\d|--\d)/;
const DUP_WORD_RE = /\b([a-z]{3,15})\s+\1\b/gi;
const VALID_DUP_WORDS = new Set(['that', 'had', 'very', 'can', 'will', 'not', 'one', 'two', 'second', 'hba']);
const BOTCHED_PUNCT_RE = /\?\?|\?:|\bwhy\s*:\s*why\b|\bis\s+is\b|\bthe\s+the\b/i;
const EXT_REF_RE = /\b(?:solve\s+question\s*\d|answer\s+questions?\s+\d+\s*[-–]|table\s+\d+\.\d+|activity\s+\d+\.\d+|fig(?:ure)?\.?\s*\d+\.\d+|exercise\s+\d+\.\d+|page\s+\d+\s+of)\b/i;
const FIRST_THREE_RE = /\bfirst\s+three\b/i;
const FIRST_TWO_RE = /\bfirst\s+two\b/i;
const ASSERTION_RE = /assertion\s*\(\s*a\s*\)\s*:/i;
const REASON_RE = /reason\s*\(\s*r\s*\)\s*:/i;
const ALLCAPS_LEAK_RE = /[—–]\s*[A-Z][A-Z0-9\s]{4,35}(?:\([^)]{2,60}\))?\s*[—–]/;

const stripSvg = (s) => String(s || '').replace(SVG_BLOCK_RE, ' ');
const normText = (s) => stripSvg(s).toLowerCase().replace(/\s+/g, ' ').trim();

function gcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a || 1;
}

function parseSimpleNum(optStr) {
  const s = String(optStr || '').trim().replace(/^\\\(|\\\)$/g, '').trim();
  if (!s) return null;
  if (/^[+-]?\d+$/.test(s)) return `${parseInt(s, 10)}/1`;
  if (/^[+-]?\d+\.\d+$/.test(s)) {
    const [ip, fp] = s.replace(/^[+]/, '').split('.');
    const denom = 10 ** fp.length;
    const neg = ip.startsWith('-');
    const num = Math.abs(parseInt(ip, 10)) * denom + parseInt(fp, 10);
    const g = gcd(num, denom);
    return `${neg ? '-' : ''}${num / g}/${denom / g}`;
  }
  const m = s.match(/^([+-]?)\s*\\frac\{([+-]?\d+)\}\{([+-]?\d+)\}$/);
  if (m) {
    let num = parseInt(m[2], 10);
    let den = parseInt(m[3], 10);
    if (den === 0) return null;
    if (m[1] === '-') num = -num;
    if (den < 0) {
      num = -num;
      den = -den;
    }
    const g = gcd(num, den);
    return `${num / g}/${den / g}`;
  }
  return null;
}

function checkKatexField(raw) {
  const errs = new Set();
  const c = stripSvg(raw);
  if (CTRL_CHAR_RE.test(c) || TAB_TEX_RE.test(c)) errs.add('ctrlOrTabLatex');
  if (DOUBLE_ESC_RE.test(c)) errs.add('doubleEscapedKatex');
  if (LITERAL_BS_N_RE.test(c)) errs.add('literalBackslashN');

  const tokens = c.match(/\\\(|\\\)|\\\[|\\\]/g) || [];
  let dp = 0;
  let db = 0;
  let unbal = false;
  let nest = false;
  for (const t of tokens) {
    if (t === '\\(') {
      if (dp > 0 || db > 0) nest = true;
      dp++;
    } else if (t === '\\)') {
      dp--;
      if (dp < 0) {
        unbal = true;
        dp = 0;
      }
    } else if (t === '\\[') {
      if (dp > 0 || db > 0) nest = true;
      db++;
    } else if (t === '\\]') {
      db--;
      if (db < 0) {
        unbal = true;
        db = 0;
      }
    }
  }
  if (dp !== 0 || db !== 0) unbal = true;
  if (unbal) errs.add('unbalancedKatexDelim');
  if (nest) errs.add('nestedKatexDelim');

  const spans = [...(c.match(KATEX_INLINE_RE) || []), ...(c.match(KATEX_DISPLAY_RE) || [])];
  for (const span of spans) {
    const inner = span.slice(2, -2);
    if (/(?<!\\)%/.test(inner)) errs.add('unescapedPercentInKatex');
    const lb = (inner.match(/\\\{/g) || []).length;
    const rb = (inner.match(/\\\}/g) || []).length;
    if (lb !== rb) errs.add('mismatchedSetBracesInKatex');
    if (/\\sqrt\d{2,}/.test(inner)) errs.add('sqrtMissingBraces');
  }

  if (!unbal) {
    const outside = c.replace(KATEX_INLINE_RE, ' ').replace(KATEX_DISPLAY_RE, ' ').replace(DOLLAR_RE, ' ');
    if (OUTSIDE_TEX_RE.test(outside)) errs.add('rawLatexOutsideDelims');
  }
  return errs;
}

const lines = fs.readFileSync(MIRROR, 'utf8').split(/\r?\n/).filter(Boolean);
const strict = process.argv.includes('--strict');

const summary = {
  total: lines.length,
  active: 0,
  quarantined: 0,
  critical: {
    // Layer 1: Schema & Firestore field types
    chapterNumberString: 0,
    missingMarks: 0,
    missingStatus: 0,
    // Layer 2: Key & option math integrity
    swappedOptionIds: 0,
    oarIsCorrectMismatch: 0,
    oarMissingArLabels: 0,
    missingIsCorrectBool: 0,
    otfNonCanonical: 0,
    omcUnsortedOrDuplicate: 0,
    omcOptionsNot4: 0,
    omcBadKeyFormat: 0,
    oscStaleCorrectAnswers: 0,
    oscDuplicateNumericOptions: 0,
    solExpMismatch: 0,
    legacyOneOfbWith4Opts: 0,
    staleNumericalValue: 0,
    nonCanonicalOarOpts: 0,
    // Layer 3: Real KaTeX / text rendering parser
    ctrlOrTabLatex: 0,
    doubleEscapedKatex: 0,
    literalBackslashN: 0,
    unbalancedKatexDelim: 0,
    nestedKatexDelim: 0,
    unescapedPercentInKatex: 0,
    mismatchedSetBracesInKatex: 0,
    sqrtMissingBraces: 0,
    rawLatexOutsideDelims: 0,
    // Layer 4: Media / SVG integrity
    svgUnescapedAmp: 0,
    svgUnclosedTag: 0,
    // Layer 5: Content & leak hygiene
    placeholderOption: 0,
    cotLeakInSolution: 0,
    pythonOrFstringLeak: 0,
    answerPrintedInStem: 0,
    missingTextbookTableRef: 0,
    truncatedSolution: 0,
    uglyDoubleMathSign: 0,
    duplicateWordInStem: 0,
    duplicateOptions: 0,
    bareCaretCirc: 0,
    staleSolOptionLetter: 0,
    nonActiveStatus: 0,
    otfRedundantCorrectAnswers: 0,
    brokenWrappedMacroOrSqrt: 0,
    rawSetLogicOutsideDelims: 0,
    missingSpaceOptionX: 0,
    staleNumericOptionSol: 0,
    unclosedTextBrace: 0,
    cotLeakInStemOrOptions: 0,
    optionScratchpadLeak: 0,
    v3SingleChoicePluralKey: 0,
    v3SvgCommentLeak: 0,
    v3TripleRepeatedSteps: 0,
    v3DanglingBackslashOutside: 0,
    v3OarSolutionMismatch: 0,
    v3OtfSolutionMismatch: 0,
    v3SolOptionMismatch: 0,
    v3EquivalentNumericOpt: 0,
  },
  advisory: {
    objectOptionsLegacyShape: 0,
    legacyQuestionCodeTypeToken: 0,
    rawDollarDelimiter: 0,
    numericFinalSentenceCheck: 0,
    oscNonLetterKey: 0,
    requiresFigureNoMedia: 0,
    omcFirstThreeDrift: 0,
    botchedStemPunctuation: 0,
    exactDuplicateStem: 0,
    zeroExamVaultTopicsNonCbse10: 0,
    megaTopicsOver50NonCbse10: 0,
    oscKeyBiasedTopicsGe55Pct: 0,
  },
};

const topicVaults = new Map();
const topicKeyBias = new Map();
const seenStemHashes = new Set();

for (const l of lines) {
  const r = JSON.parse(l);
  const d = r.data || {};
  if (isQuarantined(d)) {
    summary.quarantined++;
    continue;
  }
  summary.active++;

  const type = String(d.type || '').trim().toUpperCase();
  const tc = String(d.topicCode || '').trim();
  const vault = String(d.vault || '').toLowerCase();
  const opts = Array.isArray(d.options) ? d.options : [];
  const isObj = opts.length > 0 && typeof opts[0] === 'object' && opts[0] !== null;
  const optTexts = opts.map(getText);
  const ca = String(d.correctAnswer ?? '').trim();
  const caUp = ca.toUpperCase();
  const text = String(d.text || '');
  const cleanText = stripSvg(text);
  const sol = String(d.solution || '');
  const exp = String(d.explanation || '');

  // Track topic vaults & key bias
  if (tc && !tc.startsWith('CBSE-10-')) {
    if (!topicVaults.has(tc)) topicVaults.set(tc, { exam: 0, practice: 0 });
    const tv = topicVaults.get(tc);
    if (vault === 'practice') tv.practice++;
    else tv.exam++;

    if (type === 'OSC' && /^[A-D]$/.test(caUp)) {
      if (!topicKeyBias.has(tc)) topicKeyBias.set(tc, { A: 0, B: 0, C: 0, D: 0 });
      topicKeyBias.get(tc)[caUp]++;
    }
  }

  // Layer 1: Schema & Firestore types
  if (typeof d.chapterNumber === 'string') summary.critical.chapterNumberString++;
  if (d.marks === undefined || d.marks === null) summary.critical.missingMarks++;
  if (!d.status) summary.critical.missingStatus++;
  else if (d.status !== 'active') summary.critical.nonActiveStatus++;

  // Layer 2: Key & option integrity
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

  if (type === 'OAR') {
    if (!(ASSERTION_RE.test(text) && REASON_RE.test(text))) summary.critical.oarMissingArLabels++;
    if (opts.length === 4 && !optTexts.every((t, i) => t === DEFAULT_ASSERTION_REASON_OPTIONS[i])) {
      summary.critical.nonCanonicalOarOpts++;
    }
  }
  if (type === 'OTF') {
    const t0 = String(optTexts[0] || '').toLowerCase();
    const t1 = String(optTexts[1] || '').toLowerCase();
    if (opts.length !== 2 || (t0 === 'false' && t1 === 'true') || !['A', 'B'].includes(caUp)) {
      summary.critical.otfNonCanonical++;
    }
    if ('correctAnswers' in d) summary.critical.otfRedundantCorrectAnswers++;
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
    const rset = new Set(caLetters);
    const hasFirstThree = FIRST_THREE_RE.test(sol) && !(rset.size === 3 && rset.has('A') && rset.has('B') && rset.has('C'));
    const hasFirstTwo = FIRST_TWO_RE.test(sol) && !(rset.size === 2 && rset.has('A') && rset.has('B'));
    if (hasFirstThree || hasFirstTwo) summary.advisory.omcFirstThreeDrift++;
  }
  if (type === 'OSC') {
    if (!/^[A-D]$/.test(caUp)) summary.advisory.oscNonLetterKey++;
    if (Array.isArray(d.correctAnswers) && d.correctAnswers.length === 1 && /^[A-D]$/.test(caUp)) {
      const c0 = String(d.correctAnswers[0] || '').trim();
      const expOpt = optTexts['ABCD'.indexOf(caUp)] || '';
      if (c0 !== caUp && c0 !== expOpt) summary.critical.oscStaleCorrectAnswers++;
    }
    if (opts.length === 4 && /^[A-D]$/.test(caUp) && !/standard form|simplest/i.test(cleanText)) {
      const nums = optTexts.map(parseSimpleNum);
      const cIdx = 'ABCD'.indexOf(caUp);
      if (nums[cIdx] !== null && nums.filter((n) => n === nums[cIdx]).length > 1) {
        summary.critical.oscDuplicateNumericOptions++;
      }
    }
    if (opts.length >= 2 && new Set(optTexts.map(normText)).size < optTexts.length) {
      summary.critical.duplicateOptions++;
    }
    if (/^[A-D]$/.test(caUp)) {
      const sm = sol.match(SOL_LETTER_ANY_RE);
      if (sm) {
        const g = (sm[1] || sm[2] || sm[3] || '').toUpperCase();
        if (g && g !== caUp) summary.critical.staleSolOptionLetter++;
      }
      const sn = sol.match(SOL_OPT_NUM_RE);
      if (sn && 'ABCD'[Number(sn[1]) - 1] !== caUp) summary.critical.staleNumericOptionSol++;
    }
  }
  if ((type === 'ONE' || type === 'OFB') && opts.length === 4) summary.critical.legacyOneOfbWith4Opts++;
  if (type === 'ONE' && d.numericalValue !== undefined) summary.critical.staleNumericalValue++;
  if (sol.trim() && exp.trim() && sol.trim() !== exp.trim()) summary.critical.solExpMismatch++;

  // Layer 3: KaTeX & text rendering
  const docKatexErrs = new Set();
  for (const val of [text, sol, ...optTexts]) {
    for (const ke of checkKatexField(val)) docKatexErrs.add(ke);
  }
  for (const ke of docKatexErrs) summary.critical[ke]++;

  // Layer 4: Media / SVG
  const hasSvg = /<svg\b/i.test(text);
  const hasMedia = Boolean(hasSvg || d.imageUrl || d.figureSvg || /<img|<table|\|---/i.test(text));
  if (d.requiresFigure === true && !hasMedia) summary.advisory.requiresFigureNoMedia++;
  if (hasSvg) {
    const opens = (text.match(SVG_OPEN_RE) || []).length;
    const closes = (text.match(SVG_CLOSE_RE) || []).length;
    if (opens !== closes) summary.critical.svgUnclosedTag++;
    const svgs = (String(d.figureSvg || '') + ' ' + text).match(SVG_BLOCK_RE) || [];
    for (const s of svgs) {
      if (/&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/.test(s)) {
        summary.critical.svgUnescapedAmp++;
        break;
      }
    }
  }

  // Layer 5: Content & leak hygiene
  if (optTexts.some((t) => PLACEHOLDER_STRICT_RE.test(t))) summary.critical.placeholderOption++;
  if (COT_LEAK_RE.test(sol) || COT_LEAK_RE.test(exp)) summary.critical.cotLeakInSolution++;
  if (COT_LEAK_RE.test(cleanText) || optTexts.some((t) => COT_LEAK_RE.test(t))) {
    summary.critical.cotLeakInStemOrOptions++;
  }
  const hasOptScratchpad = optTexts.some((t) => {
    const s = String(t || '').trim();
    if (!s.endsWith(')') || !/(?<!<)=>/.test(s)) return false;
    let depth = 0;
    let openIdx = -1;
    for (let i = s.length - 1; i >= 0; i--) {
      if (s[i] === ')') depth++;
      else if (s[i] === '(') {
        depth--;
        if (depth === 0) { openIdx = i; break; }
      }
    }
    return openIdx > 0 && s[openIdx - 1] !== '\\' && /(?<!<)=>/.test(s.slice(openIdx + 1, -1));
  });
  if (hasOptScratchpad) summary.critical.optionScratchpadLeak++;
  if (REAL_PY_LEAK_RE.test(cleanText) || REAL_PY_LEAK_RE.test(stripSvg(sol))) summary.critical.pythonOrFstringLeak++;
  if (EXT_REF_RE.test(cleanText) && !hasMedia) summary.critical.missingTextbookTableRef++;

  let leaked = false;
  if (cleanText.includes('?.')) {
    const tail = cleanText.split('?.')[1].trim();
    if (tail && tail !== '..') leaked = true;
  }
  if (!leaked && type === 'OSC' && /^[A-D]$/.test(caUp) && optTexts.length === 4) {
    const mAc = cleanText.match(ALLCAPS_LEAK_RE);
    const ct = optTexts['ABCD'.indexOf(caUp)].toLowerCase();
    if (mAc && ct.length >= 5 && mAc[0].toLowerCase().includes(ct)) leaked = true;
  }
  if (leaked) summary.critical.answerPrintedInStem++;

  if (sol.trim().endsWith(',') || /\n\n\d+\.\s*$/.test(sol.trim())) summary.critical.truncatedSolution++;
  if (UGLY_SIGN_RE.test(cleanText) || optTexts.some((t) => UGLY_SIGN_RE.test(t))) summary.critical.uglyDoubleMathSign++;

  DUP_WORD_RE.lastIndex = 0;
  let dm;
  while ((dm = DUP_WORD_RE.exec(cleanText)) !== null) {
    if (!VALID_DUP_WORDS.has(dm[1].toLowerCase())) {
      summary.critical.duplicateWordInStem++;
      break;
    }
  }
  if (BARE_CIRC_RE.test(stripSvg(`${text} ${sol} ${optTexts.join(' ')}`))) summary.critical.bareCaretCirc++;
  if (OPT_NOSPACE_RE.test(sol)) summary.critical.missingSpaceOptionX++;
  if (BROKEN_MACRO_RE.test(stripSvg(`${text} ${sol} ${optTexts.join(' ')}`))) summary.critical.brokenWrappedMacroOrSqrt++;
  if (UNCLOSED_TEXT_RE.test(text) || UNCLOSED_TEXT_RE.test(sol) || optTexts.some((t) => UNCLOSED_TEXT_RE.test(t))) {
    summary.critical.unclosedTextBrace++;
  }
  {
    const outsideAll = stripSvg(`${text} ${sol} ${optTexts.join(' ')}`)
      .replace(KATEX_INLINE_RE, ' ')
      .replace(KATEX_DISPLAY_RE, ' ');
    if (RAW_SET_LOGIC_RE.test(outsideAll)) summary.critical.rawSetLogicOutsideDelims++;
  }
  if (BOTCHED_PUNCT_RE.test(cleanText)) summary.advisory.botchedStemPunctuation++;

  const h = crypto.createHash('sha1').update(normText(text)).digest('hex').slice(0, 16);
  if (seenStemHashes.has(h)) summary.advisory.exactDuplicateStem++;
  else seenStemHashes.add(h);

  const gateErrs = validateCoreAnswerKeyIntegrity(
    { ...d, questionCode: d.questionCode || r.id, id: r.id },
    type,
    { allowLegacyCodeMismatch: true, strictSingleChoiceSchema: true }
  );
  for (const e of gateErrs) {
    if (e.startsWith('Type mismatch: questionCode encodes')) summary.advisory.legacyQuestionCodeTypeToken++;
    else if (e.startsWith('Raw $ delimiter')) summary.advisory.rawDollarDelimiter++;
    else if (e.startsWith('Solution ends with') || e.startsWith('Solution concludes "') && !e.startsWith('Solution concludes "Option')) {
      summary.advisory.numericFinalSentenceCheck++;
    } else if (e.includes('must not populate correctAnswers[]') || e.includes('Stale correctAnswers[0]')) {
      summary.critical.v3SingleChoicePluralKey++;
    } else if (e.includes('leaked author/AI draft comment')) {
      summary.critical.v3SvgCommentLeak++;
    } else if (e.includes('Triple-repeated boilerplate')) {
      summary.critical.v3TripleRepeatedSteps++;
    } else if (e.includes('Dangling or single-backslash')) {
      summary.critical.v3DanglingBackslashOutside++;
    } else if (e.startsWith('OAR solution states')) {
      summary.critical.v3OarSolutionMismatch++;
    } else if (e.startsWith('OTF solution concludes')) {
      summary.critical.v3OtfSolutionMismatch++;
    } else if (e.startsWith('Solution concludes "Option') || e.startsWith('Solution says "Option')) {
      summary.critical.v3SolOptionMismatch++;
    } else if (e.startsWith('Mathematically equivalent duplicate')) {
      summary.advisory.numericFinalSentenceCheck++;
    }
  }
}

for (const [, tv] of topicVaults.entries()) {
  if (tv.exam === 0) summary.advisory.zeroExamVaultTopicsNonCbse10++;
  if (tv.exam + tv.practice > 50) summary.advisory.megaTopicsOver50NonCbse10++;
}
for (const [, kc] of topicKeyBias.entries()) {
  const tot = kc.A + kc.B + kc.C + kc.D;
  if (tot >= 10) {
    const mx = Math.max(kc.A, kc.B, kc.C, kc.D);
    if (mx / tot >= 0.55) summary.advisory.oscKeyBiasedTopicsGe55Pct++;
  }
}

const totalCritical = Object.values(summary.critical).reduce((a, b) => a + b, 0);
console.log(JSON.stringify({ gateVersion: GATE_VERSION, ...summary, totalCritical }, null, 2));
if (totalCritical > 0) {
  console.error(`AUDIT FAILED: ${totalCritical} critical defect(s) detected.`);
  process.exit(1);
}
if (strict && summary.advisory.objectOptionsLegacyShape > 0) {
  console.error(`STRICT AUDIT FAILED: ${summary.advisory.objectOptionsLegacyShape} docs still use legacy object options[].`);
  process.exit(1);
}
console.log('AUDIT PASSED: 0 critical defects across ALL 7 invariant layers on', summary.active, 'active docs.');
