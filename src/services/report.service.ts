import { deriveScoreMetrics } from '@/lib/scoreUtils';
import { getStudentMode } from '@/types/user.types';
import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { isDemoUser } from '@/lib/studentDb';
import { getDateKeyIST } from '@/lib/dateUtils';
import { ReportCacheManager } from '@/lib/reportCache';
import { StudentRepository } from '@/repositories/student.repository';
import { QuotientService } from '@/services/quotient.service';
import { QuotientResult } from '@/types/quotient.types';
import { chunkArray } from '@/lib/firestoreUtils';
import { getCachedBatches } from '@/lib/firebase/cache';
import { ChunkedBatch } from '@/lib/firebase/batch';
import { getConductedTopicCodesForBatches, resolveLeafTopicCodes } from '@/lib/conductedTopicsServerUtils';
import { calculateUnifiedMetrics, STUDENT_TOPIC_MASTERY_SSOT_FIELDS } from '@/lib/dashboardMetrics';
import { getCachedSyllabusTopicsMap } from '@/lib/syllabusServerUtils';

export class ReportService {

  /**
   * Compiles global application usage and evaluations statistics.
   */
  static async getUsageReport() {
    const cacheKey = 'usage-report';
    const cached = await ReportCacheManager.getReport<any>(cacheKey);
    if (cached) return cached;

    const [
      usersCountSnap,
      objExamsCountSnap,
      subjExamsCountSnap,
      questionsCountSnap,
      attemptsCountSnap,
      parentEvalsSnap,
      studentEvalsSnap,
      totalEvalsSnap,
      recentEvalsSnap,
      studentsSnap
    ] = await Promise.all([
      adminDb.collection('users').count().get(),
      adminDb.collection('exams').count().get().catch(() => ({ data: () => ({ count: 0 }) } as any)),
      adminDb.collection('subjectiveExams').count().get().catch(() => ({ data: () => ({ count: 0 }) } as any)),
      adminDb.collection('questions').count().get(),
      adminDb.collection('examAttempts').count().get(),
      adminDb.collection('evaluations').where('evaluatorType', '==', 'parent').count().get().catch(() => ({ data: () => ({ count: 0 }) } as any)),
      adminDb.collection('evaluations').where('reviewedByActor', '==', 'student').count().get().catch(() => ({ data: () => ({ count: 0 }) } as any)),
      adminDb.collection('evaluations').count().get(),
      adminDb.collection('evaluations')
        .orderBy('createdAt', 'desc')
        .limit(100)
        .get()
        .catch(() => 
          adminDb.collection('evaluations')
            .limit(100)
            .get()
        ),
      adminDb.collection('users')
        .where('role', '==', 'student')
        .select('name', 'studentCode', 'rollNumber', 'class')
        .get()
        .catch(() => ({ docs: [] } as any))
    ]);

    const parentReviews = parentEvalsSnap.data().count;
    const studentReviews = studentEvalsSnap.data().count;

    const studentNameMap = new Map<string, { name: string; rollNumber?: string; className?: string }>();
    studentsSnap.docs.forEach((doc: any) => {
      const d = doc.data();
      const meta = {
        name: d.name || '',
        rollNumber: d.rollNumber != null ? String(d.rollNumber) : '',
        className: d.class || d.className || ''
      };
      if (d.studentCode) {
        studentNameMap.set(d.studentCode, meta);
      }
      studentNameMap.set(doc.id, meta);
    });

    const evaluations = recentEvalsSnap.docs
      .map((doc: any) => {
        const data = doc.data();
        const targetCode = data.studentCode || data.childStudentCode || data.studentId || data.userId || '';
        const studentMeta = studentNameMap.get(targetCode);
        
        // Extract roll number digits fallback if available
        const rawDigits = targetCode.replace(/[^0-9]/g, '');
        const rollFallback = rawDigits.length >= 2 ? `Roll #${parseInt(rawDigits.slice(-3), 10)}` : 'Student';

        let studentDisplayName = data.studentName 
          || (data.name && !data.name.startsWith('ST-') && !data.name.startsWith('TEMP-') ? data.name : '') 
          || (studentMeta?.name && !studentMeta.name.startsWith('ST-') && !studentMeta.name.startsWith('TEMP-') ? studentMeta.name : '')
          || 'Student';

        // SSOT Invariant Rule B: Never display raw internal codes (ST-YYYY-XXXXXX or TEMP-*) in user-facing UI
        if (studentDisplayName.startsWith('ST-') || studentDisplayName.startsWith('TEMP-') || studentDisplayName.includes('TEMP-')) {
          studentDisplayName = (studentMeta?.name && !studentMeta.name.startsWith('ST-') && !studentMeta.name.startsWith('TEMP-'))
            ? studentMeta.name
            : 'Student';
        }

        const cleanRollNumber = (studentMeta?.rollNumber && !studentMeta.rollNumber.startsWith('TEMP-') && !studentMeta.rollNumber.startsWith('ST-'))
          ? studentMeta.rollNumber
          : '';

        const title = data.examTitle || data.title || data.examName || data.examCode || 'Practice Attempt';
        const isPractice = title.toLowerCase().includes('practice') || data.attemptType === 'practice' || !data.examId;

        const evaluatorDisplay = isPractice 
          ? '⚡ System Auto' 
          : (data.reviewedByActor === 'student' ? 'Student Reflection' : (data.evaluatorType === 'teacher' ? 'Teacher' : (data.evaluatorType === 'parent' ? 'Parent' : '⚡ System Auto')));

        return {
          id: doc.id,
          ...data,
          studentName: studentDisplayName,
          rollNumber: cleanRollNumber,
          className: studentMeta?.className || '',
          examTitle: title,
          reviewedByActor: evaluatorDisplay,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt || null,
          date: data.date?.toDate ? data.date.toDate() : data.date || null
        };
      })
      .filter((e: any) => !isDemoUser(e));

    const totalExams = (objExamsCountSnap.data()?.count || 0) + (subjExamsCountSnap.data()?.count || 0);

    const statsData = {
      totalUsers: usersCountSnap.data().count,
      totalExams,
      totalQuestions: questionsCountSnap.data().count,
      totalAttempts: attemptsCountSnap.data().count,
      totalEvaluations: totalEvalsSnap.data().count,
      parentReviews,
      studentReviews
    };

    const result = {
      success: true,
      stats: statsData,
      usageStats: statsData,
      evaluations
    };

    await ReportCacheManager.setReport(cacheKey, result, 300);
    return result;
  }

  /**
   * Compiles proctoring compliance and integrity statistics.
   */
  static async getIntegrityReport(forceRefresh: boolean = false) {
    const cacheKey = 'admin_integrity_report';
    if (!forceRefresh) {
      const cached = ReportCacheManager.get(cacheKey);
      if (cached) return cached;
    }
    const [integritySnap, studentsSnap] = await Promise.all([
      adminDb.collection('integrityScores')
        .select('studentCode', 'integrityScore', 'overallScore', 'weekStart', 'calculatedAt', 'timestamp', 'createdAt')
        .get(),
      adminDb.collection('users')
        .where('role', '==', 'student')
        .select('name', 'email', 'studentCode', 'rollNumber', 'class', 'status', 'isDemo')
        .get()
    ]);

    const students = studentsSnap.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        name: data.name || '',
        email: data.email || '',
        studentCode: data.studentCode || '',
        rollNumber: data.rollNumber || '',
        class: data.class || '',
        status: data.status || 'active',
        isDemo: data.isDemo
      };
    }).filter(s => s.status !== 'inactive' && !isDemoUser(s));

    const activeCodes = new Set(students.map(s => s.studentCode).filter(Boolean));
    const latestByStudent = new Map<string, { score: number; ts: number }>();

    integritySnap.docs.forEach(doc => {
      const d = doc.data();
      if (!d.studentCode || !activeCodes.has(d.studentCode)) return;
      const rawTs = d.weekStart || d.calculatedAt || d.timestamp || d.createdAt;
      const ts = rawTs?.toDate ? rawTs.toDate().getTime() : (rawTs ? new Date(rawTs).getTime() : 0);
      const score = typeof d.integrityScore === 'number'
        ? d.integrityScore
        : (typeof d.overallScore === 'number' ? d.overallScore : 100);
      const prev = latestByStudent.get(d.studentCode);
      if (!prev || ts >= prev.ts) {
        latestByStudent.set(d.studentCode, { score, ts });
      }
    });

    let totalScores = 0;
    let reviewCount = 0;
    let scoreSum = 0;

    students.forEach(s => {
      const latest = s.studentCode ? latestByStudent.get(s.studentCode) : undefined;
      const resolved = latest ? latest.score : 100; // Default to 100% when no violations/logs exist
      if (latest) totalScores++;
      if (resolved < 60) reviewCount++;
      scoreSum += resolved;
    });

    const avgScore = students.length > 0 ? Math.round(scoreSum / students.length) : 100;

    const result = {
      totalScores,
      reviewCount,
      avgScore,
      students
    };
    ReportCacheManager.set(cacheKey, result, 60);
    return result;
  }

  private static cachedEarliestExamDate: string | null = null;
  static async getEarliestExamDate(): Promise<string> {
    if (this.cachedEarliestExamDate) return this.cachedEarliestExamDate;
    try {
      const snap = await adminDb.collection('exams').orderBy('createdAt', 'asc').limit(1).get();
      if (!snap.empty) {
        const doc = snap.docs[0];
        const data = doc.data();
        const match = doc.id.match(/-(\d{2})(\d{2})(\d{2})$/);
        if (match) {
          this.cachedEarliestExamDate = `20${match[3]}-${match[2]}-${match[1]}`;
        } else if (data.scheduledDate) {
          this.cachedEarliestExamDate = data.scheduledDate;
        } else if (data.createdAt?.toDate) {
          this.cachedEarliestExamDate = getDateKeyIST(data.createdAt.toDate());
        }
      }
    } catch (err) {
      console.warn('[ReportService.getEarliestExamDate] Failed to fetch earliest exam:', err);
    }
    if (!this.cachedEarliestExamDate) {
      this.cachedEarliestExamDate = '2026-09-12';
    }
    return this.cachedEarliestExamDate;
  }

  /**
   * Daily Practice Report with IST day boundaries and caching.
   * Supports both single date and date range / duration queries.
   */
  static async getDailyPracticeReport(
    targetDateOrParams: string | { startDate?: string; endDate?: string; targetDateStr?: string; forceRefresh?: boolean } = getDateKeyIST(),
    forceRefreshParam: boolean = false
  ) {
    let startDateStr: string;
    let endDateStr: string;
    let forceRefresh: boolean;

    if (typeof targetDateOrParams === 'string') {
      startDateStr = targetDateOrParams;
      endDateStr = targetDateOrParams;
      forceRefresh = forceRefreshParam;
    } else {
      startDateStr = targetDateOrParams.startDate || targetDateOrParams.targetDateStr || getDateKeyIST();
      endDateStr = targetDateOrParams.endDate || startDateStr;
      forceRefresh = targetDateOrParams.forceRefresh || forceRefreshParam;
    }

    const earliestExamDate = await ReportService.getEarliestExamDate();
    if (startDateStr < earliestExamDate) {
      startDateStr = earliestExamDate;
    }

    const startOfRange = new Date(`${startDateStr}T00:00:00+05:30`);
    const endOfRange = new Date(`${endDateStr}T23:59:59.999+05:30`);
    const now = new Date();

    const cacheKey = `daily-practice-report-v3-${startDateStr}_${endDateStr}`;
    if (!forceRefresh) {
      const cached = await ReportCacheManager.getReport<any>(cacheKey);
      if (cached) return cached;
    }

    const [studentsSnap, batchesSnap, rawReviewsSnap, masterySnap] = await Promise.all([
      adminDb.collection('users')
        .where('role', '==', 'student')
        .select('studentCode', 'name', 'status', 'batchId', 'batchIds', 'className', 'class', 'autonomous', 'email', 'isDemo', 'studentMode')
        .get(),
      getCachedBatches(),
      adminDb.collection('parentReviews')
        .where('createdAt', '>=', startOfRange)
        .where('createdAt', '<=', endOfRange)
        .select(
          'studentCode',
          'type',
          'createdAt',
          'startedAt',
          'scorePercent',
          'correctCount',
          'totalQuestions',
          'masteryAfter',
          'masteryBefore',
          'durationSpent',
          'sincerityPacingScore',
          'integrityScore'
        )
        .get(),
      adminDb.collection('studentTopicMastery')
        .where(
          admin.firestore.Filter.or(
            admin.firestore.Filter.where('dailyLockedUntil', '>', now),
            admin.firestore.Filter.where('cooldownUntil', '>', now)
          )
        )
        .select('studentCode', 'topicCode', 'dailyLockedUntil', 'cooldownUntil')
        .get()
        .catch(async () => {
          const [snap1, snap2] = await Promise.all([
            adminDb.collection('studentTopicMastery').where('dailyLockedUntil', '>', now).select('studentCode', 'topicCode', 'dailyLockedUntil', 'cooldownUntil').get().catch(() => null),
            adminDb.collection('studentTopicMastery').where('cooldownUntil', '>', now).select('studentCode', 'topicCode', 'dailyLockedUntil', 'cooldownUntil').get().catch(() => null)
          ]);
          const docMap = new Map<string, any>();
          snap1?.docs.forEach(d => docMap.set(d.id, d));
          snap2?.docs.forEach(d => docMap.set(d.id, d));
          return { docs: Array.from(docMap.values()) } as any;
        })
    ]);

    const activeStudents = studentsSnap.docs
      .map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          studentCode: data.studentCode || '',
          name: data.name || 'Unknown Student',
          email: data.email || '',
          isDemo: data.isDemo === true,
          status: data.status || 'active',
          batchIds: data.batchIds || (data.batchId ? [data.batchId] : []),
          className: data.className || data.class || '',
          isAutonomous: data.autonomous === true,
          studentMode: data.studentMode
        };
      })
      .filter(s => s.status !== 'inactive' && !isDemoUser(s) && getStudentMode(s) !== 'limited');

    const batches = batchesSnap.docs.map(doc => ({
      id: doc.id,
      name: doc.data().name || doc.id
    }));

    const reviewsDocs = rawReviewsSnap.docs.filter(doc => doc.data().type === 'practice');

    const practiceSessionsByStudent: Record<string, any[]> = {};
    reviewsDocs.forEach(doc => {
      const data = doc.data();
      const studentCode = data.studentCode;
      if (!studentCode) return;

      if (!practiceSessionsByStudent[studentCode]) {
        practiceSessionsByStudent[studentCode] = [];
      }
      practiceSessionsByStudent[studentCode].push({
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt ? new Date(data.createdAt) : null),
        startedAt: data.startedAt?.toDate ? data.startedAt.toDate() : (data.startedAt ? new Date(data.startedAt) : null)
      });
    });

    const activeMasteryDocs = new Map<string, any>();
    (masterySnap.docs as any[]).forEach((doc: any) => activeMasteryDocs.set(doc.id, doc.data()));

    const locksByStudent: Record<string, string[]> = {};
    for (const data of activeMasteryDocs.values()) {
      const studentCode = data.studentCode;
      if (!studentCode) continue;

      const topicCode = data.topicCode || 'Unknown Topic';
      const dailyLockedUntil = data.dailyLockedUntil?.toDate ? data.dailyLockedUntil.toDate() : (data.dailyLockedUntil ? new Date(data.dailyLockedUntil) : null);
      const cooldownUntil = data.cooldownUntil?.toDate ? data.cooldownUntil.toDate() : (data.cooldownUntil ? new Date(data.cooldownUntil) : null);

      if (!locksByStudent[studentCode]) {
        locksByStudent[studentCode] = [];
      }

      if (dailyLockedUntil && dailyLockedUntil > now) {
        locksByStudent[studentCode].push(`${topicCode}: Daily Lock`);
      }
      if (cooldownUntil && cooldownUntil > now) {
        locksByStudent[studentCode].push(`${topicCode}: Cooldown Lock`);
      }
      const maxPractices = 2; // Universal standard: 2 practice sets to achieve mastery
      const pCount = Number(data.practiceSessionsCount || data.practiceCount || 0);
      const masteryVal = Number(data.mastery || data.masteryScore || 0);
      if (pCount >= maxPractices && masteryVal < 90) {
        locksByStudent[studentCode].push(`${topicCode}: Quota Locked (${pCount}/${maxPractices})`);
      }
    }

    // Resolve Topic Assignment & Completion Metrics via SSOT (fast path without 10-collection LQ overhead)
    const studentCodes = activeStudents.map(s => s.studentCode);
    const activeBatchIds = Array.from(new Set(activeStudents.flatMap(s => s.batchIds || []).filter(Boolean)));
    const allClasses = Array.from(new Set(
      activeStudents.map(s => String(s.className || '').replace(/\D/g, '')).filter(Boolean)
    ));

    const bulkLqCacheKey = `bulk-learning-quotients-v4-report-all`;
    const [batchConductedTopicsMap, cachedQuotientsMap] = await Promise.all([
      getConductedTopicCodesForBatches(activeBatchIds),
      !forceRefresh ? ReportCacheManager.getReport<Record<string, any>>(bulkLqCacheKey) : Promise.resolve(null)
    ]);
    const quotientsMap = cachedQuotientsMap;

    const studentMasteriesByCode: Record<string, any[]> = {};
    const studentAllReviewsByCode: Record<string, any[]> = {};
    let syllabusTopicsMap = new Map<string, any>();

    if (!quotientsMap && studentCodes.length > 0) {
      const studentChunks = chunkArray(studentCodes, 30);
      const [masterySnaps, allReviewsSnaps, loadedSyllabusMap] = await Promise.all([
        Promise.all(
          studentChunks.map(chunk =>
            adminDb.collection('studentTopicMastery')
              .where('studentCode', 'in', chunk)
              .select(...STUDENT_TOPIC_MASTERY_SSOT_FIELDS)
              .get()
              .catch(() => null as any)
          )
        ),
        Promise.all(
          studentChunks.map(chunk =>
            adminDb.collection('parentReviews')
              .where('studentCode', 'in', chunk)
              .select('studentCode', 'topicCode', 'totalQuestions', 'questionsCount', 'type')
              .get()
              .catch(() => null as any)
          )
        ),
        getCachedSyllabusTopicsMap(allClasses)
      ]);
      syllabusTopicsMap = loadedSyllabusMap;

      masterySnaps.filter(Boolean).forEach((snap: any) => {
        snap.docs.forEach((d: any) => {
          const data = d.data();
          if (data.studentCode && !isDemoUser(data)) {
            if (!studentMasteriesByCode[data.studentCode]) studentMasteriesByCode[data.studentCode] = [];
            studentMasteriesByCode[data.studentCode].push(data);
          }
        });
      });

      allReviewsSnaps.filter(Boolean).forEach((snap: any) => {
        snap.docs.forEach((d: any) => {
          const data = d.data();
          if (data.studentCode && data.type === 'practice' && !isDemoUser(data)) {
            if (!studentAllReviewsByCode[data.studentCode]) studentAllReviewsByCode[data.studentCode] = [];
            studentAllReviewsByCode[data.studentCode].push(data);
          }
        });
      });
    }

    const studentSummaries = activeStudents.map(student => {
      const studentCode = student.studentCode;
      const sessions = practiceSessionsByStudent[studentCode] || [];

      let totalSessions = sessions.length;
      let totalAccuracy = 0;
      let totalHonesty = 0;
      let totalMastery = 0;
      let totalQuestions = 0;
      let totalTimeSpent = 0;

      sessions.forEach(sess => {
        const { totalQuestions: qCount, scorePercent: acc } = deriveScoreMetrics(sess);
        totalAccuracy += acc;
        const honesty = sess.integrityScore !== undefined
          ? Number(sess.integrityScore)
          : (sess.sincerityPacingScore !== undefined ? Number(sess.sincerityPacingScore) : 100);
        totalHonesty += honesty;
        totalMastery += sess.masteryAfter !== undefined
          ? Number(sess.masteryAfter)
          : (sess.masteryBefore !== undefined ? Number(sess.masteryBefore) : 0);
        totalQuestions += qCount;

        if (sess.durationSpent && Number(sess.durationSpent) > 0) {
          totalTimeSpent += Number(sess.durationSpent);
        } else if (sess.createdAt && sess.startedAt) {
          const duration = Math.max(0, Math.floor((sess.createdAt.getTime() - sess.startedAt.getTime()) / 1000));
          totalTimeSpent += duration;
        }
      });

      const avgAccuracy = totalSessions > 0 ? parseFloat((totalAccuracy / totalSessions).toFixed(1)) : 0;
      const avgHonesty = totalSessions > 0 ? parseFloat((totalHonesty / totalSessions).toFixed(1)) : 100;
      const avgMastery = totalSessions > 0 ? parseFloat((totalMastery / totalSessions).toFixed(1)) : 0;

      const lqData = quotientsMap ? quotientsMap[studentCode] : null;
      const topicHealth = lqData?.components?.find((c: any) => c.parameterId === 'topicHealth')?.details;
      const practiceCompObj = lqData?.components?.find((c: any) => c.parameterId === 'practice');
      const practiceComp = practiceCompObj?.details;

      let totalAssignedTopics: number;
      let topicsAttemptedCount: number;
      let masteredTopicsCount: number;
      let coveragePercent: number;
      let effortsPercent: number;

      if (lqData) {
        totalAssignedTopics = Number(topicHealth?.totalTopics ?? practiceComp?.totalAssignedTopics ?? 0);
        if (totalAssignedTopics === 0 && Array.isArray(student.batchIds) && student.batchIds.length > 0) {
          const batchTopics = new Set<string>();
          student.batchIds.forEach((bId: string) => {
            const bSet = batchConductedTopicsMap.get(bId);
            if (bSet) bSet.forEach(t => batchTopics.add(t));
          });
          totalAssignedTopics = resolveLeafTopicCodes(batchTopics).size;
        }
        topicsAttemptedCount = Number(practiceComp?.topicsAttemptedCount ?? 0);
        masteredTopicsCount = Number(topicHealth?.masteredCount ?? 0);
        coveragePercent = Number(practiceComp?.coveragePercent ?? (totalAssignedTopics > 0 ? Math.round((topicsAttemptedCount / totalAssignedTopics) * 100) : 0));
        effortsPercent = Number(practiceCompObj?.score ?? practiceComp?.volumeEffortPercent ?? coveragePercent);
      } else {
        const batchTopics = new Set<string>();
        if (Array.isArray(student.batchIds)) {
          student.batchIds.forEach((bId: string) => {
            const bSet = batchConductedTopicsMap.get(bId);
            if (bSet) bSet.forEach(t => batchTopics.add(t));
          });
        }
        const resolvedAssigned = resolveLeafTopicCodes(batchTopics);
        const unified = calculateUnifiedMetrics({
          topicMasteries: studentMasteriesByCode[studentCode] || [],
          practiceReviews: studentAllReviewsByCode[studentCode] || [],
          assignedTopicCodes: resolvedAssigned,
          syllabusTopicsMap,
          isTimeWindowed: false
        });
        totalAssignedTopics = unified.totalTopicsCount ?? 0;
        topicsAttemptedCount = unified.uniqueTopicsPracticed ?? 0;
        masteredTopicsCount = unified.masteredTopicsCount ?? 0;
        coveragePercent = unified.coveragePercent ?? (totalAssignedTopics > 0 ? Math.round((topicsAttemptedCount / totalAssignedTopics) * 100) : 0);
        effortsPercent = unified.effortsPercent ?? coveragePercent;
      }

      const actualPendingCount = Math.max(0, totalAssignedTopics - topicsAttemptedCount);
      const unattemptedTopicsCount = actualPendingCount;

      // Strictly: student has practiced all assigned topics ONLY IF totalAssignedTopics > 0 AND topicsAttemptedCount >= totalAssignedTopics AND actualPendingCount === 0!
      const hasPracticedAllAssigned = totalAssignedTopics > 0 && topicsAttemptedCount >= totalAssignedTopics && actualPendingCount === 0;
      const allTopicsMastered = totalAssignedTopics > 0 && masteredTopicsCount >= totalAssignedTopics;

      return {
        studentCode,
        name: student.name,
        batchIds: student.batchIds,
        className: student.className,
        isAutonomous: student.isAutonomous,
        studentMode: student.studentMode || (student.isAutonomous ? 'autonomous' : 'regular'),
        activeLocks: locksByStudent[studentCode] || [],
        sessionsCount: totalSessions,
        avgAccuracy,
        avgHonesty,
        avgMastery,
        totalQuestions,
        totalTimeSpent,
        totalAssignedTopics,
        topicsAttemptedCount,
        unattemptedTopicsCount,
        masteredTopicsCount,
        coveragePercent,
        effortsPercent,
        hasPracticedAllAssigned,
        allTopicsMastered
      };
    });

    const result = {
      success: true,
      startDate: startDateStr,
      endDate: endDateStr,
      earliestExamDate,
      date: startDateStr === endDateStr ? startDateStr : `${startDateStr} to ${endDateStr}`,
      isRange: startDateStr !== endDateStr,
      batches,
      students: studentSummaries
    };

    await ReportCacheManager.setReport(cacheKey, result, 300);
    return result;
  }

  /**
   * Single Student Learning Quotient Report.
   */
  static async getSingleLearningQuotientReport(studentCode: string, duration: string = 'monthly') {
    const singleCacheKey = `single-lq-v2-${studentCode}-${duration}`;
    const cachedSingle = await ReportCacheManager.getReport<any>(singleCacheKey);
    if (cachedSingle) return cachedSingle;

    const quotientData = await QuotientService.calculateStudentQuotient(studentCode, duration);
    
    let parentMobile = '';
    let parentName = '';
    let studentMobile = '';
    
    const studentQuery = await adminDb.collection('users')
      .where('role', '==', 'student')
      .where('studentCode', '==', studentCode)
      .limit(1)
      .get();
      
    if (!studentQuery.empty) {
      const studentDoc = studentQuery.docs[0].data();
      studentMobile = studentDoc.mobile || '';
      const pEmail = studentDoc.parentEmail;
      if (pEmail) {
        const parentQuery = await adminDb.collection('users')
          .where('role', '==', 'parent')
          .where('email', '==', pEmail.toLowerCase())
          .limit(1)
          .get();
        if (!parentQuery.empty) {
          const parentDoc = parentQuery.docs[0].data();
          parentMobile = parentDoc.mobile || '';
          parentName = parentDoc.name || '';
        }
      }
      
      if (!parentMobile) {
        const regQuery = await adminDb.collection('registrations')
          .where('studentEmail', '==', studentDoc.email)
          .limit(1)
          .get();
        if (!regQuery.empty) {
          const regDoc = regQuery.docs[0].data();
          parentMobile = regDoc.parentMobile || '';
          parentName = regDoc.parentName || '';
        }
      }
    }

    const singleResult = {
      success: true,
      quotientData,
      parentMobile,
      parentName,
      studentMobile
    };

    await ReportCacheManager.setReport(singleCacheKey, singleResult, 60);
    return singleResult;
  }

  /**
   * Bulk Learning Quotient Report across all students.
   */
  static async getBulkLearningQuotientReport(duration: string = 'monthly') {
    const fullBulkCacheKey = `bulk-lq-v2-full-report-${duration}`;
    const cachedFullBulk = await ReportCacheManager.getReport<any>(fullBulkCacheKey);
    if (cachedFullBulk) return cachedFullBulk;

    const [rawStudents, batchesSnap] = await Promise.all([
      StudentRepository.listStudents(),
      getCachedBatches()
    ]);
    const students = rawStudents.filter(s => getStudentMode(s) !== 'limited');

    const batches = batchesSnap.docs.map(doc => ({
      id: doc.id,
      name: doc.data().name || 'Unnamed Batch'
    }));

    const batchesMap: Record<string, string> = {};
    batches.forEach(b => {
      batchesMap[b.id] = b.name;
    });
    
    const cacheKey = `bulk-learning-quotients-v4-report-${duration}`;
    let quotientsMap = await ReportCacheManager.getReport<Record<string, QuotientResult>>(cacheKey);
    if (!quotientsMap) {
      const studentCodes = students.map(s => s.studentCode).filter(Boolean) as string[];
      quotientsMap = await QuotientService.calculateBulkQuotients(studentCodes, duration);
      await ReportCacheManager.setReport(cacheKey, quotientsMap, 1800);
    }
    
    // Chunked targeted queries for parents and registrations associated with loaded students
    const parentEmailList = Array.from(new Set(students.map(s => (s.parentEmail || '').toLowerCase().trim()).filter(Boolean)));
    const parentEmailChunks: string[][] = [];
    for (let i = 0; i < parentEmailList.length; i += 30) {
      parentEmailChunks.push(parentEmailList.slice(i, i + 30));
    }

    const studentEmailList = Array.from(new Set(students.map(s => (s.email || '').toLowerCase().trim()).filter(Boolean)));
    const studentEmailChunks: string[][] = [];
    for (let i = 0; i < studentEmailList.length; i += 30) {
      studentEmailChunks.push(studentEmailList.slice(i, i + 30));
    }

    const parentsMap: Record<string, { name: string; mobile: string }> = {};
    const registrationsMap: Record<string, { parentName: string; parentMobile: string }> = {};

    const [parentSnaps, registrationSnaps] = await Promise.all([
      Promise.all(
        parentEmailChunks.map(chunk =>
          adminDb.collection('users')
            .where('role', '==', 'parent')
            .where('email', 'in', chunk)
            .select('name', 'mobile', 'email')
            .get()
            .catch(() => null)
        )
      ),
      Promise.all(
        studentEmailChunks.map(chunk =>
          adminDb.collection('registrations')
            .where('studentEmail', 'in', chunk)
            .select('parentName', 'parentMobile', 'studentEmail')
            .get()
            .catch(() => null)
        )
      )
    ]);

    parentSnaps.forEach(snap => {
      if (!snap) return;
      snap.docs.forEach(doc => {
        const data = doc.data();
        if (data.email) {
          parentsMap[data.email.toLowerCase().trim()] = {
            name: data.name || '',
            mobile: data.mobile || ''
          };
        }
      });
    });

    registrationSnaps.forEach(snap => {
      if (!snap) return;
      snap.docs.forEach(doc => {
        const data = doc.data();
        if (data.studentEmail) {
          registrationsMap[data.studentEmail.toLowerCase().trim()] = {
            parentName: data.parentName || '',
            parentMobile: data.parentMobile || ''
          };
        }
      });
    });

    const studentsWithLQ = students.map((student) => {
      const pEmail = (student.parentEmail || '').toLowerCase();
      let pName = '';
      let pMobile = '';

      if (pEmail && parentsMap[pEmail]) {
        pName = parentsMap[pEmail].name;
        pMobile = parentsMap[pEmail].mobile;
      }

      if (!pMobile && student.email && registrationsMap[student.email.toLowerCase()]) {
        pName = registrationsMap[student.email.toLowerCase()].parentName;
        pMobile = registrationsMap[student.email.toLowerCase()].parentMobile;
      }

      try {
        const batchNames = (student.batchIds || []).map((id: string) => batchesMap[id] || 'Unknown Batch');
        const batchName = batchNames.join(', ') || 'No Batch';

        if (!student.studentCode || !quotientsMap![student.studentCode]) {
          return { 
            ...student, 
            batchName, 
            overallQuotient: null,
            examScore: 0,
            practiceScore: 0,
            qualityScore: 0,
            healthScore: 0,
            integrityScore: 100,
            parentName: pName,
            parentMobile: pMobile
          };
        }
        
        const quotientData = quotientsMap![student.studentCode];
        const examComp = quotientData.components.find(c => c.parameterId === 'exam');
        const practiceComp = quotientData.components.find(c => c.parameterId === 'practice');
        const qualityComp = quotientData.components.find(c => c.parameterId === 'quality');
        const healthComp = quotientData.components.find(c => c.parameterId === 'topicHealth');
        const integrityComp = quotientData.components.find(c => c.parameterId === 'integrity');

        return {
          ...student,
          batchName,
          overallQuotient: quotientData.overallQuotient,
          examScore: examComp?.score ?? 0,
          practiceScore: practiceComp?.score ?? 0,
          qualityScore: qualityComp?.score ?? 0,
          healthScore: healthComp?.score ?? 0,
          integrityScore: integrityComp?.score ?? 0,
          parentName: pName,
          parentMobile: pMobile,
          quotientData
        };
      } catch (e) {
        console.warn(`Failed to calculate LQ for student: ${student.studentCode}`, e);
        return { 
          ...student, 
          batchName: 'No Batch', 
          overallQuotient: null,
          examScore: 0,
          practiceScore: 0,
          qualityScore: 0,
          healthScore: 0,
          integrityScore: 100,
          parentName: pName,
          parentMobile: pMobile
        };
      }
    });

    const fullBulkResult = {
      success: true,
      batches,
      parameters: [],
      students: studentsWithLQ
    };

    await ReportCacheManager.setReport(fullBulkCacheKey, fullBulkResult, 1800);
    return fullBulkResult;
  }

  /**
   * Login Register Report with IST day boundaries and caching.
   */
  static async getLoginRegisterReport(targetDateStr: string = getDateKeyIST()) {
    const cacheKey = `login-register-report-${targetDateStr}`;
    const cached = await ReportCacheManager.getReport<any>(cacheKey);
    if (cached) return cached;
    
    const startOfISTDay = new Date(`${targetDateStr}T00:00:00+05:30`);
    const endOfISTDay = new Date(`${targetDateStr}T23:59:59.999+05:30`);

    const [batchesSnap, students, parents, sessionLogsSnap] = await Promise.all([
      getCachedBatches(),
      StudentRepository.listStudents(),
      StudentRepository.listParents(),
      adminDb.collection('session_logs')
        .where('timestamp', '>=', startOfISTDay)
        .where('timestamp', '<=', endOfISTDay)
        .get()
        .catch(err => {
          console.warn('Failed to query session_logs:', err.message);
          return { docs: [] } as any;
        })
    ]);

    const batches = batchesSnap.docs.map(doc => ({
      id: doc.id,
      name: doc.data().name || doc.id
    }));

    const groupedMap = new Map<string, any[]>();
    batches.forEach(b => groupedMap.set(b.id, []));
    const unassignedMembers: any[] = [];
    const assignedParentIds = new Set<string>();

    // Pre-index parents by studentCode and parentEmail for O(1) matching
    const parentsByStudentCode = new Map<string, any[]>();
    const parentsByEmail = new Map<string, any[]>();

    parents.forEach(p => {
      if (Array.isArray(p.studentCodes)) {
        p.studentCodes.forEach((code: string) => {
          if (code) {
            const list = parentsByStudentCode.get(code.toUpperCase()) || [];
            list.push(p);
            parentsByStudentCode.set(code.toUpperCase(), list);
          }
        });
      }
      if (p.email) {
        const pEmail = p.email.toLowerCase().trim();
        const list = parentsByEmail.get(pEmail) || [];
        list.push(p);
        parentsByEmail.set(pEmail, list);
      }
    });

    students.forEach(s => {
      const memberObj = {
        id: s.id,
        name: s.name,
        email: s.email,
        role: s.role,
        studentCode: s.studentCode,
        lastActiveAt: s.lastActiveAt,
        lastLoginAt: s.lastLoginAt,
        presenceState: s.presenceState,
        currentPage: s.currentPage,
        currentPagePath: s.currentPagePath
      };

      if (s.batchIds && s.batchIds.length > 0) {
        s.batchIds.forEach((bId: string) => {
          if (groupedMap.has(bId)) {
            groupedMap.get(bId)!.push(memberObj);
          }
        });
      } else {
        unassignedMembers.push(memberObj);
      }

      // Match linked parents in O(1) time
      const matchedParentsSet = new Set<any>();
      if (s.studentCode && getStudentMode(s) === 'regular') {
        const byCode = parentsByStudentCode.get(s.studentCode.toUpperCase()) || [];
        byCode.forEach(p => matchedParentsSet.add(p));
      }
      if (s.parentEmail && getStudentMode(s) === 'regular') {
        const byEmail = parentsByEmail.get(s.parentEmail.toLowerCase().trim()) || [];
        byEmail.forEach(p => matchedParentsSet.add(p));
      }

      matchedParentsSet.forEach(p => {
        assignedParentIds.add(p.id);
        const parentMemberObj = {
          id: p.id,
          name: p.name,
          email: p.email,
          role: p.role,
          linkedStudentName: s.name,
          lastActiveAt: p.lastActiveAt,
          lastLoginAt: p.lastLoginAt,
          presenceState: p.presenceState,
          currentPage: p.currentPage,
          currentPagePath: p.currentPagePath
        };

        if (s.batchIds && s.batchIds.length > 0) {
          s.batchIds.forEach((bId: string) => {
            if (groupedMap.has(bId)) {
              const list = groupedMap.get(bId)!;
              if (!list.some(existing => existing.id === p.id)) {
                list.push(parentMemberObj);
              }
            }
          });
        } else {
          if (!unassignedMembers.some(existing => existing.id === p.id)) {
            unassignedMembers.push(parentMemberObj);
          }
        }
      });
    });

    parents.forEach(p => {
      if (!assignedParentIds.has(p.id) && !unassignedMembers.some(m => m.id === p.id)) {
        unassignedMembers.push({
          id: p.id,
          name: p.name,
          email: p.email,
          role: p.role,
          lastActiveAt: p.lastActiveAt,
          lastLoginAt: p.lastLoginAt,
          presenceState: p.presenceState,
          currentPage: p.currentPage,
          currentPagePath: p.currentPagePath
        });
      }
    });

    const reportData = batches.map(b => ({
      batchId: b.id,
      batchName: b.name,
      members: groupedMap.get(b.id) || []
    }));

    if (unassignedMembers.length > 0) {
      reportData.push({
        batchId: 'unassigned',
        batchName: 'Unassigned Students & Parents',
        members: unassignedMembers
      });
    }

    const logsMap = new Map<string, any>();

    sessionLogsSnap.docs.forEach((doc: any) => {
      const data = doc.data();
      const ts = data.timestamp?.toDate ? data.timestamp.toDate().toISOString() : (data.timestamp ? new Date(data.timestamp).toISOString() : null);
      logsMap.set(doc.id, {
        id: doc.id,
        uid: data.uid || '',
        name: data.name || 'Unknown',
        email: data.email || '',
        role: data.role || 'student',
        batchIds: data.batchIds || [],
        type: data.type || 'login',
        timestamp: ts
      });
    });

    [...students, ...parents].forEach(user => {
      if (user.lastLoginAt) {
        const loginTime = new Date(user.lastLoginAt).getTime();
        if (loginTime >= startOfISTDay.getTime() && loginTime <= endOfISTDay.getTime()) {
          const hasExisting = Array.from(logsMap.values()).some(l => l.uid === user.id && l.type === 'login');
          if (!hasExisting) {
            const synthId = `synth-${user.id}-${targetDateStr}`;
            logsMap.set(synthId, {
              id: synthId,
              uid: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              batchIds: user.batchIds || [],
              type: 'login',
              timestamp: new Date(user.lastLoginAt).toISOString()
            });
          }
        }
      }
    });

    const logs = Array.from(logsMap.values()).sort((a, b) => {
      const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
      const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
      return tB - tA;
    });

    const result = {
      success: true,
      date: targetDateStr,
      batches: reportData,
      logs
    };

    await ReportCacheManager.setReport(cacheKey, result, 30);
    return result;
  }

  /**
   * Truth Test Report comparing Saturday Classroom Test vs Home Practice scores.
   */
  static async getTruthTestReport(examId: string) {
    const cacheKey = `truth-test-report-${examId}`;
    const cached = await ReportCacheManager.getReport<any>(cacheKey);
    if (cached) return cached;

    const examSnap = await adminDb.collection('subjectiveExams').doc(examId).get();
    if (!examSnap.exists) {
      throw new Error('Classroom Test not found.');
    }
    const classroomExam = examSnap.data()!;
    if (classroomExam.type !== 'classroom_test') {
      throw new Error('Selected exam is not a Saturday Classroom Test.');
    }

    let homeExamIds = classroomExam.sampledFromHomeExamIds || [];
    if (homeExamIds.length === 0) {
      const classQIds = classroomExam.questionIds || [];
      if (classQIds.length > 0) {
        const homePracticesSnap = await adminDb.collection('subjectiveExams')
          .where('type', '==', 'home_practice')
          .where('class', '==', classroomExam.class)
          .get();
        
        homePracticesSnap.docs.forEach(doc => {
          const hData = doc.data();
          const hQIds = hData.questionIds || [];
          const hasCommon = hQIds.some((id: string) => classQIds.includes(id));
          if (hasCommon) {
            homeExamIds.push(doc.id);
          }
        });
      }
    }

    homeExamIds = Array.from(new Set(homeExamIds));

    const reviewQueries: Promise<any>[] = [
      adminDb.collection('subjectiveReviews')
        .where('examId', '==', examId)
        .select('examId', 'revieweeCode', 'studentCode', 'questionReviews')
        .get()
    ];

    if (homeExamIds.length > 0) {
      const chunks = chunkArray(homeExamIds, 30);
      const parentReviewsQueries = chunks.map(chunk => 
        adminDb.collection('subjectiveReviews')
          .where('examId', 'in', chunk)
          .where('reviewerType', '==', 'parent')
          .select('examId', 'revieweeCode', 'studentCode', 'questionReviews')
          .get()
      );
      reviewQueries.push(Promise.all(parentReviewsQueries));
    } else {
      reviewQueries.push(Promise.resolve([]));
    }

    const classroomQuestionIds = classroomExam.questionIds || [];
    if (classroomQuestionIds.length > 0) {
      const refs = classroomQuestionIds.map((qid: string) => adminDb.collection('questions').doc(qid));
      reviewQueries.push(adminDb.getAll(...refs).catch(() => []));
    } else {
      reviewQueries.push(Promise.resolve([]));
    }

    const [classReviewsSnap, parentReviewsResult, questionsResult] = await Promise.all(reviewQueries);

    // Extract only participating student codes from reviews
    const studentCodesSet = new Set<string>();
    classReviewsSnap.docs.forEach((doc: any) => {
      const rev = doc.data();
      const sCode = rev.revieweeCode || rev.studentCode;
      if (sCode) studentCodesSet.add(sCode);
    });

    if (Array.isArray(parentReviewsResult)) {
      parentReviewsResult.forEach((snap: any) => {
        if (snap?.docs) {
          snap.docs.forEach((doc: any) => {
            const rev = doc.data();
            const sCode = rev.revieweeCode || rev.studentCode;
            if (sCode) studentCodesSet.add(sCode);
          });
        }
      });
    }

    const participatingCodes = Array.from(studentCodesSet);
    const studentChunks = chunkArray(participatingCodes, 30);
    const studentSnaps = await Promise.all(
      studentChunks.map(chunk =>
        adminDb.collection('users')
          .where('role', '==', 'student')
          .where('studentCode', 'in', chunk)
          .select('studentCode', 'name', 'status', 'autonomous', 'isAutonomous', 'mode', 'isDemo', 'demo', 'email', 'role')
          .get()
          .catch(() => null)
      )
    );

    const studentsMap = new Map<string, string>();
    studentSnaps.forEach(snap => {
      if (!snap) return;
      snap.docs.forEach((doc: any) => {
        const d = doc.data();
        if (d.status === 'inactive' || isDemoUser(d)) return;
        const sCode = d.studentCode || doc.id;
        const isAuto = d.autonomous === true || d.isAutonomous === true || d.mode === 'autonomous';
        const displayName = isAuto ? `# ${d.name || 'Student'}` : (d.name || 'Student');
        studentsMap.set(sCode, displayName);
      });
    });

    const questionTextMap = new Map<string, string>();
    if (Array.isArray(questionsResult)) {
      questionsResult.forEach((snap: any) => {
        if (snap && snap.exists) {
          const q = snap.data();
          questionTextMap.set(snap.id, q.text || q.questionText || snap.id);
        }
      });
    }

    const peerMarksMap = new Map<string, number>();
    classReviewsSnap.docs.forEach((doc: any) => {
      const rev = doc.data();
      const sCode = rev.revieweeCode || rev.studentCode;
      if (!sCode || !Array.isArray(rev.questionReviews)) return;
      rev.questionReviews.forEach((qr: any) => {
        const qId = qr.questionId;
        if (qId && qr.marksAwarded !== undefined && qr.marksAwarded !== null) {
          peerMarksMap.set(`${sCode}_${qId}`, Number(qr.marksAwarded));
        }
      });
    });

    const parentMarksMap = new Map<string, number>();
    const processParentReviewDoc = (doc: any) => {
      const rev = doc.data();
      const sCode = rev.revieweeCode || rev.studentCode;
      if (!sCode || !Array.isArray(rev.questionReviews)) return;
      rev.questionReviews.forEach((qr: any) => {
        const qId = qr.questionId;
        if (qId && qr.marksAwarded !== undefined && qr.marksAwarded !== null) {
          parentMarksMap.set(`${sCode}_${qId}`, Number(qr.marksAwarded));
        }
      });
    };

    if (homeExamIds.length > 0 && Array.isArray(parentReviewsResult)) {
      parentReviewsResult.forEach((snap: any) => {
        snap.docs.forEach((doc: any) => processParentReviewDoc(doc));
      });
    }

    const items: any[] = [];
    let totalMatched = 0;
    let alignedCount = 0;
    let parentHigherCount = 0;
    let peerHigherCount = 0;
    let totalParentOverestimatePoints = 0;

    studentsMap.forEach((studentName, studentCode) => {
      classroomQuestionIds.forEach((qId: string) => {
        const peerKey = `${studentCode}_${qId}`;
        const parentKey = `${studentCode}_${qId}`;

        const hasPeer = peerMarksMap.has(peerKey);
        const hasParent = parentMarksMap.has(parentKey);

        if (hasPeer && hasParent) {
          totalMatched++;
          const peerMarks = peerMarksMap.get(peerKey)!;
          const parentMarks = parentMarksMap.get(parentKey)!;

          const qSnap = questionsResult.find((s: any) => s && s.id === qId);
          const maxMarks = qSnap && qSnap.exists ? Number(qSnap.data().marks) || 2 : 2;

          const variance = parentMarks - peerMarks;
          const variancePercent = (variance / (maxMarks || 1)) * 100;

          let status: 'aligned' | 'parent_higher' | 'peer_higher' = 'aligned';
          if (Math.abs(variance) <= 0.5) {
            status = 'aligned';
            alignedCount++;
          } else if (variance > 0.5) {
            status = 'parent_higher';
            parentHigherCount++;
            totalParentOverestimatePoints += variance;
          } else {
            status = 'peer_higher';
            peerHigherCount++;
          }

          items.push({
            id: `${studentCode}_${qId}`,
            studentName,
            questionId: qId,
            questionText: questionTextMap.get(qId) || qId,
            parentMarks,
            peerMarks,
            maxMarks,
            variance: Math.round(variance * 10) / 10,
            variancePercent: Math.round(variancePercent),
            status
          });
        }
      });
    });

    const alignmentRate = totalMatched > 0 ? Math.round((alignedCount / totalMatched) * 100) : 100;
    const avgParentOverestimate = parentHigherCount > 0 ? Math.round((totalParentOverestimatePoints / parentHigherCount) * 10) / 10 : 0;

    const result = {
      metrics: {
        totalQuestionsAnalyzed: totalMatched,
        alignedCount,
        parentHigherCount,
        peerHigherCount,
        alignmentRate,
        avgParentOverestimate
      },
      items
    };

    await ReportCacheManager.setReport(cacheKey, result, 300);
    return result;
  }

  /**
   * Reset Test Attempts Coverage for subject/topic.
   */
  static async resetTestCoverage(subjectId: string, topicCode?: string, examId?: string) {
    const subjectDoc = await adminDb.collection('syllabus').doc(subjectId).get();
    if (!subjectDoc.exists) {
      throw new Error('Subject syllabus not found.');
    }

    const subjectData = subjectDoc.data()!;
    const subjectName = subjectData.subject || '';
    const subjectCode = subjectData.subjectCode || '';
    const classVal = subjectData.class || '';

    const [examsSnap, subjectiveExamsSnap] = await Promise.all([
      adminDb.collection('exams')
        .where('class', '==', classVal)
        .get(),
      adminDb.collection('subjectiveExams')
        .where('class', '==', classVal)
        .get()
    ]);

    let examsList = examsSnap.docs
      .map(doc => ({ id: doc.id, ...doc.data() as any }))
      .filter(e => (!subjectName && !subjectCode) || e.subjectName === subjectName || (subjectCode && e.subjectCode === subjectCode) || e.subject === subjectName);
    let subjectiveExamsList = subjectiveExamsSnap.docs
      .map(doc => ({ id: doc.id, ...doc.data() as any }))
      .filter(e => (!subjectName && !subjectCode) || e.subject === subjectName || (subjectCode && e.subjectCode === subjectCode) || e.subjectName === subjectName);

    if (examId) {
      examsList = examsList.filter(exam => exam.id === examId);
      subjectiveExamsList = subjectiveExamsList.filter(exam => exam.id === examId);
    } else if (topicCode) {
      examsList = examsList.filter(exam => 
        Array.isArray(exam.topicCodes) && exam.topicCodes.includes(topicCode)
      );
      
      subjectiveExamsList = subjectiveExamsList.filter(exam => {
        const topicCodes = exam.topicCodes || [];
        if (topicCodes.includes(topicCode)) return true;
        
        const qIds = exam.questionIds || [];
        if (qIds.length > 0) {
          const qId = qIds[0];
          const cleanCode = qId.replace(/[-_]\d+$/, '');
          const parts = cleanCode.split(/[-_]/);
          if (parts.length >= 5) {
            let derived = '';
            if (parts[4].includes('.')) {
              derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[3]}-${parts[4]}`;
            } else if (parts.length >= 7 && /^\d+$/.test(parts[4]) && /^\d+$/.test(parts[5]) && /^\d+$/.test(parts[6])) {
              derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[4]}-${parts[5]}.${parts[6]}`;
            }
            if (derived === topicCode) return true;
          }
        }

        const examTopics = exam.topics || [];
        let topicName = '';
        const chapters = subjectData.chapters || [];
        chapters.forEach((chap: any) => {
          (chap.topics || []).forEach((top: any) => {
            if (top.topicCode === topicCode) {
              topicName = top.name;
            }
          });
        });

        if (topicName && examTopics.some((tName: string) => String(tName).toLowerCase() === String(topicName).toLowerCase())) {
          return true;
        }

        return false;
      });
    }

    const objExamIds = examsList.map(e => e.id).filter(Boolean);
    const subjExamIds = subjectiveExamsList.map(e => e.id).filter(Boolean);

    let deletedReviewsCount = 0;
    let deletedSubjAttemptsCount = 0;

    if (objExamIds.length > 0) {
      const chunks = chunkArray(objExamIds, 10);
      const snaps = await Promise.all(
        chunks.map(chunk => 
          adminDb.collection('reviews')
            .where('examId', 'in', chunk)
            .get()
        )
      );

      const allDocs = snaps.flatMap(snap => snap.docs);
      deletedReviewsCount = allDocs.length;

      for (let i = 0; i < allDocs.length; i += 500) {
        const batch = adminDb.batch();
        const docChunk = allDocs.slice(i, i + 500);
        docChunk.forEach(doc => batch.delete(doc.ref));
        await batch.commit();
      }
    }

    if (subjExamIds.length > 0) {
      const chunks = chunkArray(subjExamIds, 10);
      const snaps = await Promise.all(
        chunks.map(chunk => 
          adminDb.collection('subjectiveAttempts')
            .where('examId', 'in', chunk)
            .get()
        )
      );

      const allDocs = snaps.flatMap(snap => snap.docs);
      deletedSubjAttemptsCount = allDocs.length;

      for (let i = 0; i < allDocs.length; i += 500) {
        const batch = adminDb.batch();
        const docChunk = allDocs.slice(i, i + 500);
        docChunk.forEach(doc => batch.delete(doc.ref));
        await batch.commit();
      }
    }

    const cacheKey = `test-coverage-report-${subjectId}`;
    await ReportCacheManager.invalidateReport(cacheKey);

    return {
      success: true,
      message: 'Test attempts reset successfully.',
      details: {
        objExamsClearedCount: objExamIds.length,
        subjExamsClearedCount: subjExamIds.length,
        deletedReviewsCount,
        deletedSubjAttemptsCount
      }
    };
  }
}
