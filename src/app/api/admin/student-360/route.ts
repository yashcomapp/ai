import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { calculateAttendanceSummary } from '@/lib/attendanceUtils';
import { getDateKeyIST } from '@/lib/dateUtils';
import { MASTERY_THRESHOLDS } from '@/lib/dashboardMetrics';
import { getDashboardData } from '@/lib/studentDb';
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

    const studentDoc = studentSnap.docs[0];
    const u = studentDoc.data() || {};
    const batchIds: string[] = Array.isArray(u.batchIds) && u.batchIds.length > 0
      ? u.batchIds
      : (u.batchId ? [u.batchId] : []);
    const sCodeUpper = studentCode.toUpperCase();

    // Reuse canonical SSOT pipelines — zero hand-rolled mastery/effort formulas:
    // - getDashboardData -> calculateUnifiedMetrics + exam-verified classifyAssignedTopics
    // - buildDailyLoopPayload -> canonical SQ (QuotientService) + PQ (computeParentQuotient)
    // - calculateAttendanceSummary -> canonical attendance percentages
    const [batchSnaps, attendanceSnap, masterySnap, dashboardData, dailyLoop] = await Promise.all([
      batchIds.length > 0
        ? adminDb.getAll(...batchIds.map((id) => adminDb.collection('batches').doc(id))).catch(() => [])
        : Promise.resolve([]),
      batchIds.length > 0
        ? adminDb.collection('attendance').where('batchId', 'in', batchIds.slice(0, 10)).limit(200).get()
        : Promise.resolve({ docs: [] } as any),
      adminDb.collection('studentTopicMastery').where('studentCode', '==', studentCode).limit(300).get(),
      getDashboardData(studentDoc.id, { ...u, studentCode }, 7, false).catch(() => null),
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

    // Build topic list for the Topic Mastery detail tab (uses Rule F exhaustive matching)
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

    masterySnap.docs.forEach((doc: any) => {
      const m = doc.data() || {};
      const mastery = Math.round(Number(m.mastery ?? m.accuracy ?? m.masteryPercentage ?? 0));
      const attempts = Number(m.attempts ?? m.totalAttempts ?? 0);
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

    // Canonical SSOT metrics directly from getDashboardData -> calculateUnifiedMetrics
    const dp: any = dashboardData?.profile || null;
    const totalTopics = dp ? Number(dp.totalTopicsCount || 0) : topics.length;
    const masteredCount = dp ? Number(dp.masteredTopics || 0) : topics.filter((t) => t.state === 'mastered').length;
    const readyCount = dp ? Number(dp.practiceReadyTopics || 0) : topics.filter((t) => t.state === 'practiceReady').length;
    const needsAttentionCount = dp ? Number(dp.needsAttentionTopics || 0) : topics.filter((t) => t.state === 'needsAttention').length;
    const practicingCount = Math.max(0, totalTopics - masteredCount - readyCount - needsAttentionCount);
    const lqScore = dp ? Math.round(Number(dp.lqScore ?? dp.overallMastery ?? 0)) : 0;
    const masteryReadyCount = masteredCount + readyCount;
    const practiceEffort = dp?.practiceEffort || null;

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
        totalTopics,
        averageMastery: lqScore, // Canonical SSOT exam-verified LQ / Topic Mastery %
        masteryReadyCount,
        masteryReadyPct: totalTopics > 0 ? Math.round((masteryReadyCount / totalTopics) * 100) : 0,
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
