/**
 * Single Source of Truth (SSOT) for:
 * 1. Fixed daily parent feedback window (9:20 PM - 10:20 PM IST)
 * 2. Live in-class feedback presets & parent Hinglish feedback options
 * 3. Rolling 30-day 30/70 Student Quotient (SQ) & Parent Quotient (PQ) helpers
 *    (30% System + 70% Teacher personal observation)
 * 4. Natural Hinglish coaching prompt generator
 */

import { getISTTimeComponents } from '@/lib/dateUtils';

export const PARENT_LOOP_LAUNCH_DATE_IST = '2026-12-23';
export const SQ_EXAM_ATTENDANCE_EFFECTIVE_DATE_IST = '2026-12-01';
export const SQ_SYSTEM_MAX = 40;
export const SQ_EXAM_ATTENDANCE_MAX = 10;
export const SQ_TEACHER_MAX = 60;

export const PARENT_CHECKIN_WINDOW = {
  startHour: 21,
  startMinute: 20,
  endHour: 22,
  endMinute: 20,
  label: '9:20 PM – 10:20 PM IST',
} as const;

export type CheckInWindowStatus = 'before' | 'open' | 'closed';

export interface CheckInWindowState {
  status: CheckInWindowStatus;
  windowLabel: string;
  currentTimeLabel: string;
  secondsToOpen: number;
  secondsToClose: number;
  statusTextHinglish: string;
}

/**
 * Evaluates whether the fixed 9:20 PM - 10:20 PM IST parent feedback window is active.
 * Always uses Asia/Kolkata (IST) via getISTTimeComponents (SSOT Rule 2I).
 */
export function getParentCheckInWindowState(now: Date = new Date()): CheckInWindowState {
  const { hours, minutes } = getISTTimeComponents(now);
  const currentSec = hours * 3600 + minutes * 60 + now.getSeconds();
  const startSec = PARENT_CHECKIN_WINDOW.startHour * 3600 + PARENT_CHECKIN_WINDOW.startMinute * 60;
  const endSec = PARENT_CHECKIN_WINDOW.endHour * 3600 + PARENT_CHECKIN_WINDOW.endMinute * 60;

  const hh = hours % 12 === 0 ? 12 : hours % 12;
  const mm = String(minutes).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const currentTimeLabel = `${hh}:${mm} ${ampm} IST`;

  if (currentSec < startSec) {
    const secs = startSec - currentSec;
    const minsLeft = Math.ceil(secs / 60);
    const hrsLeft = Math.floor(minsLeft / 60);
    const remMins = minsLeft % 60;
    const eta = hrsLeft > 0 ? `${hrsLeft}h ${remMins}m` : `${remMins}m`;
    return {
      status: 'before',
      windowLabel: PARENT_CHECKIN_WINDOW.label,
      currentTimeLabel,
      secondsToOpen: secs,
      secondsToClose: endSec - currentSec,
      statusTextHinglish: `Feedback window 9:20 PM par khulega (${eta} baaki)`,
    };
  }

  if (currentSec <= endSec) {
    const secs = Math.max(0, endSec - currentSec);
    const minsLeft = Math.ceil(secs / 60);
    return {
      status: 'open',
      windowLabel: PARENT_CHECKIN_WINDOW.label,
      currentTimeLabel,
      secondsToOpen: 0,
      secondsToClose: secs,
      statusTextHinglish: `Window ABHI OPEN hai (${minsLeft} min baaki)`,
    };
  }

  return {
    status: 'closed',
    windowLabel: PARENT_CHECKIN_WINDOW.label,
    currentTimeLabel,
    secondsToOpen: 0,
    secondsToClose: 0,
    statusTextHinglish: 'Aaj ka feedback window 10:20 PM par band ho gaya',
  };
}

export type FeedbackScope = 'batch' | 'group' | 'student';
export type FeedbackSentiment = 'positive' | 'neutral' | 'attention';

export interface ClassFeedbackPreset {
  id: string;
  label: string;
  shortLabel: string;
  defaultNote: string;
  sentiment: FeedbackSentiment;
  weight: number; // SQ teacher nudge weight
  scopes: FeedbackScope[];
}

export const CLASS_FEEDBACK_PRESETS: ClassFeedbackPreset[] = [
  {
    id: 'formula_not_learned',
    label: 'Formulas learn nahi kiye',
    shortLabel: 'Formula',
    defaultNote: 'Aaj class mein formulas learn nahi kiye. Kal oral test hoga.',
    sentiment: 'attention',
    weight: -2,
    scopes: ['batch', 'group', 'student'],
  },
  {
    id: 'hw_incomplete',
    label: 'Homework incomplete',
    shortLabel: 'HW',
    defaultNote: 'Aaj homework incomplete tha. Please ghar par complete karwayein.',
    sentiment: 'attention',
    weight: -2,
    scopes: ['batch', 'group', 'student'],
  },
  {
    id: 'revision_needed',
    label: 'Concept revision zaroori',
    shortLabel: 'Revise',
    defaultNote: 'Aaj ke topic ka revision zaroori hai. Please 15 min revise karwayein.',
    sentiment: 'neutral',
    weight: -1,
    scopes: ['batch', 'group', 'student'],
  },
  {
    id: 'distracted',
    label: 'Class mein distracted tha',
    shortLabel: 'Distracted',
    defaultNote: 'Aaj class mein dhyan nahi tha. Please study focus par baat karein.',
    sentiment: 'attention',
    weight: -2,
    scopes: ['group', 'student'],
  },
  {
    id: 'notebook_missing',
    label: 'Notebook / Sheet missing',
    shortLabel: 'Notebook',
    defaultNote: 'Aaj notebook / sheet ghar par bhool gaye. Kal zaroor laayein.',
    sentiment: 'attention',
    weight: -1,
    scopes: ['group', 'student'],
  },
  {
    id: 'test_announced',
    label: 'Test announced',
    shortLabel: 'Test',
    defaultNote: 'Kal important test / oral check hoga. Aaj achhi preparation karwayein.',
    sentiment: 'neutral',
    weight: 0,
    scopes: ['batch', 'group', 'student'],
  },
  {
    id: 'great_focus',
    label: 'Great focus in class',
    shortLabel: 'Focus',
    defaultNote: 'Aaj class mein bahut achha focus aur participation raha.',
    sentiment: 'positive',
    weight: 2,
    scopes: ['batch', 'group', 'student'],
  },
  {
    id: 'asked_doubt',
    label: 'Asked good doubt',
    shortLabel: 'Doubt',
    defaultNote: 'Aaj class mein achha doubt poocha aur active learning dikhayi.',
    sentiment: 'positive',
    weight: 2,
    scopes: ['group', 'student'],
  },
  {
    id: 'solved_on_board',
    label: 'Solved on board',
    shortLabel: 'Solved',
    defaultNote: 'Aaj board par question accurately solve kiya. Shabash!',
    sentiment: 'positive',
    weight: 3,
    scopes: ['group', 'student'],
  },
];

export const PARENT_CHECKIN_FEEDBACK_OPTIONS = [
  { id: 'revised', label: 'Revise / Learn karwaya', tone: 'positive' as const },
  { id: 'discussed', label: 'Aaj ka note discuss kiya', tone: 'positive' as const },
  { id: 'tomorrow', label: 'Kal revise karwayenge', tone: 'neutral' as const },
  { id: 'distracted', label: 'Distracted / rushed tha', tone: 'attention' as const },
] as const;

export const EXAM_ABSENT_REASONS = [
  { id: 'health', label: 'Health / Fever' },
  { id: 'family', label: 'Family Function' },
  { id: 'travel', label: 'Out of Station' },
  { id: 'unprepared', label: 'Unprepared' },
  { id: 'other', label: 'Other' },
] as const;

export interface DailyClassNoteItem {
  id: string;
  dateKeyIST: string;
  scope: FeedbackScope;
  batchId: string;
  batchName?: string;
  targetStudentCodes?: string[];
  tag: string;
  tagLabel: string;
  note: string;
  sentiment: FeedbackSentiment;
  weight?: number;
  createdByName?: string;
  createdAt?: string | null;
}

export const QUOTIENT_SYSTEM_MAX = 30;
export const QUOTIENT_TEACHER_MAX = 70;

export interface DualQuotientResult {
  total: number;            // 0-100
  system30: number;         // System points (0-40 for SQ, 0-30 for PQ; key preserved for UI compatibility)
  teacher70: number | null; // Teacher points (0-60 for SQ, 0-70 for PQ; null if pending)
  teacherPending: boolean;
  tierLabel: string;
  tierColor: string;
  detailLine?: string;
  systemWeightMax?: number;
  teacherWeightMax?: number;
  examAttendance10?: number;
  examAttendancePct?: number;
  missedExamsCount?: number;
  conductedExamsCount?: number;
}

export interface ParentQuotientParams {
  checkedInDays: number;
  expectedDays: number;
  timelyAckRatio: number; // 0-1
  teacherFollowupPositive: number;
  teacherFollowupNegative: number;
  hasTeacherHistory: boolean;
  missedStreak: number;
  teacherOverride70?: number | null;
  teacherOverrideNote?: string;
}

function clamp(num: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, num));
}

export function getQuotientTier(score: number, kind: 'sq' | 'pq'): { label: string; color: string } {
  if (kind === 'pq') {
    if (score >= 85) return { label: '🏆 Role Model Partner', color: '#258c5b' };
    if (score >= 70) return { label: '💪 Strong Rhythm', color: '#3b6699' };
    if (score >= 50) return { label: '🌱 Building Rhythm', color: '#bd8224' };
    return { label: '🚨 चिंताजनक', color: '#cf6666' };
  }
  if (score >= 85) return { label: '🌟 Excellent', color: '#258c5b' };
  if (score >= 70) return { label: '💪 Strong', color: '#3b6699' };
  if (score >= 50) return { label: '📈 Developing', color: '#bd8224' };
  return { label: '🚨 चिंताजनक', color: '#cf6666' };
}

/**
 * Rolling 30-day Teacher weight (0-70) for Student Quotient from daily live class tags.
 * Starts at a fair neutral baseline (45/70) when tags exist; returns null if zero tags
 * so the UI scales the System part honestly instead of penalizing with 0.
 */
export function computeRollingTeacherSQ(
  notes: Array<{ sentiment?: FeedbackSentiment; weight?: number }>
): { teacher70: number | null; tagCount: number; positiveCount: number; attentionCount: number } {
  let positiveCount = 0;
  let attentionCount = 0;
  let netPoints = 0;
  let scoredCount = 0;

  for (const n of notes) {
    const w = typeof n.weight === 'number'
      ? n.weight
      : (n.sentiment === 'positive' ? 2 : n.sentiment === 'attention' ? -2 : 0);
    if (w === 0) continue;
    scoredCount++;
    netPoints += w;
    if (w > 0) positiveCount++;
    else attentionCount++;
  }

  if (scoredCount === 0) {
    return { teacher70: null, tagCount: 0, positiveCount: 0, attentionCount: 0 };
  }

  // Smooth bounded score: neutral baseline 45/70, scaled cleanly by rolling net signal
  const teacher70 = clamp(Math.round(45 + netPoints * 3.5), 11, QUOTIENT_TEACHER_MAX);
  return { teacher70, tagCount: scoredCount, positiveCount, attentionCount };
}

/**
 * Combines System (0-100 -> 0-30) and Teacher (0-70) into a 30/70 Dual Quotient (0-100).
 * When teacher input is pending (null), scales System score to 0-100 honestly.
 */
export function computeDualQuotient(
  systemScore100: number,
  teacherScore70: number | null,
  kind: 'sq' | 'pq',
  detailLine?: string
): DualQuotientResult {
  const safeSys100 = clamp(Math.round(Number(systemScore100 || 0)), 0, 100);
  const system30 = clamp(Math.round(safeSys100 * (QUOTIENT_SYSTEM_MAX / 100)), 0, QUOTIENT_SYSTEM_MAX);

  if (teacherScore70 === null || teacherScore70 === undefined) {
    const tier = getQuotientTier(safeSys100, kind);
    return {
      total: safeSys100,
      system30,
      teacher70: null,
      teacherPending: true,
      tierLabel: tier.label,
      tierColor: tier.color,
      detailLine,
    };
  }

  const safeTeacher70 = clamp(Math.round(teacherScore70), 0, QUOTIENT_TEACHER_MAX);
  const total = clamp(system30 + safeTeacher70, 0, 100);
  const tier = getQuotientTier(total, kind);
  return {
    total,
    system30,
    teacher70: safeTeacher70,
    teacherPending: false,
    tierLabel: tier.label,
    tierColor: tier.color,
    detailLine,
  };
}

export interface MonthlyExamAttendanceBucket {
  monthKey: string; // 'YYYY-MM' in IST
  conducted: number;
  attempted: number;
}

/**
 * Computes recency-weighted exam attendance across months since 2026-12-01 IST.
 * Weights: current month = 1.0, 1 month ago = 0.6, 2 months ago = 0.3, older = 0.15.
 * Strict policy: missed exams receive zero automatic excuses.
 */
export function computeWeightedExamAttendance(
  buckets: MonthlyExamAttendanceBucket[],
  currentMonthKey: string
): { weightedPct: number; weightedRatio: number; totalConducted: number; totalAttempted: number; totalMissed: number } {
  const valid = buckets.filter((b) => b.conducted > 0);
  if (valid.length === 0) {
    return { weightedPct: 100, weightedRatio: 1, totalConducted: 0, totalAttempted: 0, totalMissed: 0 };
  }

  const [curY, curM] = currentMonthKey.split('-').map(Number);
  let weightedSum = 0;
  let weightTotal = 0;
  let totalConducted = 0;
  let totalAttempted = 0;

  for (const b of valid) {
    const [bY, bM] = b.monthKey.split('-').map(Number);
    const monthsAgo = Math.max(0, (curY - bY) * 12 + (curM - bM));
    const weight = monthsAgo === 0 ? 1.0 : monthsAgo === 1 ? 0.6 : monthsAgo === 2 ? 0.3 : 0.15;
    const ratio = clamp(b.attempted / b.conducted, 0, 1);

    weightedSum += ratio * weight;
    weightTotal += weight;
    totalConducted += b.conducted;
    totalAttempted += clamp(b.attempted, 0, b.conducted);
  }

  const weightedRatio = weightTotal > 0 ? clamp(weightedSum / weightTotal, 0, 1) : 1;
  return {
    weightedPct: Math.round(weightedRatio * 100),
    weightedRatio,
    totalConducted,
    totalAttempted,
    totalMissed: Math.max(0, totalConducted - totalAttempted),
  };
}

/**
 * Combines 40% System (30% core academic/practice + 10% weighted exam attendance since 2026-12-01 IST)
 * and 60% Teacher personal observation into the 40/60 Student Quotient (0-100).
 * Existing teacher 0-70 notes/overrides are proportionally scaled to 0-60 so no data is lost.
 */
export function computeStudentQuotient4060(params: {
  systemScore100: number;
  teacherScore70: number | null;
  conductedExamsCount: number;
  attemptedExamsCount: number;
  weightedAttendanceRatio?: number;
  detailLine?: string;
}): DualQuotientResult {
  const safeSys100 = clamp(Math.round(Number(params.systemScore100 || 0)), 0, 100);
  const conducted = Math.max(0, Math.round(params.conductedExamsCount || 0));
  const attempted = clamp(Math.round(params.attemptedExamsCount || 0), 0, conducted);
  const missed = Math.max(0, conducted - attempted);

  // Use recency-weighted monthly ratio when provided; otherwise direct ratio (100% if 0 conducted)
  const effectiveRatio = conducted > 0
    ? clamp(
        typeof params.weightedAttendanceRatio === 'number'
          ? params.weightedAttendanceRatio
          : attempted / conducted,
        0,
        1
      )
    : 1;
  const examAttendancePct = Math.round(effectiveRatio * 100);
  const examAttendance10 = clamp(Math.round(effectiveRatio * SQ_EXAM_ATTENDANCE_MAX), 0, SQ_EXAM_ATTENDANCE_MAX);
  const baseSystem30 = clamp(Math.round(safeSys100 * 0.30), 0, 30);
  const system40 = clamp(baseSystem30 + examAttendance10, 0, SQ_SYSTEM_MAX);

  if (params.teacherScore70 === null || params.teacherScore70 === undefined) {
    const scaledTotal = clamp(Math.round((system40 / SQ_SYSTEM_MAX) * 100), 0, 100);
    const tier = getQuotientTier(scaledTotal, 'sq');
    return {
      total: scaledTotal,
      system30: system40,
      teacher70: null,
      teacherPending: true,
      tierLabel: tier.label,
      tierColor: tier.color,
      detailLine: params.detailLine,
      systemWeightMax: SQ_SYSTEM_MAX,
      teacherWeightMax: SQ_TEACHER_MAX,
      examAttendance10,
      examAttendancePct,
      missedExamsCount: missed,
      conductedExamsCount: conducted,
    };
  }

  const safeTeacher60 = clamp(Math.round((Number(params.teacherScore70) / QUOTIENT_TEACHER_MAX) * SQ_TEACHER_MAX), 0, SQ_TEACHER_MAX);
  const total = clamp(system40 + safeTeacher60, 0, 100);
  const tier = getQuotientTier(total, 'sq');
  return {
    total,
    system30: system40,
    teacher70: safeTeacher60,
    teacherPending: false,
    tierLabel: tier.label,
    tierColor: tier.color,
    detailLine: params.detailLine,
    systemWeightMax: SQ_SYSTEM_MAX,
    teacherWeightMax: SQ_TEACHER_MAX,
    examAttendance10,
    examAttendancePct,
    missedExamsCount: missed,
    conductedExamsCount: conducted,
  };
}

/**
 * Computes the 30/70 Parent Quotient (PQ) over a rolling window.
 * - System part (30 pts): check-in consistency against expected days + timely acknowledgement
 * - Teacher part (70 pts): manual teacher observation (priority) or rolling responsiveness
 */
export function computeParentQuotient(params: ParentQuotientParams): DualQuotientResult & {
  checkedInDays: number;
  expectedDays: number;
  missedStreak: number;
} {
  const expectedDays = Math.max(1, params.expectedDays);
  const checkedInDays = clamp(params.checkedInDays, 0, expectedDays);
  const consistencyRatio = checkedInDays / expectedDays;
  const timelyRatio = clamp(params.timelyAckRatio, 0, 1);

  const system100 = clamp(Math.round(consistencyRatio * 75 + timelyRatio * 25), 0, 100);

  let teacher70: number | null = null;
  if (typeof params.teacherOverride70 === 'number') {
    teacher70 = clamp(Math.round(params.teacherOverride70), 0, QUOTIENT_TEACHER_MAX);
  } else if (params.hasTeacherHistory) {
    const responseBase = Math.round(consistencyRatio * 48);
    const delta = (params.teacherFollowupPositive * 4) - (params.teacherFollowupNegative * 5);
    teacher70 = clamp(responseBase + 11 + delta, 7, QUOTIENT_TEACHER_MAX);
  }

  const detailLine = params.teacherOverrideNote
    ? params.teacherOverrideNote
    : `${checkedInDays}/${expectedDays} din check-in`;
  const base = computeDualQuotient(system100, teacher70, 'pq', detailLine);
  return {
    ...base,
    checkedInDays,
    expectedDays,
    missedStreak: Math.max(0, params.missedStreak),
  };
}

/**
 * Generates one concise, practical Hinglish coaching sentence for parents based on today's state.
 */
export function buildHinglishCoachingPrompt(params: {
  studentName: string;
  examAbsentTitle?: string | null;
  todayNotes: DailyClassNoteItem[];
  sessionsCount: number;
  avgAccuracy: number;
  hasRushedSession: boolean;
  topTopicName?: string | null;
}): string {
  const firstName = (params.studentName || 'Bacche').trim().split(/\s+/)[0];

  if (params.examAbsentTitle) {
    return `${firstName} aaj ke "${params.examAbsentTitle}" exam mein absent tha/thi. Reason select karein aur revision ka time decide karein.`;
  }

  const urgentNote = params.todayNotes.find((n) => n.sentiment === 'attention');
  if (urgentNote) {
    if (urgentNote.tag === 'formula_not_learned') {
      return `${firstName} ko paas bithakar aaj ke 5 main formulas suniye — kal oral check mein help milegi.`;
    }
    if (urgentNote.tag === 'hw_incomplete') {
      return `Aaj raat ${firstName} se incomplete homework check karwayein aur kal ke liye ready karein.`;
    }
    return `Aaj ke class note par ${firstName} se shaanti se 2 minute baat karein aur kal ka plan banayein.`;
  }

  if (params.sessionsCount === 0) {
    return `Aaj abhi tak koi Practice nahi hui hai — 1 chhota 6-question set (~6 min) ke liye time fix karein.`;
  }

  if (params.hasRushedSession) {
    return `Score par daantein nahi — ${firstName} se poochhein: "Kaun-sa question bina poora padhe solve kiya?"`;
  }

  if (params.avgAccuracy < 60) {
    return `Effort ki tareef karein, phir ${params.topTopicName || 'aaj ke topic'} ka 1 wrong question saath mein padh kar samjhein.`;
  }

  if (params.avgAccuracy >= 85) {
    return `${firstName} se kahein ki ${params.topTopicName || 'aaj ke topic'} ka 1 tricky question 30 second mein aapko samjhaye!`;
  }

  return `${firstName} se aaj ki Practice ke 2 doubts poochhein aur kal ke liye revise karwayein.`;
}
