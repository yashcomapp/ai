import { toCanonicalQuestionType } from '@/lib/questionTypes';
import {
  evaluateCorePsychometrics,
  validateCoreAnswerKeyIntegrity,
  validateCoreBatchOarBalance,
} from '@/lib/questionGateCore';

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
 * Evaluates a single question through the ONE canonical gate (src/lib/questionGateCore.js):
 * option-length bias, odd-one-out, SVG figure leakage, boilerplate/cost-filler distractors,
 * KaTeX balance, AI draft leaks, canonical OAR options, and answer-key/solution consistency.
 */
export function evaluateQuestionPsychometrics(q: any): PsychometricResult {
  const cType = toCanonicalQuestionType(q.type || q.qtype || 'OSC');
  return evaluateCorePsychometrics(q, cType);
}

/**
 * Strict SSOT Answer-Key & Solution Consistency Validator (delegates to questionGateCore.js).
 */
export function validateAnswerKeyIntegrity(q: any): string[] {
  const cType = toCanonicalQuestionType(q.type || q.qtype || 'OSC');
  return validateCoreAnswerKeyIntegrity(q, cType);
}

/**
 * Batch-level OAR answer-key skew guard (delegates to questionGateCore.js).
 */
export function validateBatchOarBalance(questions: any[]): string[] {
  return validateCoreBatchOarBalance(questions, (q: any) =>
    toCanonicalQuestionType(q.type || q.qtype || 'OSC')
  );
}

/**
 * Extracts significant normalized answer tokens (>= 5 chars, non-stopword) from a question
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
