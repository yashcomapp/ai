import { deriveScoreMetrics } from '@/lib/scoreUtils';
import { getStudentMode } from '@/types/user.types';
import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { isDemoUser } from '@/lib/studentDb';
import { ExamService } from '@/services/exam.service';
import { getDateKeyIST, getISTTimeComponents } from '@/lib/dateUtils';
import { getBatchClassNumber } from '@/lib/batchUtils';
import { ReportCacheManager } from '@/lib/reportCache';
import { StudentRepository } from '@/repositories/student.repository';
import { QuotientService } from '@/services/quotient.service';
import { QuotientResult } from '@/types/quotient.types';
import { chunkArray } from '@/lib/firestoreUtils';
import { getCachedBatches } from '@/lib/firebase/cache';
import { ChunkedBatch } from '@/lib/firebase/batch';
import { getConductedTopicCodesForBatches, resolveLeafTopicCodes } from '@/lib/conductedTopicsServerUtils';
import { calculateUnifiedMetrics, STUDENT_TOPIC_MASTERY_SSOT_FIELDS } from '@/lib/dashboardMetrics';
import { getCachedSyllabusTopicsMap, fetchTopicIndexByCodes } from '@/lib/syllabusServerUtils';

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
   * Daily Practice Report with IST day boundaries and ReportCacheManager slot caching (8am / 11pm).
   * Supports both single date and date range / duration queries.
   */
  static async getDailyPracticeReport(
    targetDateOrParams: string | {
      startDate?: string;
      endDate?: string;
      targetDateStr?: string;
      forceRefresh?: boolean;
      slot?: '8am' | '11pm' | 'live';
    } = getDateKeyIST(),
    forceRefreshParam: boolean = false
  ) {
    let startDateStr: string;
    let endDateStr: string;
    let forceRefresh: boolean;
    let requestedSlot: '8am' | '11pm' | 'live' | undefined;

    if (typeof targetDateOrParams === 'string') {
      startDateStr = targetDateOrParams;
      endDateStr = targetDateOrParams;
      forceRefresh = forceRefreshParam;
    } else {
      startDateStr = targetDateOrParams.startDate || targetDateOrParams.targetDateStr || getDateKeyIST();
      endDateStr = targetDateOrParams.endDate || startDateStr;
      forceRefresh = targetDateOrParams.forceRefresh || forceRefreshParam;
      requestedSlot = targetDateOrParams.slot;
    }

    const { hours } = getISTTimeComponents();
    const defaultSlot: '8am' | '11pm' = hours < 16 ? '8am' : '11pm';
    const slot: '8am' | '11pm' | 'live' =
      requestedSlot === '8am' || requestedSlot === '11pm' || requestedSlot === 'live'
        ? requestedSlot
        : defaultSlot;

    const earliestExamDate = await ReportService.getEarliestExamDate();
    if (startDateStr < earliestExamDate) {
      startDateStr = earliestExamDate;
    }

    const startOfRange = new Date(`${startDateStr}T00:00:00+05:30`);
    const endOfRange = new Date(`${endDateStr}T23:59:59.999+05:30`);
    const now = new Date();

    const isSingleDay = startDateStr === endDateStr;
    const cacheKey = isSingleDay
      ? `daily_practice_wa_${startDateStr}_${slot}`
      : `daily_practice_wa_${startDateStr}_${endDateStr}_${slot}`;

    if (!forceRefresh) {
      const cached = await ReportCacheManager.getReport<any>(cacheKey);
      if (cached) return cached;
    }

    const PRACTICE_REVIEW_SELECT_FIELDS = [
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
      'integrityScore',
      'effectiveHonestyScore'
    ] as const;

    const fetchBoundedPracticeReviews = async () => {
      try {
        return await adminDb.collection('parentReviews')
          .where('type', 'in', ['practice', 'practice_voided'])
          .where('createdAt', '>=', startOfRange)
          .where('createdAt', '<=', endOfRange)
          .select(...PRACTICE_REVIEW_SELECT_FIELDS)
          .get();
      } catch (err: any) {
        const msg = String(err?.message || err || '');
        if (err?.code === 9 || msg.includes('index') || msg.includes('FAILED_PRECONDITION')) {
          console.warn('[INDEX MISSING] parentReviews(type, createdAt) composite index missing. Falling back to date-bounded createdAt query:', msg);
          return await adminDb.collection('parentReviews')
            .where('createdAt', '>=', startOfRange)
            .where('createdAt', '<=', endOfRange)
            .select(...PRACTICE_REVIEW_SELECT_FIELDS)
            .get();
        }
        throw err;
      }
    };

    const [studentsSnap, batchesSnap, rawReviewsSnap] = await Promise.all([
      adminDb.collection('users')
        .where('role', '==', 'student')
        .select('studentCode', 'name', 'status', 'batchId', 'batchIds', 'className', 'class', 'autonomous', 'email', 'isDemo', 'studentMode')
        .get(),
      getCachedBatches(),
      fetchBoundedPracticeReviews()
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

    const reviewsDocs = rawReviewsSnap.docs.filter(doc => {
      const t = doc.data().type;
      return t === 'practice' || t === 'practice_voided';
    });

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

    // Resolve Topic Assignment, Locks & Completion Metrics via SSOT (single deterministic live pass)
    const studentCodes = activeStudents.map(s => s.studentCode);
    const activeBatchIds = Array.from(new Set(activeStudents.flatMap(s => s.batchIds || []).filter(Boolean)));
    const allClasses = Array.from(new Set(
      activeStudents.map(s => String(s.className || '').replace(/\D/g, '')).filter(Boolean)
    ));

    const locksByStudent: Record<string, string[]> = {};
    const studentMasteriesByCode: Record<string, any[]> = {};
    const studentAllReviewsByCode: Record<string, any[]> = {};

    const studentChunks = chunkArray(studentCodes, 30);
    const [batchConductedTopicsMap, masterySnaps, allReviewsSnaps, syllabusTopicsMap] = await Promise.all([
      getConductedTopicCodesForBatches(activeBatchIds),
      studentCodes.length > 0
        ? Promise.all(
            studentChunks.map(chunk =>
              adminDb.collection('studentTopicMastery')
                .where('studentCode', 'in', chunk)
                .select(...STUDENT_TOPIC_MASTERY_SSOT_FIELDS)
                .get()
                .catch(() => null as any)
            )
          )
        : Promise.resolve([]),
      studentCodes.length > 0
        ? Promise.all(
            studentChunks.map(chunk =>
              adminDb.collection('parentReviews')
                .where('studentCode', 'in', chunk)
                .select('studentCode', 'topicCode', 'totalQuestions', 'questionsCount', 'type')
                .get()
                .catch(() => null as any)
            )
          )
        : Promise.resolve([]),
      getCachedSyllabusTopicsMap(allClasses)
    ]);

    masterySnaps.filter(Boolean).forEach((snap: any) => {
      snap.docs.forEach((d: any) => {
        const data = d.data();
        const sc = data.studentCode;
        if (!sc || isDemoUser(data)) return;

        if (!studentMasteriesByCode[sc]) studentMasteriesByCode[sc] = [];
        studentMasteriesByCode[sc].push(data);

        const topicCode = data.topicCode || 'Unknown Topic';
        const dailyLockedUntil = data.dailyLockedUntil?.toDate ? data.dailyLockedUntil.toDate() : (data.dailyLockedUntil ? new Date(data.dailyLockedUntil) : null);
        const cooldownUntil = data.cooldownUntil?.toDate ? data.cooldownUntil.toDate() : (data.cooldownUntil ? new Date(data.cooldownUntil) : null);
        const maxPractices = 2;
        const pCount = Number(data.practiceSessionsCount || data.practiceCount || 0);
        const masteryVal = Number(data.mastery || data.masteryScore || 0);

        if ((dailyLockedUntil && dailyLockedUntil > now) || (cooldownUntil && cooldownUntil > now) || (pCount >= maxPractices && masteryVal < 90)) {
          if (!locksByStudent[sc]) locksByStudent[sc] = [];
          if (dailyLockedUntil && dailyLockedUntil > now) {
            locksByStudent[sc].push(`${topicCode}: Daily Lock`);
          }
          if (cooldownUntil && cooldownUntil > now) {
            locksByStudent[sc].push(`${topicCode}: Cooldown Lock`);
          }
          if (pCount >= maxPractices && masteryVal < 90) {
            locksByStudent[sc].push(`${topicCode}: Quota Locked (${pCount}/${maxPractices})`);
          }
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
        const integrity = sess.integrityScore !== undefined ? Number(sess.integrityScore) : 100;
        const pacing = sess.sincerityPacingScore !== undefined ? Number(sess.sincerityPacingScore) : 100;
        const honesty = sess.effectiveHonestyScore !== undefined
          ? Number(sess.effectiveHonestyScore)
          : Math.min(integrity, pacing);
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
      const totalAssignedTopics = unified.totalTopicsCount ?? 0;
      const topicsAttemptedCount = unified.uniqueTopicsPracticed ?? 0;
      const masteredTopicsCount = unified.masteredTopicsCount ?? 0;
      const coveragePercent = unified.coveragePercent ?? (totalAssignedTopics > 0 ? Math.round((topicsAttemptedCount / totalAssignedTopics) * 100) : 0);
      const effortsPercent = unified.effortsPercent ?? coveragePercent;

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

    const batchById = new Map(batchesSnap.docs.map(doc => [doc.id, { id: doc.id, ...doc.data() }]));
    const resolveStudentClassLabel = (student: { className?: string; batchIds?: string[] }): string => {
      const directNum = parseInt(String(student.className || '').replace(/\D/g, ''), 10);
      if (!isNaN(directNum) && directNum > 0 && directNum < 100) {
        return `Class ${directNum}`;
      }
      if (Array.isArray(student.batchIds)) {
        for (const bId of student.batchIds) {
          const b = batchById.get(bId);
          const bNum = getBatchClassNumber(b);
          if (bNum > 0 && bNum < 100) {
            return `Class ${bNum}`;
          }
        }
      }
      const raw = String(student.className || '').trim();
      return raw || 'Other';
    };

    const byClass: Record<string, typeof studentSummaries> = {};
    studentSummaries.forEach((summary, idx) => {
      const classLabel = resolveStudentClassLabel(activeStudents[idx]);
      if (!byClass[classLabel]) byClass[classLabel] = [];
      byClass[classLabel].push(summary);
    });

    const classes = Object.keys(byClass).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10);
      const numB = parseInt(b.replace(/\D/g, ''), 10);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      if (!isNaN(numA)) return -1;
      if (!isNaN(numB)) return 1;
      return a.localeCompare(b);
    });

    const cachedAt = new Date().toISOString();
    const result = {
      success: true,
      startDate: startDateStr,
      endDate: endDateStr,
      earliestExamDate,
      date: startDateStr === endDateStr ? startDateStr : `${startDateStr} to ${endDateStr}`,
      isRange: startDateStr !== endDateStr,
      slot,
      cachedAt,
      classes,
      byClass,
      batches,
      students: studentSummaries
    };

    const cacheTtlSeconds = slot === 'live' ? 180 : 43200;
    await ReportCacheManager.setReport(cacheKey, result, cacheTtlSeconds);
    return result;
  }

  /**
   * On-demand per-student practice session details for the selected date range (IST).
   * Keeps cached daily practice summary documents lightweight while letting admins drill
   * into every session and open its full ScorecardModal.
   */
  static async getDailyPracticeStudentDetails(
    studentCode: string,
    startDateStr: string,
    endDateStr: string
  ) {
    const startOfRange = new Date(`${startDateStr}T00:00:00+05:30`);
    const endOfRange = new Date(`${endDateStr}T23:59:59.999+05:30`);

    const DETAIL_FIELDS = [
      'studentCode',
      'type',
      'topicCode',
      'topicName',
      'subjectName',
      'chapterName',
      'setNumber',
      'practiceSetNumber',
      'createdAt',
      'startedAt',
      'durationSpent',
      'scorePercent',
      'correctCount',
      'totalQuestions',
      'questionsCount',
      'masteryBefore',
      'masteryAfter',
      'integrityScore',
      'sincerityPacingScore',
      'effectiveHonestyScore',
      'voidReason',
      'status',
      'examTitle'
    ] as const;

    let docs: admin.firestore.QueryDocumentSnapshot[] = [];
    try {
      const snap = await adminDb.collection('parentReviews')
        .where('studentCode', '==', studentCode)
        .where('type', 'in', ['practice', 'practice_voided'])
        .where('createdAt', '>=', startOfRange)
        .where('createdAt', '<=', endOfRange)
        .select(...DETAIL_FIELDS)
        .get();
      docs = snap.docs;
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      if (err?.code === 9 || msg.includes('index') || msg.includes('FAILED_PRECONDITION')) {
        console.warn('[INDEX MISSING] parentReviews(studentCode, type, createdAt) fallback to studentCode query:', msg);
        const snap = await adminDb.collection('parentReviews')
          .where('studentCode', '==', studentCode)
          .select(...DETAIL_FIELDS)
          .get();
        docs = snap.docs.filter(d => {
          const data = d.data();
          if (data.type !== 'practice' && data.type !== 'practice_voided') return false;
          const dt = data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt ? new Date(data.createdAt) : null);
          if (!dt || isNaN(dt.getTime())) return false;
          return dt >= startOfRange && dt <= endOfRange;
        });
      } else {
        throw err;
      }
    }

    const topicCodes = Array.from(new Set(
      docs.map(d => String(d.data().topicCode || '').trim()).filter(Boolean)
    ));
    const topicMetaMap = topicCodes.length > 0
      ? await fetchTopicIndexByCodes(topicCodes)
      : new Map<string, any>();

    const sessions = docs.map(doc => {
      const data = doc.data();
      const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : (data.createdAt ? new Date(data.createdAt) : null);
      const startedAt = data.startedAt?.toDate ? data.startedAt.toDate() : (data.startedAt ? new Date(data.startedAt) : null);

      let durationSpent = 0;
      if (data.durationSpent && Number(data.durationSpent) > 0) {
        durationSpent = Math.round(Number(data.durationSpent));
      } else if (createdAt && startedAt) {
        durationSpent = Math.max(0, Math.floor((createdAt.getTime() - startedAt.getTime()) / 1000));
      }

      const { score: derivedScore, totalQuestions, scorePercent } = deriveScoreMetrics(data);
      const correctCount = data.correctCount !== undefined ? Number(data.correctCount) : Number(derivedScore || 0);
      const integrityScore = data.integrityScore !== undefined ? Number(data.integrityScore) : 100;
      const sincerityPacingScore = data.sincerityPacingScore !== undefined ? Number(data.sincerityPacingScore) : 100;
      const effectiveHonestyScore = data.effectiveHonestyScore !== undefined
        ? Number(data.effectiveHonestyScore)
        : Math.min(integrityScore, sincerityPacingScore);

      const topicCode = String(data.topicCode || '').trim();
      const meta = topicCode ? topicMetaMap.get(topicCode) : null;

      return {
        id: doc.id,
        type: data.type === 'practice_voided' ? 'practice_voided' : 'practice',
        topicCode,
        topicTitle: meta?.topicName || meta?.title || data.topicName || data.examTitle || topicCode || 'Practice Session',
        subjectName: meta?.subjectName || meta?.subject || data.subjectName || '',
        chapterName: meta?.chapterName || meta?.chapterTitle || data.chapterName || '',
        setNumber: Number(data.setNumber || data.practiceSetNumber || 0) || null,
        createdAt: createdAt && !isNaN(createdAt.getTime()) ? createdAt.toISOString() : null,
        startedAt: startedAt && !isNaN(startedAt.getTime()) ? startedAt.toISOString() : null,
        durationSpent,
        scorePercent: parseFloat(Number(scorePercent || 0).toFixed(1)),
        correctCount: Number(correctCount || 0),
        totalQuestions: Number(totalQuestions || 0),
        masteryBefore: data.masteryBefore !== undefined ? parseFloat(Number(data.masteryBefore).toFixed(1)) : null,
        masteryAfter: data.masteryAfter !== undefined ? parseFloat(Number(data.masteryAfter).toFixed(1)) : null,
        integrityScore: Math.round(integrityScore),
        sincerityPacingScore: Math.round(sincerityPacingScore),
        effectiveHonestyScore: Math.round(effectiveHonestyScore),
        voidReason: data.voidReason || null,
      };
    });

    // Newest first
    sessions.sort((a, b) => {
      const aMs = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bMs = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bMs - aMs;
    });

    return {
      success: true,
      studentCode,
      startDate: startDateStr,
      endDate: endDateStr,
      sessions
    };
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
    const parentEmailChunks = chunkArray(parentEmailList, 30);

    const studentEmailList = Array.from(new Set(students.map(s => (s.email || '').toLowerCase().trim()).filter(Boolean)));
    const studentEmailChunks = chunkArray(studentEmailList, 30);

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

    for (const oExamId of objExamIds) {
      const res = await ExamService.resetExamAttemptsAndRecordsForReassignment({
        examId: oExamId,
        type: 'objective',
        targetType: 'batch'
      });
      deletedReviewsCount += res.reviewsDeleted;
    }

    for (const sExamId of subjExamIds) {
      const res = await ExamService.resetExamAttemptsAndRecordsForReassignment({
        examId: sExamId,
        type: 'subjective',
        targetType: 'batch'
      });
      deletedSubjAttemptsCount += res.attemptsDeleted;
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
