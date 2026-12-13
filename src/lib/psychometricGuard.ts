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

  // 1. Option-length parity & odd-one-out for OSC (and OMC with single letter fallback)
  if ((cType === 'OSC' || cType === 'OMC') && options.length === 4) {
    let correctIndices: number[] = [];
    if (cType === 'OSC' && /^[A-D]$/.test(ca)) {
      correctIndices = [ca.charCodeAt(0) - 65];
    } else if (cType === 'OMC') {
      const caList = Array.isArray(q.correctAnswers)
        ? q.correctAnswers
        : String(q.correctAnswer || '').split(/[,;]+/).map((s: string) => s.trim().toUpperCase());
      correctIndices = caList
        .filter((l: string) => /^[A-D]$/.test(l))
        .map((l: string) => l.charCodeAt(0) - 65);
    }

    if (correctIndices.length >= 1 && correctIndices.length < 4) {
      const correctSet = new Set(correctIndices);
      const correctLens = correctIndices.map(i => options[i].length);
      const distractorLens = options.filter((_: string, i: number) => !correctSet.has(i)).map((s: string) => s.length);

      const avgCorrectLen = correctLens.reduce((a: number, b: number) => a + b, 0) / correctLens.length;
      const avgDistLen = distractorLens.reduce((a: number, b: number) => a + b, 0) / distractorLens.length;
      const maxDistLen = Math.max(...distractorLens);
      const minCorrectLen = Math.min(...correctLens);

      if (avgDistLen > 0) {
        lengthRatio = Number((avgCorrectLen / avgDistLen).toFixed(2));
      }

      if (
        minCorrectLen > maxDistLen &&
        avgDistLen > 0 &&
        avgCorrectLen >= avgDistLen * 1.6 &&
        avgCorrectLen - avgDistLen >= 25
      ) {
        isLengthBiased = true;
        errors.push(
          `Psychometric length bias: Correct option (${Math.round(avgCorrectLen)} chars) is ${lengthRatio}x longer than distractors (avg ${Math.round(avgDistLen)} chars). Expand distractors to match specificity and length.`
        );
      }

      // Odd-one-out checks for single-choice OSC
      if (cType === 'OSC' && correctIndices.length === 1) {
        const cIdx = correctIndices[0];
        const wordCounts = options.map((s: string) => s.split(/\s+/).filter(Boolean).length);
        const distWords = wordCounts.filter((_: number, i: number) => i !== cIdx);
        const cWords = wordCounts[cIdx];
        const maxDistWords = Math.max(...distWords);
        const minDistWords = Math.min(...distWords);

        const isNumericOpt = options.map((s: string) => /^[-+]?\d+(?:\.\d+)?(?:\s*[a-zA-Z%°/²³^]+)?$/.test(s));
        const distNums = isNumericOpt.filter((_: boolean, i: number) => i !== cIdx);

        const wordOutlier = (cWords >= 6 && maxDistWords <= 2) || (cWords <= 1 && minDistWords >= 5);
        const formatOutlier =
          (distNums.every(Boolean) && !isNumericOpt[cIdx]) ||
          (distNums.every((v: boolean) => !v) && isNumericOpt[cIdx]);

        if (wordOutlier || formatOutlier) {
          isOddOneOut = true;
          errors.push(
            `Psychometric odd-one-out cue (${wordOutlier ? 'word-count outlier' : 'numeric/text format outlier'}): Correct option stands out structurally from all 3 distractors. Make all 4 options structurally parallel.`
          );
        }
      }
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
