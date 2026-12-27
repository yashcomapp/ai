/**
 * ==============================================================================
 * CANONICAL SSOT VALIDATION & STRICT ENTRY BARRIER (Rule 2.R & 2.K)
 * ==============================================================================
 * 
 * Strict barrier to reject ANY non-canonical entity identifier across all ingress
 * points (Question Bank, Exam Generator, Manual Exam Creation, Registration).
 * 
 * Invariants:
 * 1. studentCode: Strictly ST-YYYY-XXXXXX (e.g. ST-2026-000001)
 * 2. boardCode: Strictly CBSE or MH
 * 3. class: Strictly 8, 9, 10
 * 4. subjectCode: Strictly official curriculum codes
 *    - CBSE 8: MGP1, MGP2, CURI
 *    - CBSE 9: MGM, SCIE
 *    - CBSE 10: MATH, SCI
 *    - MH 8: MTH, SCI
 *    - MH 9: MTH1, MTH2, SCIT
 *    - MH 10: MTH1, MTH2, SCIT1, SCIT2
 * 5. topicCode: ${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}
 * 6. questionCode: ${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}-${typeCode}-${sequence}
 * ==============================================================================
 */

import { getCanonicalBoardCode } from './syllabusUtils';
import { validateQuestionCurriculum } from './curriculumGuard';

export const CANONICAL_BOARDS = ['CBSE', 'MH'] as const;
export type CanonicalBoard = typeof CANONICAL_BOARDS[number];

export const CANONICAL_CLASSES = ['8', '9', '10'] as const;
export type CanonicalClass = typeof CANONICAL_CLASSES[number];

export const CANONICAL_SUBJECT_CODES: Record<CanonicalBoard, Record<CanonicalClass, readonly string[]>> = {
  CBSE: {
    '8': ['MGP1', 'MGP2', 'CURI'] as const,
    '9': ['MGM', 'SCIE'] as const,
    '10': ['MATH', 'SCI'] as const,
  },
  MH: {
    '8': ['MTH', 'SCI'] as const,
    '9': ['MTH1', 'MTH2', 'SCIT'] as const,
    '10': ['MTH1', 'MTH2', 'SCIT1', 'SCIT2'] as const,
  }
};

export const CANONICAL_QUESTION_TYPES = [
  'OSC', // Single Choice MCQ
  'OMC', // Multiple Choice MCQ
  'OTF', // True / False
  'OAR', // Assertion & Reason
  'OFB', // Fill in the Blanks
  'ONE', // Numerical Objective
  'SDF', // Definition
  'SLP', // Laws & Principles
  'SSA', // Short Answer
  'SSR', // Scientific Reasoning / Notes
  'SSN', // Numerical Short
  'SLA', // Long Answer
  'SLN', // Numerical Long
] as const;
import type { CanonicalQuestionType } from '@/types/question.types';
import type { ValidationResult } from '@/lib/validation';
export type { CanonicalQuestionType, ValidationResult };

/**
 * Validates studentCode format strictly (ST-YYYY-XXXXXX).
 */
export function validateStudentCode(studentCode?: string | null): ValidationResult {
  if (!studentCode || typeof studentCode !== 'string') {
    return { valid: false, error: 'Student code is required and must be a string.' };
  }
  const trimmed = studentCode.trim();
  const regex = /^ST-\d{4}-\d{6}$/;
  if (!regex.test(trimmed)) {
    return {
      valid: false,
      error: `Invalid studentCode "${studentCode}". Must strictly match format "ST-YYYY-XXXXXX" (e.g. ST-2026-000001).`
    };
  }
  return { valid: true };
}

export function assertCanonicalStudentCode(studentCode?: string | null): void {
  const result = validateStudentCode(studentCode);
  if (!result.valid) {
    throw new Error(`[CANONICAL BARRIER VIOLATION] ${result.error}`);
  }
}

/**
 * Validates boardCode strictly ('CBSE' or 'MH').
 */
export function validateBoardCode(boardCode?: string | null): ValidationResult {
  if (!boardCode || typeof boardCode !== 'string') {
    return { valid: false, error: 'Board code is required and must be a string.' };
  }
  const trimmed = boardCode.trim();
  if (!CANONICAL_BOARDS.includes(trimmed as CanonicalBoard)) {
    return {
      valid: false,
      error: `Invalid boardCode "${boardCode}". Must strictly be "CBSE" or "MH".`
    };
  }
  return { valid: true };
}

/**
 * Validates subjectCode strictly against the given board and class.
 */
export function validateSubjectCode(boardCode?: string | null, classNum?: string | number | null, subjectCode?: string | null): ValidationResult {
  const boardRes = validateBoardCode(boardCode);
  if (!boardRes.valid) return boardRes;

  const cleanClass = String(classNum || '').trim();
  if (!CANONICAL_CLASSES.includes(cleanClass as CanonicalClass)) {
    return {
      valid: false,
      error: `Invalid class "${classNum}". Must strictly be "8", "9", or "10".`
    };
  }

  if (!subjectCode || typeof subjectCode !== 'string') {
    return { valid: false, error: 'Subject code is required.' };
  }
  const cleanSubject = subjectCode.trim();
  const allowed = CANONICAL_SUBJECT_CODES[boardCode as CanonicalBoard][cleanClass as CanonicalClass];
  if (!allowed.includes(cleanSubject)) {
    return {
      valid: false,
      error: `Invalid subjectCode "${subjectCode}" for ${boardCode} Class ${cleanClass}. Allowed canonical codes: ${allowed.join(', ')}.`
    };
  }

  return { valid: true };
}

export interface ParsedCanonicalTopic {
  boardCode: CanonicalBoard;
  classNum: CanonicalClass;
  subjectCode: string;
  chapterNumber: string;
  topicNumber: string;
  canonicalTopicCode: string;
}

/**
 * Validates topicCode strictly (${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}).
 */
export function validateTopicCode(topicCode?: string | null): ValidationResult & { parsed?: ParsedCanonicalTopic } {
  if (!topicCode || typeof topicCode !== 'string') {
    return { valid: false, error: 'Topic code is required.' };
  }
  const trimmed = topicCode.trim();
  const parts = trimmed.split('-');
  if (parts.length < 5) {
    return {
      valid: false,
      error: `Invalid topicCode "${topicCode}". Must have 5 parts separated by hyphens (e.g. MH-8-MTH-13-13.1.2).`
    };
  }

  const [bCode, cls, subjCode, chNum, ...rest] = parts;
  const tNum = rest.join('-'); // handles any sub-decimal notation

  const boardRes = validateBoardCode(bCode);
  if (!boardRes.valid) return boardRes;

  const subjRes = validateSubjectCode(bCode, cls, subjCode);
  if (!subjRes.valid) return subjRes;

  if (!/^\d+$/.test(chNum)) {
    return {
      valid: false,
      error: `Invalid chapter number "${chNum}" in topicCode "${topicCode}". Chapter must be a positive integer.`
    };
  }

  if (!/^[\d\.]+$/.test(tNum)) {
    return {
      valid: false,
      error: `Invalid topic number "${tNum}" in topicCode "${topicCode}". Topic number must be numeric/decimal (e.g. 1.1 or 13.1.2).`
    };
  }

  return {
    valid: true,
    parsed: {
      boardCode: bCode as CanonicalBoard,
      classNum: cls as CanonicalClass,
      subjectCode: subjCode,
      chapterNumber: chNum,
      topicNumber: tNum,
      canonicalTopicCode: `${bCode}-${cls}-${subjCode}-${chNum}-${tNum}`
    }
  };
}

export function assertCanonicalTopicCode(topicCode?: string | null): ParsedCanonicalTopic {
  const result = validateTopicCode(topicCode);
  if (!result.valid || !result.parsed) {
    throw new Error(`[CANONICAL BARRIER VIOLATION] ${result.error}`);
  }
  return result.parsed;
}

export interface ParsedCanonicalQuestion {
  boardCode: CanonicalBoard;
  classNum: CanonicalClass;
  subjectCode: string;
  chapterNumber: string;
  topicNumber: string;
  topicCode: string;
  typeCode: CanonicalQuestionType;
  sequence: string;
  canonicalQuestionCode: string;
}

/**
 * Validates questionCode strictly (${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}-${typeCode}-${sequence}).
 */
export function validateQuestionCode(questionCode?: string | null): ValidationResult & { parsed?: ParsedCanonicalQuestion } {
  if (!questionCode || typeof questionCode !== 'string') {
    return { valid: false, error: 'Question code is required.' };
  }
  const trimmed = questionCode.trim();
  const parts = trimmed.split('-');
  if (parts.length < 7) {
    return {
      valid: false,
      error: `Invalid questionCode "${questionCode}". Must strictly follow: {board}-{class}-{subject}-{chapter}-{topic}-{type}-{seq} (e.g. MH-8-MTH-13-13.1.2-OSC-001).`
    };
  }

  const seq = parts[parts.length - 1];
  const typeCode = parts[parts.length - 2];
  const topicParts = parts.slice(0, parts.length - 2);
  const derivedTopicCode = topicParts.join('-');

  const topicRes = validateTopicCode(derivedTopicCode);
  if (!topicRes.valid || !topicRes.parsed) {
    return {
      valid: false,
      error: `Invalid topic prefix in questionCode "${questionCode}": ${topicRes.error}`
    };
  }

  if (!CANONICAL_QUESTION_TYPES.includes(typeCode as CanonicalQuestionType)) {
    return {
      valid: false,
      error: `Invalid question type code "${typeCode}" in "${questionCode}". Allowed canonical types: ${CANONICAL_QUESTION_TYPES.join(', ')}.`
    };
  }

  if (!/^\d{3,}$/.test(seq)) {
    return {
      valid: false,
      error: `Invalid sequence "${seq}" in questionCode "${questionCode}". Sequence must be at least 3 digits (e.g. 001).`
    };
  }

  return {
    valid: true,
    parsed: {
      ...topicRes.parsed,
      topicCode: topicRes.parsed.canonicalTopicCode,
      typeCode: typeCode as CanonicalQuestionType,
      sequence: seq,
      canonicalQuestionCode: `${topicRes.parsed.canonicalTopicCode}-${typeCode}-${seq}`
    }
  };
}

export function assertCanonicalQuestionCode(questionCode?: string | null, expectedTopicCode?: string): ParsedCanonicalQuestion {
  const result = validateQuestionCode(questionCode);
  if (!result.valid || !result.parsed) {
    throw new Error(`[CANONICAL BARRIER VIOLATION] ${result.error}`);
  }
  if (expectedTopicCode && result.parsed.topicCode !== expectedTopicCode) {
    throw new Error(`[CANONICAL BARRIER VIOLATION] questionCode topic prefix "${result.parsed.topicCode}" does not match expected topicCode "${expectedTopicCode}".`);
  }
  return result.parsed;
}

/**
 * Gatekeeper for Exam Creation/Generation Payload
 * Rejects any non-canonical exam payload before writing to Firestore.
 */
export function assertCanonicalExamPayload(examData: any): void {
  if (!examData || typeof examData !== 'object') {
    throw new Error('[CANONICAL BARRIER VIOLATION] Exam payload must be a non-null object.');
  }

  if (examData.topicCode) {
    assertCanonicalTopicCode(examData.topicCode);
  }

  if (Array.isArray(examData.topicCodes)) {
    for (const tc of examData.topicCodes) {
      assertCanonicalTopicCode(tc);
    }
  }

  if (Array.isArray(examData.questionCodes)) {
    for (const qc of examData.questionCodes) {
      assertCanonicalQuestionCode(qc);
    }
  }

  if (Array.isArray(examData.questionIds)) {
    for (const qc of examData.questionIds) {
      if (typeof qc === 'string' && qc.split('-').length >= 7) {
        assertCanonicalQuestionCode(qc);
      }
    }
  }

  const bCode = (examData.boardCode || examData.board) ? getCanonicalBoardCode(examData.boardCode || examData.board) : '';
  if (bCode) {
    const bRes = validateBoardCode(bCode);
    if (!bRes.valid) throw new Error(`[CANONICAL BARRIER VIOLATION] ${bRes.error}`);
  }

  const cls = examData.class;
  if (examData.subjectCode && bCode && cls) {
    const sRes = validateSubjectCode(bCode, cls, examData.subjectCode);
    if (!sRes.valid) throw new Error(`[CANONICAL BARRIER VIOLATION] ${sRes.error}`);
  }
}

/**
 * Gatekeeper for Question Bank Ingestion/Save Payload
 * Rejects any non-canonical question document before writing to Firestore.
 */
export function assertCanonicalQuestionPayload(questionData: any): void {
  if (!questionData || typeof questionData !== 'object') {
    throw new Error('[CANONICAL BARRIER VIOLATION] Question payload must be a non-null object.');
  }

  if (!questionData.topicCode) {
    throw new Error('[CANONICAL BARRIER VIOLATION] Question payload must have a valid canonical topicCode.');
  }
  const parsedTopic = assertCanonicalTopicCode(questionData.topicCode);

  if (questionData.questionCode) {
    const parsedQ = assertCanonicalQuestionCode(questionData.questionCode);
    if (parsedQ.topicCode !== parsedTopic.canonicalTopicCode) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] questionCode topic prefix "${parsedQ.topicCode}" does not match question topicCode "${parsedTopic.canonicalTopicCode}".`);
    }
  }

  const bCode = (questionData.boardCode || questionData.board) ? getCanonicalBoardCode(questionData.boardCode || questionData.board) : '';
  const cls = questionData.class || questionData.classNum;
  if (bCode && cls && questionData.subjectCode) {
    const sRes = validateSubjectCode(bCode, cls, questionData.subjectCode);
    if (!sRes.valid) throw new Error(`[CANONICAL BARRIER VIOLATION] ${sRes.error}`);
  }

  // 1. Difficulty Invariant (Strictly 'easy', 'medium', or 'hard')
  if (questionData.difficulty !== undefined && questionData.difficulty !== null) {
    const diff = String(questionData.difficulty).trim().toLowerCase();
    if (!['easy', 'medium', 'hard'].includes(diff)) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] Invalid difficulty "${questionData.difficulty}". Must strictly be 'easy', 'medium', or 'hard'.`);
    }
  }

  // 2. Type Invariant (Strictly canonical 13 types)
  const qType = String(questionData.type || questionData.typeCode || '').trim().toUpperCase();
  if (qType && !CANONICAL_QUESTION_TYPES.includes(qType as any)) {
    throw new Error(`[CANONICAL BARRIER VIOLATION] Invalid question type "${qType}". Must be one of: ${CANONICAL_QUESTION_TYPES.join(', ')}.`);
  }

  // 3. Objective Options & Answer Key Invariants
  if (['OSC', 'OMC', 'OTF', 'OAR'].includes(qType)) {
    const opts = Array.isArray(questionData.options) ? questionData.options : [];
    if (opts.length < 2) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] Question type ${qType} requires at least 2 options, found ${opts.length}.`);
    }
    if (qType === 'OTF' && opts.length !== 2) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] OTF question requires exactly 2 options (True/False), found ${opts.length}.`);
    }

    // Anti-Placeholder Guard
    for (const opt of opts) {
      const optStr = typeof opt === 'object' && opt ? (opt.text || opt.value || '') : String(opt || '');
      const trimmedOpt = optStr.trim();
      if (/^Option\s+[A-D]$/i.test(trimmedOpt) || /^Option\s+[A-D]\s*\(/i.test(trimmedOpt) || /placeholder/i.test(trimmedOpt)) {
        throw new Error(`[CANONICAL BARRIER VIOLATION] Option contains forbidden placeholder text: "${trimmedOpt}".`);
      }
    }

    if (qType === 'OSC' || qType === 'OAR') {
      const cAns = String(questionData.correctAnswer || '').trim().toUpperCase();
      if (!['A', 'B', 'C', 'D'].includes(cAns)) {
        throw new Error(`[CANONICAL BARRIER VIOLATION] ${qType} correctAnswer must be 'A', 'B', 'C', or 'D', got "${questionData.correctAnswer}".`);
      }
      const cIdx = cAns.charCodeAt(0) - 65;
      if (cIdx >= opts.length) {
        throw new Error(`[CANONICAL BARRIER VIOLATION] correctAnswer "${cAns}" is out of bounds for options length ${opts.length}.`);
      }
      if (qType === 'OSC') {
        const getOptTxt = (o: any) => (typeof o === 'object' && o ? String(o.text || o.label || o.value || '') : String(o || '')).trim();
        const flagged = opts
          .map((o: any, i: number) => (o && typeof o === 'object' && (o.isCorrect === true || o.correct === true) ? String.fromCharCode(65 + i) : null))
          .filter(Boolean);
        if (flagged.length === 1 && flagged[0] !== cAns) {
          throw new Error(`[CANONICAL BARRIER VIOLATION] OSC option ${flagged[0]} has isCorrect:true, contradicting correctAnswer "${cAns}".`);
        }
        const cas = Array.isArray(questionData.correctAnswers) ? questionData.correctAnswers : [];
        if (cas.length === 1) {
          const expTxt = String(cas[0] || '').trim();
          const curTxt = getOptTxt(opts[cIdx]);
          if (expTxt && !/^[A-D]$/i.test(expTxt) && curTxt.toLowerCase() !== expTxt.toLowerCase()) {
            const matchIdx = opts.findIndex((o: any) => getOptTxt(o).toLowerCase() === expTxt.toLowerCase());
            if (matchIdx !== -1 && matchIdx !== cIdx) {
              throw new Error(
                `[CANONICAL BARRIER VIOLATION] OSC correctAnswers[0] ("${expTxt}") is at Option ${String.fromCharCode(65 + matchIdx)}, contradicting correctAnswer "${cAns}" ("${curTxt}").`
              );
            }
          }
        }
      }
    }

    if (qType === 'OMC') {
      const getOptTxt = (o: any) => (typeof o === 'object' && o ? String(o.text || o.label || o.value || '') : String(o || '')).trim();
      const caLetters = String(questionData.correctAnswer || '')
        .split(/[,\s]+/)
        .map(s => s.trim().toUpperCase())
        .filter(s => /^[A-D]$/.test(s));
      const cas = Array.isArray(questionData.correctAnswers) ? questionData.correctAnswers : [];
      if (caLetters.length === 0) {
        throw new Error(`[CANONICAL BARRIER VIOLATION] OMC correctAnswer must contain option letters (e.g. "A, C"), got "${questionData.correctAnswer}".`);
      }
      if (cas.length > 0) {
        const casLetters = cas
          .map((c: any) => {
            const s = String(c || '').trim();
            if (/^[A-D]$/i.test(s)) return s.toUpperCase();
            const idx = opts.findIndex((o: any) => getOptTxt(o).toLowerCase() === s.toLowerCase());
            return idx !== -1 ? String.fromCharCode(65 + idx) : null;
          })
          .filter(Boolean) as string[];
        if (casLetters.length === cas.length && [...casLetters].sort().join(',') !== [...caLetters].sort().join(',')) {
          throw new Error(
            `[CANONICAL BARRIER VIOLATION] OMC correctAnswer (${caLetters.join(',')}) contradicts correctAnswers (${casLetters.join(',')}).`
          );
        }
      }
    }

    if (qType === 'OTF') {
      const cAns = String(questionData.correctAnswer || '').trim().toUpperCase();
      if (!['A', 'B', 'TRUE', 'FALSE'].includes(cAns)) {
        throw new Error(`[CANONICAL BARRIER VIOLATION] OTF correctAnswer must be 'A', 'B', 'True', or 'False', got "${questionData.correctAnswer}".`);
      }
    }
  }

  // 4. ONE Numerical Invariant & Curriculum Guard (Rule 2.K / Qualitative Barrier)
  if (qType === 'ONE') {
    if (questionData.numericalValue === undefined && questionData.correctAnswer === undefined) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] ONE numerical question must provide numericalValue or numerical correctAnswer.`);
    }
    const currValidation = validateQuestionCurriculum(questionData);
    if (!currValidation.valid) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] ${currValidation.errors[0]}`);
    }
  }

  // 5. Strict Anti-Placeholder & Anti-Synthetic Filler Barrier (Rule 2.T)
  assertNoPlaceholderQuestion(questionData);
}

/**
 * Strict Anti-Placeholder & Synthetic Filler Invariant (Rule 2.T)
 * Completely rejects any question that contains generic repetitive templates,
 * synthetic variant tags, robotic options, or filler solutions.
 */
export function assertNoPlaceholderQuestion(questionData: any): void {
  if (!questionData || typeof questionData !== 'object') return;

  const text = String(questionData.text || questionData.questionText || questionData.question || '').trim();

  // 1. Text Pattern Barriers
  const FORBIDDEN_TEXT_PATTERNS = [
    /evaluate\s+.*variant\s+\d+/i,
    /for topic\s+.*,\s+evaluate/i,
    /evaluate\s+(science|math|physics|chemical|biological|taxonomic|property|concept|geometric|mensuration)\s+variant/i,
    /evaluate\s+problem\s+variant/i,
    /\bvariant\s+\d+\b/i,
    /lorem\s+ipsum/i,
    /^sample\s+question/i,
    /^placeholder/i,
    /^test\s+question/i,
    /evaluate\s+science\s+concept/i
  ];

  for (const pattern of FORBIDDEN_TEXT_PATTERNS) {
    if (pattern.test(text)) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] Question contains forbidden placeholder text pattern matching ${pattern}: "${text.slice(0, 80)}..."`);
    }
  }

  // 2. Options Pattern Barriers
  const opts = Array.isArray(questionData.options) ? questionData.options : [];
  const optTexts = opts.map((opt: any) => {
    const s = typeof opt === 'object' && opt ? (opt.text || opt.value || '') : String(opt || '');
    return s.trim().toLowerCase();
  });

  const FORBIDDEN_OPT_STRINGS = [
    'fundamental scientific property',
    'undefined condition',
    'negligible quantity',
    'zero value'
  ];

  const matchedForbiddenOpts = optTexts.filter((ot: string) => FORBIDDEN_OPT_STRINGS.includes(ot));
  if (matchedForbiddenOpts.length >= 2) {
    throw new Error(`[CANONICAL BARRIER VIOLATION] Question contains forbidden synthetic filler options: [${matchedForbiddenOpts.join(', ')}].`);
  }

  for (const optStr of optTexts) {
    if (/^option\s+[a-d]$/i.test(optStr) || /^variant\s+\d+/i.test(optStr) || /placeholder/i.test(optStr)) {
      throw new Error(`[CANONICAL BARRIER VIOLATION] Option contains forbidden placeholder text: "${optStr}".`);
    }
  }

  // 3. Solution Pattern Barriers
  const sol = String(questionData.solution || questionData.explanation || '').trim().toLowerCase();
  if (sol.includes('conceptual deduction confirms scientific validity') && sol.includes('principle is valid')) {
    throw new Error(`[CANONICAL BARRIER VIOLATION] Solution contains forbidden synthetic boilerplate text.`);
  }
}
