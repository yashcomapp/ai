
import { getCanonicalBoardName } from './syllabusUtils';

export function stripOptionLabel(text: any): string {
  if (text == null) return '';
  const str = String(text).trim();
  // If the string is purely a single option letter/token (e.g. "(A)", "A.", "(B)", "A"), do NOT strip it to an empty string!
  if (/^\(?([A-Da-d])\)?[).:]?$/.test(str)) {
    return str;
  }
  return str.replace(/^\s*\(?[A-Da-d]\)?[).:]\s+/, '');
}

/**
 * Checks whether a question is quarantined or flagged as defective.
 * Quarantined questions MUST NEVER be served in practice sessions or picked for new exams/tests.
 */
export function isQuestionQuarantined(q: any): boolean {
  if (!q) return false;
  return q.isQuarantined === true || q.status === 'quarantined' || q.flaggedDefective === true;
}

/**
 * Sanitizes a question object for delivery to student exam clients.
 * Strips all server-side evaluation answers, solutions, explanations, numerical target values,
 * and option-level correctness indicators (e.g. `isCorrect`) so that DevTools/Network inspection
 * cannot reveal any answer keys.
 */
export function sanitizeQuestionForStudent(q: any): any {
  if (!q || typeof q !== 'object') return q;
  const {
    correctAnswer,
    correctAnswers,
    correctOption,
    correct_answer,
    answer,
    explanation,
    explanationText,
    solution,
    solutionText,
    solutionSteps,
    steps,
    answerLines,
    markingScheme,
    rubric,
    numericalValue,
    tolerance,
    evalCriteria,
    modelAnswer,
    isCorrect,
    ...safeQ
  } = q;

  if (Array.isArray(safeQ.options)) {
    safeQ.options = safeQ.options.map((opt: any) => {
      if (opt && typeof opt === 'object') {
        const { isCorrect, is_correct, correct, isAnswer, score, ...cleanOpt } = opt;
        return cleanOpt;
      }
      return opt;
    });
  }

  if (Array.isArray(safeQ.subQuestions)) {
    safeQ.subQuestions = safeQ.subQuestions.map(sanitizeQuestionForStudent);
  }

  return safeQ;
}

/**
 * Sanitizes an array of questions for delivery to student exam clients.
 */
export function sanitizeQuestionsForStudent(questions: any[]): any[] {
  if (!Array.isArray(questions)) return [];
  return questions.map(sanitizeQuestionForStudent);
}

export const DEFAULT_ASSERTION_REASON_OPTIONS: string[] = [
  'Both Assertion (A) and Reason (R) are true, and Reason (R) is the correct explanation of Assertion (A).',
  'Both Assertion (A) and Reason (R) are true, but Reason (R) is NOT the correct explanation of Assertion (A).',
  'Assertion (A) is true, but Reason (R) is false.',
  'Assertion (A) is false, but Reason (R) is true.'
];

const MATH_PREPROCESS_CACHE = new Map<string, string>();
const RICH_TEXT_CACHE = new Map<string, string>();
const MAX_MATH_CACHE_SIZE = 3000;

/**
 * Strips web research / AI search citation tags:
 * - "[cite: 1]", "[cite: 1, 2]", "[cite: 2]", "[cite: 1-3]", "[cite]"
 * - Full-width / Chinese bracket citation tags like "【source】", "【1】", "【cite: 1】"
 * Strictly preserves mathematical intervals like "[1, 2]", array notation "a[1]", and range notation "[0-5]".
 */
export function stripCitations(text: any): string {
  if (text == null) return '';
  const s = String(text);
  if (!s.includes('cite') && !s.includes('【')) {
    return s;
  }
  return s
    .replace(/\[cite:\s*[^\]]+\]/gi, '')
    .replace(/\[cite\b[^\]]*\]/gi, '')
    .replace(/【(?:source|cite\b[^】]*|\d+(?:[,\s-]+\d+)*)[^】]*】/gi, '')
    .replace(/\s+([?,.!;:])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function preprocessMathText(text: any): string {
  if (text == null) return '';
  const key = String(text);
  if (MATH_PREPROCESS_CACHE.has(key)) {
    return MATH_PREPROCESS_CACHE.get(key)!;
  }

  let str = stripCitations(key);

  // Heal corruptions caused by swallowed backslashes in JSON (e.g. \t -> tab + imes => \times, \t -> tab + ext => \text, \x0C -> FF + rac => \frac)
  str = str.replace(/\t\s*imes\b/g, '\\times ')
           .replace(/\t\s*ext\{/g, '\\text{')
           .replace(/\t\s*extbf\{/g, '\\textbf{')
           .replace(/\t\s*heta\b/g, '\\theta ')
           .replace(/\t\s*an\b/g, '\\tan ')
           .replace(/\t\s*au\b/g, '\\tau ')
           .replace(/\t\s*riangle\b/g, '\\triangle ')
           .replace(/\n\s*eq\b/g, '\\neq ');

  // Normalize double backslashes before LaTeX commands, math delimiters, and braces (e.g. \\frac -> \frac, \\( -> \()
  str = str.replace(/\\\\([a-zA-Z\(\)\[\]{}])/g, '\\$1');

  // Normalize loose FormFeed and raw rac fractions from raw AI content
  str = str.replace(/\x0Crac/g, '\\frac')
           .replace(/(^|[^a-zA-Z\\])rac\{/g, '$1\\frac{');

  // Normalize loose degree superscripts missing a valid base (e.g. at string start, after whitespace, or non-alphanumeric punctuation)
  str = str.replace(/(^|[\s,;:(!/])\^\s*\\?circ\b/g, '$1{}^\\circ');
  str = str.replace(/(^|[\s,;:(!/])\^{\s*\\?circ\s*}/g, '$1{}^{\\circ}');

  // Heal mismatched opening ( with closing \) or vice versa, and unclosed \(... \ missing ')'
  // Guard with (?<!\\)\\(?![\\...]) so LaTeX row separators `\\` inside vmatrix/pmatrix/cases are never mangled.
  str = str.replace(/(?<!\\)\(([^()\n]+?)\\\)/g, '\\($1\\)');
  str = str.replace(/\\\(([^()\n]+?)(?<!\\)\)/g, '\\($1\\)');
  str = str.replace(/\\\(([^\n]+?)(?<!\\)\\(?![\\()\[\]a-zA-Z])/g, '\\($1\\)');
  str = str.replace(/\\\[([^\n]+?)(?<!\\)\\(?![\\()\[\]a-zA-Z])/g, '\\[$1\\]');

  // Heal any corrupted nested delimiters inside superscripts/subscripts like ^{\(\circ\)} or _{...}
  str = str.replace(/([\^_]\{)\s*\\?\(\s*(\\?[a-zA-Z0-9]+)\s*\\?\)\s*(\})/g, '$1$2$3');
  str = str.replace(/\\?\(\s*\\circ\s*\\?\)/g, '\\circ');

  // Normalize display math $$...$$ to \[...\]
  str = str.replace(/(?<!\\)\$\$([\s\S]+?)\$\$/g, '\\[$1\\]');

  // Normalize inline math $...$ to \(...\)
  str = str.replace(/(?<!\\)\$([^\$]+?)\$/g, '\\($1\\)');

  // Replace literal '\n' followed by a capital letter with actual newlines
  str = str.replace(/\\n(?=[A-Z])/g, '\n');

  // Replace literal '\n' strings (not part of latex command names) with actual newlines
  str = str.replace(/\\n(?![a-zA-Z])/g, '\n');

  // Clean up nested double math delimiters like \(\- to \( and \)\) to \)
  str = str.replace(/\\\(+\\\(/g, '\\(')
           .replace(/\\\)+\\\)/g, '\\)');

  // Resolve nested delimiters enclosing text: \(text1\(text2\)text3\) -> text1\(text2\)text3
  str = str.replace(/\\\(([^()]*?)\\\(([^()]*?)\\\)([^()]*?)\\\)/g, '$1\\($2\\)$3');

  // 1. Extract all SVG blocks and HTML tags to prevent modifying attributes or coordinates inside them
  const preservedHtmlBlocks: string[] = [];
  str = str.replace(/<svg[\s\S]*?<\/svg>/gi, (match) => {
    const placeholder = `§§HTMLBLOCK${preservedHtmlBlocks.length}§§`;
    preservedHtmlBlocks.push(match);
    return placeholder;
  });

  // 2. Extract all math blocks to prevent modifying parentheses/brackets inside them
  const mathBlocks: string[] = [];
  const mathRegex = /(\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\))/g;
  
  str = str.replace(mathRegex, (match) => {
    const placeholder = `§§MATHBLOCK${mathBlocks.length}§§`;
    mathBlocks.push(match);
    return placeholder;
  });

  // 3. Perform conversions only on the text outside math and SVG blocks
  // Pre-normalize raw degrees outside math blocks like 20^{\circ}, 20^\circ, 20° into clean inline math
  str = str.replace(/(?<!\\)(?<!\()(\b\d+(?:\.\d+)?\s*\^\s*\{?\\?circ\}?)/g, '\\($1\\)');

  // Safely replace ([ ... ]) with \([ ... ]\) to restore math delimiters for options without corrupting solutions
  str = str.replace(/(?<!\\)\(\[([^\]]+)\]\)/g, '\\([$1]\\)');

  // Identify parentheses enclosing math constructs (like \, ^, _, \frac, etc.) and convert them to inline math delimiters \( ... \)
  str = str.replace(/(?<!\\)\(([^)]*?[\\^_][^)]*?)\)/g, (match, inner) => {
    // If inner already contains math delimiters, strip raw inner \( and \) to avoid double wrapping
    const cleaned = inner.replace(/\\\(|\\\)/g, '');
    return `\\(${cleaned}\\)`;
  });

  // Safely wrap any raw chemical formulas \ce{...} not yet enclosed in math delimiters
  str = str.replace(/(?<!\\)(?<!\()(\\ce\{(?:[^{}]|\{[^{}]*\})*\})/g, '\\($1\\)');

  // Extract newly created math blocks to prevent dynamic wrapping from altering them
  str = str.replace(mathRegex, (match) => {
    const placeholder = `§§MATHBLOCK${mathBlocks.length}§§`;
    mathBlocks.push(match);
    return placeholder;
  });

  // Wrap complete chained chemical & algebraic formulas (e.g. C_nH_{2n+2}, C_nH_{2n-2}, C_2H_6, etc.) with \(...\)
  const chainedFormulaRegex = /(?<!\\)(?<!\()([A-Z][a-zA-Z0-9]*(?:[\^_](?:\{[^{}]*\}|[a-zA-Z0-9+\-]+))+[a-zA-Z0-9]*)/g;
  str = str.replace(chainedFormulaRegex, (match) => {
    if (/§§(MATHBLOCK|HTMLBLOCK)\d+§§/.test(match)) return match;
    return `\\(${match}\\)`;
  });

  // Extract newly created math blocks to prevent subsequent regex from altering them
  str = str.replace(mathRegex, (match) => {
    const placeholder = `§§MATHBLOCK${mathBlocks.length}§§`;
    mathBlocks.push(match);
    return placeholder;
  });

  // NEW DYNAMIC WRAPPING: If there are raw math constructs left (containing \, ^, or _) without delimiters, wrap them
  const latexRegex = /(?<!\\)(?<!\()([a-zA-Z0-9\.\+\-\*\/\=,]*?\\[a-zA-Z]+(?:\{[^{}]*\}|\^[a-zA-Z0-9\+\-]+|_[a-zA-Z0-9\+\-]+)*|[a-zA-Z0-9\.\+\-\*\/]+[\^_](?:\{[^{}]*\}|\\?[a-zA-Z0-9\.\+\-\*\/]+))/g;
  str = str.replace(latexRegex, (match) => {
    const trimmed = match.trim();
    if (!trimmed) return match;
    // Skip if it matches the placeholder format
    if (/§§(MATHBLOCK|HTMLBLOCK)\d+§§/.test(trimmed)) return match;
    // Don't wrap if it is already wrapped
    if (trimmed.startsWith('\\(') || trimmed.endsWith('\\)')) return match;
    if (trimmed.startsWith('\\[') || trimmed.endsWith('\\]')) return match;
    // Only wrap if it contains true math indicators (like \, ^, _)
    if (!trimmed.includes('\\') && !trimmed.includes('^') && !trimmed.includes('_')) return match;
    return `\\(${trimmed}\\)`;
  });

  // Helper to unwrap delimiters when nesting inside another math block
  const unwrapDelimiters = (b: string) => {
    if (!b || typeof b !== 'string') return '';
    if (b.startsWith('\\(') && b.endsWith('\\)')) return b.slice(2, -2);
    if (b.startsWith('\\[') && b.endsWith('\\]')) return b.slice(2, -2);
    return b;
  };

  // Resolve placeholders inside mathBlocks themselves from newest to oldest (unwrapping nested delimiters)
  for (let i = mathBlocks.length - 1; i >= 0; i--) {
    for (let j = 0; j < mathBlocks.length; j++) {
      if (i !== j && mathBlocks[i].includes(`§§MATHBLOCK${j}§§`)) {
        mathBlocks[i] = mathBlocks[i].split(`§§MATHBLOCK${j}§§`).join(unwrapDelimiters(mathBlocks[j]));
      }
    }
  }

  // 4. Restore all math blocks repeatedly until all placeholders are fully resolved
  let mathPasses = 0;
  while (str.includes('§§MATHBLOCK') && mathPasses < 10) {
    mathPasses++;
    for (let idx = mathBlocks.length - 1; idx >= 0; idx--) {
      str = str.split(`§§MATHBLOCK${idx}§§`).join(mathBlocks[idx]);
    }
  }

  // 5. Restore all preserved SVG/HTML blocks
  preservedHtmlBlocks.forEach((block, idx) => {
    str = str.split(`§§HTMLBLOCK${idx}§§`).join(block);
  });

  // Clean up any remaining nested math delimiters: \(...\(...\)... -> \(...\)
  str = str.replace(/\\\(([^()]*?)\\\(([^()]*?)\\\)([^()]*?)\\\)/g, '\\($1$2$3\\)');
  str = str.replace(/\\\(+\\\(/g, '\\(').replace(/\\\)+\\\)/g, '\\)');

  if (MATH_PREPROCESS_CACHE.size >= MAX_MATH_CACHE_SIZE) {
    const firstKey = MATH_PREPROCESS_CACHE.keys().next().value;
    if (firstKey !== undefined) MATH_PREPROCESS_CACHE.delete(firstKey);
  }
  MATH_PREPROCESS_CACHE.set(key, str);

  return str;
}

export function formatRichText(text: any): string {
  if (text == null) return '';
  const key = String(text);
  if (RICH_TEXT_CACHE.has(key)) {
    return RICH_TEXT_CACHE.get(key)!;
  }

  const processedMath = preprocessMathText(text);
  let str = String(processedMath);

  // Strip robotic "Step 1: ...", "Step 2: ...", "Step 3: ..." boilerplate headers from explanations
  str = str.replace(/\*\*\s*Step\s*[1-9]\s*[:\-][^*]*\*\*\s*/gi, '');
  str = str.replace(/###\s*Step\s*[1-9]\s*[:\-][^\n<]*\n*/gi, '');
  str = str.replace(/###\s*\d+\.\s*(?:Mathematical Concept & Principle|Scientific Principle|Core Concept|Physical Context|Core Calculation|Theoretical Basis|Key Concept)[:\s]*/gi, '');

  // 1. Extract and preserve all SVG blocks to prevent modifying attributes or coordinates or inserting invalid HTML tags
  const preservedSvgs: string[] = [];
  str = str.replace(/<svg[\s\S]*?<\/svg>/gi, (match) => {
    // Clean any accidental <br> tags that may have been previously injected inside SVG
    const cleanedSvg = match.replace(/<br\s*\/?>/gi, '\n');
    const placeholder = `§§SVGTAG${preservedSvgs.length}§§`;
    preservedSvgs.push(cleanedSvg);
    return placeholder;
  });

  // Convert literal newlines (\\n) and actual newlines (\n) to actual <br/> tags since this is output as HTML
  str = str.replace(/(?:\\n|\n)(?![a-zA-Z])/g, '<br/>');

  // Convert markdown bold (**text**) to HTML <strong>
  str = str.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Convert markdown italic (*text*) to HTML <em>
  str = str.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Convert markdown underline (__text__) to HTML <u>
  str = str.replace(/__([^_]+)__/g, '<u>$1</u>');

  // 2. Restore preserved pristine SVG blocks (wrapped in zoomable wrapper for interactive diagram inspection)
  preservedSvgs.forEach((svg, idx) => {
    let styledSvg = svg;
    if (!/background\s*:/i.test(styledSvg)) {
      if (/style\s*=\s*["']/i.test(styledSvg)) {
        styledSvg = styledSvg.replace(/style\s*=\s*(["'])/i, 'style=$1background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; ');
      } else {
        styledSvg = styledSvg.replace(/<svg\b/i, '<svg style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; display: block; margin: 8px auto;" ');
      }
    }
    if (!/display\s*:/i.test(styledSvg)) {
      if (/style\s*=\s*["']/i.test(styledSvg)) {
        styledSvg = styledSvg.replace(/style\s*=\s*(["'])/i, 'style=$1display: block; max-width: 100%; height: auto; ');
      }
    }
    const wrappedSvg = `<div class="zoomable-diagram-wrapper" style="position: relative; display: block; width: fit-content; max-width: 100%; clear: both; cursor: zoom-in; margin: 12px 0; border-radius: 8px;" title="Click or tap to zoom figure"><span class="zoom-diagram-badge" style="position: absolute; top: 6px; right: 6px; z-index: 2; background: rgba(15,23,42,0.8); color: #ffffff; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; pointer-events: none; display: inline-flex; align-items: center; gap: 4px; backdrop-filter: blur(4px); box-shadow: 0 1px 3px rgba(0,0,0,0.3); letter-spacing: 0.3px;">🔍 Zoom</span>${styledSvg}</div>`;
    str = str.replace(new RegExp(`(?:<br\\s*/?>\\s*)?§§SVGTAG${idx}§§(?:\\s*<br\\s*/?>)?`, 'gi'), wrappedSvg);
  });

  if (RICH_TEXT_CACHE.size >= MAX_MATH_CACHE_SIZE) {
    const firstKey = RICH_TEXT_CACHE.keys().next().value;
    if (firstKey !== undefined) RICH_TEXT_CACHE.delete(firstKey);
  }
  RICH_TEXT_CACHE.set(key, str);

  return str;
}


export function classifyAssertionReasonAnswer(value: any): string {
  if (!value) return '';
  let v = String(value).trim();

  const letterMatch = v.match(/^(?:option\s+)?\(?([A-D])\)?[:.\-\s]?$/i);
  if (letterMatch) return letterMatch[1].toUpperCase();

  v = v.replace(/^option[:\s]*/i, '').toLowerCase();

  const mentionsBoth = /\bboth\b/.test(v);
  const notCorrectExplanation = /not\s+(?:the\s+)?correct explanation/.test(v);
  const isCorrectExplanation = /correct explanation/.test(v) && !notCorrectExplanation;

  if (mentionsBoth && isCorrectExplanation) return 'A';
  if (mentionsBoth && notCorrectExplanation) return 'B';

  const reasonIndex = v.search(/\b(?:reason|r\s+is|r\b[:.\-\s])/i);
  let assertionPart = v;
  let reasonPart = '';
  if (reasonIndex !== -1) {
    assertionPart = v.slice(0, reasonIndex);
    reasonPart = v.slice(reasonIndex);
  }

  const assertionTrue = /\btrue\b/.test(assertionPart);
  const assertionFalse = /\bfalse\b/.test(assertionPart);
  const reasonTrue = /\btrue\b/.test(reasonPart);
  const reasonFalse = /\bfalse\b/.test(reasonPart);

  if (assertionTrue && reasonFalse) return 'C';
  if (assertionFalse && reasonTrue) return 'D';

  const fallback = v.match(/^([a-d])(?:$|[\s).:\-])/i);
  return fallback ? fallback[1].toUpperCase() : v.toUpperCase();
}

export function normalizeOptionAnswer(value: any, options?: any[]): string {
  if (value === undefined || value === null || value === '') return '';

  // If value is a number (0, 1, 2, 3) representing option index
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 26) {
    return String.fromCharCode(65 + value);
  }

  const valueStr = String(value).trim();

  // 1. Direct letter match with optional prefix: "A", "B", "Option A", "(A)", "Option (B)", "A.", "A:"
  const prefixMatch = valueStr.match(/^(?:option\s+)?\(?([A-Z])\)?[:.\-\s]?$/i);
  if (prefixMatch) {
    const letter = prefixMatch[1].toUpperCase();
    if (!options || !options.length) return letter;
    const idx = letter.charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length) return letter;
  }

  // 1b. Check if valueStr represents an Assertion & Reason answer
  if (/both\s+(?:assertion|a)\b/i.test(valueStr) || /\b(?:assertion|a)\s+is\s+(?:true|false)\b/i.test(valueStr)) {
    const arLetter = classifyAssertionReasonAnswer(valueStr);
    if (arLetter && /^[A-D]$/.test(arLetter)) {
      if (!options || !options.length) return arLetter;
      const idx = arLetter.charCodeAt(0) - 65;
      if (idx >= 0 && idx < options.length) return arLetter;
    }
  }

  // 1c. Check if valueStr represents True/False
  if (/^(?:true|t|yes|correct)$/i.test(valueStr)) {
    if (Array.isArray(options) && options.length > 0) {
      const idx = options.findIndex(opt => /^(?:true|t|yes|correct)$/i.test((opt && typeof opt === 'object') ? (opt.text ?? opt.value ?? '') : String(opt)));
      if (idx !== -1) return String.fromCharCode(65 + idx);
    }
    return 'A';
  }
  if (/^(?:false|f|no|incorrect)$/i.test(valueStr)) {
    if (Array.isArray(options) && options.length > 0) {
      const idx = options.findIndex(opt => /^(?:false|f|no|incorrect)$/i.test((opt && typeof opt === 'object') ? (opt.text ?? opt.value ?? '') : String(opt)));
      if (idx !== -1) return String.fromCharCode(65 + idx);
    }
    return 'B';
  }

  // 2. Match against options array by exact text, stripped text, and normalized math-aware text
  if (Array.isArray(options) && options.length > 0) {
    const norm = (s: any) => String(s ?? '').trim().toLowerCase();
    const cleanValNorm = cleanStringForMatch(stripOptionLabel(valueStr));
    const rawValClean = cleanStringForMatch(valueStr);

    const idx = options.findIndex((opt) => {
      const optText = (opt && typeof opt === 'object') ? (opt.text ?? opt.value ?? opt.label ?? '') : String(opt ?? '');
      if (norm(optText) === norm(valueStr)) return true;
      if (norm(stripOptionLabel(optText)) === norm(stripOptionLabel(valueStr))) return true;
      if (rawValClean && cleanStringForMatch(optText) === rawValClean) return true;
      if (cleanValNorm && cleanStringForMatch(stripOptionLabel(optText)) === cleanValNorm) return true;
      if (isOptionMatch(optText, valueStr)) return true;
      return false;
    });
    if (idx !== -1) return String.fromCharCode(65 + idx);
  }

  // 2b. Numeric string representing 0-based option index (e.g. "0", "1", "2")
  if (/^[0-9]+$/.test(valueStr)) {
    const num = parseInt(valueStr, 10);
    if (Array.isArray(options) && options.length > 0) {
      if (num >= 0 && num < options.length) {
        return String.fromCharCode(65 + num);
      }
    } else if (num >= 0 && num < 26) {
      return String.fromCharCode(65 + num);
    }
  }

  // 3. Fallback for single letter A-Z only
  if (/^[A-Z]$/i.test(valueStr)) {
    return valueStr.toUpperCase();
  }

  return valueStr.trim();
}

import { CanonicalQuestionType } from '@/types/question.types';
export type { CanonicalQuestionType };

export const CANONICAL_OBJECTIVE_TYPES: CanonicalQuestionType[] = ['OSC', 'OMC', 'OTF', 'OAR', 'OFB', 'ONE'];
export const CANONICAL_SUBJECTIVE_TYPES: CanonicalQuestionType[] = ['SDF', 'SLP', 'SSA', 'SSR', 'SSN', 'SLA', 'SLN'];

/**
 * Single Source of Truth (SSOT) Canonical Question Type Converter.
 * Deterministically normalizes any input string/alias to its canonical 3-letter uppercase code.
 */
export function toCanonicalQuestionType(type: any): CanonicalQuestionType {
  const t = String(type || '').trim().toUpperCase().replace(/[-\s]/g, '_');

  // Direct canonical codes
  if (t === 'OSC') return 'OSC';
  if (t === 'OMC') return 'OMC';
  if (t === 'OTF') return 'OTF';
  if (t === 'OAR') return 'OAR';
  if (t === 'OFB') return 'OFB';
  if (t === 'ONE') return 'ONE';
  if (t === 'SDF') return 'SDF';
  if (t === 'SLP') return 'SLP';
  if (t === 'SSA') return 'SSA';
  if (t === 'SSR') return 'SSR';
  if (t === 'SSN') return 'SSN';
  if (t === 'SLA') return 'SLA';
  if (t === 'SLN') return 'SLN';

  // Legacy & descriptive names
  if (t === 'SINGLE_MCQ' || t === 'SINGLE_CHOICE' || t === 'MCQ' || t === 'SINGLE') return 'OSC';
  if (t === 'MULTIPLE_MCQ' || t === 'MULTI_MCQ' || t === 'MULTIPLE_CHOICE' || t === 'MULTI_SELECT') return 'OMC';
  if (t === 'TRUE_FALSE' || t === 'TF' || t === 'TRUEFALSE') return 'OTF';
  if (t === 'ASSERTION_REASON' || t === 'AR' || t === 'ASSERTION') return 'OAR';
  if (t === 'FILL_BLANKS' || t === 'FILL_BLANK' || t === 'FIB') return 'OFB';
  if (t === 'NUMERICAL' || t === 'NUMERICAL_OBJ' || t === 'NUM' || t === 'NUMERICAL5') return 'ONE';
  if (t === 'NUMERICAL_SHORT' || t === 'NUM_SHORT') return 'SSN';
  if (t === 'NUMERICAL_LONG' || t === 'NUM_LONG') return 'SLN';
  if (t === 'SUBJECTIVE_SHORT' || t === 'SUB_SHORT' || t === 'SHORT_ANSWER') return 'SSA';
  if (t === 'SUBJECTIVE_LONG' || t === 'SUB_LONG' || t === 'LONG_ANSWER') return 'SLA';
  if (t === 'SUBJECTIVE_REASON' || t === 'SUBJECTIVE_NOTES' || t === 'SCI_REASONING' || t === 'SCIENTIFIC_REASONING' || t === 'SHORT_NOTES' || t === 'NOTES') return 'SSR';
  if (t === 'SUBJECTIVE_DEFINE' || t === 'DEFINITION' || t === 'DEFINE') return 'SDF';
  if (t === 'SUBJECTIVE_LAWS' || t === 'LAWS' || t === 'PRINCIPLES') return 'SLP';

  // Default fallback for unrecognized objective types
  return 'OSC';
}

export function isMultipleChoiceType(type: any): boolean {
  return toCanonicalQuestionType(type) === 'OMC';
}

export function isSingleChoiceType(type: any): boolean {
  return toCanonicalQuestionType(type) === 'OSC';
}

export function isTrueFalseType(type: any): boolean {
  return toCanonicalQuestionType(type) === 'OTF';
}

export function isAssertionReasonType(type: any): boolean {
  return toCanonicalQuestionType(type) === 'OAR';
}

export function isFillBlanksType(type: any): boolean {
  return toCanonicalQuestionType(type) === 'OFB';
}

export function isNumericalType(type: any): boolean {
  const c = toCanonicalQuestionType(type);
  return c === 'ONE' || c === 'SSN' || c === 'SLN';
}

export function isObjectiveType(type: any): boolean {
  return CANONICAL_OBJECTIVE_TYPES.includes(toCanonicalQuestionType(type));
}

export function isSubjectiveType(type: any): boolean {
  return CANONICAL_SUBJECTIVE_TYPES.includes(toCanonicalQuestionType(type));
}

export type CanonicalQuestionVault = 'exam' | 'practice';

/**
 * SSOT Invariant: Resolves a question's canonical vault.
 * The system strictly supports 2 isolated vaults:
 * 1. 'exam'     - Classroom Exams & Official Tests (vault: 'exam', or standard/school/objective)
 * 2. 'practice' - Student Adaptive Practice Sessions (vault: 'practice'; legacy 'mock' maps here)
 */
export function getCanonicalQuestionVault(q: any): CanonicalQuestionVault {
  if (!q) return 'exam';
  const v = String(q.vault || q.pool || '').trim().toLowerCase();
  const c = String(q.examCategory || '').trim().toLowerCase();

  // 1. Authoritative explicit vault/pool takes strict precedence over legacy examCategory
  if (v === 'practice' || v === 'mock') {
    return 'practice';
  }
  if (v === 'exam') {
    return 'exam';
  }

  // 2. Fallback to examCategory only when vault/pool is absent or non-canonical
  if (c === 'practice' || c === 'mock') {
    return 'practice';
  }
  if (c === 'standard' || c === 'school' || c === 'objective') {
    return 'exam';
  }

  return 'exam';
}

/**
 * Strictly checks if a question belongs to the specified target vault.
 * Prevents any cross-category leakage.
 */
export function isQuestionInVault(q: any, targetVault: CanonicalQuestionVault | string): boolean {
  const normTarget = String(targetVault || '').trim().toLowerCase();
  const canonicalTarget: CanonicalQuestionVault =
    (normTarget === 'practice' || normTarget === 'mock')
      ? 'practice'
      : 'exam';
  return getCanonicalQuestionVault(q) === canonicalTarget;
}


export function evaluateQuestionAnswer(type: string, userAnswer: any, correctAnswer: any, options?: any[]): boolean {
  if (isBlank(userAnswer)) return false;
  const canonicalType = toCanonicalQuestionType(type);

  switch (canonicalType) {
    // 1. Multiple Choice (Multi-Select)
    case 'OMC': {
      let rawCorrect = correctAnswer;
      const isMissingCorrect = rawCorrect === undefined || rawCorrect === null || rawCorrect === '' || (Array.isArray(rawCorrect) && rawCorrect.length === 0);
      if (isMissingCorrect && Array.isArray(options) && options.length > 0) {
        const fromOpts = options
          .map((opt, idx) => (opt && typeof opt === 'object' && (opt.isCorrect || opt.correct)) ? String.fromCharCode(65 + idx) : null)
          .filter(Boolean);
        if (fromOpts.length > 0) rawCorrect = fromOpts;
      }

      const userList = parseAnswerList(userAnswer);
      const correctList = parseAnswerList(rawCorrect);

      const userNorm = Array.from(new Set(userList.map(v => normalizeOptionAnswer(v, options)).filter(Boolean))).sort();
      const correctNorm = Array.from(new Set(correctList.map(v => normalizeOptionAnswer(v, options)).filter(Boolean))).sort();

      if (userNorm.length === 0 && correctNorm.length === 0) return false;
      return JSON.stringify(userNorm) === JSON.stringify(correctNorm);
    }

    // 2. Single MCQ
    case 'OSC': {
      let rawCorrect = correctAnswer;
      const isMissingCorrect = rawCorrect === undefined || rawCorrect === null || rawCorrect === '';
      if (isMissingCorrect && Array.isArray(options) && options.length > 0) {
        const fromOpt = options.find((opt: any) => opt && typeof opt === 'object' && (opt.isCorrect || opt.correct));
        if (fromOpt) rawCorrect = fromOpt.text || fromOpt.value || fromOpt.label || '';
      }
      const userNorm = normalizeOptionAnswer(userAnswer, options);
      const correctNorm = normalizeOptionAnswer(rawCorrect, options);
      return Boolean(userNorm && correctNorm && userNorm === correctNorm);
    }

    // 3. True / False
    case 'OTF': {
      const normTF = (val: any) => {
        const s = String(val ?? '').trim().toLowerCase();
        if (s === 'true' || s === 't' || s === '1' || s === 'yes' || s === 'correct') return 'true';
        if (s === 'false' || s === 'f' || s === '0' || s === 'no' || s === 'incorrect') return 'false';
        return s;
      };
      const userNorm = normTF(userAnswer);
      const correctNorm = normTF(correctAnswer);
      if ((userNorm === 'true' || userNorm === 'false') && userNorm === correctNorm) return true;
      if (Array.isArray(options) && options.length > 0) {
        const uOpt = normalizeOptionAnswer(userAnswer, options);
        const cOpt = normalizeOptionAnswer(correctAnswer, options);
        if (Boolean(uOpt && cOpt && uOpt === cOpt)) return true;

        const getTruthFromOpt = (optVal: any) => {
          if (!optVal) return '';
          const s = String(optVal).trim().toUpperCase();
          if (s === 'A' && options.length >= 1) {
            const t0 = typeof options[0] === 'object' ? (options[0].text || options[0].value) : String(options[0]);
            return normTF(t0);
          }
          if (s === 'B' && options.length >= 2) {
            const t1 = typeof options[1] === 'object' ? (options[1].text || options[1].value) : String(options[1]);
            return normTF(t1);
          }
          return normTF(optVal);
        };
        const uTruth = getTruthFromOpt(userAnswer);
        const cTruth = getTruthFromOpt(correctAnswer);
        if ((uTruth === 'true' || uTruth === 'false') && uTruth === cTruth) return true;
      }
      return Boolean(userNorm && correctNorm && userNorm === correctNorm);
    }

    // 4. Assertion & Reason
    case 'OAR': {
      const userNorm = classifyAssertionReasonAnswer(userAnswer);
      const correctNorm = classifyAssertionReasonAnswer(correctAnswer);
      return Boolean(userNorm && correctNorm && userNorm === correctNorm);
    }

    // 5. Fill in the Blanks
    case 'OFB': {
      const cleanU = cleanStringForMatch(userAnswer);
      const cleanC = cleanStringForMatch(correctAnswer);
      if (cleanU && cleanC && cleanU === cleanC) return true;
      const userNorm = String(userAnswer || '').trim().toLowerCase();
      const correctNorm = String(correctAnswer || '').trim().toLowerCase();
      return Boolean(userNorm && correctNorm && userNorm === correctNorm);
    }

    // 6. Numerical Objective
    case 'ONE':
    case 'SSN':
    case 'SLN': {
      if (Array.isArray(options) && options.length > 0) {
        const userNorm = normalizeOptionAnswer(userAnswer, options);
        const correctNorm = normalizeOptionAnswer(correctAnswer, options);
        if (userNorm && correctNorm && userNorm === correctNorm) return true;
      }
      const u = parseFloat(String(userAnswer).replace(/[^0-9.\-]/g, ''));
      const c = parseFloat(String(correctAnswer).replace(/[^0-9.\-]/g, ''));
      if (!isNaN(u) && !isNaN(c) && Math.abs(u - c) <= 0.05) return true;
      return cleanStringForMatch(userAnswer) === cleanStringForMatch(correctAnswer);
    }

    // General fallback for any options-based question or subjective text
    default: {
      if (Array.isArray(options) && options.length > 0) {
        const userNorm = normalizeOptionAnswer(userAnswer, options);
        const correctNorm = normalizeOptionAnswer(correctAnswer, options);
        if (userNorm && correctNorm && userNorm === correctNorm) return true;
      }
      return cleanStringForMatch(userAnswer) === cleanStringForMatch(correctAnswer);
    }
  }
}

export function extractAssertionAndReason(q: any): { assertion: string; reason: string; diagram?: string } {
  if (!q) return { assertion: '', reason: '' };

  let rawAssertion = String(q.assertion || '').trim();
  let rawReason = String(q.reason || '').trim();
  const rawText = String(q.text || '').trim();
  let diagram = String(q.diagram || '').trim();

  // Normalize literal escaped \n and <br> in strings
  const normalizeDelims = (s: string) => s.replace(/\\n/g, '\n').replace(/<br\s*\/?>/gi, '\n');

  let sourceAssertion = normalizeDelims(rawAssertion || rawText);
  let sourceReason = normalizeDelims(rawReason);

  // If diagram is not explicitly provided, extract any SVG/HTML diagram block from the text/assertion
  if (!diagram) {
    const svgMatch = sourceAssertion.match(/(?:<div[^>]*>)?\s*<svg[\s\S]*?<\/svg>\s*(?:<\/div>)?/i);
    if (svgMatch) {
      diagram = svgMatch[0].trim();
      sourceAssertion = sourceAssertion.replace(svgMatch[0], '').trim();
    }
  } else {
    // If diagram was passed, remove it from sourceAssertion if present to avoid duplication
    sourceAssertion = sourceAssertion.replace(diagram, '').trim();
  }

  // Strip common preamble boilerplate sentences like:
  // "Given below are two statements labeled as Assertion (A) and Reason (R):"
  sourceAssertion = sourceAssertion.replace(
    /^(?:(?:Given\s+below\s+are\s+two\s+statements|Two\s+statements\s+are\s+given\s+below|Directions?:?\s*In\s+the\s+following\s+questions?)[^:\n]*[:\n]*)\s*/i,
    ''
  ).trim();

  // Reason split regex: matches variants of Reason (R):, Reason:, (R):, R:, Reason (R), etc., including markdown bold
  const reasonRegex = /(?:(?:\n|^|\s)\s*(?:[*_]{0,3}Reason\s*\((?:R)\)[*_]{0,3}|[*_]{0,3}Reason[*_]{0,3}\s*[:\-]|(?:\(R\)\s*[:\-]?)|(?:R\s*[:\-]|\bR\s*[:\-])))\s*[:\-]?\s*/i;

  if (reasonRegex.test(sourceAssertion)) {
    const parts = sourceAssertion.split(reasonRegex);
    if (parts.length >= 2) {
      sourceAssertion = parts[0].trim();
      if (!sourceReason) {
        sourceReason = parts.slice(1).join(' ').trim();
      }
    }
  } else if (!sourceReason && reasonRegex.test(normalizeDelims(rawText))) {
    let cleanRaw = normalizeDelims(rawText);
    if (diagram) cleanRaw = cleanRaw.replace(diagram, '').trim();
    cleanRaw = cleanRaw.replace(
      /^(?:(?:Given\s+below\s+are\s+two\s+statements|Two\s+statements\s+are\s+given\s+below|Directions?:?\s*In\s+the\s+following\s+questions?)[^:\n]*[:\n]*)\s*/i,
      ''
    ).trim();
    const parts = cleanRaw.split(reasonRegex);
    if (parts.length >= 2) {
      sourceAssertion = parts[0].trim();
      sourceReason = parts.slice(1).join(' ').trim();
    }
  }

  // Strip redundant leading prefixes, markdown wrappers, and HTML tags from assertion
  const cleanAssertion = sourceAssertion
    .replace(/^<\s*(?:strong|b|p|span)[^>]*>/i, '')
    .replace(/^[*_]{1,3}\s*Assertion\s*(\([A-Za-z]\))?\s*[*_]{0,3}\s*[:\-]?\s*/i, '')
    .replace(/^Assertion\s*\((?:A)\)\s*[:\-]?\s*/i, '')
    .replace(/^Assertion\s*[:\-]?\s*/i, '')
    .replace(/^\(?A\)?\s*[:\-]\s*/i, '')
    .replace(/^\(A\)\s*/i, '')
    .replace(/^<\s*\/(?:strong|b|p|span)[^>]*>\s*/i, '')
    .replace(/[*_]{1,3}\s*Reason\s*[*_]{0,3}\s*[:\-]?\s*$/i, '')
    .replace(/^[*_]{1,3}\s*/, '')
    .replace(/[*_]{1,3}\s*$/, '')
    .trim();

  // Strip redundant leading prefixes, markdown wrappers, and HTML tags from reason
  const cleanReason = sourceReason
    .replace(/^<\s*(?:strong|b|p|span)[^>]*>/i, '')
    .replace(/^[*_]{1,3}\s*Reason\s*(\([A-Za-z]\))?\s*[*_]{0,3}\s*[:\-]?\s*/i, '')
    .replace(/^Reason\s*\((?:R)\)\s*[:\-]?\s*/i, '')
    .replace(/^Reason\s*[:\-]?\s*/i, '')
    .replace(/^\(?R\)?\s*[:\-]\s*/i, '')
    .replace(/^\(R\)\s*/i, '')
    .replace(/^<\s*\/(?:strong|b|p|span)[^>]*>\s*/i, '')
    .replace(/^[*_]{1,3}\s*/, '')
    .replace(/[*_]{1,3}\s*$/, '')
    .trim();

  return {
    assertion: cleanAssertion || sourceAssertion || rawText,
    reason: cleanReason || sourceReason || '',
    diagram: diagram || undefined
  };
}

export const CANONICAL_SUBJECT_NAMES: Record<string, string> = {
  // CBSE
  'MGP1': 'Ganit Prakash Part 1',
  'MGP2': 'Ganit Prakash Part 2',
  'CURI': 'Curiosity Science',
  'MGM': 'Mathematics (Ganita Manjari)',
  'SCIE': 'Science (Exploration)',
  'MATH': 'Mathematics',
  'SCI': 'Science',
  // Maharashtra Board
  'MTH': 'Mathematics',
  'MTH1': 'Mathematics Part - 1 (Algebra)',
  'MTH2': 'Mathematics Part - 2 (Geometry)',
  'SCIT': 'Science and Technology',
  'SCIT1': 'Science and Technology Part - 1',
  'SCIT2': 'Science and Technology Part - 2',
};

export function getCanonicalSubjectName(subjectCode?: string, topicCode?: string, chapterName?: string): string {
  if (subjectCode) {
    const clean = subjectCode.trim().toUpperCase();
    if (CANONICAL_SUBJECT_NAMES[clean]) {
      return CANONICAL_SUBJECT_NAMES[clean];
    }
  }
  if (topicCode) {
    const parts = topicCode.split('-');
    if (parts.length >= 3) {
      const code = parts[2].trim().toUpperCase();
      if (CANONICAL_SUBJECT_NAMES[code]) {
        return CANONICAL_SUBJECT_NAMES[code];
      }
    }
  }
  return subjectCode || 'General';
}

export const QUESTION_TYPE_MAP: { [key: string]: { id: string; label: string; code: CanonicalQuestionType; category: 'objective' | 'subjective'; defaultMarks: number } } = {
  // Canonical 3-letter codes
  OSC: { id: 'OSC', label: 'Single Choice MCQ', code: 'OSC', category: 'objective', defaultMarks: 4 },
  OMC: { id: 'OMC', label: 'Multiple Choice MCQ', code: 'OMC', category: 'objective', defaultMarks: 4 },
  OTF: { id: 'OTF', label: 'True / False', code: 'OTF', category: 'objective', defaultMarks: 4 },
  OAR: { id: 'OAR', label: 'Assertion & Reason', code: 'OAR', category: 'objective', defaultMarks: 4 },
  OFB: { id: 'OFB', label: 'Fill in the Blanks', code: 'OFB', category: 'objective', defaultMarks: 4 },
  ONE: { id: 'ONE', label: 'Numerical Objective', code: 'ONE', category: 'objective', defaultMarks: 4 },
  SDF: { id: 'SDF', label: 'Definition (1m)', code: 'SDF', category: 'subjective', defaultMarks: 1 },
  SLP: { id: 'SLP', label: 'Laws & Principles (1m)', code: 'SLP', category: 'subjective', defaultMarks: 1 },
  SSA: { id: 'SSA', label: 'Short Answer (2m)', code: 'SSA', category: 'subjective', defaultMarks: 2 },
  SSR: { id: 'SSR', label: 'Scientific Reasoning / Notes (2m)', code: 'SSR', category: 'subjective', defaultMarks: 2 },
  SSN: { id: 'SSN', label: 'Numerical Short (2m)', code: 'SSN', category: 'subjective', defaultMarks: 2 },
  SLA: { id: 'SLA', label: 'Long Answer (4m)', code: 'SLA', category: 'subjective', defaultMarks: 4 },
  SLN: { id: 'SLN', label: 'Numerical Long (4m)', code: 'SLN', category: 'subjective', defaultMarks: 4 },

  // Legacy mappings for backwards compatibility
  single_mcq: { id: 'single_mcq', label: 'Single Choice MCQ', code: 'OSC', category: 'objective', defaultMarks: 4 },
  multiple_mcq: { id: 'multiple_mcq', label: 'Multiple Choice MCQ', code: 'OMC', category: 'objective', defaultMarks: 4 },
  true_false: { id: 'true_false', label: 'True / False', code: 'OTF', category: 'objective', defaultMarks: 4 },
  assertion_reason: { id: 'assertion_reason', label: 'Assertion & Reason', code: 'OAR', category: 'objective', defaultMarks: 4 },
  fill_blanks: { id: 'fill_blanks', label: 'Fill in the Blanks', code: 'OFB', category: 'objective', defaultMarks: 4 },
  numerical: { id: 'numerical', label: 'Numerical Objective', code: 'ONE', category: 'objective', defaultMarks: 4 },
  numerical_short: { id: 'numerical_short', label: 'Numerical Short (2m)', code: 'SSN', category: 'subjective', defaultMarks: 2 },
  numerical_long: { id: 'numerical_long', label: 'Numerical Long (4m)', code: 'SLN', category: 'subjective', defaultMarks: 4 },
  subjective_short: { id: 'subjective_short', label: 'Short Answer (2m)', code: 'SSA', category: 'subjective', defaultMarks: 2 },
  subjective_long: { id: 'subjective_long', label: 'Long Answer (4m)', code: 'SLA', category: 'subjective', defaultMarks: 4 },
  subjective_reason: { id: 'subjective_reason', label: 'Scientific Reasoning (2m)', code: 'SSR', category: 'subjective', defaultMarks: 2 },
  subjective_notes: { id: 'subjective_notes', label: 'Short Notes (2m)', code: 'SSR', category: 'subjective', defaultMarks: 2 },
  subjective_define: { id: 'subjective_define', label: 'Definition (1m)', code: 'SDF', category: 'subjective', defaultMarks: 1 },
  subjective_laws: { id: 'subjective_laws', label: 'Laws & Principles (1m)', code: 'SLP', category: 'subjective', defaultMarks: 1 },
};

export const OBJECTIVE_QUESTION_TYPES = [
  { id: 'OSC', label: 'Single Choice MCQ (OSC)', code: 'OSC' },
  { id: 'OMC', label: 'Multiple Choice MCQ (OMC)', code: 'OMC' },
  { id: 'OTF', label: 'True / False (OTF)', code: 'OTF' },
  { id: 'OAR', label: 'Assertion & Reason (OAR)', code: 'OAR' },
  { id: 'OFB', label: 'Fill in the Blanks (OFB)', code: 'OFB' },
  { id: 'ONE', label: 'Numerical Objective (ONE)', code: 'ONE' }
];

export const SUBJECTIVE_QUESTION_TYPES = [
  { id: 'SDF', label: 'Definition (SDF - 1m)', code: 'SDF' },
  { id: 'SLP', label: 'Laws & Principles (SLP - 1m)', code: 'SLP' },
  { id: 'SSA', label: 'Short Answer (SSA - 2m)', code: 'SSA' },
  { id: 'SSR', label: 'Scientific Reasoning / Notes (SSR - 2m)', code: 'SSR' },
  { id: 'SSN', label: 'Numerical Short (SSN - 2m)', code: 'SSN' },
  { id: 'SLA', label: 'Long Answer (SLA - 4m)', code: 'SLA' },
  { id: 'SLN', label: 'Numerical Long (SLN - 4m)', code: 'SLN' }
];

/**
 * SSOT Canonical Topic Code Normalizer:
 * Enforces canonical board and subject standards across CBSE and Maharashtra Board.
 * Ensures legacy aliases and known typos are mapped to canonical SSOT keys.
 */
export function normalizeTopicCode(code?: string | null): string {
  if (!code || typeof code !== 'string') return '';
  let normalized = code.trim();
  // Canonicalize legacy MH Class 8 Mathematics subject code: MH-8-MATH -> MH-8-MTH
  if (normalized.startsWith('MH-8-MATH-')) {
    normalized = normalized.replace('MH-8-MATH-', 'MH-8-MTH-');
  }
  // Canonicalize legacy MH Class 8 Chapter 2 topic numbering typo: MH-8-MTH-2-1.1 -> MH-8-MTH-2-2.1
  if (normalized.startsWith('MH-8-MTH-2-1.1')) {
    normalized = normalized.replace('MH-8-MTH-2-1.1', 'MH-8-MTH-2-2.1');
  }
  // Canonicalize legacy MH Class 9 SCIT ch8 typo: MH-9-SCIT-8-1.1 -> MH-9-SCIT-8-8.1.1
  if (normalized === 'MH-9-SCIT-8-1.1') {
    normalized = 'MH-9-SCIT-8-8.1.1';
  }
  return normalized;
}

export function deriveTopicCodeFromQuestionCode(qCode: string): string {
  if (!qCode) return '';
  let cleanCode = qCode.replace(/[-_]\d+$/, '');
  if (cleanCode.startsWith('MH-8-MATH-')) {
    cleanCode = cleanCode.replace('MH-8-MATH-', 'MH-8-MTH-');
  }
  const parts = cleanCode.split(/[-_]/);
  let derived = '';
  if (parts.length >= 5) {
    if (parts[4].includes('.')) {
      derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[3]}-${parts[4]}`;
    } else if (parts.length >= 7 && /^\d+$/.test(parts[4]) && /^\d+$/.test(parts[5]) && /^\d+$/.test(parts[6])) {
      derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[4]}-${parts[5]}.${parts[6]}`;
    } else if (parts.length === 6 && /^\d+$/.test(parts[4]) && /^\d+$/.test(parts[5])) {
      derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[4]}-${parts[4]}.${parts[5]}`;
    } else if (/^\d+$/.test(parts[3]) && parts[4].includes('.')) {
      derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[3]}-${parts[4]}`;
    }
  }
  return normalizeTopicCode(derived);
}

export interface ParsedTopicCode {
  board: string;
  boardCode: string;
  class: string;
  classNum: string;
  subject: string;
  subjectCode: string;
  chapter: string;
  chapterNumber: string;
  topic: string;
  topicNumber: string;
  canonicalTopicCode: string;
}

/**
 * Canonical Topic Code Parser: Guarantees unified parsing across all pages & services.
 * Handles both standard 5-part and reconstructed decimal formats (e.g. MH-9-SCIT-3-3.2 or MH-9-SCIT-3-3-2).
 */
export function parseTopicCode(topicCode?: string | null): ParsedTopicCode | null {
  if (!topicCode || typeof topicCode !== 'string') return null;
  const clean = normalizeTopicCode(topicCode);
  if (!clean.includes('-')) return null;
  const parts = clean.split('-');
  if (parts.length < 3) return null;

  const boardCode = parts[0] || '';
  const board = getCanonicalBoardName(boardCode);
  const cls = parts[1] || '';
  const subjectCode = parts[2] || '';
  const chapterNumber = parts[3] || '';
  
  // Topic number: 5th token or reconstructed from trailing tokens (e.g. 3-2 -> 3.2)
  let topicNumber = parts[4] || '';
  if (parts.length >= 6 && /^\d+$/.test(parts[4]) && /^\d+$/.test(parts[5])) {
    topicNumber = `${parts[4]}.${parts[5]}`;
  } else if (parts.length >= 5 && parts[4]) {
    topicNumber = parts[4];
  }

  const canonicalTopicCode = chapterNumber && topicNumber
    ? `${boardCode}-${cls}-${subjectCode}-${chapterNumber}-${topicNumber}`
    : `${boardCode}-${cls}-${subjectCode}`;

  return {
    board,
    boardCode,
    class: cls,
    classNum: cls,
    subject: subjectCode,
    subjectCode,
    chapter: chapterNumber,
    chapterNumber,
    topic: topicNumber,
    topicNumber,
    canonicalTopicCode
  };
}

export const KATEX_AUTO_RENDER_OPTIONS = {
  delimiters: [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false },
    { left: '\\(', right: '\\)', display: false },
    { left: '\\[', right: '\\]', display: true }
  ],
  ignoredTags: ["script", "noscript", "style", "textarea", "pre", "code", "annotation", "annotation-xml", "svg"],
  throwOnError: false
};

export function robustParseAIJson(rawText: string): any {
  let cleaned = rawText.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');

  // Clean any accidental FormFeed swallowed by JS string literal parser
  cleaned = cleaned.replace(/\x0Crac/g, '\\\\frac');
  cleaned = cleaned.replace(/\f/g, '');

  // Remove trailing commas before ] or }
  cleaned = cleaned.replace(/,\s*([\]}])/g, '$1');

  // 1. Double escape backslashes safely inside string literals without breaking valid JSON escape sequences (\", \\, \n, \t)
  let escapedStr = '';
  let inString = false;
  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    if (char === '"' && (i === 0 || cleaned[i - 1] !== '\\')) {
      inString = !inString;
      escapedStr += char;
    } else if (inString && char === '\\') {
      const nextChar = cleaned[i + 1];
      const afterNext = cleaned[i + 2];
      if (nextChar === '"' || nextChar === '\\') {
        escapedStr += '\\' + nextChar;
        i++; // skip next char
      } else if (nextChar === 'n' && !/[a-zA-Z]/.test(afterNext || '')) {
        escapedStr += '\\n';
        i++;
      } else if (nextChar === 't' && !/[a-zA-Z]/.test(afterNext || '')) {
        escapedStr += '\\t';
        i++;
      } else if (nextChar === 'r' && !/[a-zA-Z]/.test(afterNext || '')) {
        escapedStr += '\\r';
        i++;
      } else {
        escapedStr += '\\\\';
      }
    } else {
      escapedStr += char;
    }
  }
  cleaned = escapedStr;

  // 2. Escape unescaped raw newlines, carriage returns, and tabs inside string literals to prevent bad control character errors
  let sanitizedStr = '';
  inString = false;
  let escaped = false;
  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    if (inString) {
      if (escaped) {
        sanitizedStr += char;
        escaped = false;
      } else if (char === '\\') {
        sanitizedStr += char;
        escaped = true;
      } else if (char === '"') {
        sanitizedStr += char;
        inString = false;
      } else if (char === '\n') {
        sanitizedStr += '\\n';
      } else if (char === '\r') {
        sanitizedStr += '\\r';
      } else if (char === '\t') {
        sanitizedStr += '\\t';
      } else {
        const code = char.charCodeAt(0);
        if (code < 32) {
          sanitizedStr += '\\u' + code.toString(16).padStart(4, '0');
        } else {
          sanitizedStr += char;
        }
      }
    } else {
      if (char === '"') {
        inString = true;
      }
      sanitizedStr += char;
    }
  }
  cleaned = sanitizedStr;

  const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try {
      return JSON.parse(arrayMatch[0]);
    } catch (e: any) {
      console.warn("Array parse failed in robustParseAIJson:", e.message);
    }
  }

  const objectMatch = cleaned.match(/\{[\s\S]*\}/);
  if (objectMatch) {
    try {
      const obj = JSON.parse(objectMatch[0]);
      return obj.questions || [obj];
    } catch (e: any) {
      console.warn("Object parse failed in robustParseAIJson:", e.message);
    }
  }

  throw new Error('No valid JSON array or object could be extracted from response.');
}

export function parseAiSolutionsMap(rawText: string): Record<string, string> {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Input text is empty');
  }

  let text = rawText.trim();

  // Find the JSON object { ... } in text. If user pasted prompt + questions array + solution json + user comments,
  // extract the JSON object mapping questionCode to solution string.
  let candidateJsonStr = '';
  const lastOpenBrace = text.lastIndexOf('{');
  const lastCloseBrace = text.lastIndexOf('}');

  if (lastOpenBrace !== -1 && lastCloseBrace > lastOpenBrace) {
    candidateJsonStr = text.substring(lastOpenBrace, lastCloseBrace + 1);
  } else {
    candidateJsonStr = text;
  }

  let cleaned = candidateJsonStr.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
  cleaned = cleaned.replace(/,\s*([\]}])/g, '$1');

  let escapedStr = '';
  let inString = false;
  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    if (char === '"' && (i === 0 || cleaned[i - 1] !== '\\')) {
      inString = !inString;
      escapedStr += char;
    } else if (inString && char === '\\') {
      const nextChar = cleaned[i + 1];
      const afterNext = cleaned[i + 2];
      if (nextChar === '"' || nextChar === '\\') {
        escapedStr += '\\' + nextChar;
        i++;
      } else if (nextChar === 'n' && !/[a-zA-Z]/.test(afterNext || '')) {
        escapedStr += '\\n';
        i++;
      } else if (nextChar === 't' && !/[a-zA-Z]/.test(afterNext || '')) {
        escapedStr += '\\t';
        i++;
      } else if (nextChar === 'r' && !/[a-zA-Z]/.test(afterNext || '')) {
        escapedStr += '\\r';
        i++;
      } else {
        escapedStr += '\\\\';
      }
    } else {
      escapedStr += char;
    }
  }
  cleaned = escapedStr;

  let sanitizedStr = '';
  inString = false;
  let escaped = false;
  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    if (inString) {
      if (escaped) {
        sanitizedStr += char;
        escaped = false;
      } else if (char === '\\') {
        sanitizedStr += char;
        escaped = true;
      } else if (char === '"') {
        sanitizedStr += char;
        inString = false;
      } else if (char === '\n') {
        sanitizedStr += '\\n';
      } else if (char === '\r') {
        sanitizedStr += '\\r';
      } else if (char === '\t') {
        sanitizedStr += '\\t';
      } else {
        const code = char.charCodeAt(0);
        if (code < 32) {
          sanitizedStr += '\\u' + code.toString(16).padStart(4, '0');
        } else {
          sanitizedStr += char;
        }
      }
    } else {
      if (char === '"') {
        inString = true;
      }
      sanitizedStr += char;
    }
  }

  let parsedObj: any = null;
  try {
    parsedObj = JSON.parse(sanitizedStr);
  } catch (e: any) {
    const map: Record<string, string> = {};
    const kvRegex = /"([A-Za-z0-9_\-\.]+)"\s*:\s*"([\s\S]*?)"(?=\s*,\s*"|\s*\}\s*$)/g;
    let match;
    while ((match = kvRegex.exec(rawText)) !== null) {
      map[match[1]] = match[2].replace(/\\n/g, '\n').replace(/\\"/g, '"');
    }
    if (Object.keys(map).length > 0) {
      return map;
    }
    throw new Error(`Failed to parse solutions JSON: ${e.message}`);
  }

  if (typeof parsedObj === 'object' && parsedObj !== null && !Array.isArray(parsedObj)) {
    return parsedObj;
  }

  throw new Error('Parsed result is not a valid key-value JSON object.');
}

export function smartJsonParse(str: string): any {
  const fixed = str.replace(/\\/g, '\\\\').replace(/\\\\\\\\/g, '\\\\');
  try {
    return JSON.parse(fixed);
  } catch (e) {
    return JSON.parse(str);
  }
}

function restoreLatex(obj: any): any {
  if (typeof obj === 'string') {
    return obj.replace(/\\\\/g, '\\');
  }
  if (Array.isArray(obj)) {
    return obj.map(restoreLatex);
  }
  if (obj && typeof obj === 'object') {
    const copy: any = {};
    Object.keys(obj).forEach(k => {
      copy[k] = restoreLatex(obj[k]);
    });
    return copy;
  }
  return obj;
}

export function cleanOptionPrefix(str: string): string {
  if (!str) return '';
  let s = stripCitations(String(str)).replace(/\\s\{\d+\}/g, '').trim();

  // Guard against ratios (e.g. "1:4", "2:1", "4:5:6"), decimals ("1.5"), or ranges ("1-4")
  if (/^\d+(?::\d+)+/.test(s) || /^\d+\.\d+/.test(s) || /^\d+-\d+/.test(s)) {
    return s;
  }

  return s
    .replace(/^(?:Option\s+[A-D0-9][:\.\-\)]\s*|\(?[A-D]\)[\.:\-]?\s*|\([1-4]\)\s*|[A-D][\.:\-]\s+|[1-4][\.\)]\s+)/i, '')
    .trim();
}

export function normalizeOptionText(str: string): string {
  return cleanOptionPrefix(str)
    .replace(/\\\\/g, '\\') // convert double backslashes to single
    .replace(/\s+/g, ' ')   // normalize whitespace
    .trim()
    .toLowerCase();
}

/**
 * Fast Levenshtein distance for short to medium strings.
 */
function calcLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 4) return Math.abs(m - n);

  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  let curr = new Array(n + 1).fill(0);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const temp = prev;
    prev = curr;
    curr = temp;
  }
  return prev[n];
}

/**
 * Checks whether two options are duplicates or near-identical variants
 * (differing by only minor typos, 1-2 letters, filler words, trailing punctuation, or trivial spacing).
 * Safeguards legitimate opposite / antonym pairs in science (e.g., 'increase' vs 'decrease', 'concave' vs 'convex', 'cation' vs 'anion').
 */
function areOptionsTooSimilar(rawA: any, rawB: any): { tooSimilar: boolean; reason?: string } {
  if (rawA === undefined || rawA === null || rawB === undefined || rawB === null) {
    return { tooSimilar: false };
  }
  const sA = (typeof rawA === 'object' ? (rawA.text || rawA.value || '') : String(rawA)).trim();
  const sB = (typeof rawB === 'object' ? (rawB.text || rawB.value || '') : String(rawB)).trim();
  if (!sA || !sB) return { tooSimilar: false };

  // 1. Exact string match
  if (sA === sB) {
    return { tooSimilar: true, reason: 'Identical options' };
  }

  const cleanA = cleanOptionPrefix(sA).replace(/\\\\/g, '\\').replace(/\s+/g, ' ').trim();
  const cleanB = cleanOptionPrefix(sB).replace(/\\\\/g, '\\').replace(/\s+/g, ' ').trim();

  // 2. Exact match after cleaning option prefix ("A. ", "(B)", "Option A: ", etc.)
  if (cleanA === cleanB) {
    return { tooSimilar: true, reason: 'Identical text after prefix removal' };
  }

  // 3. Normalized string match (stripping LaTeX formatting, math delimiters, casing, extra whitespace)
  // Preserve essential math signs (+, -, =) so that opposite formulas like C_nH_{2n+2} vs C_nH_{2n-2} remain distinct
  const normMathSigns = (s: string) => cleanStringForMatch(s.replace(/\+/g, '_plus_').replace(/-/g, '_minus_').replace(/=/g, '_equals_'));
  const normA = normMathSigns(cleanA);
  const normB = normMathSigns(cleanB);
  if (normA && normB && normA === normB) {
    return { tooSimilar: true, reason: 'Identical text after math and formatting normalization' };
  }

  // 3b. Ratio format check (e.g. "1:4", "2:1", "4:5:6" or math formatted "\(1:4\)")
  const isRatioPattern = /^\\?\(?[0-9]+(?::[0-9]+)+\\?\)?$/;
  const isRatioA = isRatioPattern.test(normA);
  const isRatioB = isRatioPattern.test(normB);
  if (isRatioA && isRatioB) {
    if (normA === normB) {
      return { tooSimilar: true, reason: 'Identical ratio options' };
    }
    return { tooSimilar: false };
  }

  // 3c. Mathematical fraction or division check (e.g. "\frac{3}{7}", "3/7", "\( \frac{7}{3} \)")
  const parseFraction = (str: string): { num: number; den: number } | null => {
    const cleanStr = str.replace(/\\\(|\\\)/g, '').trim();
    if (cleanStr.includes(',')) return null; // Ordered pairs e.g. (3/2, 0) vs (0, 3/2) are distinct points
    if (/[<>]/.test(cleanStr) || /\\le|\\ge/.test(cleanStr)) return null; // Inequalities e.g. 3/5 > 4/7 vs 3/5 < 4/7 are distinct statements
    if (cleanStr.includes('\\sqrt') || cleanStr.includes('sqrt')) return null; // Radical expressions e.g. \sqrt{6}/2 vs 3/2 are distinct
    // LaTeX \frac{a}{b} - match only standalone or assigned fraction
    const fracMatch = cleanStr.match(/(?:^|[=:]\s*)([+-]?)\\frac\s*\{([+-]?\d+(?:\.\d+)?)\}\s*\{([+-]?\d+(?:\.\d+)?)\}\s*$/);
    if (fracMatch) {
      const sign = fracMatch[1] === '-' ? -1 : 1;
      const num = sign * parseFloat(fracMatch[2]);
      const den = parseFloat(fracMatch[3]);
      if (!isNaN(num) && !isNaN(den) && den !== 0) return { num, den };
    }
    // Simple a/b fraction
    const slashMatch = cleanStr.match(/^\(?([+-]?\d+(?:\.\d+)?)\s*\/\s*([+-]?\d+(?:\.\d+)?)\)?$/);
    if (slashMatch) {
      const num = parseFloat(slashMatch[1]);
      const den = parseFloat(slashMatch[2]);
      if (!isNaN(num) && !isNaN(den) && den !== 0) return { num, den };
    }
    return null;
  };

  const fracA = parseFraction(cleanA);
  const fracB = parseFraction(cleanB);
  if (fracA && fracB) {
    const valA = fracA.num / fracA.den;
    const valB = fracB.num / fracB.den;
    if (Math.abs(valA - valB) < 1e-6) {
      return { tooSimilar: true, reason: `Mathematically identical fractions (${cleanA} vs ${cleanB})` };
    }
    return { tooSimilar: false };
  }

  // 3d. Algebraic / formula fraction check (e.g. \frac{360^\circ}{e} vs \frac{e}{360^\circ} or \frac{180^\circ}{e})
  const extractAlgebraicFraction = (str: string): { num: string; den: string } | null => {
    const cleanStr = str.replace(/\\\(|\\\)/g, '').trim();
    const fracMatch = cleanStr.match(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/);
    if (fracMatch) {
      return {
        num: cleanStringForMatch(fracMatch[1]),
        den: cleanStringForMatch(fracMatch[2])
      };
    }
    return null;
  };

  const algFracA = extractAlgebraicFraction(cleanA);
  const algFracB = extractAlgebraicFraction(cleanB);
  if (algFracA && algFracB) {
    // If reciprocals (numerator <-> denominator inverted, e.g. 360/e vs e/360), they are distinct valid choices!
    if (algFracA.num === algFracB.den && algFracA.den === algFracB.num && algFracA.num !== algFracA.den) {
      return { tooSimilar: false };
    }
    // If numerators differ or denominators differ (e.g. 360/e vs 180/e), they are distinct choices!
    if (algFracA.num !== algFracB.num || algFracA.den !== algFracB.den) {
      return { tooSimilar: false };
    }
  }

  // 3e. Algebraic variable equality check (e.g. \(x = c\) vs \(y = c\) or x = 5 vs y = 5)
  // Equations with distinct variables (e.g. x vs y) represent distinct geometric lines or axes!
  const eqVarA = cleanA.replace(/\\\(|\\\)/g, '').trim().match(/^([a-zA-Z])\s*=\s*(.+)$/);
  const eqVarB = cleanB.replace(/\\\(|\\\)/g, '').trim().match(/^([a-zA-Z])\s*=\s*(.+)$/);
  if (eqVarA && eqVarB) {
    if (eqVarA[1].toLowerCase() !== eqVarB[1].toLowerCase()) {
      return { tooSimilar: false };
    }
  }

  // 4. EXEMPTION: Chemical / algebraic formulas differing by mathematical operators (+, -, =)
  // e.g. C_nH_{2n+2} vs C_nH_{2n-2} vs C_nH_{2n}
  const signsA = cleanA.match(/[+\-=]/g)?.join('') || '';
  const signsB = cleanB.match(/[+\-=]/g)?.join('') || '';
  if (signsA !== signsB && (signsA.length > 0 || signsB.length > 0)) {
    return { tooSimilar: false };
  }

  // 5. EXEMPTION: Chemical formulas, organic compound subscripts, temperatures, or options differing by digits/numbers
  const digitsA = cleanA.match(/\d+/g)?.join('') || '';
  const digitsB = cleanB.match(/\d+/g)?.join('') || '';
  if (digitsA !== digitsB && (digitsA.length > 0 || digitsB.length > 0)) {
    // Distinct numbers/subscripts (e.g. C2H4 vs C2H6, 61°C vs 78°C) are valid distinct choices, NOT typos
    return { tooSimilar: false };
  }

  // 6. EXEMPTION: IUPAC Organic Chemistry homologous series suffixes (-ane, -ene, -yne, -ol, -al, -one, -oic)
  // e.g. Propane vs Propene vs Propyne, Methane vs Methanol, Ethanal vs Ethanol
  const organicSuffixes = ['ane', 'ene', 'yne', 'anol', 'anal', 'anone', 'anoic', 'ol', 'al', 'one', 'oic'];
  const hasOrganicSuffixA = organicSuffixes.some(s => cleanA.endsWith(s));
  const hasOrganicSuffixB = organicSuffixes.some(s => cleanB.endsWith(s));
  if (hasOrganicSuffixA && hasOrganicSuffixB) {
    // Check if the root stem is identical but suffixes are distinct valid IUPAC classes
    for (const sA of organicSuffixes) {
      if (cleanA.endsWith(sA)) {
        const stemA = cleanA.slice(0, -sA.length);
        for (const sB of organicSuffixes) {
          if (cleanB.endsWith(sB) && sA !== sB) {
            const stemB = cleanB.slice(0, -sB.length);
            if (stemA === stemB || stemA.replace(/[aeiou]$/, '') === stemB.replace(/[aeiou]$/, '')) {
              // Valid distinct homologous series compounds (e.g. Propene vs Propane vs Propyne)
              return { tooSimilar: false };
            }
          }
        }
      }
    }
  }

  // 7. Punctuation and whitespace stripped lowercase (preserving mathematical operators and signs)
  const stripPunct = (s: string) => s.toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/-/g, ' minus ')
    .replace(/=/g, ' equals ')
    .replace(/[.,;:!?'"()[\]{}\\/`~*^%$#@&_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const punctA = stripPunct(cleanA);
  const punctB = stripPunct(cleanB);
  if (punctA && punctB && punctA === punctB) {
    return { tooSimilar: true, reason: 'Identical text differing only by punctuation or spacing' };
  }

  // 8. Numerical equivalence check
  // Matches pure numbers or numbers with identical units (e.g. "12", "12.0", "12 cm", "12.0 cm", "0.5", "0.50")
  const numMatchA = cleanA.match(/^([-+]?[0-9]*\.?[0-9]+)\s*([a-zA-Z/°µ%^0-9-]*)$/);
  const numMatchB = cleanB.match(/^([-+]?[0-9]*\.?[0-9]+)\s*([a-zA-Z/°µ%^0-9-]*)$/);
  if (numMatchA && numMatchB) {
    const valA = parseFloat(numMatchA[1]);
    const valB = parseFloat(numMatchB[1]);
    const unitA = (numMatchA[2] || '').toLowerCase().trim();
    const unitB = (numMatchB[2] || '').toLowerCase().trim();
    if (!isNaN(valA) && !isNaN(valB) && unitA === unitB) {
      if (Math.abs(valA - valB) < 1e-6) {
        return { tooSimilar: true, reason: `Numerically identical values (${cleanA} vs ${cleanB})` };
      }
      // Both are numeric with distinct values -> clearly distinct options!
      return { tooSimilar: false };
    }
  }

  // 9. Short strings (<= 3 chars, e.g. 'A' vs 'B', 'n' vs 'N', '10' vs '20')
  // For short strings, do not do fuzzy/Levenshtein matching
  if (punctA.length <= 3 || punctB.length <= 3) {
    return { tooSimilar: false };
  }

  // Known scientific antonym / opposite pairs that differ by small edit distance
  // (e.g. "increase" vs "decrease", "concave" vs "convex", "cation" vs "anion")
  const KNOWN_ANTONYMS: [string, string][] = [
    ['increase', 'decrease'],
    ['increases', 'decreases'],
    ['increased', 'decreased'],
    ['increasing', 'decreasing'],
    ['concave', 'convex'],
    ['cation', 'anion'],
    ['cations', 'anions'],
    ['inward', 'outward'],
    ['internal', 'external'],
    ['import', 'export'],
    ['converging', 'diverging'],
    ['convergent', 'divergent'],
    ['endothermic', 'exothermic'],
    ['aerobic', 'anaerobic'],
    ['positive', 'negative'],
    ['clockwise', 'anticlockwise'],
    ['clockwise', 'counterclockwise'],
    ['reversible', 'irreversible'],
    ['homogeneous', 'heterogeneous'],
    ['saturated', 'unsaturated'],
    ['real', 'virtual'],
    ['erect', 'inverted'],
    ['dominant', 'recessive'],
    ['soluble', 'insoluble'],
    ['conductor', 'insulator'],
    ['acidic', 'basic'],
    ['anode', 'cathode'],
    ['sss test', 'sas test'],
    ['sss test', 'asa test'],
    ['sss test', 'aas test'],
    ['sas test', 'asa test'],
    ['sas test', 'aas test'],
    ['asa test', 'aas test'],
    ['sss criterion', 'sas criterion'],
    ['sss criterion', 'asa criterion'],
    ['sas criterion', 'asa criterion'],
    ['x-axis', 'y-axis'],
    ['x axis', 'y axis'],
    ['x minus axis', 'y minus axis'],
    ['quadrant i', 'quadrant ii'],
    ['quadrant iii', 'quadrant iv'],
    ['quadrant i', 'quadrant iv'],
    ['quadrant ii', 'quadrant iii'],
    ['quadrant 1', 'quadrant 2'],
    ['quadrant 3', 'quadrant 4'],
    ['quadrant 1', 'quadrant 4'],
    ['quadrant 2', 'quadrant 3']
  ];

  const isAntonymPair = KNOWN_ANTONYMS.some(([ant1, ant2]) => 
    (punctA.includes(ant1) && punctB.includes(ant2)) ||
    (punctA.includes(ant2) && punctB.includes(ant1))
  );
  if (isAntonymPair) {
    return { tooSimilar: false };
  }

  // 10. Stop-word & minor filler word normalization
  // e.g., "photosynthesis" vs "the photosynthesis", "it increases" vs "increases"
  const STOP_WORDS = new Set(['a', 'an', 'the', 'it', 'is', 'its', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'with', 'that', 'this', 'are', 'be', 'as']);
  const tokensA = punctA.split(' ').filter(w => !STOP_WORDS.has(w));
  const tokensB = punctB.split(' ').filter(w => !STOP_WORDS.has(w));
  const coreA = tokensA.join(' ');
  const coreB = tokensB.join(' ');

  if (coreA && coreB && coreA === coreB) {
    return { tooSimilar: true, reason: `Options differ only by filler words ("${cleanA}" vs "${cleanB}")` };
  }

  // 11. Plural / inflection check on single-word or short phrases
  // e.g. "chloroplast" vs "chloroplasts", "mitochondrion" vs "mitochondria", "chromosome" vs "chromosomes"
  if (tokensA.length === 1 && tokensB.length === 1) {
    const wA = tokensA[0];
    const wB = tokensB[0];
    if (wA.length >= 4 && wB.length >= 4) {
      if (wA + 's' === wB || wB + 's' === wA || wA + 'es' === wB || wB + 'es' === wA) {
        return { tooSimilar: true, reason: `Singular/plural duplicate ("${cleanA}" vs "${cleanB}")` };
      }
      if ((wA.endsWith('on') && wB.endsWith('a') && wA.slice(0, -2) === wB.slice(0, -1)) ||
          (wB.endsWith('on') && wA.endsWith('a') && wB.slice(0, -2) === wA.slice(0, -1))) {
        return { tooSimilar: true, reason: `Singular/plural duplicate ("${cleanA}" vs "${cleanB}")` };
      }
    }
  }

  // 12. Levenshtein edit distance check on normalized non-numeric strings (typo detection)
  // For strings with length >= 5:
  // - 1 edit difference (e.g. "photosynthesis" vs "photosynthesiss" or "photosyntheis")
  // - 2 edits difference if length >= 10 and ratio <= 0.15
  const maxLen = Math.max(punctA.length, punctB.length);
  if (maxLen >= 5) {
    const dist = calcLevenshtein(punctA, punctB);
    if (dist === 1 && maxLen >= 5) {
      return { tooSimilar: true, reason: `Near-identical options differing by only 1 letter/typo ("${cleanA}" vs "${cleanB}")` };
    }
    if (dist === 2 && maxLen >= 10) {
      const ratio = dist / maxLen;
      if (ratio <= 0.15) {
        return { tooSimilar: true, reason: `Near-identical options differing by only 2 characters ("${cleanA}" vs "${cleanB}")` };
      }
    }
  }

  // 13. Token overlap for multi-word prose options (>= 3 words)
  // If two options have >= 3 words and share >= 85% of tokens in common
  if (tokensA.length >= 3 && tokensB.length >= 3) {
    // If the options are mathematical expressions or contain fractions, equations, powers, or LaTeX commands,
    // word/token order is mathematically decisive (e.g. \frac{a}{b} vs \frac{b}{a}, a - b vs b - a, n = 360/e vs n = e/360).
    const isMathFormula = (s: string) => /\\frac|\\sqrt|[=+\-*/^_]|\\[a-zA-Z]+|\d+\s*[\/:]\s*\d+/.test(s);
    if (isMathFormula(cleanA) || isMathFormula(cleanB)) {
      // For mathematical formulas, do not rely on bag-of-words token overlap.
      // Strict equality and fraction equivalence were already checked in steps 1, 2, and 3.
      return { tooSimilar: false };
    }
    const setA = new Set(tokensA);
    const setB = new Set(tokensB);
    let intersection = 0;
    setA.forEach(t => { if (setB.has(t)) intersection++; });
    const dice = (2 * intersection) / (tokensA.length + tokensB.length);
    if (dice >= 0.85) {
      return { tooSimilar: true, reason: `Options share virtually identical wording ("${cleanA}" vs "${cleanB}")` };
    }
  }

  return { tooSimilar: false };
}

/**
 * Robustly matches an option against a target answer string.
 * Respects exact matches and case-sensitivity for short scientific units/symbols (e.g. 'n' vs 'N', 'm' vs 'M', 'Pa').
 */
export function isOptionMatch(opt: any, target: any): boolean {
  if (opt === undefined || opt === null || target === undefined || target === null) return false;
  if (typeof opt === 'object' && opt !== null) {
    const targetStr = String(target).trim();
    if (opt.id && String(opt.id).trim().toUpperCase() === targetStr.toUpperCase()) {
      return true;
    }
    if (opt.text && isOptionMatch(opt.text, target)) {
      return true;
    }
    if (opt.value && isOptionMatch(opt.value, target)) {
      return true;
    }
    return false;
  }
  const optStr = String(opt).trim();
  const targetStr = String(target).trim();
  if (optStr === targetStr) return true;
  
  const cleanOpt = cleanOptionPrefix(optStr).trim();
  const cleanTarget = cleanOptionPrefix(targetStr).trim();
  if (cleanOpt === cleanTarget) return true;

  // For short symbols/units (<= 3 chars, e.g. 'n' vs 'N', 'm' vs 'M', 'Pa') or LaTeX/math expressions, require exact case
  if (cleanOpt.length <= 3 || cleanTarget.length <= 3 || /[\\_{}^$]/.test(cleanOpt) || /[\\_{}^$]/.test(cleanTarget)) {
    return cleanOpt === cleanTarget;
  }

  return normalizeOptionText(cleanOpt) === normalizeOptionText(cleanTarget) || cleanStringForMatch(cleanOpt) === cleanStringForMatch(cleanTarget);
}

export function validateQuestion(q: any, questionType: 'objective' | 'subjective' | 'all_in_one' | 'dual_track' | string): string[] {
  const errors: string[] = [];
  
  if (!q.text || !String(q.text).trim()) {
    errors.push('Missing question text.');
  }

  const textStr = String(q.text || '');
  const solStr = String(q.solution || '');

  // 1. Check for synthetic placeholder patterns in question text, options, or solution
  const forbiddenPatterns = [
    /\[cite[:\s\d]/i,
    /Option\s+[A-D]\s*\(/i,
    /High-rigor competitive problem/i,
    /\[OLYMPIAD\s*\/\s*FOUNDATION\s*HOTS\]/i,
    /variable\s+[A-D]\s+is/i,
    /parameter\s+[A-D]\s+is/i,
    /Calculate the resultant value when/i,
    /Given primary variable\s*=/i,
    /Given secondary parameter\s*=/i,
    /Option\s+[A-D]$/i,
    /evaluate\s+.*variant\s+\d+/i,
    /for topic\s+.*,\s+evaluate/i,
    /evaluate\s+(science|math|physics|chemical|biological|taxonomic|property|concept|geometric|mensuration)\s+variant/i,
    /evaluate\s+problem\s+variant/i,
    /\bvariant\s+\d+\b/i,
    /fundamental scientific property/i,
    /undefined condition/i,
    /negligible quantity/i,
    /conceptual deduction confirms scientific validity/i,
    /principle is valid\b/i
  ];

  for (const pat of forbiddenPatterns) {
    if (pat.test(textStr) || pat.test(solStr)) {
      errors.push(`Flagged synthetic/placeholder content detected matching pattern: ${pat.toString()}`);
      break;
    }
  }

  // Normalize type
  const rawType = q.type || q.qtype || '';
  const canonicalType = toCanonicalQuestionType(rawType);
  const isSubjective = questionType === 'subjective' || 
    (questionType === 'all_in_one' && (isSubjectiveType(canonicalType) || (q.marks && !q.options?.length && canonicalType !== 'ONE')));

  // Check for phantom diagram / figure references without image or SVG figure
  const hasFigure = Boolean(q.imageUrl || q.figureUrl || q.figureSvg || textStr.includes('<svg'));
  if (!hasFigure) {
    const phantomRegex = /\b(as shown in the (figure|diagram|image|illustration|graph|circuit)|refer to the (figure|diagram|image|table)|in the given (figure|diagram|graph|circuit)|shown in the diagram below|see figure below)\b/i;
    if (phantomRegex.test(textStr)) {
      errors.push('Phantom figure reference detected without an uploaded image or SVG figure. Attach a figure or remove diagram references.');
    }
  }

  // Check for SVG figure label hallucinations and visual collision
  if (textStr.includes('<svg')) {
    const svgMatch = textStr.match(/<svg[\s\S]*?<\/svg>/i);
    if (svgMatch) {
      const svgStr = svgMatch[0];
      const stemWithoutSvg = textStr.replace(/<svg[\s\S]*?<\/svg>/gi, '');

      // 1. Extract named triangles/quadrilaterals from question stem
      const figureRegex = /(?:\\triangle|\\Delta|triangle|quadrilateral|parallelogram|rectangle|rhombus|trapezium)\s*(?:\{([A-Z]{3,4})\}|([A-Z]{3,4})\b)/gi;
      const stemPolygons: string[] = [];
      let match: RegExpExecArray | null;
      const COMMON_NON_SHAPES = new Set(['WHEN', 'THEN', 'WHAT', 'EACH', 'FIND', 'TRUE', 'SIDE', 'AREA', 'EVER', 'TRIG', 'WITH', 'FROM', 'THAT', 'HAVE', 'HAS', 'MUST', 'WILL', 'SOME', 'SUCH', 'INTO', 'WHOSE', 'HAVING', 'WHERE', 'GIVEN', 'ARE', 'TEST', 'TESTS', 'FOR', 'SUM', 'PAIR', 'SETS', 'SAME', 'BOTH', 'ONLY', 'FOUR', 'LINE', 'RAYS', 'VIEW', 'AND', 'THE', 'NOT', 'BUT', 'CAN', 'OUT']);
      while ((match = figureRegex.exec(stemWithoutSvg)) !== null) {
        const rawPoly = (match[1] || match[2] || '').trim();
        // Only treat actual uppercase vertex sequences (e.g. ABC, PQRS) as polygon labels, never lowercase words like "and"
        if (/^[A-Z]{3,4}$/.test(rawPoly) && !COMMON_NON_SHAPES.has(rawPoly)) {
          stemPolygons.push(rawPoly);
        }
      }

      // 2. Extract vertex letter labels from <text>...</text> in the SVG
      const textRegex = /<text[^>]*>([A-Za-z0-9\s°\-+=]+)<\/text>/gi;
      const svgLabels: string[] = [];
      while ((match = textRegex.exec(svgStr)) !== null) {
        const labelText = match[1].trim();
        if (/^[A-Z]$/.test(labelText)) {
          svgLabels.push(labelText);
        }
      }

      // 3. Detect figure label hallucinations (stem names figures with one set of letters, but SVG has completely alien letters)
      if (stemPolygons.length >= 1 && svgLabels.length >= 3) {
        const stemLetters = new Set(stemPolygons.join('').split(''));
        const alienLabels = Array.from(new Set(svgLabels.filter(l => !stemLetters.has(l))));
        const missingStemLetters = Array.from(stemLetters).filter(l => !svgLabels.includes(l));

        if (alienLabels.length >= 2 && missingStemLetters.length >= 2) {
          errors.push(
            `Figure label mismatch: Question stem specifies figure(s) with vertices (${Array.from(stemLetters).join(', ')}), but the embedded SVG diagram uses mismatched/hallucinated labels (${alienLabels.join(', ')}). All SVG vertex labels must strictly match the figures named in the question.`
          );
        }
      }

      // 4. Detect visual label collisions in SVG (<text> coordinates placed too close together)
      const coordRegex = /<text[^>]*x=['"]([0-9.]+)['"][^>]*y=['"]([0-9.]+)['"][^>]*>([^<]+)<\/text>/gi;
      const labelCoords: { text: string; x: number; y: number }[] = [];
      while ((match = coordRegex.exec(svgStr)) !== null) {
        const t = match[3].trim();
        if (t.length <= 4) {
          labelCoords.push({ text: t, x: parseFloat(match[1]), y: parseFloat(match[2]) });
        }
      }
      for (let i = 0; i < labelCoords.length; i++) {
        for (let j = i + 1; j < labelCoords.length; j++) {
          const l1 = labelCoords[i];
          const l2 = labelCoords[j];
          const dx = Math.abs(l1.x - l2.x);
          const dy = Math.abs(l1.y - l2.y);
          if (dx < 16 && dy < 12) {
            errors.push(
              `Overlapping SVG labels: Labels '${l1.text}' and '${l2.text}' are placed too close (${Math.round(dx)}px apart) and will collide visually. Ensure adequate spacing between shapes and vertex labels.`
            );
            break;
          }
        }
      }
    }
  }

  // Check for duplicate or near-identical options in MCQs (skip fixed canonical OAR A/B/C/D templates)
  if (canonicalType !== 'OAR' && Array.isArray(q.options) && q.options.length >= 2) {
    const rawOptions = q.options;
    const duplicatePairs: string[] = [];

    for (let i = 0; i < rawOptions.length; i++) {
      for (let j = i + 1; j < rawOptions.length; j++) {
        const check = areOptionsTooSimilar(rawOptions[i], rawOptions[j]);
        if (check.tooSimilar) {
          const letterI = String.fromCharCode(65 + i);
          const letterJ = String.fromCharCode(65 + j);
          duplicatePairs.push(`Option ${letterI} and Option ${letterJ} (${check.reason || 'duplicate'})`);
        }
      }
    }

    if (duplicatePairs.length > 0) {
      errors.push(`Duplicate or near-identical options detected: ${duplicatePairs.join('; ')}. All options must be mutually distinct choices.`);
    }
  }

  // Validate balanced LaTeX math delimiters across text, solution, and options
  const checkMathDelimiters = (val: any, label: string) => {
    if (typeof val !== 'string' || !val) return;
    const s = val.trim();
    const openInline = (s.match(/\\\(/g) || []).length;
    const closeInline = (s.match(/\\\)/g) || []).length;
    const openDisp = (s.match(/\\\[/g) || []).length;
    const closeDisp = (s.match(/\\\]/g) || []).length;
    if (openInline !== closeInline || openDisp !== closeDisp || /\\\([^)]*\\$/.test(s)) {
      errors.push(`Malformed or unclosed LaTeX math delimiter in ${label}.`);
    }
  };
  checkMathDelimiters(q.text, 'question text');
  checkMathDelimiters(q.solution || q.explanation, 'solution');
  if (Array.isArray(q.options)) {
    const isCorruptedCharArray =
      q.options.length > 10 &&
      q.options.every((o: any) => typeof o === 'string' && o.length <= 1);
    if (isCorruptedCharArray) {
      errors.push('Corrupted options array: single-character string spread detected.');
    }
    q.options.forEach((opt: any, idx: number) => {
      checkMathDelimiters(typeof opt === 'object' ? opt.text : opt, `Option ${String.fromCharCode(65 + idx)}`);
    });
  }

  if (!isSubjective) {
    if (canonicalType === 'OSC' || canonicalType === 'OTF') {
      if (!q.correctAnswer || !String(q.correctAnswer).trim()) {
        errors.push('Missing correct answer.');
      } else if (Array.isArray(q.options) && q.options.length > 0) {
        // Check for dummy placeholder strings inside options
        for (const opt of q.options) {
          const optStr = String(opt || '').trim();
          if (/^Option\s+[A-D]$/i.test(optStr) || /^Option\s+[A-D]\s*\(/i.test(optStr) || /placeholder/i.test(optStr)) {
            errors.push(`Option contains placeholder text: "${optStr}"`);
          }
        }

        const isMatched = q.options.some((opt: any, idx: number) => {
          const letter = String.fromCharCode(65 + idx);
          if (String(q.correctAnswer).trim().toUpperCase() === letter) return true;
          return isOptionMatch(opt, q.correctAnswer);
        });
        if (!isMatched) {
          errors.push('Correct answer does not match any items in options list.');
        }
        // Cross-check OSC correctAnswer letter vs single-element correctAnswers text
        const caUpper = String(q.correctAnswer).trim().toUpperCase();
        if (canonicalType === 'OSC' && /^[A-D]$/.test(caUpper) && Array.isArray(q.correctAnswers) && q.correctAnswers.length === 1) {
          const cIdx = caUpper.charCodeAt(0) - 65;
          const expTxt = String(q.correctAnswers[0] || '').trim();
          if (expTxt && !/^[A-D]$/i.test(expTxt) && cIdx < q.options.length && !isOptionMatch(q.options[cIdx], expTxt)) {
            const matchIdx = q.options.findIndex((o: any) => isOptionMatch(o, expTxt));
            if (matchIdx !== -1 && matchIdx !== cIdx) {
              errors.push(`OSC correctAnswer "${caUpper}" contradicts correctAnswers[0] (at Option ${String.fromCharCode(65 + matchIdx)}).`);
            }
          }
        }
      }
    } else if (canonicalType === 'OMC') {
      if (!q.correctAnswers || !Array.isArray(q.correctAnswers) || q.correctAnswers.length === 0) {
        errors.push('Missing correctAnswers list.');
      } else if (Array.isArray(q.options) && q.options.length > 0) {
        q.correctAnswers.forEach((ans: any) => {
          const ansStr = String(ans || '').trim().toUpperCase();
          const isLetterMatch = /^[A-D]$/.test(ansStr) && (ansStr.charCodeAt(0) - 65) < q.options.length;
          const isMatched = isLetterMatch || q.options.some((opt: any) => isOptionMatch(opt, ans));
          if (!isMatched) {
            errors.push(`Correct answer "${ans}" not found in options list.`);
          }
        });
        const caLetters = parseAnswerList(q.correctAnswer).map(s => s.toUpperCase()).filter(s => /^[A-D]$/.test(s));
        if (caLetters.length > 0 && caLetters.length !== q.correctAnswers.length) {
          errors.push(`OMC correctAnswer (${caLetters.join(',')}) count does not match correctAnswers (${q.correctAnswers.length} items).`);
        }
      }
    } else if (canonicalType === 'OAR') {
      const correctNorm = String(q.correctAnswer || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(correctNorm)) {
        errors.push('Correct answer for Assertion-Reason must be A, B, C, or D.');
      }
      if (!Array.isArray(q.options) || q.options.length !== 4) {
        errors.push('Assertion-Reason questions must have exactly 4 options.');
      }
      const extracted = extractAssertionAndReason({
        text: q.text,
        assertion: q.assertion,
        reason: q.reason,
        type: 'OAR',
      });
      if (!extracted.assertion || !extracted.assertion.trim()) {
        errors.push('Assertion-Reason question is missing Assertion (A) text.');
      }
      if (!extracted.reason || !extracted.reason.trim()) {
        errors.push('Assertion-Reason question is missing Reason (R) text.');
      }
    } else if (canonicalType === 'ONE' || canonicalType === 'OFB') {
      if (!Array.isArray(q.options) || q.options.length < 2) {
        errors.push('Type-in objective questions (ONE/OFB) are disabled. Must have 4 options (use OSC/OMC).');
      }
      if (!q.correctAnswer || !String(q.correctAnswer).trim()) {
        errors.push('Numerical and Fill-in-the-Blanks questions must specify a valid correct answer.');
      } else if (Array.isArray(q.options) && q.options.length > 0) {
        const isMatched = q.options.some((opt: any, idx: number) => {
          const letter = String.fromCharCode(65 + idx);
          if (String(q.correctAnswer).trim().toUpperCase() === letter) return true;
          return isOptionMatch(opt, q.correctAnswer) ||
            (!isNaN(parseFloat(String(opt))) && !isNaN(parseFloat(String(q.correctAnswer))) && Math.abs(parseFloat(String(opt)) - parseFloat(String(q.correctAnswer))) <= 0.05);
        });
        if (!isMatched) {
          errors.push('Correct answer does not match any items in options list.');
        }
      }
    }
  } else {
    // Subjective question validation
    if (!q.solution || !String(q.solution).trim()) {
      if (!q.answerLines || q.answerLines.length === 0) {
        errors.push('Missing verbatim model answer/solution.');
      }
    }
    const marksNum = Number(q.marks);
    if (isNaN(marksNum) || marksNum <= 0) {
      errors.push('Marks must be a positive number.');
    }
  }

  return errors;
}

export function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function isBlank(userAns: any): boolean {
  if (userAns === undefined || userAns === null) return true;
  if (typeof userAns === 'object' && 'isAttempted' in userAns) {
    return !userAns.isAttempted;
  }
  if (typeof userAns === 'string' && userAns.trim() === '') return true;
  if (Array.isArray(userAns) && userAns.length === 0) return true;
  return false;
}

export function parseAnswerList(ansInput: any): string[] {
  if (ansInput === undefined || ansInput === null) return [];
  if (Array.isArray(ansInput)) return ansInput.map(x => String(x).trim()).filter(Boolean);
  const str = String(ansInput).trim();
  if (!str || str === '[]' || str === '{}') return [];
  if (str.startsWith('[') && str.endsWith(']')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.map(x => String(x).trim()).filter(Boolean);
    } catch {}
  }
  // Do not split Assertion & Reason full-text sentences on commas
  if (/both\s+(?:assertion|a)\b/i.test(str) || /\b(?:assertion|a)\s+is\s+(?:true|false)\b/i.test(str)) {
    return [str];
  }
  // Do not split numbers with digit-grouping commas, e.g. 10,000 or 6,00,000 or ₹10,000
  // Do not split coordinate / tuple forms wrapped in parentheses, e.g. (2, 0, -5, 0, 3)
  if (/^\(.*\)$/.test(str)) {
    return [str];
  }
  const nonDigitComma = str.replace(/(?<=\d),(?=\d)/g, '');
  if (!nonDigitComma.includes(',')) {
    return [str];
  }
  return str.split(',').map(x => x.trim()).filter(Boolean);
}

export function cleanStringForMatch(s: any): string {
  if (s === undefined || s === null) return '';
  const stripped = stripCitations(s);
  return String(stripped)
    .replace(/\{\{([^{}]+)\}\}/g, '{$1}')           // Collapse double-brace KaTeX wrappers {{x}} -> {x}
    .replace(/\\ce\{([^}]+)\}/g, '$1')
    .replace(/\\(?:text|mathrm|mathbf|mathit|mathsf|mathtt)\{([^}]+)\}/g, '$1')
    .replace(/\\\(|\\\)|\\\[|\\\]|\$+/g, '')       // Strip math delimiter wrappers
    .replace(/[\u2212\u2013\u2014]/g, '-')         // Normalize unicode minus / en-dash / em-dash to ASCII minus
    .replace(/[₹\u20b9]|(?:^|[^\w])(?:rs\.?|inr)(?:[^\w]|$)/gi, '') // Strip currency symbols (₹, Rs., INR)
    .replace(/\\times|\\cdot|×/g, '*')
    .replace(/\\div|÷/g, '/')
    .replace(/\\pm/g, '+-')
    .replace(/\\\\/g, '\\')
    .replace(/(?<=\d),(?=\d)/g, '')                 // Strip number grouping commas: 10,000 -> 10000
    .replace(/[\(\)]/g, '')                         // Strip rogue remaining parentheses
    .replace(/\s+/g, '')                           // Strip whitespace
    .toLowerCase()
    .trim();
}

export function getQuestionCorrectAnswer(q: any): any {
  if (!q) return null;
  const rawType = String(q.typeCode || q.type || '').toUpperCase();
  const isMulti = rawType === 'OMC' || isMultipleChoiceType(rawType);
  if (isMulti && Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0) return q.correctAnswers;
  if (Array.isArray(q.correctAnswer) && q.correctAnswer.length > 0) return q.correctAnswer;
  if (q.correctAnswer !== undefined && q.correctAnswer !== null && q.correctAnswer !== '') return q.correctAnswer;
  if (Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0) return q.correctAnswers;
  if (q.answer !== undefined && q.answer !== null && q.answer !== '') return q.answer;
  if (q.correct_answer !== undefined && q.correct_answer !== null && q.correct_answer !== '') return q.correct_answer;
  if (q.correctOption !== undefined && q.correctOption !== null && q.correctOption !== '') return q.correctOption;
  return null;
}

/**
 * Canonicalizes question answers across all ingress sources.
 * Guarantees that:
 * 1. Numeric indices (0, 1, 2) or numeric strings ("0", "1") are deterministically converted to canonical letters ('A', 'B', 'C') matching options.
 * 2. Letters ('A', 'B') are preserved.
 * 3. Verbatim option strings are matched to options and converted to letters.
 * 4. For OMC (multiple choice), correctAnswers is an array and correctAnswer is comma-separated list of letters.
 * 5. For OAR (Assertion-Reason), correctAnswer is strictly 'A', 'B', 'C', or 'D'.
 * 6. Neither correctAnswer nor correctAnswers is ever empty, null, undefined, or a falsey number.
 */
export function canonicalizeQuestionAnswers(q: any): { correctAnswer: any; correctAnswers: string[] } {
  if (!q) return { correctAnswer: '', correctAnswers: [] };

  const rawType = q.typeCode || q.type || 'OSC';
  const canonicalType = toCanonicalQuestionType(rawType);
  const options = Array.isArray(q.options) ? q.options : [];

  // Extract raw answer candidate across all legacy keys
  let raw = q.correctAnswer;
  if (raw === undefined || raw === null || raw === '') {
    if (q.ans !== undefined && q.ans !== null && q.ans !== '') raw = q.ans;
    else if (q.answer !== undefined && q.answer !== null && q.answer !== '') raw = q.answer;
    else if (q.correctOption !== undefined && q.correctOption !== null && q.correctOption !== '') raw = q.correctOption;
    else if (q.correct_answer !== undefined && q.correct_answer !== null && q.correct_answer !== '') raw = q.correct_answer;
  }

  let rawList: any[] = [];
  if (Array.isArray(q.correctAnswers) && q.correctAnswers.length > 0) {
    rawList = q.correctAnswers;
  } else if (Array.isArray(raw)) {
    rawList = raw;
  } else if (raw !== undefined && raw !== null && raw !== '') {
    rawList = canonicalType === 'OMC' ? parseAnswerList(raw) : [raw];
  }

  // Handle Objective Multiple Choice (OMC)
  if (canonicalType === 'OMC') {
    const normList = rawList.map(item => {
      const norm = normalizeOptionAnswer(item, options);
      return norm || String(item).trim();
    }).filter(Boolean);

    const primary = normList.join(', ');
    return {
      correctAnswer: primary,
      correctAnswers: normList
    };
  }

  // Handle Assertion & Reason (OAR)
  if (canonicalType === 'OAR') {
    const rawStr = String(rawList[0] || raw || '').trim().toUpperCase();
    const match = rawStr.match(/[A-D]/);
    const letter = match ? match[0] : (['A', 'B', 'C', 'D'].includes(rawStr) ? rawStr : 'A');
    return {
      correctAnswer: letter,
      correctAnswers: [letter]
    };
  }

  // Handle Single Choice / True False / Numerical / Definitions / etc.
  const single = rawList[0] !== undefined ? rawList[0] : raw;
  if (single !== undefined && single !== null && single !== '') {
    const norm = normalizeOptionAnswer(single, options);
    const finalVal = norm || String(single).trim();
    return {
      correctAnswer: finalVal,
      correctAnswers: [finalVal]
    };
  }

  return {
    correctAnswer: '',
    correctAnswers: []
  };
}

/**
 * Single Source of Truth (SSOT) answer tokenizer.
 * Never splits single-choice answers or full-text strings that match an option verbatim.
 */
export function extractAnswerTokens(ansInput: any, allOptions?: any[], isMulti?: boolean): string[] {
  if (ansInput === undefined || ansInput === null) return [];
  if (Array.isArray(ansInput)) return ansInput.map(x => String(x).trim()).filter(Boolean);
  const str = String(ansInput).trim();
  if (!str || str === '[]' || str === '{}') return [];
  if (str.startsWith('[') && str.endsWith(']')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.map(x => String(x).trim()).filter(Boolean);
    } catch {}
  }
  // Explicitly single-choice: never split on commas.
  if (isMulti === false) return [str];
  // If the entire string matches an option verbatim (or normalized), never split on commas.
  if (Array.isArray(allOptions) && allOptions.length > 0) {
    const strLower = str.toLowerCase();
    const cleanStr = cleanStringForMatch(stripOptionLabel(str));
    const matchesWhole = allOptions.some((o: any) => {
      const optText = getRawOptionText(o);
      const optKey = getRawOptionKey(o);
      if (optText && optText.trim().toLowerCase() === strLower) return true;
      if (optKey && optKey.trim().toLowerCase() === strLower) return true;
      if (cleanStr && optText && cleanStringForMatch(stripOptionLabel(optText)) === cleanStr) return true;
      return false;
    });
    if (matchesWhole) return [str];
  }
  return parseAnswerList(str);
}

/**
 * Single Source of Truth (SSOT) matcher: checks whether a single/multi answer input
 * selects/matches the option at `optIndex`.
 */
function doesAnswerMatchOption(
  ansInput: any,
  optKey: string,
  optIndex: number,
  optText?: string,
  allOptions?: any[],
  isMulti?: boolean
): boolean {
  const list = extractAnswerTokens(ansInput, allOptions, isMulti);
  if (list.length === 0) return false;
  const charCode = String.fromCharCode(65 + optIndex);
  const cleanKey = cleanStringForMatch(optKey);
  const cleanText = cleanStringForMatch(optText);

  return list.some(item => {
    if (item === undefined || item === null) return false;
    const itemStr = String(item).trim();
    if (!itemStr) return false;
    const itemUpper = itemStr.toUpperCase();

    // 1. Explicit single letter or letter prefix (e.g. "A", "Option A", "(C)", "option_a"):
    // Strictly matches by option position, NEVER against another option's literal text.
    const letterPrefixMatch = itemStr.match(/^(?:option[\s_]+)?\(?([A-Za-z])\)?[:.\-\s]?$/i);
    if (letterPrefixMatch) {
      return letterPrefixMatch[1].toUpperCase() === charCode;
    }

    // 2. Assertion & Reason classification match (full-text prose)
    if (/both\s+(?:assertion|a)\b/i.test(itemStr) || /\b(?:assertion|a)\s+is\s+(?:true|false)\b/i.test(itemStr)) {
      if (classifyAssertionReasonAnswer(itemStr) === charCode) return true;
    }

    // 3. Direct / normalized match against option text or key
    if (itemStr === optKey || (optText && itemStr === optText)) return true;
    if (optKey && String(optKey).toLowerCase() === itemStr.toLowerCase()) return true;
    if (optText && String(optText).toLowerCase() === itemStr.toLowerCase()) return true;
    const cleanItem = cleanStringForMatch(itemStr);
    if (cleanKey && cleanItem === cleanKey) return true;
    if (cleanText && cleanItem === cleanText) return true;

    // 4. Options-aware normalization fallback
    if (allOptions && Array.isArray(allOptions) && allOptions.length > 0) {
      const normLetter = normalizeOptionAnswer(item, allOptions);
      if (normLetter && normLetter === charCode) return true;
    }

    // 5. Numeric index fallback (0-based or 1-based)
    const idxStr = String(optIndex);
    const oneBasedIdxStr = String(optIndex + 1);
    if (itemStr === idxStr || itemStr === oneBasedIdxStr) return true;
    if (itemUpper.length === 1 && itemUpper.charCodeAt(0) - 65 === optIndex) return true;

    return false;
  });
}

export function isOptionSelectedByUser(userAns: any, optKey: string, optIndex: number, optText?: string, allOptions?: any[], isMulti?: boolean): boolean {
  return doesAnswerMatchOption(userAns, optKey, optIndex, optText, allOptions, isMulti);
}

export function isOptionCorrect(correctAns: any, optKey: string, optIndex: number, optText?: string, allOptions?: any[], isMulti?: boolean): boolean {
  if (allOptions && Array.isArray(allOptions) && allOptions[optIndex]) {
    const targetOpt = allOptions[optIndex];
    if (targetOpt && typeof targetOpt === 'object' && (targetOpt.isCorrect === true || targetOpt.correct === true)) {
      return true;
    }
  }
  return doesAnswerMatchOption(correctAns, optKey, optIndex, optText, allOptions, isMulti);
}

export function getReasonForQuestion(targetQ: any, scorecard: any): string | null {
  if (!scorecard || !scorecard.wrongAnswerReasons) return null;
  const wrongList = scorecard.questions.filter((x: any) => !x.isCorrect && !isBlank(x.userAnswer));
  const unattemptedList = scorecard.questions.filter((x: any) => isBlank(x.userAnswer));
  
  let globalIndex = -1;
  if (!targetQ.isCorrect && !isBlank(targetQ.userAnswer)) {
    globalIndex = wrongList.findIndex((x: any) => x.questionCode === targetQ.questionCode);
  } else if (isBlank(targetQ.userAnswer)) {
    globalIndex = wrongList.length + unattemptedList.findIndex((x: any) => x.questionCode === targetQ.questionCode);
  }
  
  if (globalIndex !== -1) {
    return scorecard.wrongAnswerReasons[globalIndex] || null;
  }
  return null;
}

export function getRawOptionKey(opt: any): string {
  return (opt && typeof opt === 'object') ? (opt.code || opt.text || '') : String(opt);
}

export function getRawOptionText(opt: any): string {
  return (opt && typeof opt === 'object') ? (opt.text || '') : String(opt);
}

/**
 * Single Source of Truth (SSOT) helper: maps letter-based answers ("A", "A, C")
 * onto option texts from a snapshot/options array without splitting single-choice
 * full-text answers on commas.
 */
export function mapAnswerLettersToOptionTexts(answer: any, options: any[], isMulti?: boolean): string[] {
  if (!Array.isArray(options) || options.length === 0) return [];
  const tokens = extractAnswerTokens(answer, options, isMulti);
  return tokens.map((tok: string) => {
    if (/^[A-Z]$/i.test(tok)) {
      const idx = tok.toUpperCase().charCodeAt(0) - 65;
      if (idx >= 0 && idx < options.length) {
        const opt = options[idx];
        return typeof opt === 'object' && opt ? (opt.text || opt.value || opt.label || '') : String(opt);
      }
    }
    return tok;
  });
}

/**
 * Resolves the clean display text for an answer input given an options array.
 * Prioritizes direct text/code matching before considering letter indices or fallbacks.
 */
export function resolveOptionDisplayText(options: any[], answerInput: any, isMulti?: boolean): string {
  const list = extractAnswerTokens(answerInput, options, isMulti);
  if (list.length === 0) return '(blank)';
  if (!Array.isArray(options) || options.length === 0) return list.join(', ');

  const matchedTexts: string[] = [];
  list.forEach(item => {
    if (item === undefined || item === null || item === '') return;
    const itemStr = String(item).trim();

    // 1. First priority: Exact match against option text or option code
    const exactOpt = options.find((o: any) => {
      const optText = (o && typeof o === 'object') ? (o.text ?? o.value ?? o.label ?? '') : String(o ?? '');
      const optCode = (o && typeof o === 'object') ? (o.code ?? '') : '';
      return optText === itemStr || (optCode && optCode === itemStr);
    });
    if (exactOpt) {
      const text = (exactOpt && typeof exactOpt === 'object') ? (exactOpt.text ?? exactOpt.value ?? itemStr) : String(exactOpt);
      matchedTexts.push(text);
      return;
    }

    // 2. Second priority: Math-aware normalized match
    const cleanItem = cleanStringForMatch(stripOptionLabel(itemStr));
    const normalizedOpt = options.find((o: any) => {
      const optText = (o && typeof o === 'object') ? (o.text ?? o.value ?? o.label ?? '') : String(o ?? '');
      return cleanItem && cleanStringForMatch(stripOptionLabel(optText)) === cleanItem;
    });
    if (normalizedOpt) {
      const text = (normalizedOpt && typeof normalizedOpt === 'object') ? (normalizedOpt.text ?? normalizedOpt.value ?? itemStr) : String(normalizedOpt);
      matchedTexts.push(text);
      return;
    }

    // 3. Third priority: Explicit letter prefix like "Option A", "A.", "(B)"
    const prefixMatch = itemStr.match(/^(?:option\s+)?\(?([A-Z])\)?[:.\-\s]?$/i);
    if (prefixMatch) {
      const letterIndex = prefixMatch[1].toUpperCase().charCodeAt(0) - 65;
      if (letterIndex >= 0 && letterIndex < options.length) {
        const opt = options[letterIndex];
        const text = (opt && typeof opt === 'object') ? (opt.text ?? opt.value ?? itemStr) : String(opt);
        matchedTexts.push(text);
        return;
      }
    }

    // 4. Fourth priority: Explicit option index like "option_0", "option_1"
    const optionIndexMatch = itemStr.match(/^option_?([0-9]+)$/i);
    if (optionIndexMatch) {
      const idx = parseInt(optionIndexMatch[1], 10);
      if (idx >= 0 && idx < options.length) {
        const opt = options[idx];
        const text = (opt && typeof opt === 'object') ? (opt.text ?? opt.value ?? itemStr) : String(opt);
        matchedTexts.push(text);
        return;
      }
    }

    // Default fallback: return raw item string
    matchedTexts.push(itemStr);
  });

  return matchedTexts.length > 0 ? matchedTexts.join(', ') : '(blank)';
}

export const BLOOM_TAXONOMY_MAP: Record<string, 'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate' | 'Create'> = {
  r: 'Remember', remember: 'Remember', Remember: 'Remember',
  u: 'Understand', understand: 'Understand', Understand: 'Understand',
  ap: 'Apply', apply: 'Apply', Apply: 'Apply',
  an: 'Analyze', analyze: 'Analyze', Analyze: 'Analyze',
  e: 'Evaluate', evaluate: 'Evaluate', Evaluate: 'Evaluate',
  c: 'Create', create: 'Create', Create: 'Create'
};

export function normalizeBloomLevel(val: any, difficulty?: string, type?: string): 'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate' | 'Create' {
  if (val && typeof val === 'string') {
    const clean = val.trim();
    if (BLOOM_TAXONOMY_MAP[clean]) return BLOOM_TAXONOMY_MAP[clean];
    const lower = clean.toLowerCase();
    if (BLOOM_TAXONOMY_MAP[lower]) return BLOOM_TAXONOMY_MAP[lower];
    if (lower !== 'undefined' && lower !== 'null' && lower !== '') {
      if (lower.startsWith('rememb')) return 'Remember';
      if (lower.startsWith('under')) return 'Understand';
      if (lower.startsWith('appl')) return 'Apply';
      if (lower.startsWith('analy')) return 'Analyze';
      if (lower.startsWith('eval')) return 'Evaluate';
      if (lower.startsWith('creat')) return 'Create';
    }
  }

  // Intelligent derivation based on question type & difficulty if missing/undefined
  const diff = String(difficulty || '').toLowerCase();
  const qtype = String(type || '').toLowerCase();

  if (qtype === 'assertion_reason' || qtype === 'subjective_reason' || qtype === 'scientific_reasoning') return 'Analyze';
  if (qtype === 'numerical' || qtype === 'numerical_short' || qtype === 'numerical_long') return 'Apply';
  if (qtype === 'subjective_define' || qtype === 'subjective_laws' || qtype === 'true_false') return 'Remember';
  if (qtype === 'subjective_long' || qtype === 'hots' || qtype === 'case_study') return diff === 'hard' ? 'Evaluate' : 'Analyze';

  if (diff === 'hard') return 'Analyze';
  if (diff === 'medium') return 'Apply';
  return 'Remember';
}

export function formatUserAnswerSummary(options: any[], userAns: any): string {
  return resolveOptionDisplayText(options, userAns);
}

/**
 * Resolves the display text of an option or answer for a question.
 * Automatically falls back to DEFAULT_ASSERTION_REASON_OPTIONS if type is assertion_reason and options are empty.
 */
export function getOptionText(
  questionOrOptionsOrCode: any,
  ansInput: any,
  context?: any[] | Record<string, any>
): string {
  if (ansInput === undefined || ansInput === null || ansInput === '') return '';
  let resolved = questionOrOptionsOrCode;
  if (typeof resolved === 'string' && context) {
    if (Array.isArray(context)) {
      resolved = context.find((x: any) => x && (x.questionCode === questionOrOptionsOrCode || x.id === questionOrOptionsOrCode || x.text === questionOrOptionsOrCode || x.questionText === questionOrOptionsOrCode));
    } else {
      resolved = context[questionOrOptionsOrCode];
    }
  }
  if (!resolved) return parseAnswerList(ansInput).join(', ');
  if (Array.isArray(resolved)) {
    return resolveOptionDisplayText(resolved, ansInput);
  }
  const opts = (resolved.options && resolved.options.length > 0)
    ? resolved.options
    : (isAssertionReasonType(resolved.type) ? DEFAULT_ASSERTION_REASON_OPTIONS : []);
  return resolveOptionDisplayText(opts, ansInput);
}

export function highlightModelAnswerKeywords(text: string, customKeywords?: string[]): string {
  if (!text) return '';

  // If the text contains HTML mark tags, convert them directly to our styled highlight spans
  if (/<mark[^>]*>.*?<\/mark>/gi.test(text)) {
    return text.replace(/<mark[^>]*>(.*?)<\/mark>/gi, (match, content) => {
      return `<span style="background-color: #fef08a; color: #713f12; font-weight: 700; border-radius: 2px; padding: 0 2px;">${content}</span>`;
    });
  }

  // Strip pre-existing <mark> or <span> HTML tags from text
  const rawText = text
    .replace(/<\/?mark[^>]*>/gi, '')
    .replace(/<span[^>]*style="[^"]*background[^"]*"[^>]*>(.*?)<\/span>/gi, '$1');

  // Clean raw database whitespace anomalies (tabs, multiple spaces) while preserving newlines
  const cleanText = rawText
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\r\n/g, '\n')
    .trim();

  const phraseSet = new Set<string>();
  const hasCustom = Array.isArray(customKeywords) && customKeywords.some(k => k && typeof k === 'string' && k.trim().length > 1);

  if (hasCustom) {
    // When custom keywords exist, ONLY highlight those exact teacher/AI defined key phrases
    customKeywords!.forEach(k => {
      if (k && typeof k === 'string' && k.trim().length > 1) {
        phraseSet.add(k.trim().toLowerCase());
      }
    });
  } else {
    // Default fallback: ONLY highlight distinct multi-word scientific key phrases (avoiding single common words like "force", "law", "sun")
    const standardKeyPhrases = [
      "directed towards the center",
      "directed toward center",
      "directed towards center",
      "directed toward the center",
      "centripetal force",
      "centrifugal force",
      "earth attracts the moon",
      "earth attracts moon",
      "motion of the moon",
      "motion of moon",
      "moving along a circle",
      "gravitational force",
      "law of gravitation",
      "inversely proportional to",
      "directly proportional to",
      "conservation of energy",
      "conservation of momentum",
      "center of mass",
      "center of gravity",
      "magnetic field",
      "electric field",
      "potential difference",
      "total internal reflection",
      "chemical equation",
      "balanced equation"
    ];
    standardKeyPhrases.forEach(p => phraseSet.add(p));
  }

  const sortedPhrases = Array.from(phraseSet).sort((a, b) => b.length - a.length);
  if (sortedPhrases.length === 0) return cleanText;

  const escaped = sortedPhrases.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');

  return cleanText.replace(pattern, (match) => {
    return `<span style="background-color: #fef08a; color: #713f12; font-weight: 700; border-radius: 2px; padding: 0 2px;">${match}</span>`;
  });
}
