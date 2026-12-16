import { toCanonicalQuestionType } from '@/lib/questionTypes';

export interface PsychometricResult {
  passed: boolean;
  errors: string[];
  isLengthBiased: boolean;
  isOddOneOut: boolean;
  hasFigureLeak: boolean;
  hasNonAcademicOption: boolean;
  oarAnswer?: string;
  lengthRatio?: number;
}

const BOILERPLATE_OPTION_PATTERNS: Array<{ rx: RegExp; reason: string }> = [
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

const STOP_TERMS = new Set([
  'true', 'false', 'both', 'none', 'only', 'always', 'never', 'same', 'equal',
  'zero', 'high', 'low', 'more', 'less', 'increase', 'increases', 'decrease',
  'decreases', 'constant', 'directly', 'inversely', 'proportional', 'because',
  'therefore', 'which', 'what', 'when', 'where', 'that', 'this', 'with', 'from',
]);

function getOptionText(opt: any): string {
  if (typeof opt === 'object' && opt !== null) {
    return String(opt.text ?? opt.value ?? opt.label ?? '').trim();
  }
  return String(opt ?? '').trim();
}

function stripOptionPrefix(s: string): string {
  return s.replace(/^\s*(?:\([A-Da-d]\)|[A-Da-d][.):])\s*/, '').trim();
}

function getVisibleOptionText(s: string): string {
  return s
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

function isNumericOrMathOption(s: string): boolean {
  const vis = getVisibleOptionText(s);
  if (/^[-+]?\d+(?:\.\d+)?(?:\s*[a-zA-Z%°/²³^]+)?$/.test(vis)) return true;
  const longWords = vis.match(/[a-zA-Z]{4,}/g) || [];
  return longWords.length <= 1 && /[\d√π°/=<>±×÷:]/.test(vis);
}

/**
 * Evaluates a single question for psychometric test-wiseness exploits:
 * 1. Option-length bias (longest/most-detailed option = correct)
 * 2. Odd-one-out / format outlier (word count or numeric-vs-text mismatch)
 * 3. Figure SVG label leakage (correct answer printed verbatim inside <svg><text>)
 */
export function evaluateQuestionPsychometrics(q: any): PsychometricResult {
  const errors: string[] = [];
  const cType = toCanonicalQuestionType(q.type || q.qtype || 'OSC');
  const rawOptions = Array.isArray(q.options) ? q.options : [];
  const options = rawOptions.map((o: any) => stripOptionPrefix(getOptionText(o)));
  const ca = String(q.correctAnswer || '').trim().toUpperCase();

  let isLengthBiased = false;
  let isOddOneOut = false;
  let hasFigureLeak = false;
  let hasNonAcademicOption = false;
  let lengthRatio: number | undefined;
  let oarAnswer: string | undefined;

  if (cType === 'OAR' && /^[A-D]$/.test(ca)) {
    oarAnswer = ca;
  }

  // 1. Relative comparative option-length check across ALL options (OSC / OMC)
  // Uses visible text (excluding LaTeX markup overhead) and exempts pure numeric/math-value option sets.
  // Requires both relative ratio (>= 2.5x) and meaningful absolute length/gap (>= 75 chars, >= 45 chars above other avg)
  // so normal concise options (e.g. 56 chars vs 21 chars) are not falsely flagged.
  if ((cType === 'OSC' || cType === 'OMC') && options.length >= 3 && !options.every(isNumericOrMathOption)) {
    const lens = options.map((s: string) => getVisibleOptionText(s).length);
    let maxRatio = 0;
    let outlierIdx = -1;
    let outlierOtherAvg = 0;

    for (let i = 0; i < lens.length; i++) {
      const otherLens = lens.filter((_: number, j: number) => j !== i);
      const otherAvg = otherLens.reduce((a: number, b: number) => a + b, 0) / otherLens.length;
      if (otherAvg > 0) {
        const ratio = lens[i] / otherAvg;
        if (ratio > maxRatio) {
          maxRatio = ratio;
        }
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

    if (maxRatio > 0) {
      lengthRatio = Number(maxRatio.toFixed(2));
    }

    if (outlierIdx !== -1) {
      isLengthBiased = true;
      errors.push(
        `Option length cheat/imbalance: Option ${String.fromCharCode(65 + outlierIdx)} (${lens[outlierIdx]} chars) is ${(lens[outlierIdx] / outlierOtherAvg).toFixed(2)}x longer than the other options (avg ${outlierOtherAvg.toFixed(1)} chars). Keep all options balanced in relative length (< 2.5x).`
      );
    }
  }

  // 1b. Odd-one-out check for single-choice OSC (advisory flag only)
  if (cType === 'OSC' && options.length === 4 && /^[A-D]$/.test(ca)) {
    const cIdx = ca.charCodeAt(0) - 65;
    const wordCounts = options.map((s: string) => getVisibleOptionText(s).split(/\s+/).filter(Boolean).length);
    const distWords = wordCounts.filter((_: number, i: number) => i !== cIdx);
    const cWords = wordCounts[cIdx];
    const maxDistWords = Math.max(...distWords);

    const isNumericOpt = options.map(isNumericOrMathOption);
    const distNums = isNumericOpt.filter((_: boolean, i: number) => i !== cIdx);

    const wordOutlier = cWords >= 6 && maxDistWords <= 2;
    const formatOutlier =
      (distNums.every(Boolean) && !isNumericOpt[cIdx]) ||
      (distNums.every((v: boolean) => !v) && isNumericOpt[cIdx]);

    if (wordOutlier || formatOutlier) {
      isOddOneOut = true;
    }
  }

  // 2. Figure / SVG label leakage check
  const textStr = String(q.text || '');
  const svgStr = String(q.figureSvg || '') + (textStr.match(/<svg[\s\S]*?<\/svg>/gi) || []).join(' ');
  if (svgStr.trim()) {
    const svgTextNodes: string[] = [];
    const re = /<text[^>]*>([^<]+)<\/text>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(svgStr)) !== null) {
      svgTextNodes.push(m[1].trim().toLowerCase());
    }

    let ansText = '';
    if (/^[A-D]$/.test(ca) && options.length === 4) {
      ansText = options[ca.charCodeAt(0) - 65].toLowerCase();
    } else {
      ansText = String(q.correctAnswer || '').trim().toLowerCase();
    }

    if (
      ansText.length >= 3 &&
      svgTextNodes.some(t => t === ansText || (ansText.length >= 5 && t.includes(ansText)))
    ) {
      hasFigureLeak = true;
      errors.push(
        `Figure SVG answer leakage: Diagram <text> label contains the correct answer ("${ansText}"). Replace leaked figure labels with '?' or unknown markers.`
      );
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
 * Batch-level OAR (Assertion & Reason) answer-key skew guard.
 * Prevents flooding a topic with A-heavy OAR questions (80% A exploit).
 */
export function validateBatchOarBalance(questions: any[]): string[] {
  const errors: string[] = [];
  const byTopic: Record<string, { A: number; B: number; C: number; D: number }> = {};

  for (const q of questions) {
    const cType = toCanonicalQuestionType(q.type || q.qtype || 'OSC');
    if (cType !== 'OAR') continue;
    const tc = String(q.topicCode || 'UNKNOWN');
    const ca = String(q.correctAnswer || '').trim().toUpperCase();
    if (!byTopic[tc]) byTopic[tc] = { A: 0, B: 0, C: 0, D: 0 };
    if (ca === 'A' || ca === 'B' || ca === 'C' || ca === 'D') {
      byTopic[tc][ca]++;
    }
  }

  for (const [tc, dist] of Object.entries(byTopic)) {
    const total = dist.A + dist.B + dist.C + dist.D;
    if (total >= 4 && dist.A / total > 0.5) {
      errors.push(
        `OAR answer-key skew in ${tc}: ${dist.A}/${total} (${Math.round((dist.A / total) * 100)}%) OAR questions have answer 'A'. At most 50% of OAR questions in a batch may be 'A'; balance across B, C, and D.`
      );
    }
  }

  return errors;
}

/**
 * Extracts significant normalized answer tokens (>= 4 chars, non-stopword) from a question
 * to detect cross-question answer/keyword leakage within the same practice set.
 */
function extractAnswerTerms(q: any): string[] {
  const cType = toCanonicalQuestionType(q.type || 'OSC');
  if (cType === 'OAR' || cType === 'OTF') return [];

  const options = Array.isArray(q.options) ? q.options.map((o: any) => stripOptionPrefix(getOptionText(o))) : [];
  const ca = String(q.correctAnswer || '').trim().toUpperCase();
  let ansStrings: string[] = [];

  if (/^[A-D]$/.test(ca) && options.length >= 4) {
    ansStrings = [options[ca.charCodeAt(0) - 65]];
  } else if (Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0) {
    ansStrings = q.correctAnswers.map((a: any) => stripOptionPrefix(String(a || '')));
  } else if (ca && ca.length >= 4) {
    ansStrings = [ca];
  }

  const terms = new Set<string>();
  for (const s of ansStrings) {
    const clean = s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    for (const w of clean.split(/\s+/)) {
      if (w.length >= 5 && !STOP_TERMS.has(w) && !/^\d+$/.test(w)) {
        terms.add(w);
      }
    }
  }
  return Array.from(terms);
}

/**
 * Returns true if selecting `candidate` alongside `selectedQuestions` creates
 * cross-question cueing (one question's correct answer term appears in another's stem/options).
 */
export function hasCrossQuestionLeakage(candidate: any, selectedQuestions: any[]): boolean {
  if (!selectedQuestions || selectedQuestions.length === 0) return false;

  const candCorpus = `${String(candidate.text || '')} ${String(candidate.assertion || '')} ${String(candidate.reason || '')} ${(Array.isArray(candidate.options) ? candidate.options.map(getOptionText).join(' ') : '')}`.toLowerCase();
  const candAnsTerms = extractAnswerTerms(candidate);

  for (const sel of selectedQuestions) {
    const selAnsTerms = extractAnswerTerms(sel);
    for (const term of selAnsTerms) {
      if (candCorpus.includes(term)) {
        return true;
      }
    }

    if (candAnsTerms.length > 0) {
      const selCorpus = `${String(sel.text || '')} ${String(sel.assertion || '')} ${String(sel.reason || '')} ${(Array.isArray(sel.options) ? sel.options.map(getOptionText).join(' ') : '')}`.toLowerCase();
      for (const term of candAnsTerms) {
        if (selCorpus.includes(term)) {
          return true;
        }
      }
    }
  }

  return false;
}
