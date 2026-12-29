/**
 * ==============================================================================
 * DASHBOARD METRICS — SINGLE SOURCE OF TRUTH (SSOT)
 * ==============================================================================
 * 
 * CRITICAL ARCHITECTURAL NOTE:
 * DO NOT calculate Average Marks, LQ/Mastery, or Efforts % with ad-hoc formulas
 * or hardcoded constants in separate routes.
 * 
 * Standardized Metric Definitions:
 * 1. Average Marks (`averageMarks` / `avgScore`):
 *    - The combined average percentage of ALL officially completed exams:
 *      Objective Exams (reviews) + Graded Subjective Exams (evaluations).
 *    - Excludes self-directed practice sessions from the exam marks average.
 * 
 * 2. LQ / Topic Mastery (`overallMastery` / `lqScore`):
 *    - The true holistic mastery calculated across all syllabus topics from
 *      the `studentTopicMastery` collection.
 *    - NEVER confuse or substitute `integrityScore` (proctoring score) for `lqScore`.
 * 
 * 3. Efforts % (`effortsPercent`):
 *    - Strictly unique assigned topics practiced / total assigned topics (0 - 100%).
 *    - Repeating sets on the same subset of topics never inflates Effort % above actual syllabus coverage.
 *    - Strictly 0% when totalAssignedCount === 0.
 * 
 * 4. Integrity Score (`integrityScore`):
 *    - Proctoring compliance metric (0 - 100%) derived from tab switches,
 *      facial presence, and gaze tracking.
 * ==============================================================================
 */

import { calculateSrsSchedule } from '@/lib/srsRotation';
import { deriveTopicCodeFromQuestionCode, parseTopicCode, getCanonicalSubjectName, normalizeTopicCode } from '@/lib/questionTypes';
import { deriveScoreMetrics, deriveQuestionCount } from '@/lib/scoreUtils';
import { getDateKeyIST } from '@/lib/dateUtils';

/**
 * Canonical Mastery Thresholds (Rule 2F Single Source of Truth)
 * - Mastered: Mastery >= 90% AND Confidence >= requiredConfidence
 * - Practicing: Mastery 50% - 89.99% (or >= 90% with confidence < requiredConfidence)
 * - Needs Attention: Mastery < 50% (or unattempted assigned syllabus topic)
 */
export const MASTERY_THRESHOLDS = {
  MASTERED_MIN: 90,
  MASTERED_MASTERY: 90, // Alias for backward compatibility
  EXAM_VERIFIED_MIN: 80, // Proctored exam accuracy required to unlock Exam-Verified Mastered
  EXAM_FOCUS_MAX: 49.99, // Proctored exam accuracy below 50% flags Focus (needsAttention)
  PRACTICING_MIN: 50,
  NEEDS_ATTENTION_MAX: 49.99,
  SPRINT_MIN: 70
} as const;

/**
 * SSOT for Bonus Precision Sprint (Set 3) eligibility.
 * Shared across UI/metrics (dashboardMetrics) and API gate (practice handler)
 * so unlocked sprints never diverge from the server quota check.
 */
export function isTopicSprintEligible(params: {
  isCertifiedMastered?: boolean;
  practiceCount: number;
  mastery: number;
  setsRequired?: number;
}): boolean {
  const { isCertifiedMastered = false, practiceCount, mastery, setsRequired = 2 } = params;
  return Boolean(
    !isCertifiedMastered &&
    practiceCount === setsRequired &&
    mastery >= MASTERY_THRESHOLDS.SPRINT_MIN &&
    mastery < MASTERY_THRESHOLDS.MASTERED_MIN
  );
}

/**
 * Single Source of Truth (SSOT) Practice Effort & Sincerity Profile.
 * Shared across Admin Student 360°, Batch Reports, Student Dashboard, Parent Dashboard,
 * and WhatsApp Cards so every screen agrees on Self-Starter / Needs Push / Careless.
 */
export interface PracticeEffortProfile {
  effortsPercent: number;
  rushedCount: number;
  avgAccuracy: number | null;
  tier: 'selfStarter' | 'needsPush' | 'careless';
  label: 'Self-Starter' | 'Needs Push' | 'Careless';
  studentLabel: 'Self-Starter' | 'Keep Building' | 'Slow Down';
  color: string;
  parentHint: string;
  studentHint: string;
}

export function getPracticeEffortProfile(params: {
  effortsPercent: number;
  rushedCount?: number;
  avgAccuracy?: number | null;
}): PracticeEffortProfile {
  const effortsPercent = Math.max(0, Math.min(100, Math.round(Number(params.effortsPercent) || 0)));
  const rushedCount = Math.max(0, Math.round(Number(params.rushedCount) || 0));
  const avgAccuracy = params.avgAccuracy === null || params.avgAccuracy === undefined
    ? null
    : Math.max(0, Math.min(100, Math.round(Number(params.avgAccuracy))));

  if (rushedCount >= 2 || (effortsPercent >= 50 && avgAccuracy !== null && avgAccuracy < 50)) {
    return {
      effortsPercent,
      rushedCount,
      avgAccuracy,
      tier: 'careless',
      label: 'Careless',
      studentLabel: 'Slow Down',
      color: '#c47e6e',
      parentHint: rushedCount >= 2
        ? `${rushedCount} rushed sets spotted — remind them to read carefully before answering.`
        : 'Low practice accuracy — slow down and revise the concept before retrying.',
      studentHint: 'Slow down and double-check each question before submitting.',
    };
  }

  if (effortsPercent >= 75) {
    return {
      effortsPercent,
      rushedCount,
      avgAccuracy,
      tier: 'selfStarter',
      label: 'Self-Starter',
      studentLabel: 'Self-Starter',
      color: '#5fa07b',
      parentHint: 'Consistent and sincere practice habit. Keep encouraging this rhythm.',
      studentHint: 'Consistent and sincere practice. Great habit!',
    };
  }

  return {
    effortsPercent,
    rushedCount,
    avgAccuracy,
    tier: 'needsPush',
    label: 'Needs Push',
    studentLabel: 'Keep Building',
    color: '#c29b57',
    parentHint: 'Good sincerity when practicing — a daily reminder helps clear remaining topics.',
    studentHint: 'Complete 1 sincere practice set daily to move closer to Self-Starter.',
  };
}

export interface ExtractConductedTopicCodesInput {
  masteryList?: Array<{ topicCode?: string; [key: string]: any }>;
  classroomExams?: Array<{ topicCode?: string; resolvedTopicCode?: string; topicCodes?: string[]; topics?: string[]; questionIds?: string[]; questionCodes?: string[]; [key: string]: any }>;
  homePractice?: Array<{ topicCode?: string; resolvedTopicCode?: string; topicCodes?: string[]; topics?: string[]; questionIds?: string[]; questionCodes?: string[]; [key: string]: any }>;
  assignments?: Array<{ topicCode?: string; resolvedTopicCode?: string; topicCodes?: string[]; topics?: string[]; [key: string]: any }>;
  objectiveExams?: Array<{ topicCode?: string; resolvedTopicCode?: string; topicCodes?: string[]; topics?: string[]; questionCodes?: string[]; [key: string]: any }> | Map<string, any>;
  practiceReviews?: Array<{ topicCode?: string; resolvedTopicCode?: string; [key: string]: any }>;
  objectiveReviews?: Array<{ topicCode?: string; resolvedTopicCode?: string; [key: string]: any }>;
}

/**
 * Centralized Firestore `.select()` Field Constants (Query Integrity Contract)
 */
export const EXAM_ATTEMPT_SSOT_FIELDS = [
  'studentCode', 'examId', 'score', 'maxMarks', 'totalMarks', 'percentage',
  'completedAt', 'submittedAt', 'timestamp', 'createdAt', 'scheduledDate',
  'status', 'examType', 'type', 'isEntrance', 'examCategory', 'isPractice'
] as const;

export const EVALUATION_SSOT_FIELDS = [
  'studentCode', 'examId', 'attemptId', 'legacyId', 'score', 'maxMarks',
  'totalMarksAwarded', 'totalMaxMarks', 'totalMarks', 'marksAwarded', 'percentage', 'status',
  'examType', 'type', 'isEntrance', 'examCategory', 'isPractice',
  'submittedAt', 'evaluatedAt', 'createdAt', 'timestamp', 'date'
] as const;

export const PRACTICE_REVIEW_SSOT_FIELDS = [
  'studentCode', 'topicCode', 'topicName', 'totalQuestions', 'questionsCount',
  'correctCount', 'score', 'scorePercent', 'percentage', 'status', 'type',
  'pacingScore', 'sincerityPacingScore',
  'isSolvedTooFast', 'isRushedDisqualified', 'isFastFluency', 'durationSpent', 'pacing',
  'startedAt', 'timestamp', 'createdAt', 'submittedAt'
] as const;

export const ASSIGNMENT_SSOT_FIELDS = [
  'studentCode', 'examId', 'status', 'assignedAt', 'createdAt', 'dueDate',
  'targetBatches', 'targetStudents', 'examType', 'type', 'isEntrance',
  'examCategory', 'isPractice'
] as const;

export const INTEGRITY_SSOT_FIELDS = [
  'studentCode', 'examId', 'score', 'integrityScore', 'calculatedAt', 'timestamp', 'createdAt'
] as const;

export const STUDENT_TOPIC_MASTERY_SSOT_FIELDS = [
  'studentCode', 'topicCode', 'mastery', 'masteryScore', 'confidence',
  'attempts', 'attemptCount', 'totalAttempts', 'questionsAttempted',
  'questionsCorrect', 'questionsWrong', 'practiceQuestionsAttempted',
  'examQuestionsAttempted', 'examCorrect', 'examWrong', 'examTotal',
  'practiceSessionsCount', 'practiceCount',
  'dailyPracticeSessionsCount', 'lastScore', 'requiredConfidence',
  'setsRequired', 'questionsPerSet',
  'subjectCode', 'subjectName', 'chapterName', 'topicName', 'topicClassification',
  'lastPracticedAt', 'lastPracticeDate', 'updatedAt',
  'srsIntervalDays', 'srsNextReviewAt', 'srsEaseFactor', 'srsRepetitionCount',
  'dailyLockedUntil', 'cooldownUntil', 'isDemo'
] as const;

function isCanonicalTopicCode(code?: string): boolean {
  if (!code || typeof code !== 'string') return false;
  const trimmed = code.trim();
  return /^[A-Za-z]{2,10}-\d+-[A-Za-z0-9]+-[A-Za-z0-9]+-[\d\.]+$/.test(trimmed);
}

/**
 * Validates whether an exam/assignment has actually been conducted or completed in the past.
 * Strictly prevents upcoming or future scheduled exams from prematurely unlocking topics.
 */
export function isExamConductedOrPast(item: any, now: Date, todayIST: string): boolean {
  if (!item) return false;

  // Reject drafts, unassigned, archived vault, or unpublished items first (Issue 5)
  if (
    item.status === 'draft' ||
    item.status === 'unassigned' ||
    item.status === 'archived_vault' ||
    item.published === false ||
    item.isAssigned === false ||
    item.isArchivedVault === true ||
    item.assignmentStatus === 'unassigned'
  ) {
    return false;
  }

  // If it's already an evaluated attempt, review, or has score/percentage, it is conducted by definition
  if (item.completedAt || item.percentage != null || item.score != null) {
    return true;
  }
  // If explicitly marked conducted/completed
  if (item.status === 'conducted' || item.status === 'completed' || item.isConducted === true) {
    return true;
  }

  const parseDateVal = (val: any): Date | null => {
    if (!val) return null;
    const d = val?.toDate ? val.toDate() : new Date(val);
    return isNaN(d.getTime()) ? null : d;
  };

  const endAt = parseDateVal(item.endAt) || parseDateVal(item.availableUntil);
  const startAt = parseDateVal(item.startAt);

  // If endAt exists, strictly past only when now > endAt (live/upcoming -> false)
  if (endAt) {
    return now.getTime() > endAt.getTime();
  }

  // Else if startAt exists, derive end using duration or totalTime if present, otherwise check startAt
  if (startAt) {
    const durMins = item.duration ?? item.totalTime;
    if (durMins != null && !isNaN(Number(durMins)) && Number(durMins) > 0) {
      const derivedEndMs = startAt.getTime() + Number(durMins) * 60000;
      return now.getTime() > derivedEndMs;
    }
    return now.getTime() > startAt.getTime();
  }

  // Else if scheduledDate exists, strictly past (< todayIST) unless explicit terminal status handled above
  if (item.scheduledDate && typeof item.scheduledDate === 'string') {
    return item.scheduledDate < todayIST;
  }

  // Unscheduled / newly authored records without completion, conducted status, or schedule are NOT conducted
  return false;
}

/**
 * Single Source of Truth (SSOT) to aggregate all unique topics on which exams/tests
 * have actually been conducted, assigned, practiced, or mastered so far.
 * Strictly filters to canonical topic codes (${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber})
 * to prevent double-counting of short subtopic fragments (e.g., '7.1.1').
 * 
 * Flow Rule: Upcoming / future scheduled exams that have NOT yet been conducted are strictly excluded.
 */
export function extractConductedTopicCodes(input: ExtractConductedTopicCodesInput): Set<string> {
  const conducted = new Set<string>();
  const now = new Date();
  const todayIST = getDateKeyIST(now);

  const addCode = (code?: string) => {
    if (code && typeof code === 'string') {
      const normalized = normalizeTopicCode(code.trim());
      if (isCanonicalTopicCode(normalized)) {
        conducted.add(normalized);
      }
    }
  };

  const processItem = (item: any) => {
    if (!item) return;
    if (!isExamConductedOrPast(item, now, todayIST)) return;
    addCode(item.topicCode);
    addCode(item.resolvedTopicCode);
    if (Array.isArray(item.topicCodes)) item.topicCodes.forEach(addCode);
    if (Array.isArray(item.topics)) item.topics.forEach(addCode);
    if (Array.isArray(item.questionCodes)) {
      item.questionCodes.forEach((qc: string) => {
        addCode(deriveTopicCodeFromQuestionCode(qc));
      });
    }
    if (Array.isArray(item.questionIds)) {
      item.questionIds.forEach((qid: string) => {
        addCode(deriveTopicCodeFromQuestionCode(qid));
      });
    }
  };

  // Strictly from assigned/conducted exams, homework, and classroom tests
  // (Do not include practiceReviews or masteryList directly to prevent personal self-practice or stale legacy records from inflating the assigned syllabus)
  (input.classroomExams || []).forEach(processItem);
  (input.homePractice || []).forEach(processItem);
  (input.assignments || []).forEach(processItem);
  
  if (input.objectiveExams) {
    if (input.objectiveExams instanceof Map) {
      input.objectiveExams.forEach(processItem);
    } else if (Array.isArray(input.objectiveExams)) {
      input.objectiveExams.forEach(processItem);
    }
  }

  (input.objectiveReviews || []).forEach(processItem);

  // Prune parent container codes if child subtopics are present to guarantee atomic leaf consistency
  const valid = Array.from(conducted);
  const leaves = valid.filter(c => !valid.some(other => other !== c && other.startsWith(c + '.')));
  return new Set(Array.from(new Set(leaves)).sort());
}

/**
 * Single Source of Truth (SSOT) Universal Practice Quota (Rule T):
 * Standard 2 practice sets x 6 questions = 12 questions target.
 * ALL backend gates, mastery caps, syllabus builders, and UI views MUST read from here.
 */
export const PRACTICE_QUOTA_SSOT = {
  SETS_REQUIRED: 2,
  QUESTIONS_PER_SET: 6,
  REQUIRED_CONFIDENCE: 12,
} as const;

export function getTopicPracticeQuota(sData?: {
  setsRequired?: number;
  questionsPerSet?: number;
  requiredConfidence?: number;
} | null): {
  setsRequired: number;
  questionsPerSet: number;
  requiredConfidence: number;
} {
  const setsRequired = Number(sData?.setsRequired) > 0
    ? Number(sData!.setsRequired)
    : PRACTICE_QUOTA_SSOT.SETS_REQUIRED;
  const questionsPerSet = Number(sData?.questionsPerSet) > 0
    ? Number(sData!.questionsPerSet)
    : PRACTICE_QUOTA_SSOT.QUESTIONS_PER_SET;
  const requiredConfidence = Number(sData?.requiredConfidence) > 0
    ? Number(sData!.requiredConfidence)
    : setsRequired * questionsPerSet;
  return { setsRequired, questionsPerSet, requiredConfidence };
}

/**
 * Single Source of Truth (SSOT) Topic Confidence Requirement:
 * Delegates directly to PRACTICE_QUOTA_SSOT.REQUIRED_CONFIDENCE (12 Qs).
 */
export function getRequiredConfidence(_topicClassification?: string, _targetQuestions?: number): number {
  return PRACTICE_QUOTA_SSOT.REQUIRED_CONFIDENCE;
}

export interface ClassifyAssignedTopicsInput {
  assignedTopicCodes: Set<string> | string[];
  topicMasteries?: Array<any>;
  syllabusTopicsMap?: Map<string, any>;
  absentTopicCodes?: Set<string>;
  practiceReviews?: Array<any>;
  objectiveReviews?: Array<any>;
  srsEnabled?: boolean;
  isTimeWindowed?: boolean;
}

export interface ClassifiedTopicItem {
  topicCode: string;
  topicName: string;
  topicNumber: string;
  chapterCode: string;
  chapterName: string;
  chapterNumber: string;
  subjectCode: string;
  subjectName: string;
  mastery: number;
  confidence: number;
  requiredConfidence: number;
  setsRequired?: number;
  questionsPerSet?: number;
  topicClassification: string;
  targetQuestions: number;
  state: 'mastered' | 'practiceReady' | 'practicing' | 'needsAttention';
  isUnattempted: boolean;
  isAbsentExam: boolean;
  isPracticeReady?: boolean;
  examAccuracy?: number | null;
  examCorrect?: number;
  examWrong?: number;
  examTotal?: number;
  topicMasteryProgress: number;
  priorityScore: number;
  attempts: number;
  lastAttempt: string | null;
  lastScore: number;
  practiceCount: number;
  practiceQuestionsAttempted: number;
  isExamMeritGrace?: boolean;
  isSprintEligible?: boolean;
  srsSchedule?: any;
  mData?: any;
  sData?: any;
}

export interface ClassifyAssignedTopicsResult {
  topics: ClassifiedTopicItem[];
  mastered: ClassifiedTopicItem[];
  practiceReady: ClassifiedTopicItem[];
  practicing: ClassifiedTopicItem[];
  needsAttention: ClassifiedTopicItem[];
  masteredCount: number;
  practiceReadyCount: number;
  practicingCount: number;
  needsAttentionCount: number;
  unattemptedCount: number;
  uniqueTopicsPracticed: number;
  totalAssignedCount: number;
  overallMastery: number;
  lqScore: number;
  averageRetention: number;
  srsDueTopicsCount: number;
  srsOverdueTopicsCount: number;
}

function calculateTopicPriority(mastery: number, confidence: number, reqConf: number): number {
  if (mastery < MASTERY_THRESHOLDS.PRACTICING_MIN) return 100 - mastery;
  if (mastery < MASTERY_THRESHOLDS.MASTERED_MIN) return 50 + (MASTERY_THRESHOLDS.MASTERED_MIN - mastery);
  if (confidence < reqConf) return 20 + (reqConf - confidence);
  return 0;
}

/**
 * Single Source of Truth (SSOT) Topic Classification Engine
 *
 * Guarantees:
 * 1. Starts strictly from the canonical assigned syllabus set (the N conducted topics).
 * 2. Unifies parent/child resolution: only leaf topics are counted (never parent + child double-counted).
 * 3. Enforces confidence requirements strictly from syllabus metadata (reqConf).
 * 4. Places all unattempted topics in needsAttention (Red) with 0% mastery.
 * 5. Invariant: masteredCount + practiceReadyCount + practicingCount + needsAttentionCount === totalAssignedCount.
 */
export function classifyAssignedTopics(input: ClassifyAssignedTopicsInput): ClassifyAssignedTopicsResult {
  const {
    assignedTopicCodes,
    topicMasteries = [],
    syllabusTopicsMap = new Map(),
    absentTopicCodes = new Set(),
    practiceReviews = [],
    objectiveReviews = [],
    srsEnabled = false,
    isTimeWindowed = false
  } = input;

  // 0. Index real proctored exam accuracy per topicCode from objectiveReviews.questionDetails
  const rawExamStatsMap = new Map<string, { c: number; w: number; t: number }>();
  (objectiveReviews || []).forEach((rev: any) => {
    if (!rev || rev.examType === 'practice' || rev.type === 'practice' || rev.isPractice === true) return;
    if (rev.examType === 'entrance' || rev.type === 'entrance' || rev.isEntrance === true || rev.examCategory === 'entrance') return;
    const details = Array.isArray(rev.questionDetails) ? rev.questionDetails : [];
    details.forEach((qd: any) => {
      if (!qd || qd.isDisputed) return;
      const rawTc = qd.topicCode || (qd.questionCode ? deriveTopicCodeFromQuestionCode(String(qd.questionCode)) : '');
      const tc = rawTc ? normalizeTopicCode(String(rawTc).trim()) : '';
      if (!tc) return;
      const cur = rawExamStatsMap.get(tc) || { c: 0, w: 0, t: 0 };
      cur.t += 1;
      if (qd.isCorrect) cur.c += 1;
      else cur.w += 1;
      rawExamStatsMap.set(tc, cur);
    });
  });

  // 1. Index student's mastery records by canonical topicCode
  const masteryMap = new Map<string, any>();
  topicMasteries.forEach(t => {
    if (t && t.topicCode) {
      const raw = String(t.topicCode).trim();
      const norm = normalizeTopicCode(raw);
      masteryMap.set(raw, t);
      const existing = masteryMap.get(norm);
      if (!existing || Number(t.mastery || 0) > Number(existing.mastery || 0)) {
        masteryMap.set(norm, t);
      }
    }
  });

  // 2. Canonical filtering of assigned codes
  const rawCodes = Array.isArray(assignedTopicCodes) ? assignedTopicCodes : Array.from(assignedTopicCodes || []);
  const validCodes = rawCodes.map(c => normalizeTopicCode(String(c || '').trim())).filter(isCanonicalTopicCode);

  // 3. Parent / Child Topic Code Resolution:
  // If both parent (e.g. CBSE-8-CURI-5-5.1) and subtopic (e.g. CBSE-8-CURI-5-5.1.1) exist in the assigned set,
  // the subtopic is the atomic unit. Omit the parent container so it is never double-counted.
  const leafCodes = validCodes.filter(c => !validCodes.some(other => other !== c && other.startsWith(c + '.')));
  // Deduplicate leaf codes
  const uniqueLeafCodes = Array.from(new Set(leafCodes)).sort();

  // 4. Index practice reviews for practiceCount and questions
  const practiceCountMap = new Map<string, number>();
  const practiceQuestionsMap = new Map<string, number>();
  practiceReviews.forEach(r => {
    const rawCode = r.topicCode ? String(r.topicCode).trim() : '';
    const tCode = rawCode ? normalizeTopicCode(rawCode) : '';
    if (tCode) {
      practiceCountMap.set(tCode, (practiceCountMap.get(tCode) || 0) + 1);
      const qCount = deriveQuestionCount(r, 6);
      practiceQuestionsMap.set(tCode, (practiceQuestionsMap.get(tCode) || 0) + qCount);
    }
  });

  const normAbsentTopicCodes = new Set<string>();
  absentTopicCodes.forEach(c => {
    const norm = normalizeTopicCode(String(c || '').trim());
    if (norm) normAbsentTopicCodes.add(norm);
  });

  const mastered: ClassifiedTopicItem[] = [];
  const practiceReady: ClassifiedTopicItem[] = [];
  const practicing: ClassifiedTopicItem[] = [];
  const needsAttention: ClassifiedTopicItem[] = [];
  const allClassified: ClassifiedTopicItem[] = [];

  let certifiedNominalSum = 0;
  let certifiedEffectiveSum = 0;
  let totalRetentionSum = 0;
  let srsDueTopicsCount = 0;
  let srsOverdueTopicsCount = 0;
  let unattemptedCount = 0;

  uniqueLeafCodes.forEach(tCode => {
    // Resolve syllabus metadata: exact match first, then fall back to parent topic code
    let sData = syllabusTopicsMap.get(tCode);
    if (!sData) {
      for (const [sCode, val] of syllabusTopicsMap.entries()) {
        if (tCode.startsWith(sCode + '.')) {
          sData = val;
          break;
        }
      }
    }

    // Resolve mastery record: exact leaf match only (never bleed parent mastery across unattempted sibling leaves)
    const mData = masteryMap.get(tCode);

    const isAbsentExam = normAbsentTopicCodes.has(tCode);

    const targetQuestions = Number(sData?.targetQuestions || sData?.totalQuestions || sData?.questionCount || 65);
    const topicClassification = 'standard';
    const { setsRequired: setsReq, questionsPerSet: qPerSet, requiredConfidence: reqConf } = getTopicPracticeQuota(sData);

    const parsed = parseTopicCode(tCode);
    const subCode = sData?.subjectCode || mData?.subjectCode || parsed?.subjectCode || (tCode.includes('-') ? tCode.split('-')[2] : '') || '';
    const subName = sData?.subjectName || mData?.subjectName || getCanonicalSubjectName(subCode, tCode, sData?.chapterName);
    const chapName = sData?.chapterName || mData?.chapterName || (parsed?.chapterNumber ? `Chapter ${parsed.chapterNumber}` : 'General');
    const chapNum = sData?.chapterNumber || parsed?.chapterNumber || '';
    const topName = sData?.topicName || mData?.topicName || (parsed?.topicNumber ? `Topic ${parsed.topicNumber}` : tCode);

    const mastery = mData?.hasOwnProperty('mastery') ? Number(mData.mastery || 0) : 0;
    const confidence = mData?.hasOwnProperty('confidence') ? Number(mData.confidence || 0) : 0;
    const attempts = Number(
      mData?.attempts ?? 
      mData?.attemptCount ?? 
      mData?.totalAttempts ?? 
      mData?.questionsAttempted ?? 
      mData?.confidence ?? 
      0
    );
    const hasPracticed = Boolean(
      mData && (
        confidence > 0 ||
        Number(mData.questionsAttempted || 0) > 0 ||
        attempts > 0
      )
    );

    // Practice aggregations (roll up child subtopics if any, never bleed parent sessions onto sibling leaves)
    let practiceCount = practiceCountMap.get(tCode) || 0;
    let practiceQuestionsAttempted = practiceQuestionsMap.get(tCode) || 0;
    practiceCountMap.forEach((cnt, k) => {
      if (k !== tCode && k.startsWith(tCode + '.')) {
        practiceCount += cnt;
      }
    });
    practiceQuestionsMap.forEach((cnt, k) => {
      if (k !== tCode && k.startsWith(tCode + '.')) {
        practiceQuestionsAttempted += cnt;
      }
    });

    if (!isTimeWindowed) {
      // All-time view fallback: incorporate cumulative studentTopicMastery counters if practiceReviews query missed older sessions
      practiceQuestionsAttempted = Math.max(practiceQuestionsAttempted, Number(mData?.practiceQuestionsAttempted || 0));
      const fallbackFromQuestions = Math.ceil(practiceQuestionsAttempted / Math.max(1, qPerSet));
      const fallbackFromDaily = Number(mData?.dailyPracticeSessionsCount || 0);
      practiceCount = Math.max(practiceCount, fallbackFromQuestions, fallbackFromDaily);
    }

    const priorityScore = isAbsentExam ? 999 : (!hasPracticed ? 995 : calculateTopicPriority(mastery, confidence, reqConf));

    // SRS calculation
    let retention = 100;
    let isDue = false;
    let isOverdue = false;
    let srsSchedule = null;

    if (srsEnabled && hasPracticed) {
      if (mData?.srsSchedule) {
        srsSchedule = mData.srsSchedule;
        retention = typeof srsSchedule.estimatedRetention === 'number' ? srsSchedule.estimatedRetention : 100;
        isDue = Boolean(srsSchedule.isDueForRevision);
        isOverdue = Number(srsSchedule.daysOverdue || 0) > 0;
      } else {
        const lastTime = mData?.lastRevisedAt || (mData?.updatedAt?.toDate ? mData.updatedAt.toDate() : mData?.updatedAt) || mData?.lastAttempt;
        srsSchedule = calculateSrsSchedule(lastTime, Number(mData?.srsStage || 0));
        retention = srsSchedule.estimatedRetention;
        isDue = srsSchedule.isDueForRevision;
        isOverdue = srsSchedule.daysOverdue > 0;
      }
      if (isDue) srsDueTopicsCount++;
      if (isOverdue) srsOverdueTopicsCount++;
    }
    totalRetentionSum += retention;

    const retentionFactor = srsEnabled ? (0.70 + 0.30 * (retention / 100)) : 1.0;

    // Aggregate real proctored exam stats for this topic:
    // Priority 1: Live objectiveReviews.questionDetails (exact + child subtopics)
    // Priority 2: Persisted studentTopicMastery examCorrect/examWrong/examTotal
    let examCorrect = 0;
    let examWrong = 0;
    let examTotal = 0;
    rawExamStatsMap.forEach((st, k) => {
      if (k === tCode || k.startsWith(tCode + '.')) {
        examCorrect += st.c;
        examWrong += st.w;
        examTotal += st.t;
      }
    });
    if (examTotal === 0 && Number(mData?.examTotal || 0) > 0) {
      examCorrect = Number(mData.examCorrect || 0);
      examWrong = Number(mData.examWrong || 0);
      examTotal = Number(mData.examTotal || (examCorrect + examWrong));
    }
    const examAccuracy = examTotal > 0 ? Math.round((examCorrect / examTotal) * 100) : null;
    const hasExamDetailSource = rawExamStatsMap.size > 0 || Number(mData?.examTotal || 0) > 0;

    let state: 'mastered' | 'practiceReady' | 'practicing' | 'needsAttention';
    let topicMasteryProgress = 0;

    // 1. Practice Bar Met: mastery >= 90% with either full confidence OR completed practice quota
    const isStandardMastered = mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && confidence >= reqConf;
    const isQuotaMastered = Boolean((practiceCount >= setsReq || practiceQuestionsAttempted >= reqConf) && mastery >= MASTERY_THRESHOLDS.MASTERED_MIN);
    const meetsPracticeBar = isStandardMastered || isQuotaMastered;
    const isExamMeritGrace = false; // Removed legacy Exam Merit Grace shortcut

    // 4-Tier Exam-Verified Classification (single honest rule, zero legacy shortcuts):
    // - Mastered (Green): Practice bar met AND proctored exam accuracy >= 80%
    // - Ready (Blue): Practice bar met, awaiting exam verification (no exam yet OR exam 50-79%)
    // - Practice (Yellow): Building foundation (50-89% mastery)
    // - Focus (Red): Unattempted, <50% mastery, OR proctored exam <50%
    const isExamVerifiedMastered = meetsPracticeBar && (
      examTotal > 0 && examAccuracy !== null
        ? examAccuracy >= MASTERY_THRESHOLDS.EXAM_VERIFIED_MIN
        : (!hasExamDetailSource && Number(mData?.examQuestionsAttempted || 0) > 0 && Number(mData?.lastScore || 0) >= MASTERY_THRESHOLDS.EXAM_VERIFIED_MIN)
    );
    const isPracticeReady = meetsPracticeBar && !isExamVerifiedMastered && (
      examTotal === 0 || (examAccuracy !== null && examAccuracy >= MASTERY_THRESHOLDS.PRACTICING_MIN)
    );

    // 4. Precision Sprint Eligibility (SSOT helper shared with practice API gate):
    const isSprintEligible = isTopicSprintEligible({
      isCertifiedMastered: isExamVerifiedMastered,
      practiceCount,
      mastery,
      setsRequired: setsReq,
    });

    if (!mData) {
      // Unattempted in the assigned syllabus -> strictly Focus / Needs Attention (0% score)
      state = 'needsAttention';
      topicMasteryProgress = 0;
      unattemptedCount++;
    } else if (isExamVerifiedMastered) {
      state = 'mastered';
      topicMasteryProgress = Math.max(mastery, 90);
    } else if (examTotal >= 3 && examAccuracy !== null && examAccuracy < MASTERY_THRESHOLDS.PRACTICING_MIN) {
      // Real proctored exam score < 50% overrides practice inflation -> Focus (Red)
      state = 'needsAttention';
      topicMasteryProgress = Math.round(examAccuracy * 0.5);
    } else if (isPracticeReady) {
      // Completed practice quota with high practice accuracy -> Ready (Blue)
      state = 'practiceReady';
      topicMasteryProgress = examAccuracy !== null
        ? Math.round((examAccuracy * 0.7) + (Math.min(mastery, 85) * 0.3))
        : 80;
    } else if (meetsPracticeBar && examTotal > 0 && examAccuracy !== null && examAccuracy < MASTERY_THRESHOLDS.PRACTICING_MIN) {
      // Even with 1-2 exam Qs missed (<50%), cannot sit in Ready/Mastered -> Focus (Red)
      state = 'needsAttention';
      topicMasteryProgress = Math.round(examAccuracy * 0.5);
    } else if (isAbsentExam && !hasPracticed) {
      // Unattempted missed exam without any practice -> strictly Focus / Needs Attention
      state = 'needsAttention';
      topicMasteryProgress = 0;
    } else if (mastery >= MASTERY_THRESHOLDS.PRACTICING_MIN) {
      state = 'practicing';
      const confRatio = Math.min(1.0, Math.max(0.05, confidence / reqConf));
      const baseProg = examAccuracy !== null ? Math.round((examAccuracy * 0.6) + (mastery * 0.4)) : mastery;
      topicMasteryProgress = baseProg * confRatio;
    } else {
      state = 'needsAttention';
      topicMasteryProgress = 0;
    }

    const effectiveProgress = srsEnabled ? (topicMasteryProgress * retentionFactor) : topicMasteryProgress;
    certifiedNominalSum += topicMasteryProgress;
    certifiedEffectiveSum += effectiveProgress;

    const item: ClassifiedTopicItem = {
      topicCode: tCode,
      topicName: topName,
      topicNumber: sData?.topicNumber || parsed?.topicNumber || '',
      chapterCode: sData?.chapterCode || (chapNum ? `${parsed?.boardCode || ''}-${parsed?.classNum || ''}-${subCode}-${chapNum}` : ''),
      chapterName: chapName,
      chapterNumber: chapNum,
      subjectCode: subCode,
      subjectName: subName,
      mastery,
      confidence,
      requiredConfidence: reqConf,
      setsRequired: setsReq,
      questionsPerSet: qPerSet,
      topicClassification,
      targetQuestions,
      state,
      isUnattempted: !mData,
      isAbsentExam,
      isPracticeReady: state === 'practiceReady',
      examAccuracy,
      examCorrect,
      examWrong,
      examTotal,
      isExamMeritGrace,
      isSprintEligible,
      topicMasteryProgress,
      priorityScore,
      attempts,
      lastAttempt: mData?.updatedAt?.toDate ? mData.updatedAt.toDate().toISOString() : mData?.updatedAt || mData?.lastAttempt || null,
      lastScore: mData?.lastScore || 0,
      practiceCount,
      practiceQuestionsAttempted,
      srsSchedule,
      mData,
      sData
    };

    allClassified.push(item);
    if (state === 'mastered') mastered.push(item);
    else if (state === 'practiceReady') practiceReady.push(item);
    else if (state === 'practicing') practicing.push(item);
    else needsAttention.push(item);
  });

  const totalAssignedCount = uniqueLeafCodes.length;
  const overallMastery = totalAssignedCount > 0 ? Math.min(100, Math.round(certifiedNominalSum / totalAssignedCount)) : 0;
  const lqScore = srsEnabled
    ? (totalAssignedCount > 0 ? Math.min(100, Math.round(certifiedEffectiveSum / totalAssignedCount)) : overallMastery)
    : overallMastery;
  const averageRetention = srsEnabled
    ? (totalAssignedCount > 0 ? Math.round(totalRetentionSum / totalAssignedCount) : 0)
    : (totalAssignedCount > 0 ? 100 : 0);

  const uniqueTopicsPracticed = allClassified.filter(it => (it.practiceCount || 0) > 0).length;

  return {
    topics: allClassified,
    mastered,
    practiceReady,
    practicing,
    needsAttention,
    masteredCount: mastered.length,
    practiceReadyCount: practiceReady.length,
    practicingCount: practicing.length,
    needsAttentionCount: needsAttention.length,
    unattemptedCount,
    uniqueTopicsPracticed,
    totalAssignedCount,
    overallMastery,
    lqScore,
    averageRetention,
    srsDueTopicsCount,
    srsOverdueTopicsCount
  };
}

/**
 * ATTENTION - QUERY INTEGRITY CONTRACT:
 * When querying collections passed into `calculateUnifiedMetrics`, DO NOT strip fields with partial `.select()`:
 * - `topicMasteries`: requires `mastery`, `confidence`, `requiredConfidence`,
 *   `questionsAttempted`, `totalAttempts`, `srsSchedule`, `lastRevisedAt`, `updatedAt`, `srsStage`, `lastAttempt`.
 * - `practiceReviews`: requires `scorePercent`, `totalQuestions`, `status`, `createdAt`, `topicCode`.
 * - `objectiveReviews`: requires `percentage`, `score`, `totalMarks`, `status`.
 * - `subjectiveEvaluations`: requires `percentage`, `totalMarksAwarded`, `totalMaxMarks`.
 * Partial projections will silently corrupt retention, SRS due counts, and mastery metrics.
 */
export interface UnifiedMetricsInput {
  objectiveReviews?: Array<{ percentage?: number | string | null; score?: number; totalMarks?: number; status?: string; [key: string]: any }>;
  subjectiveEvaluations?: Array<{ percentage?: number | string | null; totalMarksAwarded?: number; totalMaxMarks?: number; [key: string]: any }>;
  topicMasteries?: Array<{ 
    mastery?: number | string; 
    confidence?: number | string; 
    srsStage?: number;
    lastRevisedAt?: string | number | Date | null;
    updatedAt?: any;
    lastAttempt?: string | number | Date | null;
    srsSchedule?: {
      estimatedRetention?: number;
      isDueForRevision?: boolean;
      daysOverdue?: number;
      daysUntilDue?: number;
      srsStage?: number;
      stageLabel?: string;
    };
    [key: string]: any;
  }>;
  practiceReviews?: Array<{ scorePercent?: number | string; totalQuestions?: number; [key: string]: any }>;
  integrityScore?: number;
  totalCoveredTopics?: number;
  totalSyllabusTopics?: number; // Deprecated alias, use totalCoveredTopics
  srsEnabled?: boolean;
  isTimeWindowed?: boolean;
  assignedTopicCodes?: Set<string> | string[];
  syllabusTopicsMap?: Map<string, any>;
  absentTopicCodes?: Set<string> | string[];
  studentSummary?: {
    practicesCompletedCount: number;
    practiceAvg: number;
    totalQuestionsPracticed: number;
  } | null;
}

export interface UnifiedMetricsResult {
  // 1. Average Marks
  averageMarks: number;
  examCount: number;
  uniqueExamIdsAttempted: number;
  objectiveAvg: number;
  subjectiveAvg: number;
  practiceAvg: number;

  // 2. Mastery / SRS Mastery (Retention Integrated via classifyAssignedTopics)
  overallMastery: number;       // Nominal Curriculum Mastery (0-100%)
  srsMastery: number;           // SRS-Retention-Adjusted Curriculum Mastery (0-100%)
  /** @deprecated Alias for srsMastery kept for backward type compatibility; use srsMastery for Topic Mastery or QuotientResult.overallQuotient for 4-pillar LQ. */
  lqScore: number;
  averageRetention: number;     // Average Memory Retention Index (0-100%)
  masteredTopicsCount: number;
  practiceReadyTopicsCount: number;
  practicingTopicsCount: number;
  needsAttentionTopicsCount: number;
  unattemptedTopicsCount: number;
  uniqueTopicsPracticed?: number;
  coveragePercent?: number;
  srsDueTopicsCount: number;
  srsOverdueTopicsCount: number;

  // 3. Efforts
  effortsPercent: number;
  practicesCompletedCount: number;
  totalTopicsCount: number;
  totalQuestionsPracticed: number;
  practiceEffort: PracticeEffortProfile;

  // 4. Integrity
  integrityScore: number;

  // 5. Canonical Classified Topics (Full Breakdown)
  classifiedTopics: ClassifyAssignedTopicsResult;
}

export function calculateUnifiedMetrics(input: UnifiedMetricsInput): UnifiedMetricsResult {
  const {
    objectiveReviews = [],
    subjectiveEvaluations = [],
    topicMasteries = [],
    practiceReviews = [],
    integrityScore = 100,
    totalCoveredTopics,
    totalSyllabusTopics
  } = input;

  // --- 1. Average Marks Calculation (deduplicated by examId for objective & subjective exams) ---
  const objByExamId = new Map<string, number>();
  const objUnkeyed: number[] = [];
  const uniqueExamIdSet = new Set<string>();
  objectiveReviews.forEach(r => {
    // Explicitly exclude entrance/placement exams and informal practice sessions from primary curriculum average
    if (r.examType === 'entrance' || r.type === 'entrance' || r.isEntrance === true || r.examCategory === 'entrance') return;
    if (r.examType === 'practice' || r.isPractice === true || r.status === 'practice' || r.type === 'practice') return;

    const denom = Number(r.totalMarks ?? (r as any).maxMarks ?? 0);
    let pct: number | null = null;
    if (r.percentage != null && !isNaN(Number(r.percentage))) {
      pct = Number(r.percentage);
    } else if (r.score != null && denom > 0) {
      pct = (Number(r.score) / denom) * 100;
    }

    if (pct !== null) {
      if ((r as any).examId) {
        const eid = String((r as any).examId);
        uniqueExamIdSet.add(eid);
        objByExamId.set(eid, pct);
      } else {
        objUnkeyed.push(pct);
      }
    }
  });
  const objPercentages: number[] = [...Array.from(objByExamId.values()), ...objUnkeyed];

  const subByExamId = new Map<string, number>();
  const subUnkeyed: number[] = [];
  subjectiveEvaluations.forEach(e => {
    // Explicitly exclude entrance/placement exams and informal practice sessions from primary curriculum average
    if (e.examType === 'entrance' || e.type === 'entrance' || e.isEntrance === true || e.examCategory === 'entrance') return;
    if (e.examType === 'practice' || e.isPractice === true || e.status === 'practice' || e.type === 'practice') return;

    const awarded = e.totalMarksAwarded ?? (e as any).score ?? (e as any).marksAwarded;
    const maxM = Number(e.totalMaxMarks ?? (e as any).maxMarks ?? (e as any).totalMarks ?? 0);
    let pct: number | null = null;
    if (e.percentage != null && !isNaN(Number(e.percentage))) {
      pct = Number(e.percentage);
    } else if (awarded != null && maxM > 0) {
      pct = (Number(awarded) / maxM) * 100;
    }

    if (pct !== null) {
      const eid = (e as any).examId || (e as any).attemptId || (e as any).legacyId;
      if (eid) {
        const eidStr = String(eid);
        uniqueExamIdSet.add(eidStr);
        subByExamId.set(eidStr, pct);
      } else {
        subUnkeyed.push(pct);
      }
    }
  });
  const subPercentages: number[] = [...Array.from(subByExamId.values()), ...subUnkeyed];

  const allExamPercentages = [...objPercentages, ...subPercentages];
  const examCount = allExamPercentages.length;
  const averageMarks = examCount > 0
    ? Math.round(allExamPercentages.reduce((sum, p) => sum + p, 0) / examCount)
    : 0;

  const objectiveAvg = objPercentages.length > 0
    ? Math.round(objPercentages.reduce((sum, p) => sum + p, 0) / objPercentages.length)
    : 0;

  const subjectiveAvg = subPercentages.length > 0
    ? Math.round(subPercentages.reduce((sum, p) => sum + p, 0) / subPercentages.length)
    : 0;

  // Practice score average (prefer all-time studentSummary rollup when not time-windowed)
  let practiceAvg = 0;
  let totalQuestionsPracticed = 0;
  let summaryPracticesCount: number | null = null;
  if (input.studentSummary && !input.isTimeWindowed) {
    practiceAvg = Number(input.studentSummary.practiceAvg) || 0;
    totalQuestionsPracticed = Number(input.studentSummary.totalQuestionsPracticed) || 0;
    summaryPracticesCount = Number(input.studentSummary.practicesCompletedCount) || 0;
  } else {
    const practicePercentages: number[] = [];
    practiceReviews.forEach(p => {
      const { totalQuestions: qCount, scorePercent: pAcc } = deriveScoreMetrics(p);
      practicePercentages.push(pAcc);
      totalQuestionsPracticed += qCount;
    });

    practiceAvg = practicePercentages.length > 0
      ? Math.round(practicePercentages.reduce((sum, p) => sum + p, 0) / practicePercentages.length)
      : 0;
  }

  // --- 2. Topic Mastery / LQ Score via Single Source of Truth (classifyAssignedTopics) ---
  const assignedCodes = input.assignedTopicCodes 
    ? (input.assignedTopicCodes instanceof Set ? input.assignedTopicCodes : new Set(input.assignedTopicCodes))
    : extractConductedTopicCodes({
        masteryList: topicMasteries,
        practiceReviews,
        objectiveReviews
      });

  const classified = classifyAssignedTopics({
    assignedTopicCodes: assignedCodes,
    topicMasteries,
    syllabusTopicsMap: input.syllabusTopicsMap,
    absentTopicCodes: input.absentTopicCodes instanceof Set ? input.absentTopicCodes : new Set(input.absentTopicCodes || []),
    practiceReviews,
    objectiveReviews,
    srsEnabled: Boolean(input.srsEnabled),
    isTimeWindowed: Boolean(input.isTimeWindowed)
  });

  const masteredTopicsCount = classified.masteredCount;
  const practiceReadyTopicsCount = classified.practiceReadyCount;
  const practicingTopicsCount = classified.practicingCount;
  const needsAttentionTopicsCount = classified.needsAttentionCount;
  const unattemptedTopicsCount = classified.unattemptedCount;
  const overallMastery = classified.overallMastery;
  const lqScore = classified.lqScore;
  const averageRetention = classified.averageRetention;
  const srsDueTopicsCount = classified.srsDueTopicsCount;
  const srsOverdueTopicsCount = classified.srsOverdueTopicsCount;
  const totalAssignedTopics = classified.totalAssignedCount;
  const safeTotalTopics = totalAssignedTopics;

  // --- 3. Efforts Calculation ---
  // Use SSOT uniqueTopicsPracticed and assigned-only practice session count from classifyAssignedTopics
  const uniqueTopicsPracticed = classified.uniqueTopicsPracticed;
  const assignedPracticesCount = classified.topics.reduce((sum, t) => sum + (t.practiceCount || 0), 0);
  const practicesCompletedCount = summaryPracticesCount !== null ? summaryPracticesCount : practiceReviews.length;

  const coveragePercent = totalAssignedTopics > 0
    ? Math.min(100, Math.round((uniqueTopicsPracticed / totalAssignedTopics) * 100))
    : 0;

  const volumePercent = totalAssignedTopics > 0
    ? Math.min(100, Math.round((assignedPracticesCount / totalAssignedTopics) * 100))
    : 0;

  // True Practice Effort: Strictly unique assigned topics practiced / total assigned topics (0-100%).
  // Avoids volume inflation where repeated sets on a subset of topics grant a +40% bonus despite untouched topics.
  const effortsPercent = totalAssignedTopics > 0 && assignedPracticesCount > 0
    ? coveragePercent
    : 0;

  const rushedCount = practiceReviews.reduce((count, pr: any) => {
    if (pr && (pr.isSolvedTooFast === true || pr.isRushedDisqualified === true || pr.pacing === 'rushed')) {
      return count + 1;
    }
    return count;
  }, 0);
  const practiceEffort = getPracticeEffortProfile({
    effortsPercent,
    rushedCount,
    avgAccuracy: practicesCompletedCount > 0 ? practiceAvg : null,
  });

  return {
    averageMarks,
    examCount,
    uniqueExamIdsAttempted: uniqueExamIdSet.size,
    objectiveAvg,
    subjectiveAvg,
    practiceAvg,
    overallMastery,
    srsMastery: lqScore,
    lqScore,
    averageRetention,
    masteredTopicsCount,
    practiceReadyTopicsCount,
    practicingTopicsCount,
    needsAttentionTopicsCount,
    unattemptedTopicsCount,
    uniqueTopicsPracticed,
    coveragePercent,
    srsDueTopicsCount,
    srsOverdueTopicsCount,
    effortsPercent,
    practicesCompletedCount,
    totalTopicsCount: safeTotalTopics,
    totalQuestionsPracticed,
    practiceEffort,
    integrityScore: Math.min(100, Math.max(0, Math.round(integrityScore))),
    classifiedTopics: classified
  };
}

/**
 * Single Source of Truth (SSOT) for UI score color coding across Student, Parent, and Admin views.
 * - Score >= 85%: Mastered / High (var(--success))
 * - Score >= 60%: In Progress / Moderate (var(--warning))
 * - Score < 60%:  Needs Attention / Low (var(--danger))
 */
export function getScoreColor(score: number): string {
  if (score >= 85) return 'var(--success)';
  if (score >= 60) return 'var(--warning)';
  return 'var(--danger)';
}

/**
 * Calculates Efforts Percentage bounded by conducted topics (Rule 2A)
 * (practicesCompletedCount / conductedTopicsCount) * 100, capped at 100%.
 */
/**
 * @deprecated Use `calculateUnifiedMetrics(...).effortsPercent` (unique topics practiced / total assigned topics).
 * Kept for backward compatibility; redirects to bounded percentage.
 */
export function calculateEffortsPercentage(practicesCompletedCount: number, conductedTopicsCount: number): number {
  if (conductedTopicsCount <= 0 || practicesCompletedCount <= 0) return 0;
  return Math.min(100, Math.round((practicesCompletedCount / conductedTopicsCount) * 100));
}

/**
 * SINGLE SOURCE OF TRUTH (SSOT): Consecutive Practice/Study Streak in IST.
 * Accepts Date objects, ISO strings, Firestore Timestamps, or YYYY-MM-DD IST date keys.
 * Preserves yesterday's active streak until day-end IST if today has no activity yet.
 */
export function calculatePracticeStreakIST(
  activityTimestampsOrDateKeys: Array<string | number | Date | { toDate?: () => Date } | null | undefined>,
  now: Date = new Date()
): number {
  const activeDates = new Set<string>();
  (activityTimestampsOrDateKeys || []).forEach(val => {
    if (!val) return;
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
      activeDates.add(val.trim());
      return;
    }
    const d = typeof (val as any)?.toDate === 'function' ? (val as any).toDate() : new Date(val as any);
    if (!isNaN(d.getTime())) {
      activeDates.add(getDateKeyIST(d));
    }
  });

  const todayStr = getDateKeyIST(now);
  const yesterdayStr = shiftDateKeyIST(todayStr, -1);
  let cursorKey = activeDates.has(todayStr) ? todayStr : (activeDates.has(yesterdayStr) ? yesterdayStr : '');
  if (!cursorKey) return 0;

  let streakDays = 0;
  while (streakDays < 365 && activeDates.has(cursorKey)) {
    streakDays++;
    cursorKey = shiftDateKeyIST(cursorKey, -1);
  }
  return streakDays;
}

/**
 * Steps an IST YYYY-MM-DD date key backward by `days` calendar days without host-timezone drift.
 */
function shiftDateKeyIST(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, d || 1) + deltaDays * 86400000);
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export interface TimeLogSummaryResult {
  todaySeconds: number;
  todayExamSeconds: number;
  todayPracticeSeconds: number;
  todayReviewSeconds: number;
  todayGeneralSeconds: number;
  weekSeconds: number;
  weekExamSeconds: number;
  weekPracticeSeconds: number;
  weekReviewSeconds: number;
  weekGeneralSeconds: number;
  streakDays: number;
}

/**
 * SINGLE SOURCE OF TRUTH (SSOT): Active Time & Study Streak Calculator.
 * - Uses IST calendar keys exclusively (no server-local timezone drift).
 * - Preserves an active streak ending yesterday if today has 0 logged seconds so far (midnight IST grace).
 */
export function calculateTimeLogSummary(timeLogDocs: any[], now: Date = new Date()): TimeLogSummaryResult {
  const byDate = new Map<string, { seconds: number; examSeconds: number; practiceSeconds: number; reviewSeconds: number; generalSeconds: number }>();

  (timeLogDocs || []).forEach((doc: any) => {
    const d = typeof doc.data === 'function' ? doc.data() : doc;
    if (!d?.date) return;
    const s = Number(d.seconds) || 0;
    const ex = Number(d.examSeconds) || 0;
    const pr = Number(d.practiceSeconds) || 0;
    const rv = Number(d.reviewSeconds) || 0;
    const gen = Math.max(0, s - (ex + pr + rv));
    const prev = byDate.get(d.date);
    if (prev) {
      prev.seconds += s;
      prev.examSeconds += ex;
      prev.practiceSeconds += pr;
      prev.reviewSeconds += rv;
      prev.generalSeconds += gen;
    } else {
      byDate.set(d.date, { seconds: s, examSeconds: ex, practiceSeconds: pr, reviewSeconds: rv, generalSeconds: gen });
    }
  });

  const todayStr = getDateKeyIST(now);
  const todayRec = byDate.get(todayStr);

  const todaySeconds = todayRec?.seconds || 0;
  const todayExamSeconds = todayRec?.examSeconds || 0;
  const todayPracticeSeconds = todayRec?.practiceSeconds || 0;
  const todayReviewSeconds = todayRec?.reviewSeconds || 0;
  const todayGeneralSeconds = todayRec?.generalSeconds || 0;

  let weekSeconds = 0;
  let weekExamSeconds = 0;
  let weekPracticeSeconds = 0;
  let weekReviewSeconds = 0;
  let weekGeneralSeconds = 0;

  for (let i = 0; i < 7; i++) {
    const k = shiftDateKeyIST(todayStr, -i);
    const rec = byDate.get(k);
    if (rec) {
      weekSeconds += rec.seconds;
      weekExamSeconds += rec.examSeconds;
      weekPracticeSeconds += rec.practiceSeconds;
      weekReviewSeconds += rec.reviewSeconds;
      weekGeneralSeconds += rec.generalSeconds;
    }
  }

  // Streak calculation: if today has > 0s, start from today; otherwise preserve yesterday's active streak until day-end IST.
  let streakDays = 0;
  const yesterdayStr = shiftDateKeyIST(todayStr, -1);
  let cursorKey = todaySeconds > 0 ? todayStr : ((byDate.get(yesterdayStr)?.seconds || 0) > 0 ? yesterdayStr : '');

  if (cursorKey) {
    while (streakDays < 365) {
      const rec = byDate.get(cursorKey);
      if (!rec || rec.seconds <= 0) break;
      streakDays++;
      cursorKey = shiftDateKeyIST(cursorKey, -1);
    }
  }

  return {
    todaySeconds,
    todayExamSeconds,
    todayPracticeSeconds,
    todayReviewSeconds,
    todayGeneralSeconds,
    weekSeconds,
    weekExamSeconds,
    weekPracticeSeconds,
    weekReviewSeconds,
    weekGeneralSeconds,
    streakDays
  };
}

export interface TimeLogWindowStats {
  todaySeconds: number;
  thisWeekSeconds: number;
  lastWeekSeconds: number;
  pctChange: number;
  trend: 'up' | 'down' | 'flat';
  todayTrend: 'up' | 'down' | 'flat';
  todayPct: number;
  streakDays: number;
}

/**
 * SINGLE SOURCE OF TRUTH (SSOT): Portal Active Time Window & Trend Stats (used by /api/user/time-log & TopBarTimeTracker).
 */
export function calculateTimeLogWindowStats(timeLogDocs: any[], now: Date = new Date()): TimeLogWindowStats {
  const summary = calculateTimeLogSummary(timeLogDocs, now);
  const byDate = new Map<string, number>();
  (timeLogDocs || []).forEach((doc: any) => {
    const d = typeof doc.data === 'function' ? doc.data() : doc;
    if (d?.date) byDate.set(d.date, (byDate.get(d.date) || 0) + (Number(d.seconds) || 0));
  });

  const todayStr = getDateKeyIST(now);
  let lastWeekSeconds = 0;
  for (let j = 7; j < 14; j++) {
    lastWeekSeconds += byDate.get(shiftDateKeyIST(todayStr, -j)) || 0;
  }

  let pctChange = 0;
  let trend: 'up' | 'down' | 'flat' = 'flat';
  if (lastWeekSeconds > 0) {
    pctChange = Math.round(((summary.weekSeconds - lastWeekSeconds) / lastWeekSeconds) * 100);
    if (pctChange > 3) trend = 'up';
    else if (pctChange < -3) trend = 'down';
  }

  const yesterdaySeconds = byDate.get(shiftDateKeyIST(todayStr, -1)) || 0;
  let todayPct = 0;
  let todayTrend: 'up' | 'down' | 'flat' = 'flat';
  if (yesterdaySeconds > 0) {
    todayPct = Math.round(((summary.todaySeconds - yesterdaySeconds) / yesterdaySeconds) * 100);
    if (todayPct > 3) todayTrend = 'up';
    else if (todayPct < -3) todayTrend = 'down';
  }

  return {
    todaySeconds: summary.todaySeconds,
    thisWeekSeconds: summary.weekSeconds,
    lastWeekSeconds,
    pctChange,
    trend,
    todayTrend,
    todayPct,
    streakDays: summary.streakDays
  };
}
