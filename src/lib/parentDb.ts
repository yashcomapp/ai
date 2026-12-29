import { adminDb } from '@/lib/firebase/admin';
import { deriveTopicCodeFromQuestionCode } from '@/lib/questionTypes';
import { getDateKeyIST, formatDateDMY } from '@/lib/dateUtils';
import { chunkArray } from '@/lib/firestoreUtils';
import { calculateUnifiedMetrics, extractConductedTopicCodes } from '@/lib/dashboardMetrics';
import { getConductedTopicCodesForStudent } from '@/lib/conductedTopicsServerUtils';
import { getCachedSyllabusTopicsMap, fetchTopicIndexByCodes } from '@/lib/syllabusServerUtils';
import { calculateProctoringIntegrityScore } from '@/lib/proctoring';
import { getFromCache, setInCache, getCachedBatches } from '@/lib/firebase/cache';
import { ReportCacheManager } from '@/lib/reportCache';
import { deduplicateAssignments, resolveIntegrityScore, calculateTimeLogSummary, resolveParentStudentCodes } from '@/lib/dashboardDbUtils';
import { getAssignmentsForBatches } from '@/services/exam.service';
import { deriveScoreMetrics, deriveScorePercent } from '@/lib/scoreUtils';
import { getStudentMode } from '@/types/user.types';
import { getOrBackfillStudentSummary } from '@/lib/studentSummary';
import { getOrBackfillMasterySummarySnapshot } from '@/lib/studentMasterySummary';
import { getOrBackfillEvalSummarySnapshot } from '@/lib/studentEvalSummary';

export async function getParentDashboardData(
  parentEmail: string,
  parentData: any,
  selectedStudentCode: string | null,
  rangeDays: number = 7,
  bypassCache: boolean = false
) {
  const cacheKey = `parent_dashboard_fn_${parentEmail || 'unknown'}_${selectedStudentCode || 'all'}_${rangeDays}`;
  const safeParentKey = (parentEmail || 'unknown').toLowerCase().trim().replace(/[^a-z0-9_-]/g, '_');
  const reportCacheKey = `parent_dash_${safeParentKey}_${selectedStudentCode || 'all'}_${rangeDays}`;
  if (!bypassCache) {
    const cached = getFromCache<any>(cacheKey);
    if (cached) return cached;
    const persisted = await ReportCacheManager.getReport<any>(reportCacheKey);
    if (persisted) {
      setInCache(cacheKey, persisted, 45000);
      return persisted;
    }
  }

  // Resolve child list
  const studentCodes = await resolveParentStudentCodes(parentData);

  let childrenDocs: any[] = [];
  // Fetch children profiles to build child lists
  if (studentCodes.length > 0) {
    const chunks = chunkArray(studentCodes, 30);
    const results = await Promise.all(chunks.map(chunk => 
      adminDb.collection('users')
        .where('role', '==', 'student')
        .where('studentCode', 'in', chunk)
        .get()
    ));

    results.forEach(snap => {
      snap.docs.forEach(doc => {
        const data = doc.data();
        if (data.role === 'student' && data.status !== 'inactive' && getStudentMode(data) === 'regular') {
          childrenDocs.push({
            uid: doc.id,
            ...data
          });
        }
      });
    });

    // Deduplicate children list by studentCode
    const seen = new Set();
    childrenDocs = childrenDocs.filter(c => {
      if (!c.studentCode) return false;
      if (seen.has(c.studentCode)) return false;
      seen.add(c.studentCode);
      return true;
    });
  }

  const childrenList = childrenDocs.map(c => ({
    studentCode: c.studentCode,
    name: c.name || c.displayName || 'Child',
    uid: c.uid,
    batchId: c.batchId || null,
    batchIds: c.batchIds || [],
    className: c.class ? (String(c.class).startsWith('Class') ? String(c.class) : `Class ${c.class}`) : (c.classNum ? `Class ${c.classNum}` : (c.className || 'Student'))
  }));

  // If no specific child is requested, or requested child doesn't belong to this parent, default to the first child
  let targetStudentCode = selectedStudentCode;
  if ((!targetStudentCode || !childrenDocs.some(c => c.studentCode === targetStudentCode)) && childrenList.length > 0) {
    targetStudentCode = childrenList[0].studentCode;
  }

  if (!targetStudentCode) {
    return {
      children: childrenList
    };
  }

  // Resolve the active child doc
  let childUser = childrenDocs.find(c => c.studentCode === targetStudentCode);
  let childUid = childUser ? childUser.uid : null;

  if (!childUid) {
    return {
      children: childrenList
    };
  }

  // Aggregations for the child
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const thirtyDaysAgoStr = getDateKeyIST(thirtyDaysAgo);

  const timeLogSnapshot = await adminDb.collection('userTimeLog')
    .where('uid', '==', childUid)
    .where('date', '>=', thirtyDaysAgoStr)
    .get();
  
  const {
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
  } = calculateTimeLogSummary(timeLogSnapshot.docs);

  // 2. Fetch statistics, targeted assignments, and weekly tests in parallel
  const childBatchIds: string[] = [...(childUser?.batchIds || [])];
  if (childUser?.batchId && !childBatchIds.includes(childUser.batchId)) {
    childBatchIds.push(childUser.batchId);
  }

  // Limit subjectiveExams to rangeDays threshold
  const timeLimitMs = rangeDays * 24 * 60 * 60 * 1000;
  const thresholdDate = new Date(Date.now() - timeLimitMs);
  const thresholdDateStr = getDateKeyIST(thresholdDate); // "YYYY-MM-DD" in IST

  const [
    reviewsSnapshot,
    parentReviewsSnapshot,
    subjectiveAttemptsSnapshot,
    assignmentsResult,
    classroomExamsSnap,
    homePracticeSnap,
    integritySnapshot,
    masterySnapshot,
    evaluationsSnapshot,
    studentSummary
  ] = await Promise.all([
    adminDb.collection('reviews')
      .where('studentCode', '==', targetStudentCode)
      .get(),
    adminDb.collection('parentReviews')
      .where('studentCode', '==', targetStudentCode)
      .where('type', '==', 'practice')
      .orderBy('createdAt', 'desc')
      .limit(20)
      .select('topicCode', 'topicName', 'score', 'totalMarks', 'percentage', 'scorePercent', 'totalQuestions', 'questionsCount', 'correctCount', 'status', 'createdAt', 'submittedAt', 'startedAt', 'durationSpent', 'pacingScore', 'pacing', 'type', 'practiceSetNumber', 'studentCode', 'studentReflections')
      .get()
      .catch(() =>
        adminDb.collection('parentReviews')
          .where('studentCode', '==', targetStudentCode)
          .where('type', '==', 'practice')
          .select('topicCode', 'topicName', 'score', 'totalMarks', 'percentage', 'scorePercent', 'totalQuestions', 'questionsCount', 'correctCount', 'status', 'createdAt', 'submittedAt', 'startedAt', 'durationSpent', 'pacingScore', 'pacing', 'type', 'practiceSetNumber', 'studentCode', 'studentReflections')
          .get()
      ),
    adminDb.collection('subjectiveAttempts')
      .where('studentCode', '==', targetStudentCode)
      .get(),

    // Batch & Subjective Assignments (via unified getAssignmentsForBatches)
    getAssignmentsForBatches(childBatchIds, {
      status: 'active',
      studentCode: targetStudentCode
    }),

    // Classroom Tests scoped by student's batchIds and scheduledDate >= thresholdDateStr
    childBatchIds.length > 0
      ? adminDb.collection('subjectiveExams')
          .where('type', '==', 'classroom_test')
          .where('batchId', 'in', childBatchIds)
          .where('scheduledDate', '>=', thresholdDateStr)
          .get()
          .catch(() =>
            adminDb.collection('subjectiveExams')
              .where('type', '==', 'classroom_test')
              .where('batchId', 'in', childBatchIds)
              .get()
          )
      : Promise.resolve({ docs: [] } as any),

    // Home Practices scoped by student's batchIds and scheduledDate >= thresholdDateStr
    childBatchIds.length > 0
      ? adminDb.collection('subjectiveExams')
          .where('type', '==', 'home_practice')
          .where('batchId', 'in', childBatchIds)
          .where('scheduledDate', '>=', thresholdDateStr)
          .get()
          .catch(() =>
            adminDb.collection('subjectiveExams')
              .where('type', '==', 'home_practice')
              .where('batchId', 'in', childBatchIds)
              .get()
          )
      : Promise.resolve({ docs: [] } as any),

    // Integrity Scores (only latest week record is used by resolveIntegrityScore)
    adminDb.collection('integrityScores')
      .where('studentCode', '==', targetStudentCode)
      .orderBy('year', 'desc')
      .orderBy('week', 'desc')
      .limit(3)
      .get()
      .catch(() =>
        adminDb.collection('integrityScores')
          .where('studentCode', '==', targetStudentCode)
          .get()
      ),

    // Topics Mastery (1-read studentMasterySummaries rollup)
    getOrBackfillMasterySummarySnapshot(targetStudentCode),

    // Evaluations (1-read studentEvalSummaries rollup)
    getOrBackfillEvalSummarySnapshot(targetStudentCode),

    // All-time practice summary (1 read)
    getOrBackfillStudentSummary(targetStudentCode)
  ]);

  const getSortMs = (item: any): number => {
    const raw = item?.completedAt || item?.submittedAt || item?.createdAt;
    if (!raw) return 0;
    const d = typeof raw.toDate === 'function' ? raw.toDate() : new Date(raw);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  };
  const allExamResults = reviewsSnapshot.docs
    .map(doc => ({ id: doc.id, ...doc.data() as any }))
    .sort((a, b) => getSortMs(b) - getSortMs(a));
  const examResults = allExamResults.filter((e: any) => e.examType !== 'entrance');
  const entranceResults = allExamResults.filter((e: any) => e.examType === 'entrance');
  const parentReviews = parentReviewsSnapshot.docs.filter(doc => !doc.id.startsWith('daily-sync-') && (doc.data() as any).type !== 'daily_5min_sync').map(doc => {
    const data = doc.data() as any;
    const { score, scorePercent } = deriveScoreMetrics(data);
    return {
      id: doc.id,
      ...data,
      scorePercent,
      correctCount: score
    };
  }).sort((a: any, b: any) => {
    const tA = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : new Date(a.createdAt || 0).getTime();
    const tB = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : new Date(b.createdAt || 0).getTime();
    return tB - tA;
  });
  const subjectiveAttemptsList = subjectiveAttemptsSnapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));

  const now = new Date();

  // Deduplicate assignments by examId to prevent double counting
  const allAssignmentsList = assignmentsResult.allDocs;
  const uniqueAssignments = deduplicateAssignments(allAssignmentsList);

  const subjectiveExamsMap = new Map<string, any>();
  const objectiveExamsMap = new Map<string, any>();

  // Pre-populate subjectiveExamsMap from classroom and home practice snapshots we already fetched
  classroomExamsSnap.docs.forEach((doc: any) => {
    subjectiveExamsMap.set(doc.id, doc.data());
  });
  homePracticeSnap.docs.forEach((doc: any) => {
    subjectiveExamsMap.set(doc.id, doc.data());
  });

  // Only fetch subjective metadata for attempts or assignments not already in the map
  const neededSubjectiveIds = Array.from(new Set([
    ...subjectiveAttemptsList.map((a: any) => a.examId).filter(Boolean),
    ...Array.from(uniqueAssignments.values()).filter((a: any) => a.examType === 'subjective').map((a: any) => a.examId)
  ])).filter(id => !subjectiveExamsMap.has(id));

  // Only fetch objective metadata for recent completed exams (top 15) or active assignments
  // to avoid fetching the entire historical catalog on every page load
  const recentExamResults = examResults.slice(0, 15);
  const neededObjectiveIds = Array.from(new Set([
    ...recentExamResults.map((r: any) => r.examId || r.id).filter(Boolean),
    ...Array.from(uniqueAssignments.values()).filter((a: any) => a.examType !== 'subjective').map((a: any) => a.examId)
  ]));

  const [subExamsSnaps, objExamsSnaps] = await Promise.all([
    neededSubjectiveIds.length > 0 ? adminDb.getAll(...neededSubjectiveIds.map(id => adminDb.collection('subjectiveExams').doc(id))).catch(() => []) : Promise.resolve([]),
    neededObjectiveIds.length > 0 ? adminDb.getAll(...neededObjectiveIds.map(id => adminDb.collection('exams').doc(id))).catch(() => []) : Promise.resolve([])
  ]);

  subExamsSnaps.forEach(snap => {
    if (snap && snap.exists) {
      subjectiveExamsMap.set(snap.id, snap.data());
    }
  });
  objExamsSnaps.forEach(snap => {
    if (snap && snap.exists) {
      objectiveExamsMap.set(snap.id, snap.data());
    }
  });

  const allTopicCodes = new Set<string>();
  const objectiveTopicCodes = new Set<string>();

  // Extract topic codes from objective exams
  objectiveExamsMap.forEach((examData, id) => {
    let topicCode = '';
    if (Array.isArray(examData.topicCodes) && examData.topicCodes.length > 0) {
      const candidate = examData.topicCodes.find((tc: string) => tc && tc.split('-').length >= 5);
      if (candidate) topicCode = candidate;
    }
    if (!topicCode) {
      const qCodes = examData.questionCodes || [];
      if (qCodes.length > 0) {
        topicCode = deriveTopicCodeFromQuestionCode(qCodes[0]);
      }
    }
    if (topicCode) {
      allTopicCodes.add(topicCode);
      objectiveTopicCodes.add(topicCode);
      examData.resolvedTopicCode = topicCode;
    }
  });

  // Extract topic codes from subjective exams
  subjectiveExamsMap.forEach((examData, id) => {
    let topicCode = '';
    if (Array.isArray(examData.topicCodes) && examData.topicCodes.length > 0) {
      const candidate = examData.topicCodes.find((tc: string) => tc && tc.split('-').length >= 5);
      if (candidate) topicCode = candidate;
    }
    if (!topicCode) {
      const qIds = examData.questionIds || [];
      if (qIds.length > 0) {
        topicCode = deriveTopicCodeFromQuestionCode(qIds[0]);
      }
    }
    if (topicCode) {
      allTopicCodes.add(topicCode);
      examData.resolvedTopicCode = topicCode;
    }
  });

  const uniqueTopicCodes = Array.from(allTopicCodes);
  const syllabusMap = await fetchTopicIndexByCodes(uniqueTopicCodes);

  // Distinct stats for Exams vs Self-Directed Practice (never blend practiceScores into exam avgScore)
  const completedExams = examResults.filter((e: any) => e.percentage != null || e.score != null);
  const examScores = completedExams.map((e: any) => parseFloat(e.percentage) || 0);
  const practiceScores = parentReviews.map((p: any) => deriveScorePercent(p));

  const examAvgScore = completedExams.length ? Math.round(examScores.reduce((s, v) => s + v, 0) / completedExams.length) : 0;
  const practiceAvgScore = practiceScores.length ? Math.round(practiceScores.reduce((s, v) => s + v, 0) / practiceScores.length) : 0;

  // Helper to resolve dates from diverse schemas
  const getResolvedDate = (item: any) => {
    const fireDate = item.completedAt || item.submittedAt || item.createdAt || item.startedAt || item.date;
    if (!fireDate) return new Date(0);
    if (fireDate.toDate) return fireDate.toDate();
    const parsed = new Date(fireDate);
    return isNaN(parsed.getTime()) ? new Date(0) : parsed;
  };

  // Recent activity list
  const recentActivity = [
    ...examResults.map((e: any) => {
      const examData = objectiveExamsMap.get(e.examId || e.id);
      const tCode = examData?.resolvedTopicCode || '';
      const sData = tCode ? syllabusMap.get(tCode) : null;
      const resolvedName = sData ? `${sData.chapterName} — ${sData.topicName}` : (examData?.chapter || e.name || 'Exam');
      return {
        type: 'exam',
        id: e.id,
        name: resolvedName,
        score: e.percentage || 0,
        date: getResolvedDate(e),
        subject: e.subjectName || 'General',
        status: e.status
      };
    }),
    ...parentReviews.map((p: any) => ({
      type: 'practice',
      id: p.id,
      name: p.name || 'Practice',
      score: deriveScorePercent(p),
      date: getResolvedDate(p),
      subject: p.subjectName || 'General',
      status: p.status
    }))
  ].sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 10);

  // 3. Integrity Score
  const { integrityScore, latestRecord: integrityRecord } = resolveIntegrityScore(integritySnapshot);

  // 4. Topics Needing Attention
  let needsAttentionCount = 0;
  masterySnapshot.docs.forEach(doc => {
    if (Number(doc.data().mastery || 0) < 50) {
      needsAttentionCount += 1;
    }
  });

  let absentExamsCount = 0;
  const absentTopicCodes = new Set<string>();
  
  // Calculate absences from formal assignments (Type A)
  uniqueAssignments.forEach(ass => {
    if (now > ass.endAt) {
      const attemptedObj = examResults.some((r: any) => r.examId === ass.examId);
      const attemptedSub = subjectiveAttemptsSnapshot.docs.some(a => a.data().examId === ass.examId);
      const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
        const e = d.data();
        return e.examId === ass.examId || 
               (e.legacyId && e.legacyId.startsWith(ass.examId)) || 
               (e.attemptId && e.attemptId.startsWith(ass.examId));
      });
      if (!attemptedObj && !attemptedSub && !attemptedInEval) {
        absentExamsCount++;
        const aData = typeof ass.data === 'function' ? ass.data() : ass;
        const exData = objectiveExamsMap.get(ass.examId);
        const resolvedTopicCode = ass.topicCode || aData.topicCode || exData?.topicCode;
        const resolvedTopicCodes = ass.topicCodes || aData.topicCodes || exData?.topicCodes;
        if (resolvedTopicCode) absentTopicCodes.add(resolvedTopicCode);
        if (Array.isArray(resolvedTopicCodes)) resolvedTopicCodes.forEach((tc: string) => absentTopicCodes.add(tc));
      }
    }
  });

  // Calculate absences from 1-Click Weekly Suite subjectiveExams (Type B)
  const todayDateStr = getDateKeyIST(new Date());
  
  // Classroom Tests
  classroomExamsSnap.docs.forEach((doc: any) => {
    const examData = doc.data();
    const matchBatch = !examData.batchId || childBatchIds.includes(examData.batchId);
    if (matchBatch) {
      const scheduledDateStr = examData.scheduledDate || todayDateStr;
      const isPast = scheduledDateStr < todayDateStr;
      if (isPast) {
        const attempted = subjectiveAttemptsSnapshot.docs.some(a => a.data().examId === doc.id);
        const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
          const e = d.data();
          return e.examId === doc.id || 
                 (e.legacyId && e.legacyId.startsWith(doc.id)) || 
                 (e.attemptId && e.attemptId.startsWith(doc.id));
        });
        if (!attempted && !attemptedInEval) {
          absentExamsCount++;
          if (examData.topicCode) absentTopicCodes.add(examData.topicCode);
          if (Array.isArray(examData.topicCodes)) examData.topicCodes.forEach((tc: string) => absentTopicCodes.add(tc));
        }
      }
    }
  });

  // Home Practices
  homePracticeSnap.docs.forEach((doc: any) => {
    const examData = doc.data();
    const matchBatch = !examData.batchId || childBatchIds.includes(examData.batchId);
    if (matchBatch) {
      const untilDate = examData.availableUntil?.toDate 
        ? examData.availableUntil.toDate() 
        : examData.availableUntil 
          ? new Date(examData.availableUntil) 
          : (examData.scheduledDate ? new Date(`${examData.scheduledDate}T23:59:59+05:30`) : null);
      const isPast = untilDate ? (now > untilDate) : false;
      if (isPast) {
        const attempted = subjectiveAttemptsSnapshot.docs.some(a => a.data().examId === doc.id);
        const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
          const e = d.data();
          return e.examId === doc.id || 
                 (e.legacyId && e.legacyId.startsWith(doc.id)) || 
                 (e.attemptId && e.attemptId.startsWith(doc.id));
        });
        if (!attempted && !attemptedInEval) {
          absentExamsCount++;
          if (examData.topicCode) absentTopicCodes.add(examData.topicCode);
          if (Array.isArray(examData.topicCodes)) examData.topicCodes.forEach((tc: string) => absentTopicCodes.add(tc));
        }
      }
    }
  });

  // 5. Compile line chart data showing exam marks & integrity over time
  const conductedTopicCodes = await getConductedTopicCodesForStudent({
    studentCode: targetStudentCode,
    batchIds: childBatchIds,
    studentClass: String(childUser?.class || childUser?.className || childUser?.classNum || '')
  });

  const totalCoveredTopics = conductedTopicCodes.size > 0 ? conductedTopicCodes.size : (masterySnapshot.docs.length > 0 ? masterySnapshot.docs.length : 1);

  const childClassCode = `${childUser?.boardCode || 'MH'}-${childUser?.classNum || childUser?.class || '10'}`;
  const enrolledClasses = new Set<string>([childClassCode]);
  const rawClass = childUser?.class || childUser?.className || childUser?.classNum || '';
  if (rawClass) {
    const m = String(rawClass).match(/\d+/);
    if (m) enrolledClasses.add(m[0]);
    else enrolledClasses.add(String(rawClass));
  }
  if (childBatchIds.length > 0) {
    const batchesSnap = await getCachedBatches();
    batchesSnap.docs.forEach((d: any) => {
      const bData = typeof d.data === 'function' ? d.data() : d;
      if (childBatchIds.includes(d.id)) {
        if (bData.board && bData.class) {
          enrolledClasses.add(`${bData.board}-${bData.class}`);
        }
        const cls = bData.class || bData.classCode;
        if (cls) {
          const m = String(cls).match(/\d+/);
          if (m) enrolledClasses.add(m[0]);
          else enrolledClasses.add(String(cls));
        }
      }
    });
  }
  const syllabusTopicsMap = await getCachedSyllabusTopicsMap(Array.from(enrolledClasses));

  const unifiedMetrics = calculateUnifiedMetrics({
    objectiveReviews: examResults,
    subjectiveEvaluations: evaluationsSnapshot.docs.map(doc => doc.data()),
    topicMasteries: masterySnapshot.docs.map(doc => doc.data()),
    practiceReviews: parentReviews,
    integrityScore,
    totalCoveredTopics: totalCoveredTopics,
    assignedTopicCodes: conductedTopicCodes,
    srsEnabled: Boolean(childUser?.srsEnabled),
    syllabusTopicsMap,
    absentTopicCodes,
    studentSummary
  });
  
  const evalsMap = new Map();
  evaluationsSnapshot.docs.forEach(doc => {
    const data = doc.data();
    if (data.attemptId) evalsMap.set(data.attemptId, data);
  });

  const examChartData: any[] = [];

  // Add completed objective exams
  examResults.forEach((r: any) => {
    if (r.examType === 'practice') return;
    const integrity = calculateProctoringIntegrityScore(r);
    
    const examData = objectiveExamsMap.get(r.examId || r.id);
    const tCode = examData?.resolvedTopicCode || '';
    const sData = tCode ? syllabusMap.get(tCode) : null;
    const resolvedName = sData ? `${sData.chapterName} — ${sData.topicName}` : (examData?.chapter || r.name || r.examName || r.examCode || 'Objective Exam');

    examChartData.push({
      id: r.examId || r.id,
      name: resolvedName,
      date: getResolvedDate(r),
      marks: Math.round(parseFloat(r.percentage) || 0),
      integrity,
      status: 'completed'
    });
  });

  // Add completed/graded subjective exams
  subjectiveAttemptsList.forEach((a: any) => {
    const evaluation = evalsMap.get(a.id);
    const integrity = calculateProctoringIntegrityScore(a);
    
    if (evaluation) {
      const examData = subjectiveExamsMap.get(a.examId);
      const tCode = examData?.resolvedTopicCode || '';
      const sData = tCode ? syllabusMap.get(tCode) : null;
      const resolvedName = sData ? `${sData.chapterName} — ${sData.topicName}` : (examData?.chapter || examData?.chapterName || a.examName || 'Subjective Exam');

      examChartData.push({
        id: a.examId || a.id,
        name: resolvedName,
        date: getResolvedDate(a),
        marks: Math.round(evaluation.percentage || 0),
        integrity,
        status: 'completed'
      });
    }
  });

  // Add absent Type A exams to chart
  uniqueAssignments.forEach(ass => {
    if (now > ass.endAt) {
      const attemptedObj = examResults.some((r: any) => r.examId === ass.examId);
      const attemptedSub = subjectiveAttemptsSnapshot.docs.some(a => a.data().examId === ass.examId);
      const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
        const e = d.data();
        return e.examId === ass.examId || 
               (e.legacyId && e.legacyId.startsWith(ass.examId)) || 
               (e.attemptId && e.attemptId.startsWith(ass.examId));
      });
      if (!attemptedObj && !attemptedSub && !attemptedInEval) {
        const assDoc = allAssignmentsList.find(doc => doc.data().examId === ass.examId);
        const assData = assDoc?.data() || {};
        
        const examData = ass.examType === 'subjective' 
          ? subjectiveExamsMap.get(ass.examId) 
          : objectiveExamsMap.get(ass.examId);
        const tCode = examData?.resolvedTopicCode || '';
        const sData = tCode ? syllabusMap.get(tCode) : null;
        const resolvedName = sData ? `${sData.chapterName} — ${sData.topicName}` : (examData?.chapter || examData?.chapterName || assData.examName || assData.name || 'Missed Exam');

        examChartData.push({
          id: ass.examId,
          name: resolvedName,
          date: ass.endAt,
          marks: 0,
          integrity: 100,
          status: 'absent'
        });
      }
    }
  });

  // Add absent Type B Weekly classroom tests to chart
  classroomExamsSnap.docs.forEach((doc: any) => {
    const examData = doc.data();
    const matchBatch = !examData.batchId || childBatchIds.includes(examData.batchId);
    if (matchBatch) {
      const scheduledDateStr = examData.scheduledDate || todayDateStr;
      const isPast = scheduledDateStr < todayDateStr;
      if (isPast) {
        const attempted = subjectiveAttemptsSnapshot.docs.some(a => a.data().examId === doc.id);
        const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
          const e = d.data();
          return e.examId === doc.id || 
                 (e.legacyId && e.legacyId.startsWith(doc.id)) || 
                 (e.attemptId && e.attemptId.startsWith(doc.id));
        });
        if (!attempted && !attemptedInEval) {
          const scheduledDate = new Date(`${scheduledDateStr}T23:59:59.000Z`);
          
          const tCode = examData.resolvedTopicCode || '';
          const sData = tCode ? syllabusMap.get(tCode) : null;
          const resolvedName = sData ? `${sData.chapterName} — ${sData.topicName}` : (examData.chapter || examData.chapterName || examData.name || 'Missed Classroom Test');

          examChartData.push({
            id: doc.id,
            name: resolvedName,
            date: scheduledDate,
            marks: 0,
            integrity: 100,
            status: 'absent'
          });
        }
      }
    }
  });

  // Add absent Type B Weekly home practices to chart
  homePracticeSnap.docs.forEach((doc: any) => {
    const examData = doc.data();
    const matchBatch = !examData.batchId || childBatchIds.includes(examData.batchId);
    if (matchBatch) {
      const untilDate = examData.availableUntil?.toDate 
        ? examData.availableUntil.toDate() 
        : examData.availableUntil 
          ? new Date(examData.availableUntil) 
          : (examData.scheduledDate ? new Date(`${examData.scheduledDate}T23:59:59+05:30`) : null);
      const isPast = untilDate ? (now > untilDate) : false;
      if (isPast) {
        const attempted = subjectiveAttemptsSnapshot.docs.some(a => a.data().examId === doc.id);
        const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
          const e = d.data();
          return e.examId === doc.id || 
                 (e.legacyId && e.legacyId.startsWith(doc.id)) || 
                 (e.attemptId && e.attemptId.startsWith(doc.id));
        });
        if (!attempted && !attemptedInEval) {
          const tCode = examData.resolvedTopicCode || '';
          const sData = tCode ? syllabusMap.get(tCode) : null;
          const resolvedName = sData ? `${sData.chapterName} — ${sData.topicName}` : (examData.chapter || examData.chapterName || examData.name || 'Missed Home Practice');

          examChartData.push({
            id: doc.id,
            name: resolvedName,
            date: untilDate,
            marks: 0,
            integrity: 100,
            status: 'absent'
          });
        }
      }
    }
  });

  // Sort chronologically
  examChartData.sort((a, b) => a.date.getTime() - b.date.getTime());

  const formattedChartData = examChartData.map(item => ({
    id: item.id,
    name: item.name,
    marks: item.marks,
    integrity: item.integrity,
    status: item.status,
    dateStr: formatDateDMY(item.date),
    date: item.date.toISOString()
  }));

  // --- Today's Specific Activity and Diagnostic Movement Computation ---
  const todayISTStr = getDateKeyIST(new Date());

  const examsToday = examResults.filter((e: any) => {
    const itemDate = getResolvedDate(e);
    return getDateKeyIST(itemDate) === todayISTStr;
  });

  const practicesToday = parentReviews.filter((p: any) => {
    const itemDate = getResolvedDate(p);
    return getDateKeyIST(itemDate) === todayISTStr;
  });

  const subjectiveToday = evaluationsSnapshot.docs.filter(doc => {
    const d = doc.data();
    const itemDate = d.createdAt?.toDate ? d.createdAt.toDate() : new Date(d.createdAt || 0);
    return getDateKeyIST(itemDate) === todayISTStr;
  });

  const allScoresToday: number[] = [
    ...examsToday.map((e: any) => Number(e.percentage) || 0),
    ...practicesToday.map((p: any) => deriveScorePercent(p)),
    ...subjectiveToday.map(doc => Number(doc.data().percentage) || 0)
  ];

  const todayCompletedSessionsCount = examsToday.length + practicesToday.length + subjectiveToday.length;
  const todayAverageScore = allScoresToday.length > 0 
    ? Math.round(allScoresToday.reduce((a, b) => a + b, 0) / allScoresToday.length)
    : 0;

  let todayQuestionsAnswered = 0;
  examsToday.forEach((e: any) => { todayQuestionsAnswered += (e.totalQuestions || e.questionCodes?.length || 10); });
  practicesToday.forEach((p: any) => { todayQuestionsAnswered += (p.totalQuestions || p.questionsCount || 10); });
  subjectiveToday.forEach(doc => { todayQuestionsAnswered += (doc.data().totalQuestions || 5); });

  // Topic Diagnostics: Needs Attention Yesterday vs Practiced & Removed Today (SSOT via unifiedMetrics.classifiedTopics)
  const classifiedResult = unifiedMetrics.classifiedTopics;
  const masteredTopics = classifiedResult?.mastered || [];
  const practicingTopics = classifiedResult?.practicing || [];
  const needsAttentionTopics = classifiedResult?.needsAttention || [];

  const masteredTopicCodes = new Set<string>(masteredTopics.map(t => t.topicCode));
  const inProgressTopicCodes = new Set<string>(practicingTopics.map(t => t.topicCode));
  const needsAttentionTopicCodes = new Set<string>(needsAttentionTopics.map(t => t.topicCode));

  const needsAttentionTopicsList: string[] = needsAttentionTopics.map(t =>
    t.chapterName ? `${t.chapterName} — ${t.topicName}` : t.topicName
  );

  const srsDueTopicsList: Array<{
    topicCode: string;
    topicName: string;
    subjectName: string;
    stageLabel: string;
    estimatedRetention: number;
    daysOverdue: number;
  }> = [];

  if (childUser?.srsEnabled) {
    (classifiedResult?.topics || []).forEach(t => {
      if (t.state === 'mastered' && t.srsSchedule?.isDueForRevision) {
        srsDueTopicsList.push({
          topicCode: t.topicCode,
          topicName: t.chapterName ? `${t.chapterName} — ${t.topicName}` : t.topicName,
          subjectName: t.subjectName || 'General',
          stageLabel: t.srsSchedule.stageLabel || 'Review Due',
          estimatedRetention: typeof t.srsSchedule.estimatedRetention === 'number' ? t.srsSchedule.estimatedRetention : 100,
          daysOverdue: t.srsSchedule.daysOverdue || 0
        });
      }
    });
  }

  const topicsPracticedTodayCodes = new Set<string>();
  const topicsPracticedTodayList: string[] = [];

  [...examsToday, ...practicesToday].forEach((item: any) => {
    const tCode = item.topicCode || item.resolvedTopicCode;
    if (tCode && !topicsPracticedTodayCodes.has(tCode)) {
      topicsPracticedTodayCodes.add(tCode);
      const sData = syllabusMap.get(tCode);
      topicsPracticedTodayList.push(sData ? `${sData.chapterName} — ${sData.topicName}` : (item.name || tCode));
    }
  });

  const recoveredTodayTopicsList: string[] = [];
  topicsPracticedTodayCodes.forEach(tCode => {
    if (masteredTopicCodes.has(tCode) || inProgressTopicCodes.has(tCode)) {
      const sData = syllabusMap.get(tCode);
      recoveredTodayTopicsList.push(sData ? `${sData.chapterName} — ${sData.topicName}` : tCode);
    }
  });

  const needsAttentionYesterdayCount = needsAttentionTopicsList.length + recoveredTodayTopicsList.length;

  const result = {
    childInfo: {
      uid: childUid,
      studentCode: targetStudentCode,
      name: childUser?.name || 'Child'
    },
    todayStats: {
      todayMinutes: Math.round(todaySeconds / 60),
      todayPracticeMinutes: Math.round(todayPracticeSeconds / 60),
      todayExamMinutes: Math.round(todayExamSeconds / 60),
      todaySessionsCount: todayCompletedSessionsCount,
      todayQuestionsCount: todayQuestionsAnswered,
      todayAverageScore,
      streakDays
    },
    srsStats: {
      retentionScore: unifiedMetrics.averageRetention,
      srsDueTopicsCount: srsDueTopicsList.length,
      srsOverdueTopicsCount: unifiedMetrics.srsOverdueTopicsCount,
      srsDueTopics: srsDueTopicsList
    },
    topicDiagnostics: {
      needsAttentionYesterdayCount,
      needsAttentionYesterdayTopics: [...needsAttentionTopicsList, ...recoveredTodayTopicsList],
      practicedTodayCount: topicsPracticedTodayList.length,
      practicedTodayTopics: topicsPracticedTodayList,
      recoveredTodayCount: recoveredTodayTopicsList.length,
      recoveredTodayTopics: recoveredTodayTopicsList,
      needsAttentionRemainingCount: needsAttentionTopicsList.length,
      needsAttentionRemainingTopics: needsAttentionTopicsList
    },
    snapshot: {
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
      streakDays,
      avgScore: unifiedMetrics.averageMarks, // Unified composite exam average (Objective + Graded Subjective)
      overallExamAverage: unifiedMetrics.averageMarks,
      objectiveAvgScore: unifiedMetrics.objectiveAvg,
      subjectiveAvgScore: unifiedMetrics.subjectiveAvg,
      practiceAvgScore: unifiedMetrics.practiceAvg,
      overallMastery: unifiedMetrics.overallMastery,
      lqScore: unifiedMetrics.lqScore, // Unified true Retained LQ score
      averageRetention: unifiedMetrics.averageRetention,
      srsDueTopicsCount: srsDueTopicsList.length,
      effortsPercent: unifiedMetrics.effortsPercent, // Unified efforts percentage
      practiceEffort: unifiedMetrics.practiceEffort, // Unified SSOT Self-Starter / Needs Push / Careless
      totalSessions: unifiedMetrics.examCount + unifiedMetrics.practicesCompletedCount,
      practicesCompletedCount: unifiedMetrics.practicesCompletedCount,
      totalTopicsCount: unifiedMetrics.totalTopicsCount,
      totalQuestionsPracticed: unifiedMetrics.totalQuestionsPracticed || (childUser?.totalQuestionsPracticed || 0),
      absentExamsCount,
      integrityScore: unifiedMetrics.integrityScore,
      needsAttentionCount: unifiedMetrics.needsAttentionTopicsCount,
      masteredTopicsCount: unifiedMetrics.masteredTopicsCount
    },
    // Lever 3 Precursor: Actionable learning mistake pattern insights derived from student reflections (0 extra reads)
    reflectionInsights: (() => {
      const categoryCounts: Record<string, number> = {};
      let totalReflections = 0;
      parentReviews.slice(0, 50).forEach((pr: any) => {
        (pr.studentReflections || []).forEach((ref: any) => {
          if (ref && ref.category) {
            categoryCounts[ref.category] = (categoryCounts[ref.category] || 0) + 1;
            totalReflections++;
          }
        });
      });

      if (totalReflections === 0) return null;

      const categoryLabels: Record<string, string> = {
        conceptual_misunderstanding: 'Concept Gaps',
        calculation_error: 'Calculation Errors',
        misread_question: 'Misread Questions',
        silly_mistake: 'Silly Mistakes',
        over_thinking: 'Over-Thinking',
        guessed: 'Guesses'
      };

      const adviceByDominantCategory: Record<string, string> = {
        conceptual_misunderstanding: 'Review core textbook definitions and examples before beginning practice sets.',
        misread_question: 'Take an extra 10–15 seconds to read each question and all options carefully before selecting.',
        calculation_error: 'Use scratch paper for rough calculations and re-check intermediate arithmetic steps.',
        over_thinking: 'Trust your first conceptual intuition and stick to standard principles.',
        silly_mistake: 'Double-check signs, units, and negative coefficients before locking your choice.',
        guessed: 'Review foundational chapter summaries rather than guessing unverified concepts.'
      };

      const sortedCategories = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);
      const dominant = sortedCategories[0];
      const dominantCategory = dominant ? dominant[0] : '';
      const dominantCount = dominant ? dominant[1] : 0;
      const dominantPercent = Math.round((dominantCount / totalReflections) * 100);

      const breakdownItems = sortedCategories.map(([cat, count]) => ({
        category: cat,
        label: categoryLabels[cat] || cat,
        count,
        percent: Math.round((count / totalReflections) * 100)
      }));

      const childFirstName = (childUser?.name || 'Student').trim().split(' ')[0];
      const breakdownText = breakdownItems.map(b => `${b.percent}% ${b.label} (${b.count})`).join(', ');
      const advice = adviceByDominantCategory[dominantCategory] || 'Review missed questions carefully.';
      const actionableSummary = `${childFirstName}'s last ${totalReflections} mistake reflections: ${breakdownText}. Recommendation: ${advice}`;

      return {
        totalReflections,
        dominantCategory,
        dominantLabel: categoryLabels[dominantCategory] || dominantCategory,
        dominantPercent,
        breakdown: breakdownItems,
        pedagogicalAdvice: advice,
        actionableSummary
      };
    })(),
    recentActivity,
    chartData: formattedChartData,
    children: childrenList,
    entranceResults: entranceResults.map((e: any) => {
      const examData = objectiveExamsMap.get(e.examId || e.id) || {};
      return {
        id: e.id,
        examId: e.examId,
        examName: e.examName || examData.name || 'Mock Exam',
        score: e.score ?? 0,
        totalMarks: e.totalMarks ?? 360,
        percentage: e.percentage ?? 0,
        durationSpent: e.durationSpent || 0,
        date: getResolvedDate(e).toISOString(),
        subject: e.subjectName || 'General',
        status: e.status
      };
    })
  };

  setInCache(cacheKey, result, 45000); // 45s in-memory TTL (bounds multi-instance freshness)
  await ReportCacheManager.setReport(reportCacheKey, result, 3600); // 1h persistent Firestore cache
  return result;
}
