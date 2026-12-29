import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { calculateAttendanceSummary } from '@/lib/attendanceUtils';
import { getDateKeyIST } from '@/lib/dateUtils';
import { getDashboardData, getStudentLearningData } from '@/lib/studentDb';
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

    // 100% SSOT pipelines — ZERO hand-rolled mastery, effort, or topic loops:
    // - getDashboardData       -> calculateUnifiedMetrics + practiceEffort
    // - getStudentLearningData -> exact same classified topics, names & states shown to Students
    // - buildDailyLoopPayload  -> canonical SQ (QuotientService) + PQ (computeParentQuotient)
    // - calculateAttendanceSummary -> canonical attendance percentages
    const [batchSnaps, parentSnap, attendanceSnap, dashboardData, learningData, dailyLoop] = await Promise.all([
      batchIds.length > 0
        ? adminDb.getAll(...batchIds.map((id) => adminDb.collection('batches').doc(id))).catch(() => [])
        : Promise.resolve([]),
      adminDb.collection('users')
        .where('role', '==', 'parent')
        .where('studentCode', '==', studentCode)
        .limit(1)
        .get()
        .catch(() => ({ empty: true, docs: [] } as any)),
      batchIds.length > 0
        ? adminDb.collection('attendance').where('batchId', 'in', batchIds.slice(0, 10)).limit(200).get()
        : Promise.resolve({ docs: [] } as any),
      getDashboardData(studentDoc.id, { ...u, studentCode }, 7, false).catch(() => null),
      getStudentLearningData({ ...u, studentCode }, undefined, false).catch(() => null),
      buildDailyLoopPayload({
        studentCode,
        name: String(u.name || u.displayName || 'Student'),
        className: String(u.className || u.class || ''),
        batchIds,
      }).catch(() => null),
    ]);

    const parentDocData = !parentSnap.empty ? (parentSnap.docs[0].data() || {}) : {};
    const resolvedParentPhone = String(
      parentDocData.mobile ||
      parentDocData.phone ||
      parentDocData.parentPhone ||
      u.parentPhone ||
      u.parentMobile ||
      u.mobile ||
      u.phone ||
      ''
    ).trim();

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

    // Map real classified topics directly from getStudentLearningData (identical to /student/learning)
    const mapTopic = (t: any, state: 'mastered' | 'practiceReady' | 'practicing' | 'needsAttention') => ({
      topicCode: String(t.topicCode || ''),
      topicName: String(t.topicName || t.topicCode || 'Topic'),
      chapterName: String(t.chapterName || ''),
      subjectName: String(t.subjectName || ''),
      mastery: Math.round(Number(t.mastery || 0)),
      attempts: Number(t.attempts ?? t.practiceQuestionsAttempted ?? 0),
      requiredConfidence: Number(t.requiredConfidence ?? 0),
      practiceCount: Number(t.practiceCount ?? 0),
      setsRequired: Number(t.setsRequired ?? 0),
      examAccuracy: t.examAccuracy !== null && t.examAccuracy !== undefined ? Math.round(Number(t.examAccuracy)) : null,
      examTotal: Number(t.examTotal || 0),
      state,
    });

    const ld: any = learningData || {};
    const masteredList = Array.isArray(ld.mastered) ? ld.mastered.map((t: any) => mapTopic(t, 'mastered')) : [];
    const readyList = Array.isArray(ld.practiceReady) ? ld.practiceReady.map((t: any) => mapTopic(t, 'practiceReady')) : [];
    const practicingList = Array.isArray(ld.continuePractice) ? ld.continuePractice.map((t: any) => mapTopic(t, 'practicing')) : [];
    const needsAttentionList = Array.isArray(ld.needsAttention) ? ld.needsAttention.map((t: any) => mapTopic(t, 'needsAttention')) : [];
    const topics = [...needsAttentionList, ...practicingList, ...readyList, ...masteredList];

    // Canonical SSOT counts guaranteed to sum to totalTopics
    const masteredCount = masteredList.length;
    const readyCount = readyList.length;
    const practicingCount = practicingList.length;
    const needsAttentionCount = needsAttentionList.length;
    const totalTopics = topics.length;
    const dp: any = dashboardData?.profile || null;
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
        parentPhone: resolvedParentPhone,
        studentPhone: String(u.mobile || u.phone || '').trim(),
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
