import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { getDateKeyIST, parseDateInput } from '@/lib/dateUtils';
import { deriveScoreMetrics } from '@/lib/scoreUtils';
import { QuotientService } from '@/services/quotient.service';
import { ReportCacheManager } from '@/lib/reportCache';
import {
  getParentCheckInWindowState,
  getQuotientTier,
  computeWeightedExamAttendance,
  computeParentQuotient,
  buildHinglishCoachingPrompt,
  DailyClassNoteItem,
  PARENT_CHECKIN_FEEDBACK_OPTIONS,
  EXAM_ABSENT_REASONS,
  PARENT_LOOP_LAUNCH_DATE_IST,
  SQ_EXAM_ATTENDANCE_EFFECTIVE_DATE_IST,
} from '@/lib/parentLoop';

const MAX_PHOTO_DATA_URL_CHARS = 18000; // ~12 KB JPEG base64 ceiling (Rule U)
const VALID_FEEDBACK_IDS = new Set<string>(PARENT_CHECKIN_FEEDBACK_OPTIONS.map((o) => o.id));
const VALID_ABSENT_IDS = new Set<string>(EXAM_ABSENT_REASONS.map((o) => o.id));

export interface DailyLoopStudentTarget {
  studentCode: string;
  name: string;
  className: string;
  batchIds: string[];
}

function getDateKeyDaysAgoIST(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getDateKeyIST(d);
}

const DAILY_LOOP_OFF_WINDOW_TTL_SEC = 1800; // 30 min in-memory cache outside 9:20-10:20 PM (0 Firestore reads)
const DAILY_LOOP_OPEN_WINDOW_TTL_SEC = 300; // 5 min in-memory cache during active window
const FEEDBACK_SHARED_CACHE_TTL_SEC = 600; // 10 min shared in-memory cache across all students

const activeDailyLoopKeys = new Set<string>();

function getDailyLoopCacheKey(studentCode: string, todayKey: string): string {
  return `daily_loop_${studentCode}_${todayKey}`;
}

export function invalidateDailyLoopFeedbackCache(): void {
  const todayKey = getDateKeyIST(new Date());
  ReportCacheManager.invalidate(`daily_loop_feedback_30d_${todayKey}`);
  // Pure in-memory invalidation: zero Firestore reads/writes
  activeDailyLoopKeys.forEach((k) => ReportCacheManager.invalidate(k));
  activeDailyLoopKeys.clear();
}

export function invalidateDailyLoopStudentCache(studentCode: string): void {
  if (!studentCode) return;
  const todayKey = getDateKeyIST(new Date());
  const key = getDailyLoopCacheKey(studentCode, todayKey);
  ReportCacheManager.invalidate(key);
  activeDailyLoopKeys.delete(key);
}

async function getCachedFeedbackDocs30d(start30Key: string, todayKey: string): Promise<any[]> {
  const sharedKey = `daily_loop_feedback_30d_${todayKey}`;
  const cached = ReportCacheManager.get(sharedKey);
  if (cached) return cached as any[];
  const snap = await adminDb.collection('dailyClassFeedback')
    .where('dateKeyIST', '>=', start30Key)
    .get()
    .catch(() => ({ docs: [] as any[] }));
  const rows = snap.docs.map((d: any) => ({ id: d.id, ...(d.data() as any) }));
  ReportCacheManager.set(sharedKey, rows, FEEDBACK_SHARED_CACHE_TTL_SEC);
  return rows;
}

/**
 * Single Source of Truth (SSOT) builder for Daily Live Feedback + 30/70 SQ & PQ payload.
 * Shared by both `/api/parent/daily-loop` (regular) and `/api/student/daily-loop` (autonomous).
 * Strictly backed by in-memory caching (Rule U: zero extra Firestore cost on repeated loads).
 */
export async function buildDailyLoopPayload(student: DailyLoopStudentTarget) {
  const todayKey = getDateKeyIST(new Date());
  const nowWindow = getParentCheckInWindowState(new Date());
  const cacheKey = getDailyLoopCacheKey(student.studentCode, todayKey);
  const memCached = ReportCacheManager.get(cacheKey);
  if (memCached) {
    return {
      ...memCached,
      windowState: nowWindow,
    };
  }

  const isLaunchPending = todayKey < PARENT_LOOP_LAUNCH_DATE_IST;
  const rawStart30Key = getDateKeyDaysAgoIST(29);
  const start30Key = rawStart30Key < PARENT_LOOP_LAUNCH_DATE_IST ? PARENT_LOOP_LAUNCH_DATE_IST : rawStart30Key;
  const batchIdSet = new Set<string>(student.batchIds);

  const todayStartIST = new Date(`${todayKey}T00:00:00+05:30`);
  const todayEndIST = new Date(`${todayKey}T23:59:59.999+05:30`);
  const sqExamEffectiveStartIST = new Date(`${SQ_EXAM_ATTENDANCE_EFFECTIVE_DATE_IST}T00:00:00+05:30`);
  const nowMs = Date.now();

  const [
    feedbackRows,
    checkInsSnap,
    reviewsSnap,
    attendanceSnap,
    examsTodaySnap,
    attemptsSnap,
    sqResult,
    overrideSnap,
  ] = await Promise.all([
    getCachedFeedbackDocs30d(start30Key, todayKey),
    adminDb.collection('parentDailyCheckIns')
      .where('studentCode', '==', student.studentCode)
      .limit(31)
      .get()
      .catch(() => ({ docs: [] as any[] })),
    adminDb.collection('parentReviews')
      .where('studentCode', '==', student.studentCode)
      .where('createdAt', '>=', todayStartIST)
      .select('type', 'topicName', 'scorePercent', 'percentage', 'score', 'totalQuestions', 'correctCount', 'durationSpent', 'isSolvedTooFast', 'submittedAt', 'createdAt', 'timestamp')
      .get()
      .catch(() =>
        adminDb.collection('parentReviews')
          .where('studentCode', '==', student.studentCode)
          .orderBy('createdAt', 'desc')
          .limit(10)
          .select('type', 'topicName', 'scorePercent', 'percentage', 'score', 'totalQuestions', 'correctCount', 'durationSpent', 'isSolvedTooFast', 'submittedAt', 'createdAt', 'timestamp')
          .get()
          .catch(() => ({ docs: [] as any[] }))
      ),
    adminDb.collection('attendance')
      .where('date', '==', todayKey)
      .where('studentCode', '==', student.studentCode)
      .limit(3)
      .get()
      .catch(() => ({ docs: [] as any[] })),
    adminDb.collection('exams')
      .where('startAt', '>=', sqExamEffectiveStartIST)
      .where('startAt', '<=', todayEndIST)
      .select('name', 'title', 'targetBatches', 'batchIds', 'status', 'startAt', 'endAt')
      .get()
      .catch(() => ({ docs: [] as any[] })),
    adminDb.collection('examAttempts')
      .where('studentCode', '==', student.studentCode)
      .select('examId', 'status')
      .get()
      .catch(() => ({ docs: [] as any[] })),
    QuotientService.calculateStudentQuotient(student.studentCode, 'monthly').catch(() => null),
    adminDb.collection('teacherQuotientOverrides').doc(student.studentCode).get().catch(() => null),
  ]);

  const allNotes30d: DailyClassNoteItem[] = [];
  for (const data of feedbackRows) {
    const scope = data.scope || 'batch';
    const matchesBatch = scope === 'batch' && data.batchId && batchIdSet.has(data.batchId);
    const matchesTarget = (scope === 'group' || scope === 'student') &&
      Array.isArray(data.targetStudentCodes) &&
      data.targetStudentCodes.includes(student.studentCode);
    if (!matchesBatch && !matchesTarget) continue;

    const createdAtDate = parseDateInput(data.createdAt);
    allNotes30d.push({
      id: data.id,
      dateKeyIST: String(data.dateKeyIST || ''),
      scope,
      batchId: String(data.batchId || ''),
      batchName: data.batchName || '',
      targetStudentCodes: Array.isArray(data.targetStudentCodes) ? data.targetStudentCodes : undefined,
      tag: String(data.tag || 'custom'),
      tagLabel: String(data.tagLabel || 'Class Note'),
      note: String(data.note || ''),
      sentiment: data.sentiment || 'neutral',
      weight: typeof data.weight === 'number' ? data.weight : undefined,
      createdByName: data.createdByName || 'Teacher',
      createdAt: createdAtDate ? createdAtDate.toISOString() : null,
    });
  }

  const scopeOrder = { student: 0, group: 1, batch: 2 } as const;
  const todayNotes = allNotes30d
    .filter((n) => n.dateKeyIST === todayKey)
    .sort((a, b) => {
      const sd = (scopeOrder[a.scope] ?? 2) - (scopeOrder[b.scope] ?? 2);
      if (sd !== 0) return sd;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });

  let sessionsCount = 0;
  let totalQuestions = 0;
  let totalAccuracySum = 0;
  let totalTimeSpent = 0;
  let hasRushedSession = false;
  const topicSet = new Set<string>();
  let topTopicName: string | null = null;

  for (const d of reviewsSnap.docs) {
    const data = d.data() as any;
    if (data.type && data.type !== 'practice') continue;
    const dt = parseDateInput(data.submittedAt || data.createdAt || data.timestamp);
    if (!dt || getDateKeyIST(dt) !== todayKey) continue;
    const { totalQuestions: qCount, scorePercent } = deriveScoreMetrics(data);
    sessionsCount++;
    totalQuestions += qCount;
    totalAccuracySum += scorePercent;
    totalTimeSpent += Number(data.durationSpent || 0);
    if (data.isSolvedTooFast) hasRushedSession = true;
    if (data.topicName) {
      topicSet.add(String(data.topicName));
      if (!topTopicName) topTopicName = String(data.topicName);
    }
  }

  const avgAccuracy = sessionsCount > 0 ? Math.round(totalAccuracySum / sessionsCount) : 0;

  // Automatic Exam Absent Alert (strictly uses student.name — Rule 2D)
  const attemptedExamIds = new Set<string>(
    attemptsSnap.docs.map((d: any) => String(d.data()?.examId || '')).filter(Boolean)
  );
  const attendanceAbsent = attendanceSnap.docs.some((d: any) =>
    String(d.data()?.status || '').toLowerCase() === 'absent'
  );

  let examAbsentAlert: { examId: string; title: string; studentName: string } | null = null;
  const monthlyExamMap = new Map<string, { conducted: number; attempted: number }>();
  const currentMonthKey = todayKey.slice(0, 7); // 'YYYY-MM' in IST
  const currentISTHour = parseInt(new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }), 10);

  for (const d of examsTodaySnap.docs) {
    const data = d.data() as any;
    if (data.status === 'draft' || data.status === 'archived') continue;
    const targets = Array.isArray(data.targetBatches)
      ? data.targetBatches
      : (Array.isArray(data.batchIds) ? data.batchIds : []);
    const inBatch = targets.length === 0 || targets.some((b: string) => batchIdSet.has(b));
    if (!inBatch) continue;

    const startDate = parseDateInput(data.startAt);
    const endDate = parseDateInput(data.endAt);
    const startMs = startDate ? startDate.getTime() : 0;
    const endMs = endDate ? endDate.getTime() : (startMs > 0 ? startMs + (2 * 60 * 60 * 1000) : 0);
    const attempted = attemptedExamIds.has(d.id);

    // 10% SQ Exam Attendance pillar: strict monthly buckets effective >= 2026-12-01 IST once conducted
    if (startDate && startMs >= sqExamEffectiveStartIST.getTime() && endMs > 0 && nowMs >= endMs) {
      const mKey = getDateKeyIST(startDate).slice(0, 7);
      const entry = monthlyExamMap.get(mKey) || { conducted: 0, attempted: 0 };
      entry.conducted++;
      if (attempted) entry.attempted++;
      monthlyExamMap.set(mKey, entry);
    }

    // Today's Absent Alert banner (strictly for today's exams)
    if (!examAbsentAlert && startMs >= todayStartIST.getTime() && startMs <= todayEndIST.getTime() && !attempted) {
      if (attendanceAbsent || currentISTHour >= 18) {
        examAbsentAlert = {
          examId: d.id,
          title: String(data.name || data.title || 'Scheduled Exam'),
          studentName: student.name,
        };
      }
    }
  }

  const weightedExamAtt = computeWeightedExamAttendance(
    Array.from(monthlyExamMap.entries()).map(([monthKey, v]) => ({ monthKey, conducted: v.conducted, attempted: v.attempted })),
    currentMonthKey
  );

  const checkInByDate = new Map<string, any>();
  let teacherFollowupPositive = 0;
  let teacherFollowupNegative = 0;
  let hasTeacherAckAny = false;

  for (const d of checkInsSnap.docs) {
    const data = d.data() as any;
    const dk = String(data.dateKeyIST || '');
    if (dk) checkInByDate.set(dk, { id: d.id, ...data });
    if (dk >= start30Key) {
      if (data.teacherAcknowledged) {
        hasTeacherAckAny = true;
        teacherFollowupPositive++;
      }
      if (data.teacherFollowUpSentiment === 'positive') teacherFollowupPositive++;
      if (data.teacherFollowUpSentiment === 'attention') teacherFollowupNegative++;
    }
  }

  const todayCheckInRaw = checkInByDate.get(todayKey) || null;
  const todayCheckIn = todayCheckInRaw
    ? {
        id: todayCheckInRaw.id,
        dateKeyIST: todayCheckInRaw.dateKeyIST,
        feedbackChips: Array.isArray(todayCheckInRaw.feedbackChips) ? todayCheckInRaw.feedbackChips : [],
        absentReason: todayCheckInRaw.absentReason || null,
        note: todayCheckInRaw.note || '',
        hasCameraPhoto: Boolean(todayCheckInRaw.hasCameraPhoto),
        needsTeacherHelp: Boolean(todayCheckInRaw.needsTeacherHelp),
        teacherAcknowledged: Boolean(todayCheckInRaw.teacherAcknowledged),
        teacherReply: todayCheckInRaw.teacherReply || '',
        submittedAt: parseDateInput(todayCheckInRaw.createdAt)?.toISOString() || null,
      }
    : null;

  const noteDaysSet = new Set(allNotes30d.map((n) => n.dateKeyIST).filter((dk) => dk && dk >= PARENT_LOOP_LAUNCH_DATE_IST));
  const expectedDaysSet = new Set<string>([...noteDaysSet]);
  checkInByDate.forEach((_, dk) => {
    if (dk >= start30Key && dk >= PARENT_LOOP_LAUNCH_DATE_IST) expectedDaysSet.add(dk);
  });
  const expectedDays = Math.max(1, expectedDaysSet.size || 1);
  let checkedInDays = 0;
  expectedDaysSet.forEach((dk) => {
    if (checkInByDate.has(dk)) checkedInDays++;
  });

  let streak = 0;
  const startOffset = todayCheckIn ? 0 : 1;
  for (let i = startOffset; i < 60; i++) {
    const dk = getDateKeyDaysAgoIST(i);
    if (dk < PARENT_LOOP_LAUNCH_DATE_IST) break;
    if (checkInByDate.has(dk)) streak++;
    else break;
  }

  let missedStreak = 0;
  for (let i = 1; i <= 30; i++) {
    const dk = getDateKeyDaysAgoIST(i);
    if (dk < PARENT_LOOP_LAUNCH_DATE_IST) break;
    if (!noteDaysSet.has(dk)) continue;
    if (!checkInByDate.has(dk)) missedStreak++;
    else break;
  }

  let teacherAcknowledgedNote: { dateKeyIST: string; reply: string } | null = null;
  for (let i = 0; i <= 3; i++) {
    const dk = getDateKeyDaysAgoIST(i);
    const ci = checkInByDate.get(dk);
    if (ci && ci.teacherAcknowledged) {
      teacherAcknowledgedNote = {
        dateKeyIST: dk,
        reply: String(ci.teacherReply || 'Teacher ne aapka note dekh liya hai.'),
      };
      break;
    }
  }

  const overrideData = overrideSnap?.exists ? (overrideSnap.data() as any) : null;
  // Support new 0-70 fields and cleanly scale legacy 0-50 docs if present
  const manualSQ70 = typeof overrideData?.teacherSQ === 'number'
    ? overrideData.teacherSQ
    : (typeof overrideData?.teacherSQ50 === 'number' ? Math.round((overrideData.teacherSQ50 * 70) / 50) : null);
  const manualPQ70 = typeof overrideData?.teacherPQ === 'number'
    ? overrideData.teacherPQ
    : (typeof overrideData?.teacherPQ50 === 'number' ? Math.round((overrideData.teacherPQ50 * 70) / 50) : null);

  const systemSQ100 = Math.max(0, Math.min(100, Math.round(Number(sqResult?.overallQuotient ?? 0))));
  const sqTier = getQuotientTier(systemSQ100, 'sq');
  const sqExamDetail = weightedExamAtt.totalConducted > 0
    ? `Exams: ${weightedExamAtt.weightedPct}% (${weightedExamAtt.totalAttempted}/${weightedExamAtt.totalConducted}${weightedExamAtt.totalMissed > 0 ? `, ${weightedExamAtt.totalMissed} missed` : ''})`
    : undefined;
  const sqObsComp = (sqResult?.components || []).find((c: any) => c.parameterId === 'teacherObservation');
  const sqObsCount = Number(sqObsComp?.details?.tagCount || 0);
  const sqObsDetail = sqObsCount > 0 ? `${sqObsCount} class notes (30d)` : undefined;
  // Single Source of Truth SQ: read directly from canonical QuotientService (duplicate 40/60 SQ formula retired)
  const sq = {
    total: systemSQ100,
    system30: Math.round(systemSQ100 * 0.3),
    teacher70: sqObsComp?.details?.rawTeacher70 ?? null,
    teacherPending: sqObsCount === 0,
    tierLabel: sqTier.label,
    tierColor: sqTier.color,
    detailLine: [sqExamDetail, sqObsDetail].filter(Boolean).join(' · ') || undefined,
  };

  const hasTeacherPQHistory = noteDaysSet.size > 0 || hasTeacherAckAny || teacherFollowupPositive > 0 || teacherFollowupNegative > 0;
  const pq = computeParentQuotient({
    checkedInDays,
    expectedDays,
    timelyAckRatio: expectedDays > 0 ? checkedInDays / expectedDays : 0,
    teacherFollowupPositive,
    teacherFollowupNegative,
    hasTeacherHistory: hasTeacherPQHistory,
    missedStreak,
    teacherOverride70: manualPQ70,
    teacherOverrideNote: manualPQ70 !== null && overrideData?.teacherPQNote ? String(overrideData.teacherPQNote) : undefined,
  });

  const coachingPrompt = buildHinglishCoachingPrompt({
    studentName: student.name,
    examAbsentTitle: examAbsentAlert?.title || null,
    todayNotes,
    sessionsCount,
    avgAccuracy,
    hasRushedSession,
    topTopicName,
  });

  const payload = {
    dateKeyIST: todayKey,
    launchDateIST: PARENT_LOOP_LAUNCH_DATE_IST,
    isLaunchPending,
    windowState: nowWindow,
    studentInfo: {
      studentCode: student.studentCode,
      name: student.name,
      className: student.className,
    },
    sq,
    pq,
    streak,
    todayNotes,
    todayPractice: {
      sessionsCount,
      totalQuestions,
      avgAccuracy,
      totalTimeSpent,
      hasRushedSession,
      topics: Array.from(topicSet),
    },
    examAbsentAlert,
    todayCheckIn,
    teacherAcknowledgedNote,
    coachingPrompt,
  };

  const ttlSec = nowWindow.status === 'open' ? DAILY_LOOP_OPEN_WINDOW_TTL_SEC : DAILY_LOOP_OFF_WINDOW_TTL_SEC;
  ReportCacheManager.set(cacheKey, payload, ttlSec);
  activeDailyLoopKeys.add(cacheKey);
  return payload;
}

/**
 * Shared SSOT submission handler for mandatory camera-on daily check-in
 * (9:20 PM - 10:20 PM IST, launch-date gated, segregated <= 12 KB evidence).
 */
export async function saveDailyCheckIn(params: {
  student: DailyLoopStudentTarget;
  submittedByEmail: string;
  submittedByRole: 'parent' | 'autonomous_student';
  body: any;
}): Promise<{ ok: true; status: 200; data: any } | { ok: false; status: number; message: string; windowState?: any }> {
  const { student, submittedByEmail, submittedByRole, body } = params;

  const todayKey = getDateKeyIST(new Date());
  if (todayKey < PARENT_LOOP_LAUNCH_DATE_IST) {
    return {
      ok: false,
      status: 403,
      message: 'Yeh feature kal (23/12/2026) se 9:20 PM – 10:20 PM IST par start hoga.',
    };
  }

  const windowState = getParentCheckInWindowState(new Date());
  if (windowState.status !== 'open') {
    return {
      ok: false,
      status: 403,
      message: windowState.statusTextHinglish,
      windowState,
    };
  }

  const photoDataUrl = typeof body?.photoDataUrl === 'string' ? body.photoDataUrl.trim() : '';
  if (!photoDataUrl.startsWith('data:image/jpeg;base64,')) {
    return {
      ok: false,
      status: 400,
      message: 'Camera confirmation photo required hai. Please camera on karke submit karein.',
    };
  }
  if (photoDataUrl.length > MAX_PHOTO_DATA_URL_CHARS) {
    return {
      ok: false,
      status: 400,
      message: 'Photo size limit exceeded (max ~12 KB).',
    };
  }

  const rawChips = Array.isArray(body?.feedbackChips) ? body.feedbackChips : [];
  const feedbackChips = rawChips
    .map((c: any) => String(c || '').trim())
    .filter((c: string) => VALID_FEEDBACK_IDS.has(c));

  const absentReason = typeof body?.absentReason === 'string' && VALID_ABSENT_IDS.has(body.absentReason)
    ? body.absentReason
    : null;

  if (feedbackChips.length === 0 && !absentReason) {
    return {
      ok: false,
      status: 400,
      message: 'Please kam se kam 1 feedback option select karein.',
    };
  }

  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 280) : '';
  const acknowledgedNoteIds = Array.isArray(body?.acknowledgedNoteIds)
    ? body.acknowledgedNoteIds.map((id: any) => String(id)).slice(0, 30)
    : [];

  const docId = `${student.studentCode}_${todayKey}`;

  // Rule U: Segregate compressed photo strictly into on-demand evidence collection with 45-day TTL
  const expiresAt = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();
  await adminDb.collection('parentCheckInEvidence').doc(docId).set({
    studentCode: student.studentCode,
    dateKeyIST: todayKey,
    photoDataUrl,
    byteLength: photoDataUrl.length,
    submittedByRole,
    expiresAt,
    createdAt: FieldValue.serverTimestamp(),
  });

  const needsTeacherHelp = false;

  await adminDb.collection('parentDailyCheckIns').doc(docId).set(
    {
      studentCode: student.studentCode,
      studentName: student.name,
      parentEmail: submittedByEmail.toLowerCase(),
      submittedByRole,
      dateKeyIST: todayKey,
      feedbackChips,
      absentReason,
      note,
      acknowledgedNoteIds,
      evidenceId: docId,
      hasCameraPhoto: true,
      needsTeacherHelp,
      teacherAcknowledged: false,
      createdAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  invalidateDailyLoopStudentCache(student.studentCode);

  return {
    ok: true,
    status: 200,
    data: {
      ok: true,
      id: docId,
      dateKeyIST: todayKey,
      needsTeacherHelp,
      message: 'Aaj ka check-in confirm ho gaya! Shukriya.',
    },
  };
}
