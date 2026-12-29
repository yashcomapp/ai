import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { calculateAttendanceSummary } from '@/lib/attendanceUtils';
import { getDateKeyIST } from '@/lib/dateUtils';
import {
  MASTERY_THRESHOLDS,
  PRACTICE_REVIEW_SSOT_FIELDS,
  getPracticeEffortProfile,
} from '@/lib/dashboardMetrics';
import { buildDailyLoopPayload } from '@/lib/dailyLoopServer';

export async function GET(req: NextRequest) {
  try {
    const admin = await verifyRole(req, 'admin');
    if (!admin) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const studentCode = String(searchParams.get('studentCode') || '').trim();
    if (!studentCode) {
      return NextResponse.json({ message: 'Missing studentCode parameter.' }, { status: 400 });
    }

    // Rule D: always filter role === 'student' when querying by studentCode
    const studentSnap = await adminDb
      .collection('users')
      .where('role', '==', 'student')
      .where('studentCode', '==', studentCode)
      .limit(1)
      .get();

    if (studentSnap.empty) {
      return NextResponse.json({ message: 'Student profile not found.' }, { status: 404 });
    }

    const u = studentSnap.docs[0].data() || {};
    const batchIds: string[] = Array.isArray(u.batchIds) && u.batchIds.length > 0
      ? u.batchIds
      : (u.batchId ? [u.batchId] : []);
    const sCodeUpper = studentCode.toUpperCase();

    // Fetch batches, attendance (bounded), topic mastery, practice reviews (for effort/rushing), and SSOT SQ/PQ (cached) in parallel
    const [batchSnaps, attendanceSnap, masterySnap, practiceReviewsSnap, dailyLoop] = await Promise.all([
      batchIds.length > 0
        ? adminDb.getAll(...batchIds.map((id) => adminDb.collection('batches').doc(id))).catch(() => [])
        : Promise.resolve([]),
      batchIds.length > 0
        ? adminDb.collection('attendance').where('batchId', 'in', batchIds.slice(0, 10)).limit(200).get()
        : Promise.resolve({ docs: [] } as any),
      adminDb.collection('studentTopicMastery').where('studentCode', '==', studentCode).limit(300).get(),
      adminDb.collection('parentReviews')
        .where('studentCode', '==', studentCode)
        .select(...PRACTICE_REVIEW_SSOT_FIELDS)
        .limit(300)
        .get(),
      buildDailyLoopPayload({
        studentCode,
        name: String(u.name || u.displayName || 'Student'),
        className: String(u.className || u.class || ''),
        batchIds,
      }).catch(() => null),
    ]);

    const batchName = (batchSnaps as any[])
      .map((s) => (s && s.exists ? (s.data()?.name || s.id) : null))
      .filter(Boolean)
      .join(', ') || u.className || 'General';

    // Rule G: Canonical attendance calculation via calculateAttendanceSummary
    const recordsList: any[] = [];
    const dailyLogs = attendanceSnap.docs
      .map((doc: any) => {
        const data = doc.data() || {};
        const rec = data.records?.[sCodeUpper] || data.records?.[studentCode] || null;
        if (!rec) return null;
        recordsList.push(rec);
        return {
          date: String(data.date || ''),
          batchName: String(data.batchName || 'Class'),
          status: String(rec.status || 'present').toLowerCase(),
          remarks: String(rec.remarks || ''),
        };
      })
      .filter(Boolean)
      .sort((a: any, b: any) => b.date.localeCompare(a.date));

    const attendanceSummary = calculateAttendanceSummary(recordsList);

    // Rule F: Exhaustive topic mastery state matching (never bare else -> mastered)
    const topics: Array<{
      topicCode: string;
      topicName: string;
      chapterName: string;
      subjectName: string;
      mastery: number;
      attempts: number;
      requiredConfidence: number;
      state: string;
    }> = [];

    let masteredCount = 0;
    let readyCount = 0;
    let practicingCount = 0;
    let needsAttentionCount = 0;
    let practicedTopicsCount = 0;
    let masterySum = 0;

    masterySnap.docs.forEach((doc: any) => {
      const m = doc.data() || {};
      const mastery = Math.round(Number(m.mastery ?? m.accuracy ?? m.masteryPercentage ?? 0));
      const attempts = Number(m.attempts ?? m.totalAttempts ?? 0);
      const practiceCount = Number(m.practiceCount ?? 0);
      const requiredConfidence = Number(m.requiredConfidence ?? 12);
      const derivedState = mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && attempts >= requiredConfidence
        ? 'mastered'
        : mastery >= MASTERY_THRESHOLDS.PRACTICING_MIN
          ? 'practicing'
          : 'needsAttention';
      const rawState = m.state || derivedState;
      const state = rawState === 'mastered'
        ? 'mastered'
        : rawState === 'practiceReady'
          ? 'practiceReady'
          : (rawState === 'practicing' || rawState === 'continuePractice' || rawState === 'revision')
            ? 'practicing'
            : (rawState === 'needsAttention' || rawState === 'needs_attention' || mastery < 50)
              ? 'needsAttention'
              : 'unknown';

      if (state === 'mastered') masteredCount++;
      else if (state === 'practiceReady') readyCount++;
      else if (state === 'practicing') practicingCount++;
      else if (state === 'needsAttention') needsAttentionCount++;

      if (practiceCount > 0 || attempts > 0) practicedTopicsCount++;
      masterySum += mastery;
      topics.push({
        topicCode: String(m.topicCode || doc.id),
        topicName: String(m.topicName || m.topic || m.topicCode || doc.id),
        chapterName: String(m.chapterName || m.chapter || ''),
        subjectName: String(m.subjectName || m.subject || ''),
        mastery,
        attempts,
        requiredConfidence,
        state,
      });
    });

    topics.sort((a, b) => a.mastery - b.mastery);
    const averageMastery = topics.length > 0 ? Math.round(masterySum / topics.length) : 0;
    const masteryReadyCount = masteredCount + readyCount;
    const masteryReadyPct = topics.length > 0 ? Math.round((masteryReadyCount / topics.length) * 100) : 0;

    // SSOT Practice Effort & Sincerity Profile (shared across all portals)
    let rushedCount = 0;
    let accSum = 0;
    let accCount = 0;
    practiceReviewsSnap.docs.forEach((doc: any) => {
      const pr = doc.data() || {};
      if (pr.isSolvedTooFast === true || pr.pacing === 'rushed') {
        rushedCount++;
      }
      const pct = pr.scorePercent ?? pr.percentage;
      if (typeof pct === 'number' && !Number.isNaN(pct)) {
        accSum += pct;
        accCount++;
      }
    });
    const avgPracticeAccuracy = accCount > 0 ? Math.round(accSum / accCount) : null;
    const effortsPercent = topics.length > 0
      ? Math.min(100, Math.round((practicedTopicsCount / topics.length) * 100))
      : 0;
    const practiceEffort = getPracticeEffortProfile({
      effortsPercent,
      rushedCount,
      avgAccuracy: avgPracticeAccuracy,
    });

    return NextResponse.json({
      generatedAtIST: getDateKeyIST(new Date()),
      student: {
        name: String(u.name || u.displayName || 'Student'),
        className: String(u.className || u.class || ''),
        batchName,
        status: String(u.status || 'active'),
      },
      sq: dailyLoop?.sq || null,
      pq: dailyLoop?.pq || null,
      practiceEffort,
      attendance: {
        summary: attendanceSummary,
        logs: dailyLogs.slice(0, 90),
      },
      mastery: {
        totalTopics: topics.length,
        averageMastery,
        masteryReadyCount,
        masteryReadyPct,
        masteredCount,
        readyCount,
        practicingCount,
        needsAttentionCount,
        topics,
      },
    });
  } catch (error: any) {
    console.error('API admin student-360 error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}
