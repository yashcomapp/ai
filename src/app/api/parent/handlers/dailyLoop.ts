import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { getDateKeyIST, parseDateInput } from '@/lib/dateUtils';
import { deriveScoreMetrics } from '@/lib/scoreUtils';
import { QuotientService } from '@/services/quotient.service';
import {
  getParentCheckInWindowState,
  computeRollingTeacherSQ,
  computeDualQuotient,
  computeParentQuotient,
  buildHinglishCoachingPrompt,
  DailyClassNoteItem,
  PARENT_CHECKIN_FEEDBACK_OPTIONS,
  EXAM_ABSENT_REASONS,
  PARENT_LOOP_LAUNCH_DATE_IST,
} from '@/lib/parentLoop';

const MAX_PHOTO_DATA_URL_CHARS = 18000; // ~12 KB JPEG base64 ceiling (Rule U)
const VALID_FEEDBACK_IDS = new Set<string>(PARENT_CHECKIN_FEEDBACK_OPTIONS.map((o) => o.id));
const VALID_ABSENT_IDS = new Set<string>(EXAM_ABSENT_REASONS.map((o) => o.id));

function getLinkedStudentCodes(parentData: any): string[] {
  const codes = new Set<string>();
  if (parentData?.studentCode) codes.add(String(parentData.studentCode).trim());
  if (Array.isArray(parentData?.studentCodes)) {
    parentData.studentCodes.forEach((c: any) => {
      if (c) codes.add(String(c).trim());
    });
  }
  if (Array.isArray(parentData?.children)) {
    parentData.children.forEach((c: any) => {
      const code = typeof c === 'string' ? c : c?.studentCode;
      if (code) codes.add(String(code).trim());
    });
  }
  return Array.from(codes).filter(Boolean);
}

async function resolveStudentDocForParent(parentData: any, requestedCode?: string | null) {
  const linked = getLinkedStudentCodes(parentData);
  const targetCode = requestedCode && requestedCode !== 'all'
    ? requestedCode.trim()
    : (linked[0] || '');

  if (!targetCode) return null;
  if (linked.length > 0 && !linked.includes(targetCode)) {
    return { forbidden: true as const };
  }

  // Strictly enforce role === 'student' (SSOT Rule 2D)
  const snap = await adminDb.collection('users')
    .where('studentCode', '==', targetCode)
    .where('role', '==', 'student')
    .limit(1)
    .get();

  if (snap.empty) return null;
  const doc = snap.docs[0];
  const data = doc.data() as any;
  if (data.status === 'inactive') return null;

  return {
    forbidden: false as const,
    studentCode: targetCode,
    name: String(data.name || data.displayName || 'Student'),
    className: String(data.className || data.class || ''),
    batchIds: Array.isArray(data.batchIds) ? data.batchIds.filter(Boolean) : (data.batchId ? [data.batchId] : []),
  };
}

function getDateKeyDaysAgoIST(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return getDateKeyIST(d);
}

export async function GET(req: NextRequest) {
  try {
    const parentAuth = await verifyRole(req, 'parent');
    if (!parentAuth) {
      return NextResponse.json({ message: 'Unauthorized. Parent role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const requestedCode = searchParams.get('studentCode');
    const student = await resolveStudentDocForParent(parentAuth.userData, requestedCode);
    if (!student) {
      return NextResponse.json({ message: 'No active student found for this parent.' }, { status: 404 });
    }
    if (student.forbidden) {
      return NextResponse.json({ message: 'Forbidden student access.' }, { status: 403 });
    }

    const todayKey = getDateKeyIST(new Date());
    const isLaunchPending = todayKey < PARENT_LOOP_LAUNCH_DATE_IST;
    const rawStart30Key = getDateKeyDaysAgoIST(29);
    const start30Key = rawStart30Key < PARENT_LOOP_LAUNCH_DATE_IST ? PARENT_LOOP_LAUNCH_DATE_IST : rawStart30Key;
    const batchIdSet = new Set<string>(student.batchIds);

    // Parallel lean reads (strictly bounded, zero heavy blobs)
    const [
      feedbackSnap,
      checkInsSnap,
      reviewsSnap,
      attendanceSnap,
      examsTodaySnap,
      attemptsSnap,
      sqResult,
    ] = await Promise.all([
      adminDb.collection('dailyClassFeedback')
        .where('dateKeyIST', '>=', start30Key)
        .get()
        .catch(() => ({ docs: [] as any[] })),
      adminDb.collection('parentDailyCheckIns')
        .where('studentCode', '==', student.studentCode)
        .get()
        .catch(() => ({ docs: [] as any[] })),
      adminDb.collection('parentReviews')
        .where('studentCode', '==', student.studentCode)
        .select('type', 'topicName', 'scorePercent', 'percentage', 'score', 'totalQuestions', 'correctCount', 'durationSpent', 'isSolvedTooFast', 'submittedAt', 'createdAt', 'timestamp')
        .get()
        .catch(() => ({ docs: [] as any[] })),
      adminDb.collection('attendance')
        .where('date', '==', todayKey)
        .where('studentCode', '==', student.studentCode)
        .limit(3)
        .get()
        .catch(() => ({ docs: [] as any[] })),
      adminDb.collection('exams')
        .where('scheduledDate', '==', todayKey)
        .select('title', 'targetBatches', 'status')
        .get()
        .catch(() => ({ docs: [] as any[] })),
      adminDb.collection('examAttempts')
        .where('studentCode', '==', student.studentCode)
        .select('examId', 'status')
        .get()
        .catch(() => ({ docs: [] as any[] })),
      QuotientService.calculateStudentQuotient(student.studentCode, 'monthly').catch(() => null),
    ]);

    // 1. Filter rolling 30d feedback notes targeting this student
    const allNotes30d: DailyClassNoteItem[] = [];
    for (const d of feedbackSnap.docs) {
      const data = d.data() as any;
      const scope = data.scope || 'batch';
      const matchesBatch = scope === 'batch' && data.batchId && batchIdSet.has(data.batchId);
      const matchesTarget = (scope === 'group' || scope === 'student') &&
        Array.isArray(data.targetStudentCodes) &&
        data.targetStudentCodes.includes(student.studentCode);
      if (!matchesBatch && !matchesTarget) continue;

      const createdAtDate = parseDateInput(data.createdAt);
      allNotes30d.push({
        id: d.id,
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

    // 2. Today's practice summary from parentReviews (IST dateKey)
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

    // 3. Automatic Exam Absent Alert (uses student.name strictly — Rule 2D)
    const attemptedExamIds = new Set<string>(
      attemptsSnap.docs.map((d: any) => String(d.data()?.examId || '')).filter(Boolean)
    );
    const attendanceAbsent = attendanceSnap.docs.some((d: any) => {
      const st = String(d.data()?.status || '').toLowerCase();
      return st === 'absent';
    });

    let examAbsentAlert: { examId: string; title: string; studentName: string } | null = null;
    for (const d of examsTodaySnap.docs) {
      const data = d.data() as any;
      if (data.status === 'draft' || data.status === 'archived') continue;
      const targets = Array.isArray(data.targetBatches) ? data.targetBatches : [];
      const inBatch = targets.length === 0 || targets.some((b: string) => batchIdSet.has(b));
      if (!inBatch) continue;
      if (!attemptedExamIds.has(d.id)) {
        // Surface alert if marked absent in attendance OR once past 6 PM IST
        const hour = parseInt(new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }), 10);
        if (attendanceAbsent || hour >= 18) {
          examAbsentAlert = {
            examId: d.id,
            title: String(data.title || 'Scheduled Exam'),
            studentName: student.name,
          };
          break;
        }
      }
    }

    // 4. Rolling 30-day check-ins & streak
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

    // Streak & expected days (strictly from launch date onwards so no pre-launch penalties)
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

    // Consecutive streak ending today (or yesterday if window not closed yet)
    let streak = 0;
    const startOffset = todayCheckIn ? 0 : 1;
    for (let i = startOffset; i < 60; i++) {
      const dk = getDateKeyDaysAgoIST(i);
      if (dk < PARENT_LOOP_LAUNCH_DATE_IST) break;
      if (checkInByDate.has(dk)) streak++;
      else break;
    }

    // Missed streak (days >= launch date with a note but no check-in)
    let missedStreak = 0;
    for (let i = 1; i <= 30; i++) {
      const dk = getDateKeyDaysAgoIST(i);
      if (dk < PARENT_LOOP_LAUNCH_DATE_IST) break;
      if (!noteDaysSet.has(dk)) continue;
      if (!checkInByDate.has(dk)) missedStreak++;
      else break;
    }

    // Check if teacher recently acknowledged a help note (within last 3 days)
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

    // 5. Equal 50/50 SQ & PQ computation
    const systemSQ100 = Number(sqResult?.overallQuotient ?? 0);
    const teacherSQInfo = computeRollingTeacherSQ(allNotes30d);
    const sq = computeDualQuotient(
      systemSQ100,
      teacherSQInfo.teacher50,
      'sq',
      teacherSQInfo.tagCount > 0 ? `${teacherSQInfo.tagCount} class notes (30d)` : undefined
    );

    const hasTeacherPQHistory = noteDaysSet.size > 0 || hasTeacherAckAny || teacherFollowupPositive > 0 || teacherFollowupNegative > 0;
    const pq = computeParentQuotient({
      checkedInDays,
      expectedDays,
      timelyAckRatio: expectedDays > 0 ? checkedInDays / expectedDays : 0,
      teacherFollowupPositive,
      teacherFollowupNegative,
      hasTeacherHistory: hasTeacherPQHistory,
      missedStreak,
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

    const windowState = getParentCheckInWindowState(new Date());

    return NextResponse.json({
      dateKeyIST: todayKey,
      launchDateIST: PARENT_LOOP_LAUNCH_DATE_IST,
      isLaunchPending,
      windowState,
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
    });
  } catch (error: any) {
    console.error('GET /api/parent/daily-loop error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parentAuth = await verifyRole(req, 'parent');
    if (!parentAuth) {
      return NextResponse.json({ message: 'Unauthorized. Parent role required.' }, { status: 403 });
    }

    const todayKey = getDateKeyIST(new Date());
    if (todayKey < PARENT_LOOP_LAUNCH_DATE_IST) {
      return NextResponse.json(
        { message: 'Yeh feature kal (23/12/2026) se 9:20 PM – 10:20 PM IST par start hoga.' },
        { status: 403 }
      );
    }

    // Strict fixed window enforcement: 9:20 PM – 10:20 PM IST
    const windowState = getParentCheckInWindowState(new Date());
    if (windowState.status !== 'open') {
      return NextResponse.json(
        {
          message: windowState.statusTextHinglish,
          windowState,
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const student = await resolveStudentDocForParent(parentAuth.userData, body?.studentCode);
    if (!student) {
      return NextResponse.json({ message: 'No active student found.' }, { status: 404 });
    }
    if (student.forbidden) {
      return NextResponse.json({ message: 'Forbidden student access.' }, { status: 403 });
    }

    const photoDataUrl = typeof body?.photoDataUrl === 'string' ? body.photoDataUrl.trim() : '';
    if (!photoDataUrl.startsWith('data:image/jpeg;base64,')) {
      return NextResponse.json(
        { message: 'Camera confirmation photo required hai. Please camera on karke submit karein.' },
        { status: 400 }
      );
    }
    if (photoDataUrl.length > MAX_PHOTO_DATA_URL_CHARS) {
      return NextResponse.json(
        { message: 'Photo size limit exceeded (max ~12 KB).' },
        { status: 400 }
      );
    }

    const rawChips = Array.isArray(body?.feedbackChips) ? body.feedbackChips : [];
    const feedbackChips = rawChips
      .map((c: any) => String(c || '').trim())
      .filter((c: string) => VALID_FEEDBACK_IDS.has(c));

    const absentReason = typeof body?.absentReason === 'string' && VALID_ABSENT_IDS.has(body.absentReason)
      ? body.absentReason
      : null;

    if (feedbackChips.length === 0 && !absentReason) {
      return NextResponse.json(
        { message: 'Please kam se kam 1 feedback option select karein.' },
        { status: 400 }
      );
    }

    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 280) : '';
    const acknowledgedNoteIds = Array.isArray(body?.acknowledgedNoteIds)
      ? body.acknowledgedNoteIds.map((id: any) => String(id)).slice(0, 30)
      : [];

    const docId = `${student.studentCode}_${todayKey}`;

    // Rule U: Strictly segregate photo blob into on-demand evidence collection
    const evidenceRef = adminDb.collection('parentCheckInEvidence').doc(docId);
    await evidenceRef.set({
      studentCode: student.studentCode,
      dateKeyIST: todayKey,
      photoDataUrl,
      byteLength: photoDataUrl.length,
      createdAt: FieldValue.serverTimestamp(),
    });

    const needsTeacherHelp = feedbackChips.includes('needs_help');

    await adminDb.collection('parentDailyCheckIns').doc(docId).set(
      {
        studentCode: student.studentCode,
        studentName: student.name,
        parentEmail: parentAuth.userData?.email?.toLowerCase() || '',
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

    return NextResponse.json({
      ok: true,
      id: docId,
      dateKeyIST: todayKey,
      needsTeacherHelp,
      message: 'Aaj ka check-in confirm ho gaya! Shukriya.',
    });
  } catch (error: any) {
    console.error('POST /api/parent/daily-loop error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}
