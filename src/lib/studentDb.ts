import { getStudentMode } from '@/types/user.types';
import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { getCachedSyllabus, getCachedBatches, getFromCache, setInCache, invalidateCache } from '@/lib/firebase/cache';
import { getCachedSyllabusTopicsMap, fetchTopicIndexByCodes } from '@/lib/syllabusServerUtils';
import { getDateKeyIST } from '@/lib/dateUtils';
import {
  calculateUnifiedMetrics,
  extractConductedTopicCodes,
  getRequiredConfidence,
  classifyAssignedTopics,
  isExamConductedOrPast,
  EXAM_ATTEMPT_SSOT_FIELDS,
  PRACTICE_REVIEW_SSOT_FIELDS
} from '@/lib/dashboardMetrics';
import { getConductedTopicCodesForStudent, isTopicConductedForStudent as isTopicConductedForStudentServer } from '@/lib/conductedTopicsServerUtils';
import { deriveTopicCodeFromQuestionCode, getCanonicalSubjectName, parseTopicCode, normalizeTopicCode } from '@/lib/questionTypes';
import { calculateSrsSchedule, SrsSchedule } from '@/lib/srsRotation';
import { deduplicateAssignments, resolveIntegrityScore } from '@/lib/dashboardDbUtils';
import { getAssignmentsForBatches, isAssignmentApplicableToStudent } from '@/services/exam.service';
import { ReportCacheManager } from '@/lib/reportCache';
import { getOrBackfillStudentSummary, StudentSummaryDoc } from '@/lib/studentSummary';
import { getOrBackfillMasterySummarySnapshot } from '@/lib/studentMasterySummary';
import { getOrBackfillEvalSummarySnapshot } from '@/lib/studentEvalSummary';

export { getAssignmentsForBatches, isAssignmentApplicableToStudent };

/**
 * Checks if a user or student profile is a demo / placeholder account
 */
export function isDemoUser(user: any): boolean {
  if (!user) return false;
  if (user.isDemo === true || user.demo === true) return true;
  if (user.role === 'demo') return true;

  const name = String(user.name || user.studentName || '').trim().toLowerCase();
  const email = String(user.email || user.parentEmail || '').trim().toLowerCase();
  const studentCode = String(user.studentCode || '').trim().toUpperCase();

  // Known demo names & placeholder accounts
  if (
    name === 'student user' ||
    name === 'parent user' ||
    name === 'test parent' ||
    name === 'test student' ||
    name === 'demo student' ||
    name === 'demo user' ||
    name.includes('student user') ||
    name.includes('demo student') ||
    name.includes('demo user') ||
    name.includes('test student') ||
    name.includes('test parent')
  ) {
    return true;
  }

  // Known demo emails
  if (
    email === 's@c.com' ||
    email === 'p@c.com' ||
    email === 'parent@yashcom.test' ||
    email.includes('demo') ||
    email.endsWith('.test') ||
    email.endsWith('@yashcom.test')
  ) {
    return true;
  }

  // Known demo student code mapping
  if (studentCode === 'ST-2026-000001' || studentCode.includes('DEMO')) {
    return true;
  }

  return false;
}

export function resolveTopicNames(syllabusList: any, examData: any) {
  const targetTopicCodes = examData.topicCodes || [];
  const targetChapterNum = examData.chapterNumber || '';
  const topicNames: string[] = [];

  if (syllabusList && syllabusList.docs) {
    syllabusList.docs.forEach((doc: any) => {
      const sylData = doc.data();
      const matchesBoard = String(sylData.board || '').toLowerCase() === String(examData.board || '').toLowerCase() || doc.id.startsWith(String(examData.boardCode || '').toLowerCase());
      const matchesClass = String(sylData.class || '') === String(examData.class || '');
      const matchesSubject = String(sylData.subjectCode || '').toLowerCase() === String(examData.subjectCode || '').toLowerCase();
      
      if (matchesBoard && matchesClass && matchesSubject && sylData.chapters) {
        Object.values(sylData.chapters).forEach((ch: any) => {
          if (String(ch.number) === String(targetChapterNum) && ch.topics) {
            ch.topics.forEach((t: any) => {
              if (targetTopicCodes.some((tc: string) => tc === String(t.number) || tc === t.topicCode || tc.endsWith(`-${t.number}`))) {
                topicNames.push(t.name);
              }
            });
          }
        });
      }
    });

    if (topicNames.length === 0) {
      syllabusList.docs.forEach((doc: any) => {
        const sylData = doc.data();
        const matchesBoard = !examData.board || String(sylData.board || '').toLowerCase() === String(examData.board || '').toLowerCase() || doc.id.startsWith(String(examData.boardCode || '').toLowerCase());
        const matchesClass = !examData.class || String(sylData.class || '') === String(examData.class || '');
        const matchesSubject = String(sylData.subjectCode || '').toLowerCase() === String(examData.subjectCode || '').toLowerCase();
        if (matchesBoard && matchesClass && matchesSubject && sylData.chapters) {
          Object.values(sylData.chapters).forEach((ch: any) => {
            if (ch.topics) {
              ch.topics.forEach((t: any) => {
                if (targetTopicCodes.some((tc: string) => (t.topicCode && tc === t.topicCode) || tc === String(t.number) || tc.endsWith(`-${t.number}`))) {
                  topicNames.push(t.name);
                }
              });
            }
          });
        }
      });
    }
  }

  return topicNames.join(', ');
}

function resolveFullTopicCodesToNames(syllabusList: any, fullTopicCodes: string[]): string[] {
  if (!fullTopicCodes || !fullTopicCodes.length || !syllabusList || !syllabusList.docs) {
    return [];
  }
  const resolvedNames: string[] = [];
  syllabusList.docs.forEach((doc: any) => {
    const sylData = doc.data();
    if (sylData.chapters) {
      Object.values(sylData.chapters).forEach((ch: any) => {
        if (ch.topics) {
          ch.topics.forEach((t: any) => {
            if (t.topicCode && fullTopicCodes.includes(t.topicCode)) {
              resolvedNames.push(t.name);
            }
          });
        }
      });
    }
  });
  return resolvedNames;
}

export function cleanSubjectiveExamName(examData: any) {
  if (!examData) return '';
  const name = examData.name || '';
  if (!name.includes('—')) return name;

  const parts = name.split('—');
  const prefix = parts[0].trim(); // e.g. "Monday Home Practice"
  const suffix = parts[1].trim(); // e.g. "Gravitation, Periodic Classification of Elements, ..."

  if (suffix.includes(',') && examData.chapterName && examData.chapterNumber) {
    const allChapters = String(examData.chapterName).split(',').map((c: string) => c.trim());
    const chNums = String(examData.chapterNumber).split(',').map((c: string) => parseInt(c.trim())).filter(num => !isNaN(num));
    
    const activeChapters = chNums.map(num => allChapters[num - 1]).filter(Boolean);
    if (activeChapters.length > 0) {
      return `${prefix} — ${activeChapters.join(', ')}`;
    }
  }
  return name;
}


/**
 * SSOT helper to consistently resolve student batch IDs across all callers.
 */
export function deriveStudentBatchIds(userData: any): string[] {
  const batchIds: string[] = [...(userData?.batchIds || [])];
  if (userData?.batchId && !batchIds.includes(userData.batchId)) {
    batchIds.push(userData.batchId);
  }
  return batchIds;
}

/**
 * SSOT for querying active batch & student-specific objective and subjective assignments.
 */
export async function fetchStudentRawAssignments(studentCode: string, batchIds: string[], isLimited?: boolean) {
  const { objectiveDocs, subjectiveDocs } = await getAssignmentsForBatches(batchIds, {
    status: 'active',
    studentCode,
    isLimited: isLimited === true
  });

  return {
    batchAssignmentsSnapshot: { docs: objectiveDocs } as any,
    studentAssignmentsSnapshot: { docs: [] } as any,
    subAssignmentsSnapshot: { docs: subjectiveDocs } as any,
    subStudentAssignmentsSnapshot: { docs: [] } as any,
    objectiveDocs,
    subjectiveDocs
  };
}

export interface StudentCoreData {
  reviewsSnapshot: any;
  peerReviewsSnapshot: any;
  rawAssignments: {
    batchAssignmentsSnapshot: { docs: any[] };
    studentAssignmentsSnapshot: { docs: any[] };
    subAssignmentsSnapshot: { docs: any[] };
    subStudentAssignmentsSnapshot: { docs: any[] };
    objectiveDocs: any[];
    subjectiveDocs: any[];
  };
  masterySnapshot: any;
  attemptsSnapshot: any;
  examAttemptsSnapshot: any;
  evaluationsSnapshot: any;
  syllabusList: any;
  classroomExamsSnap: any;
  homePracticeSnap: any;
  parentReviewsSnapshot: any;
  integritySnapshot: any;
  studentSummary?: StudentSummaryDoc | null;
}

const inFlightCoreRequests = new Map<string, Promise<StudentCoreData>>();

async function fetchBatchSubjectiveExamsCached(
  type: 'classroom_test' | 'home_practice',
  batchIds: string[]
): Promise<any> {
  if (!batchIds || batchIds.length === 0) return { docs: [] };
  const sortedKey = [...batchIds].sort().join(',');
  const cacheKey = `batch_subj_exams_${type}_${sortedKey}`;
  const cached = getFromCache<any>(cacheKey);
  if (cached) return cached;

  const snap = await adminDb.collection('subjectiveExams')
    .where('type', '==', type)
    .where('batchId', 'in', batchIds)
    .get();
  setInCache(cacheKey, snap, 900 * 1000); // 15-minute batch-level TTL
  return snap;
}

/**
 * Rule C2: SSOT Shared Student Core Data Pipeline
 * Loads essential student data in parallel with bounds and caches in memory for 180s.
 * Deduplicates concurrent in-flight requests (e.g. dashboard + learning) to eliminate double reads.
 */
export async function loadStudentCoreData(
  studentCode: string,
  batchIds: string[],
  isLimited: boolean,
  bypassCache: boolean = false
): Promise<StudentCoreData> {
  const cacheKey = `student_core_${studentCode}_${isLimited ? 'lim' : 'full'}`;
  if (!bypassCache) {
    const cached = getFromCache<StudentCoreData>(cacheKey);
    if (cached) return cached;
    const inFlight = inFlightCoreRequests.get(cacheKey);
    if (inFlight) return inFlight;
  }

  const fetchPromise = (async () => {

  const [
    reviewsSnapshot,
    peerReviewsSnapshot,
    rawAssignments,
    masterySnapshot,
    attemptsSnapshot,
    examAttemptsSnapshot,
    evaluationsSnapshot,
    syllabusList,
    classroomExamsSnap,
    homePracticeSnap,
    parentReviewsSnapshot,
    integritySnapshot,
    studentSummary
  ] = isLimited
    ? await Promise.all([
        Promise.resolve({ docs: [] } as any),
        Promise.resolve({ docs: [] } as any),
        fetchStudentRawAssignments(studentCode, batchIds, true),
        Promise.resolve({ docs: [] } as any),
        Promise.resolve({ docs: [] } as any),
        adminDb.collection('examAttempts')
          .where('studentCode', '==', studentCode)
          .select(...EXAM_ATTEMPT_SSOT_FIELDS)
          .get(),
        Promise.resolve({ docs: [] } as any),
        Promise.resolve([] as any[]),
        Promise.resolve({ docs: [] } as any),
        Promise.resolve({ docs: [] } as any),
        Promise.resolve({ docs: [] } as any),
        Promise.resolve({ docs: [] } as any),
        Promise.resolve(null)
      ])
    : await Promise.all([
        adminDb.collection('reviews')
          .where('studentCode', '==', studentCode)
          .get(),
        adminDb.collection('peerAssignments')
          .where('reviewerStudentCode', '==', studentCode)
          .where('status', '==', 'pending')
          .get(),
        fetchStudentRawAssignments(studentCode, batchIds, false),
        getOrBackfillMasterySummarySnapshot(studentCode),
        adminDb.collection('subjectiveAttempts')
          .where('studentCode', '==', studentCode)
          .select('examId', 'status', 'submittedAt', 'completedAt', 'createdAt', 'totalMarks', 'finalScore', 'parentScore', 'peerScore', 'isFinalReviewed', 'examTitle', 'subject', 'title')
          .get(),
        adminDb.collection('examAttempts')
          .where('studentCode', '==', studentCode)
          .select(...EXAM_ATTEMPT_SSOT_FIELDS)
          .get(),
        getOrBackfillEvalSummarySnapshot(studentCode),
        getCachedSyllabus(),
        fetchBatchSubjectiveExamsCached('classroom_test', batchIds),
        fetchBatchSubjectiveExamsCached('home_practice', batchIds),
        adminDb.collection('parentReviews')
          .where('studentCode', '==', studentCode)
          .where('type', '==', 'practice')
          .orderBy('createdAt', 'desc')
          .limit(20)
          .select(...PRACTICE_REVIEW_SSOT_FIELDS)
          .get()
          .catch(() =>
            adminDb.collection('parentReviews')
              .where('studentCode', '==', studentCode)
              .where('type', '==', 'practice')
              .select(...PRACTICE_REVIEW_SSOT_FIELDS)
              .get()
          ),
        adminDb.collection('integrityScores')
          .where('studentCode', '==', studentCode)
          .orderBy('year', 'desc')
          .orderBy('week', 'desc')
          .limit(3)
          .get()
          .catch(() =>
            adminDb.collection('integrityScores')
              .where('studentCode', '==', studentCode)
              .get()
          ),
        getOrBackfillStudentSummary(studentCode)
      ]);

  const coreData: StudentCoreData = {
    reviewsSnapshot,
    peerReviewsSnapshot,
    rawAssignments,
    masterySnapshot,
    attemptsSnapshot,
    examAttemptsSnapshot,
    evaluationsSnapshot,
    syllabusList,
    classroomExamsSnap,
    homePracticeSnap,
    parentReviewsSnapshot,
    integritySnapshot,
    studentSummary
  };

    setInCache(cacheKey, coreData, 900 * 1000); // 15 min TTL (patched/invalidated on submit)
    return coreData;
  })();

  if (!bypassCache) {
    inFlightCoreRequests.set(cacheKey, fetchPromise);
    fetchPromise.finally(() => {
      if (inFlightCoreRequests.get(cacheKey) === fetchPromise) {
        inFlightCoreRequests.delete(cacheKey);
      }
    });
  }
  return fetchPromise;
}

/**
 * Invalidates only the derived dashboard/learning JSON caches for a student,
 * preserving the heavy student_core_* Firestore snapshot cache when patched in-place.
 */
export function invalidateStudentComputedCaches(studentCode: string) {
  invalidateCache(`student_dashboard_${studentCode}`);
  invalidateCache(`student_dashboard_fn_`);
  invalidateCache(`student_learning_${studentCode}`);
  invalidateCache(`learning_data_${studentCode}`);
  invalidateCache(`parent_dashboard_`);
  invalidateCache(`parent_learning_${studentCode}`);
  if (studentCode) {
    void Promise.all([
      ReportCacheManager.invalidateReport(`student_dash_${studentCode}_7`),
      ReportCacheManager.invalidateReport(`student_dash_${studentCode}_30`),
      ReportCacheManager.invalidateReport(`student_learn_${studentCode}`)
    ]).catch(() => null);
  }
}

/**
 * Incrementally updates cached StudentCoreData after a practice or objective exam submission
 * so the subsequent dashboard/learning reload does not re-read 350-400 unchanged Firestore docs.
 */
export async function refreshStudentCorePartial(
  studentCode: string,
  opts:
    | { scope: 'practice'; topicCode: string; logId?: string; practiceReviewData?: any }
    | { scope: 'exam' }
) {
  const fullKey = `student_core_${studentCode}_full`;
  const cached = getFromCache<StudentCoreData>(fullKey);
  if (!cached) {
    invalidateCache(studentCode);
    invalidateStudentComputedCaches(studentCode);
    return;
  }

  try {
    if (opts.scope === 'practice') {
      const masteryDocId = `${studentCode}_${opts.topicCode}`;
      const mSnap = await adminDb.collection('studentTopicMastery').doc(masteryDocId).get();
      if (mSnap.exists) {
        const existingDocs = cached.masterySnapshot?.docs || [];
        const filtered = existingDocs.filter((d: any) => d.id !== masteryDocId);
        cached.masterySnapshot = { docs: [mSnap, ...filtered] };
      }
      if (opts.practiceReviewData && opts.logId) {
        const prDocs = cached.parentReviewsSnapshot?.docs || [];
        const syntheticDoc = {
          id: opts.logId,
          data: () => opts.practiceReviewData,
        };
        cached.parentReviewsSnapshot = {
          docs: [syntheticDoc, ...prDocs.filter((d: any) => d.id !== opts.logId)],
        };
      }
      setInCache(fullKey, cached, 900 * 1000);
      invalidateStudentComputedCaches(studentCode);
      return;
    }

    // scope === 'exam': refresh only reviews, examAttempts, and studentTopicMastery
    const [reviewsSnapshot, examAttemptsSnapshot, masterySnapshot] = await Promise.all([
      adminDb.collection('reviews')
        .where('studentCode', '==', studentCode)
        .get(),
      adminDb.collection('examAttempts')
        .where('studentCode', '==', studentCode)
        .select(...EXAM_ATTEMPT_SSOT_FIELDS)
        .get(),
      getOrBackfillMasterySummarySnapshot(studentCode),
    ]);
    cached.reviewsSnapshot = reviewsSnapshot;
    cached.examAttemptsSnapshot = examAttemptsSnapshot;
    cached.masterySnapshot = masterySnapshot;
    setInCache(fullKey, cached, 900 * 1000);
    invalidateStudentComputedCaches(studentCode);
  } catch (err) {
    console.warn('[studentDb] Partial core refresh failed, falling back to full invalidation:', err);
    invalidateCache(studentCode);
  }
}

export async function getDashboardData(uid: string, userData: any, rangeDays: number = 7, bypassCache: boolean = false) {
  try {
    let studentCode = userData.studentCode || '';
    const cacheKey = `student_dashboard_fn_${uid}_${studentCode || 'unknown'}_${rangeDays}`;
    const dashKey = studentCode ? `student_dash_${studentCode}_${rangeDays}` : '';
    if (!bypassCache) {
      const cached = getFromCache<any>(cacheKey);
      if (cached) return cached;
      if (dashKey) {
        const persisted = await ReportCacheManager.getReport<any>(dashKey);
        if (persisted) {
          setInCache(cacheKey, persisted, 45000);
          return persisted;
        }
      }
    }

    const batchIds = deriveStudentBatchIds(userData);

    if (!studentCode) {
      // Auto-generate a fallback studentCode for testing/legacy users on the fly
      const year = new Date().getFullYear();
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      studentCode = `ST-${year}-TEMP-${randomSuffix}`;
      await adminDb.collection('users').doc(uid).update({ studentCode });
      console.log(`Auto-generated studentCode ${studentCode} for user ${uid}`);
    }

    // Limit subjectiveExams queries to the specified date range (default 7 days / 1 week)
    const timeLimitMs = rangeDays * 24 * 60 * 60 * 1000;
    const thresholdDate = new Date(Date.now() - timeLimitMs);
    const thresholdDateStr = getDateKeyIST(thresholdDate); // "YYYY-MM-DD" in IST

    // Student Mode (Mode 1: Regular, Mode 2: Autonomous, Mode 3: Limited)
    const studentMode = getStudentMode(userData);
    const isLimited = studentMode === 'limited';

    // Rule C2: SSOT Shared Core Data Pipeline with 60s in-memory caching
    const coreData = await loadStudentCoreData(studentCode, batchIds, isLimited, bypassCache);
    const {
      reviewsSnapshot,
      peerReviewsSnapshot,
      rawAssignments,
      masterySnapshot,
      attemptsSnapshot,
      examAttemptsSnapshot,
      evaluationsSnapshot,
      syllabusList,
      classroomExamsSnap,
      homePracticeSnap,
      parentReviewsSnapshot,
      integritySnapshot,
      studentSummary
    } = coreData;

    const {
      batchAssignmentsSnapshot,
      studentAssignmentsSnapshot,
      subAssignmentsSnapshot,
      subStudentAssignmentsSnapshot
    } = rawAssignments;

    // 3. Calculate absent exams and deduplicate assignments
    let absentExamsCount = 0;
    const now = new Date();
    const todayDateStr = getDateKeyIST(new Date());
    const getSortMs = (item: any): number => {
      const raw = item?.completedAt || item?.submittedAt || item?.createdAt;
      if (!raw) return 0;
      const d = typeof raw.toDate === 'function' ? raw.toDate() : new Date(raw);
      return isNaN(d.getTime()) ? 0 : d.getTime();
    };
    const reviews = (reviewsSnapshot.docs as any[])
      .map((doc: any) => ({ id: doc.id, ...(doc.data() as any) }))
      .sort((a, b) => getSortMs(b) - getSortMs(a));
    
    // Deduplicate assignments by examId to prevent double-counting of multiple assignments (e.g. batch + student-specific)
    const allAssignmentsList = [
      ...batchAssignmentsSnapshot.docs,
      ...studentAssignmentsSnapshot.docs,
      ...subAssignmentsSnapshot.docs,
      ...subStudentAssignmentsSnapshot.docs
    ];
    const uniqueAssignments = deduplicateAssignments(allAssignmentsList);

    const absentExamsList: any[] = [];

    // 1. Calculate absences from formal assignments (Type A)
    uniqueAssignments.forEach(ass => {
      if (now > ass.endAt) {
        const attemptedInObj = reviews.some((r: any) => r.examId === ass.examId);
        const attemptedInSub = attemptsSnapshot.docs.some((a: any) => a.data().examId === ass.examId);
        const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
          const e = d.data();
          return e.examId === ass.examId || 
                 (e.legacyId && e.legacyId.startsWith(ass.examId)) || 
                 (e.attemptId && e.attemptId.startsWith(ass.examId));
        });
        if (!attemptedInObj && !attemptedInSub && !attemptedInEval) {
          absentExamsCount++;
          const aData = typeof ass.data === 'function' ? ass.data() : ass;
          absentExamsList.push({
            examId: ass.examId,
            name: ass.examName || ass.name || aData.title || aData.name || ass.examId,
            subject: ass.subject || aData.subject || 'General',
            chapter: ass.chapter || aData.chapter || '',
            endAt: ass.endAt,
            topicCode: ass.topicCode || aData.topicCode || '',
            topicCodes: ass.topicCodes || aData.topicCodes || []
          });
        }
      }
    });

    // 2. Calculate absences from 1-Click Weekly Suite subjectiveExams (Type B)
    
    // Classroom Tests
    classroomExamsSnap.docs.forEach((doc: any) => {
      const examData = doc.data();
      const matchBatch = !examData.batchId || batchIds.includes(examData.batchId);
      if (matchBatch) {
        const scheduledDateStr = examData.scheduledDate || todayDateStr;
        const isPast = scheduledDateStr < todayDateStr;
        if (isPast) {
          const attempted = attemptsSnapshot.docs.some((a: any) => a.data().examId === doc.id);
          const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
            const e = d.data();
            return e.examId === doc.id || 
                   (e.legacyId && e.legacyId.startsWith(doc.id)) || 
                   (e.attemptId && e.attemptId.startsWith(doc.id));
          });
          if (!attempted && !attemptedInEval) {
            absentExamsCount++;
            absentExamsList.push({
              examId: doc.id,
              name: cleanSubjectiveExamName(examData) || resolveTopicNames(syllabusList, examData) || examData.name || 'Classroom Test',
              subject: examData.subjects?.[0] || examData.subject || 'General',
              chapter: examData.chapter || examData.chapterName || '',
              endAt: scheduledDateStr
            });
          }
        }
      }
    });

    // Home Practices
    homePracticeSnap.docs.forEach((doc: any) => {
      const examData = doc.data();
      const matchBatch = !examData.batchId || batchIds.includes(examData.batchId);
      if (matchBatch) {
        const untilDate = examData.availableUntil?.toDate 
          ? examData.availableUntil.toDate() 
          : examData.availableUntil 
            ? new Date(examData.availableUntil) 
            : (examData.scheduledDate ? new Date(`${examData.scheduledDate}T23:59:59+05:30`) : null);
        const isPast = untilDate ? (now > untilDate) : isExamConductedOrPast({ ...examData, id: doc.id }, now, todayDateStr);
        if (isPast) {
          const attempted = attemptsSnapshot.docs.some((a: any) => a.data().examId === doc.id);
          const attemptedInEval = evaluationsSnapshot.docs.some((d: any) => {
            const e = d.data();
            return e.examId === doc.id || 
                   (e.legacyId && e.legacyId.startsWith(doc.id)) || 
                   (e.attemptId && e.attemptId.startsWith(doc.id));
          });
          if (!attempted && !attemptedInEval) {
            absentExamsCount++;
            absentExamsList.push({
              examId: doc.id,
              name: cleanSubjectiveExamName(examData) || resolveTopicNames(syllabusList, examData) || examData.name || 'Home Practice',
              subject: examData.subjects?.[0] || examData.subject || 'General',
              chapter: examData.chapter || examData.chapterName || '',
              endAt: untilDate
            });
          }
        }
      }
    });

    // 4. Process Objective Exams (Combine batch-wide & student-specific assignments)
    const rawObjAssignments = [...batchAssignmentsSnapshot.docs, ...studentAssignmentsSnapshot.docs];
    const objAssignmentsMap = new Map();
    rawObjAssignments.forEach(doc => {
      objAssignmentsMap.set(doc.id, { id: doc.id, ...doc.data() });
    });

    const activeObjAssignments = [];
    const scheduledObjAssignments = [];

    for (const assignment of objAssignmentsMap.values()) {
      if (assignment.examType === 'subjective') continue;

      const startAt = assignment.startAt?.toDate ? assignment.startAt.toDate() : new Date(assignment.startAt);
      const endAt = assignment.endAt?.toDate ? assignment.endAt.toDate() : new Date(assignment.endAt);

      if (now > endAt) continue; // Expired
      if (now >= startAt) {
        activeObjAssignments.push(assignment);
      } else {
        scheduledObjAssignments.push({ ...assignment, _startAt: startAt });
      }
    }

    // Batch resolve all unique objective exam details for active/scheduled/completed assignments
    const neededObjectiveIds = Array.from(new Set([
      ...reviews.slice(0, 15).map((r: any) => r.examId || r.id).filter(Boolean),
      ...activeObjAssignments.map(a => a.examId),
      ...scheduledObjAssignments.map(a => a.examId),
      ...Array.from(uniqueAssignments.values()).filter((a: any) => a.examType !== 'subjective').map((a: any) => a.examId)
    ].filter(Boolean)));

    const objExamsMap = new Map();
    if (neededObjectiveIds.length > 0) {
      const objRefs = neededObjectiveIds.map(id => adminDb.collection('exams').doc(id));
      const objDocs = await adminDb.getAll(...objRefs).catch(() => []);
      objDocs.forEach(doc => {
        if (doc && doc.exists) {
          objExamsMap.set(doc.id, doc.data());
        }
      });
    }

    // Fetch subjective evaluations for this student
    const subjectiveEvaluationsList = evaluationsSnapshot.docs
      .map((doc: any) => doc.data())
      .sort((a: any, b: any) => getSortMs(b) - getSortMs(a));
    const objectiveReviewsList = reviews.filter((r: any) => r.examType !== 'entrance');
    const topicMasteriesList = masterySnapshot.docs.map((doc: any) => doc.data());
    const practiceReviewsList = parentReviewsSnapshot.docs.map((doc: any) => doc.data());

    // Resolve student integrity score
    const { integrityScore } = resolveIntegrityScore(integritySnapshot);

    // Collect absent exam topic codes to accurately flag missed exams in mastery
    const absentTopicCodes = new Set<string>();
    absentExamsList.forEach((e: any) => {
      if (e.topicCode) absentTopicCodes.add(e.topicCode);
      if (Array.isArray(e.topicCodes)) e.topicCodes.forEach((tc: string) => absentTopicCodes.add(tc));
    });

    // Enrolled classes for syllabus mapping
    const studentClassCode = `${userData.boardCode || 'MH'}-${userData.classNum || userData.class || '10'}`;
    const enrolledClasses = new Set<string>([studentClassCode]);
    const rawClass = userData.class || userData.className || userData.classNum || '';
    if (rawClass) {
      const m = String(rawClass).match(/\d+/);
      if (m) enrolledClasses.add(m[0]);
      else enrolledClasses.add(String(rawClass));
    }
    if (batchIds.length > 0) {
      const batchesSnap = await getCachedBatches();
      batchesSnap.docs.forEach((d: any) => {
        const bData = typeof d.data === 'function' ? d.data() : d;
        if (batchIds.includes(d.id)) {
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

    // Calculate total unique topics on which tests/exams have been conducted/assigned via SSOT
    const conductedTopicCodes = await getConductedTopicCodesForStudent({
      studentCode,
      batchIds,
      studentClass: String(userData.class || userData.className || '')
    });

    const totalCoveredTopicsCount = conductedTopicCodes.size > 0 
      ? conductedTopicCodes.size 
      : (topicMasteriesList.length > 0 ? topicMasteriesList.length : 1);

    const unifiedMetrics = calculateUnifiedMetrics({
      objectiveReviews: objectiveReviewsList,
      subjectiveEvaluations: subjectiveEvaluationsList,
      topicMasteries: topicMasteriesList,
      practiceReviews: practiceReviewsList,
      integrityScore,
      totalCoveredTopics: totalCoveredTopicsCount,
      assignedTopicCodes: conductedTopicCodes,
      srsEnabled: Boolean(userData.srsEnabled),
      syllabusTopicsMap,
      absentTopicCodes,
      studentSummary
    });

    const profile = {
      overallMastery: isLimited ? 0 : unifiedMetrics.overallMastery,
      lqScore: isLimited ? 0 : unifiedMetrics.lqScore,
      averageRetention: isLimited ? 0 : unifiedMetrics.averageRetention,
      masteredTopics: isLimited ? 0 : unifiedMetrics.masteredTopicsCount,
      practiceReadyTopics: isLimited ? 0 : unifiedMetrics.practiceReadyTopicsCount,
      needsAttentionTopics: isLimited ? 0 : unifiedMetrics.needsAttentionTopicsCount,
      srsDueTopicsCount: isLimited ? 0 : unifiedMetrics.srsDueTopicsCount,
      srsOverdueTopicsCount: isLimited ? 0 : unifiedMetrics.srsOverdueTopicsCount,
      absentExamsCount: isLimited ? 0 : absentExamsCount,
      practicesCompletedCount: isLimited ? 0 : unifiedMetrics.practicesCompletedCount,
      totalTopicsCount: isLimited ? 0 : unifiedMetrics.totalTopicsCount,
      effortsPercent: isLimited ? 0 : unifiedMetrics.effortsPercent,
      practiceEffort: isLimited ? null : unifiedMetrics.practiceEffort,
      totalQuestionsPracticed: isLimited ? 0 : unifiedMetrics.totalQuestionsPracticed,
      practiceAvgScore: isLimited ? 0 : unifiedMetrics.practiceAvg,
      integrityScore: unifiedMetrics.integrityScore,
      name: userData.name || 'Student',
      studentCode,
      autonomous: isLimited ? true : (userData.autonomous || false),
      studentMode: isLimited ? 'limited' : studentMode,
      batchId: userData.batchId || null,
      batchIds: userData.batchIds || []
    };

    // 5. Compile reviews and results summary (excluding entrance exams & practice sessions)
    const completedObjective = objectiveReviewsList.filter((r: any) => 
      (r.percentage != null || r.score != null) && 
      r.examType !== 'entrance' && 
      !r.isPractice && 
      r.status !== 'practice'
    );
    const objPercentages = completedObjective.map((r: any) => {
      if (r.percentage != null && !isNaN(Number(r.percentage))) return Number(r.percentage);
      const denom = Number(r.totalMarks ?? r.maxMarks ?? 0);
      return denom > 0 && r.score != null ? (Number(r.score) / denom) * 100 : 0;
    });
    const evalPercentages = subjectiveEvaluationsList
      .filter((e: any) => e.examType !== 'entrance' && !e.isPractice && e.status !== 'practice')
      .map((e: any) => {
        if (e.percentage != null && !isNaN(Number(e.percentage))) return Number(e.percentage);
        const awarded = e.totalMarksAwarded ?? e.score ?? e.marksAwarded;
        const maxM = Number(e.totalMaxMarks ?? e.maxMarks ?? e.totalMarks ?? 0);
        return awarded != null && maxM > 0 ? (Number(awarded) / maxM) * 100 : 0;
      });
    const allPercentages = [...objPercentages, ...evalPercentages];
    
    const evalMap = new Set(
      evaluationsSnapshot.docs.map((doc: any) => {
        const d = doc.data();
        return d.attemptId || d.legacyId;
      }).filter(Boolean)
    );

    const resultsSummary = isLimited ? {
      examCount: 0,
      averageScore: 0,
      bestScore: 0,
      objectiveAvg: 0,
      subjectiveAvg: 0,
      practiceAvg: 0,
      pendingReviewCount: 0
    } : {
      examCount: unifiedMetrics.examCount,
      averageScore: unifiedMetrics.averageMarks, // Unified composite exam average
      bestScore: allPercentages.length ? Math.round(Math.max(...allPercentages)) : 0,
      objectiveAvg: unifiedMetrics.objectiveAvg,
      subjectiveAvg: unifiedMetrics.subjectiveAvg,
      practiceAvg: unifiedMetrics.practiceAvg,
      pendingReviewCount: reviews.filter((r: any) => {
        const isApproved = r.status === 'approved' || evalMap.has(r.id);
        return !isApproved && r.status === 'pending';
      }).length
    };

    // 6. Compile peer reviews
    const peerReviewsCount = peerReviewsSnapshot.docs.length;
    const firstPeerReviewExamId = peerReviewsCount > 0 ? (peerReviewsSnapshot.docs[0].data()?.examId || null) : null;

    // 7. Resolve details of active objective exams (if not already completed)
    const pendingObjectiveExams = [];
    const scheduledObjectiveExams = [];
    const pendingEntranceExams = [];
    const scheduledEntranceExams = [];

    for (const assignment of activeObjAssignments) {
      if (assignment.examType === 'entrance') continue;
      const examId = assignment.examId;
      // Check if student already has a review document for this exam
      const alreadyReviewed = reviews.some((r: any) => r.examId === examId);
      if (!alreadyReviewed) {
        const examData = objExamsMap.get(examId);
        if (examData && examData.status === 'active') {
          const sAt = assignment.startAt?.toDate ? assignment.startAt.toDate() : (assignment.startAt ? new Date(assignment.startAt) : null);
          const eAt = assignment.endAt?.toDate ? assignment.endAt.toDate() : (assignment.endAt ? new Date(assignment.endAt) : null);
          pendingObjectiveExams.push({
            id: examId,
            name: resolveTopicNames(syllabusList, examData) || examData.name || 'Objective Exam',
            subject: examData.subjects?.[0] || examData.subject || 'General',
            questionsCount: examData.questionCount || examData.questions?.length || 0,
            duration: assignment.examDuration || examData.duration || 30,
            totalMarks: examData.totalMarks || 0,
            chapterNumber: examData.chapterNumber,
            chapter: examData.chapter,
            topicCode: examData.topicCode || '',
            startAt: sAt ? sAt.toISOString() : null,
            endAt: eAt ? eAt.toISOString() : null,
            openMode: assignment.openMode || null,
            lateEntryRestriction: assignment.openMode === 'scheduled' && assignment.lateEntryRestriction === true
          });
        }
      }
    }

    for (const assignment of scheduledObjAssignments) {
      if (assignment.examType === 'entrance') continue;
      const examData = objExamsMap.get(assignment.examId);
      if (examData) {
        const sAt = assignment._startAt || (assignment.startAt?.toDate ? assignment.startAt.toDate() : (assignment.startAt ? new Date(assignment.startAt) : null));
        const eAt = assignment.endAt?.toDate ? assignment.endAt.toDate() : (assignment.endAt ? new Date(assignment.endAt) : null);
        scheduledObjectiveExams.push({
          id: assignment.examId,
          name: resolveTopicNames(syllabusList, examData) || examData.name || 'Objective Exam',
          subject: examData.subjects?.[0] || examData.subject || 'General',
          questionsCount: examData.questionCount || examData.questions?.length || 0,
          duration: assignment.examDuration || examData.duration || 30,
          totalMarks: examData.totalMarks || 0,
          chapterNumber: examData.chapterNumber,
          chapter: examData.chapter,
          topicCode: examData.topicCode || '',
          startAt: sAt ? (sAt.toISOString ? sAt.toISOString() : new Date(sAt).toISOString()) : null,
          endAt: eAt ? eAt.toISOString() : null,
          openMode: assignment.openMode || null,
          lateEntryRestriction: assignment.openMode === 'scheduled' && assignment.lateEntryRestriction === true
        });
      }
    }

    for (const assignment of activeObjAssignments) {
      if (assignment.examType !== 'entrance') continue;
      const examId = assignment.examId;
      const alreadyReviewed = reviews.some((r: any) => r.examId === examId);
      if (!alreadyReviewed) {
        const examData = objExamsMap.get(examId);
        if (examData && examData.status === 'active') {
          pendingEntranceExams.push({
            id: examId,
            name: resolveTopicNames(syllabusList, examData) || examData.name || 'Mock Exam',
            subject: examData.subjects?.[0] || examData.subject || 'General',
            questionsCount: examData.questionCount || examData.questions?.length || 0,
            duration: assignment.examDuration || examData.duration || 180,
            totalMarks: examData.totalMarks || 0,
            chapterNumber: examData.chapterNumber,
            chapter: examData.chapter,
            topicCode: examData.topicCode || '',
            examType: 'entrance'
          });
        }
      }
    }

    for (const assignment of scheduledObjAssignments) {
      if (assignment.examType !== 'entrance') continue;
      const examData = objExamsMap.get(assignment.examId);
      if (examData) {
        scheduledEntranceExams.push({
          id: assignment.examId,
          name: resolveTopicNames(syllabusList, examData) || examData.name || 'Mock Exam',
          subject: examData.subjects?.[0] || examData.subject || 'General',
          questionsCount: examData.questionCount || examData.questions?.length || 0,
          duration: assignment.examDuration || examData.duration || 180,
          totalMarks: examData.totalMarks || 0,
          chapterNumber: examData.chapterNumber,
          chapter: examData.chapter,
          topicCode: examData.topicCode || '',
          startAt: assignment._startAt,
          examType: 'entrance'
        });
      }
    }

    // 7. Process Subjective Exams
    const rawSubAssignments = [...subAssignmentsSnapshot.docs, ...subStudentAssignmentsSnapshot.docs];
    const subAssignmentsMap = new Map();
    rawSubAssignments.forEach(doc => {
      subAssignmentsMap.set(doc.id, { id: doc.id, ...doc.data() });
    });

    const activeSubAssignments = [];
    const scheduledSubAssignments = [];

    for (const assignment of subAssignmentsMap.values()) {
      const startAt = assignment.startAt?.toDate ? assignment.startAt.toDate() : new Date(assignment.startAt);
      const endAt = assignment.endAt?.toDate ? assignment.endAt.toDate() : new Date(assignment.endAt);

      if (now > endAt) continue; // Expired
      if (now >= startAt) {
        activeSubAssignments.push(assignment);
      } else {
        scheduledSubAssignments.push({ ...assignment, _startAt: startAt });
      }
    }

    const attempts = attemptsSnapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));

    // Batch resolve all unique subjective exam details
    const uniqueSubjectiveIds = Array.from(new Set([
      ...activeSubAssignments.map(a => a.examId),
      ...scheduledSubAssignments.map(a => a.examId)
    ]));

    const subExamsMap = new Map();
    if (uniqueSubjectiveIds.length > 0) {
      const subRefs = uniqueSubjectiveIds.map(id => adminDb.collection('subjectiveExams').doc(id));
      const subDocs = await adminDb.getAll(...subRefs);
      subDocs.forEach(doc => {
        if (doc.exists) {
          subExamsMap.set(doc.id, doc.data());
        }
      });
    }

    const pendingSubjectiveExams: any[] = [];
    const scheduledSubjectiveExams: any[] = [];

    for (const assignment of activeSubAssignments) {
      const examId = assignment.examId;
      const attempt = attempts.find((a: any) => a.examId === examId);
      
      let isCompleted = false;
      if (attempt) {
        const attemptStatus = (attempt as any).status;
        isCompleted = attemptStatus === 'completed' ||
                      attemptStatus === 'peer_reviewed' ||
                      attemptStatus === 'parent_reviewed';
      }

      if (!isCompleted) {
        const examData = subExamsMap.get(examId);
        if (examData && examData.status === 'active') {
          pendingSubjectiveExams.push({
            id: examId,
            name: cleanSubjectiveExamName(examData) || resolveTopicNames(syllabusList, examData) || examData.name || 'Subjective Exam',
            subject: examData.subjects?.[0] || 'General',
            questionsCount: examData.questionCount || examData.questionIds?.length || 0,
            totalTime: Number(examData.totalTime) || (Number(examData.totalMarks) * 2) || 60,
            totalMarks: examData.totalMarks || 0,
            mode: examData.mode || assignment.examMode || 'home',
            chapterNumber: examData.chapterNumber,
            chapter: examData.chapter,
            topicCode: examData.topicCode || ''
          });
        }
      }
    }

    for (const assignment of scheduledSubAssignments) {
      const examData = subExamsMap.get(assignment.examId);
      if (examData) {
        scheduledSubjectiveExams.push({
          id: assignment.examId,
          name: cleanSubjectiveExamName(examData) || resolveTopicNames(syllabusList, examData) || examData.name || 'Subjective Exam',
          subject: examData.subjects?.[0] || 'General',
          questionsCount: examData.questionCount || examData.questionIds?.length || 0,
          totalTime: Number(examData.totalTime) || (Number(examData.totalMarks) * 2) || 60,
          totalMarks: examData.totalMarks || 0,
          mode: examData.mode || assignment.examMode || 'home',
          chapterNumber: examData.chapterNumber,
          chapter: examData.chapter,
          topicCode: examData.topicCode || '',
          startAt: assignment._startAt
        });
      }
    }

    // 7.5 Process 1-Click Weekly Suite Classroom Tests directly from subjectiveExams (avoiding assignment dependencies)

    classroomExamsSnap.docs.forEach((doc: any) => {
      const examData = doc.data();
      const matchBatch = examData.batchId 
        ? batchIds.includes(examData.batchId) 
        : (examData.class && String(examData.class) === String(userData.class));
      if (matchBatch) {
        const alreadyAttempted = attempts.some((a: any) => {
          return a.examId === doc.id && (
            a.status === 'completed' ||
            a.status === 'peer_reviewed' ||
            a.status === 'parent_reviewed'
          );
        });

        if (!alreadyAttempted) {
          const scheduledDateStr = examData.scheduledDate || todayDateStr;
          
          // Calculate day difference to only show exam on the day or one day before
          const todayDate = new Date(todayDateStr + 'T00:00:00Z');
          const scheduledDate = new Date(scheduledDateStr + 'T00:00:00Z');
          const diffTime = scheduledDate.getTime() - todayDate.getTime();
          const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

          // diffDays <= 0 covers today and any past uncompleted tests
          // diffDays === 1 covers one day before (Friday for Saturday test)
          const shouldShow = diffDays <= 1;

          if (shouldShow) {
            const isAlreadyAdded = pendingSubjectiveExams.some(e => e.id === doc.id) || 
                                   scheduledSubjectiveExams.some(e => e.id === doc.id);
            
            if (!isAlreadyAdded) {
              const isPending = diffDays <= 0;
              const examItem = {
                id: doc.id,
                name: cleanSubjectiveExamName(examData) || resolveTopicNames(syllabusList, examData) || examData.name || 'Classroom Test',
                subject: examData.subjects?.[0] || examData.subject || 'General',
                questionsCount: examData.questionCount || examData.questionIds?.length || 0,
                totalTime: Number(examData.totalTime) || (Number(examData.totalMarks) * 2) || 60,
                totalMarks: examData.totalMarks || 0,
                mode: examData.mode || 'classroom',
                chapterNumber: examData.chapterNumber,
                chapter: examData.chapter || examData.chapterName,
                topicCode: examData.topicCode || '',
                scheduledDate: scheduledDateStr,
                startAt: examData.startAt?.toDate ? examData.startAt.toDate() : (examData.startAt || new Date(`${scheduledDateStr}T00:00:00.000Z`))
              };

              if (isPending) {
                pendingSubjectiveExams.push(examItem);
              } else {
                scheduledSubjectiveExams.push(examItem);
              }
            }
          }
        }
      }
    });



    // Fetch Daily Home Practice sheets scheduled for today (active between 7:00 AM and 11:00 PM)
    const todayIST = getDateKeyIST(new Date()); // YYYY-MM-DD
    const tomorrowIST = getDateKeyIST(new Date(Date.now() + 24 * 60 * 60 * 1000)); // YYYY-MM-DD
    const dailyHomePractices: any[] = [];
    const studyChips: any[] = [];

    homePracticeSnap.docs.forEach((doc: any) => {
      const data = doc.data();
      const matchBatch = !data.batchId || batchIds.includes(data.batchId);
      if (matchBatch) {
        const isMathHP = /math|algebra|geometry|ganit/i.test(data.subject || data.subjects?.[0] || '');
        let defaultFrom = `${data.scheduledDate}T15:00:00.000Z`; // 8:30 PM IST
        let defaultUntil = `${data.scheduledDate}T17:00:00.000Z`; // 10:30 PM IST
        if (isMathHP) {
          const prevDate = getDateKeyIST(new Date(new Date(data.scheduledDate).getTime() - 24 * 60 * 60 * 1000));
          defaultFrom = `${prevDate}T23:30:00.000Z`; // 5:00 AM IST next day
          defaultUntil = `${data.scheduledDate}T01:30:00.000Z`; // 7:00 AM IST
        }
        const fromDate = data.availableFrom ? new Date(data.availableFrom) : new Date(defaultFrom);
        const untilDate = data.availableUntil ? new Date(data.availableUntil) : new Date(defaultUntil);
        const hasStarted = now >= fromDate;
        const isActiveTime = now >= fromDate && now <= untilDate;

        const alreadyAttempted = attempts.some((a: any) => {
          return a.examId === doc.id && (
            a.status === 'completed' ||
            a.status === 'peer_review_pending' ||
            a.status === 'peer_reviewed' ||
            a.status === 'parent_reviewed' ||
            a.status === 'approved'
          );
        });

        // 1. If it's active and not attempted, add to pendingSubjectiveExams
        if (isActiveTime && !alreadyAttempted) {
          const isAlreadyAdded = pendingSubjectiveExams.some(e => e.id === doc.id);
          if (!isAlreadyAdded) {
            pendingSubjectiveExams.push({
              id: doc.id,
              name: cleanSubjectiveExamName(data) || resolveTopicNames(syllabusList, data) || data.name || 'Home Practice',
              subject: data.subjects?.[0] || data.subject || 'General',
              questionsCount: data.questionCount || data.questionIds?.length || 0,
              totalTime: Number(data.totalTime) || (Number(data.totalMarks) * 2) || 60,
              totalMarks: data.totalMarks || 0,
              mode: 'home',
              chapterNumber: data.chapterNumber,
              chapter: data.chapter || data.chapterName,
              topicCode: data.topicCode || '',
              scheduledDate: data.scheduledDate
            });
          }
        }

        // Today's learning sheet (Study Chip)
        const isMathSubject = /math|algebra|geometry|ganit/i.test(data.subject || '');
        const isAvailableStudy = data.scheduledDate === todayIST || (isMathSubject && data.scheduledDate === tomorrowIST);
        if (isAvailableStudy) {
          const resolvedTopicNames = resolveFullTopicCodesToNames(syllabusList, data.topics || []);
          studyChips.push({
            id: doc.id,
            examId: data.examId,
            name: data.name,
            subject: data.subject,
            chapterNumber: data.chapterNumber,
            chapterName: data.chapterName,
            topics: resolvedTopicNames.length > 0 ? resolvedTopicNames : (data.topics || []),
            dayName: data.dayName || '',
            scheduledDate: data.scheduledDate,
            totalQuestions: data.learningQuestions ? data.learningQuestions.length : (data.totalQuestions || 0),
            questions: data.learningQuestions || data.questions || [],
            isTomorrow: data.scheduledDate === tomorrowIST
          });
        }

        // Show daily home practice on its scheduled day (active status is time-dependent: 8:30 PM - 10:30 PM)
        if (data.scheduledDate === todayIST) {
          const resolvedTopicNames = resolveFullTopicCodesToNames(syllabusList, data.topics || []);
          dailyHomePractices.push({
            id: doc.id,
            examId: data.examId,
            name: data.name,
            subject: data.subject,
            chapterNumber: data.chapterNumber,
            chapterName: data.chapterName,
            topics: resolvedTopicNames.length > 0 ? resolvedTopicNames : (data.topics || []),
            scheduledDate: data.scheduledDate,
            dayName: data.dayName || '',
            totalMarks: data.totalMarks || 10,
            totalQuestions: data.totalQuestions || 0,
            questions: data.questions || [],
            isActive: isActiveTime,
            isExpired: now > untilDate
          });
        }
      }
    });

    // 7.9 Fetch Needs Attention & SRS Due topics for action items card
    let needsAttentionTopicsList: any[] = [];
    let srsDueTopicsList: any[] = [];
    let learningData: any = null;
    try {
      learningData = await getStudentLearningData(userData, {
        masterySnaps: masterySnapshot,
        parentReviewsSnap: parentReviewsSnapshot,
        reviewsSnap: reviewsSnapshot,
        attemptsSnap: examAttemptsSnapshot,
        subAttemptsSnap: attemptsSnapshot,
        evalsSnap: evaluationsSnapshot,
        objAssignmentsSnap: { docs: [...batchAssignmentsSnapshot.docs, ...studentAssignmentsSnapshot.docs] },
        subAssignmentsSnap: { docs: [...subAssignmentsSnapshot.docs, ...subStudentAssignmentsSnapshot.docs] },
        conductedTopicCodes: conductedTopicCodes
      });
      needsAttentionTopicsList = learningData?.needsAttention || [];
      srsDueTopicsList = Boolean(userData.srsEnabled) 
        ? (learningData?.revision || []).filter((t: any) => t.isSrsDue === true)
        : [];
    } catch (e) {
      console.warn('Failed to load learning data for dashboard:', e);
    }

    const focusZeros = (learningData?.needsAttention || []).filter((t: any) => (t.practiceCount || 0) === 0).length;
    const practiceZeros = (learningData?.continuePractice || []).filter((t: any) => (t.practiceCount || 0) === 0).length;
    const practiceSummary = {
      zeroPracticeCount: focusZeros + practiceZeros,
      pendingTopicsCount: (learningData?.needsAttention || []).length + (learningData?.continuePractice || []).length,
      focusCount: (learningData?.needsAttention || []).length,
      continuePracticeCount: (learningData?.continuePractice || []).length,
      practiceReadyCount: (learningData?.practiceReady || []).length,
      masteredCount: (learningData?.mastered || []).length
    };

    // 7.10 Fetch pending self-reflection reviews (exams needing student mistake review)
    const pendingSelfReviewsList: any[] = [];
    reviews.forEach((r: any) => {
      if (r.status === 'student_review') {
          pendingSelfReviewsList.push({
            id: r.id,
            examId: r.examId,
            examName: r.examName || r.name || r.examId,
            score: r.score || 0,
            totalMarks: r.totalMarks || 0,
            percentage: r.percentage || 0,
            wrongCount: (r.wrongAnswers || []).length,
            unansweredCount: (r.unattemptedQuestions || []).length
          });
        }
      });

      // 7.11 Fetch unacknowledged absent exams that block taking new exams
      const pendingAbsencesList: any[] = [];
      if (absentExamsList.length > 0) {
        absentExamsList.forEach((a: any) => {
          pendingAbsencesList.push({
            id: a.examId,
            examId: a.examId,
            name: a.name,
            subject: a.subject,
            chapter: a.chapter,
            endAt: a.endAt
          });
        });
      }



      // 8. Return aggregated response
      const result = {
        profile,
        resultsSummary,
        needsAttention: needsAttentionTopicsList,
        practiceSummary,
        srsDueTopics: srsDueTopicsList,
        pendingSelfReviews: pendingSelfReviewsList,
        pendingAbsences: pendingAbsencesList,
        peerReviews: {
          count: isLimited ? 0 : peerReviewsCount,
          firstExamId: isLimited ? null : firstPeerReviewExamId
        },
        exams: {
          pendingObjectiveExams,
          scheduledObjectiveExams,
          pendingSubjectiveExams,
          scheduledSubjectiveExams,
          pendingEntranceExams,
          scheduledEntranceExams,
          dailyHomePractices: isLimited ? [] : dailyHomePractices,
          studyChips: isLimited ? [] : studyChips
        }
      };

      setInCache(cacheKey, result, 45000); // 45s in-memory TTL (bounds multi-instance freshness)
      await ReportCacheManager.setReport(`student_dash_${studentCode}_${rangeDays}`, result, 3600); // 1h persistent Firestore cache
      return result;
    } catch (error: any) {
      console.error('getDashboardData error:', error);
      throw error;
    }
  }
export { getRequiredConfidence };

export interface PreloadedLearningData {
  masterySnaps?: any;
  parentReviewsSnap?: any;
  attemptsSnap?: any;
  reviewsSnap?: any;
  subAttemptsSnap?: any;
  objAssignmentsSnap?: any;
  subAssignmentsSnap?: any;
  evalsSnap?: any;
  absentTopicCodes?: Set<string>;
  conductedTopicCodes?: Set<string>;
}

export async function getStudentLearningData(userData: any, preloadedData?: PreloadedLearningData, bypassCache: boolean = false) {
  const studentCode = userData.studentCode;
  if (!studentCode) {
    throw new Error('Missing student identifier profile.');
  }

  const cacheKey = `learning_data_${studentCode}`;
  const learnKey = `student_learn_${studentCode}`;
  if (!bypassCache && !preloadedData) {
    const cached = getFromCache<any>(cacheKey);
    if (cached) return cached;
    const persisted = await ReportCacheManager.getReport<any>(learnKey);
    if (persisted) {
      setInCache(cacheKey, persisted, 300000);
      return persisted;
    }
  }

  const batchIds = deriveStudentBatchIds(userData);

  // 1. Resolve classes for student from in-memory cached batches (Rule W)
  const batchesSnap = await getCachedBatches();
  const batchIdSet = new Set(batchIds);
  const allClasses = new Set<string>();
  if (userData.class) {
    const m = String(userData.class).match(/\d+/);
    if (m) allClasses.add(m[0]);
    else allClasses.add(String(userData.class));
  }
  batchesSnap.docs.forEach((snap: any) => {
    if (batchIdSet.has(snap.id)) {
      const d = snap.data();
      const cls = d.class || d.classCode;
      if (cls) {
        const m = String(cls).match(/\d+/);
        if (m) allClasses.add(m[0]);
        else allClasses.add(String(cls));
      }
    }
  });

  // 2. Fetch or reuse studentTopicMastery, practice reviews, attempts, and assignments
  let masterySnaps = preloadedData?.masterySnaps;
  let parentReviewsSnap = preloadedData?.parentReviewsSnap;
  let attemptsSnap = preloadedData?.attemptsSnap;
  let reviewsSnap = preloadedData?.reviewsSnap;
  let subAttemptsSnap = preloadedData?.subAttemptsSnap;
  let objAssignmentsSnap = preloadedData?.objAssignmentsSnap;
  let subAssignmentsSnap = preloadedData?.subAssignmentsSnap;
  let evalsSnap = preloadedData?.evalsSnap;

  let loadedCoreData: StudentCoreData | null = null;
  if (!masterySnaps || !parentReviewsSnap || !reviewsSnap || !attemptsSnap || !evalsSnap) {
    // Rule C2: Reuse cached student core data if not explicitly preloaded
    const studentMode = getStudentMode(userData);
    const isLimited = studentMode === 'limited';
    loadedCoreData = await loadStudentCoreData(studentCode, batchIds, isLimited, bypassCache);
    masterySnaps = masterySnaps || loadedCoreData.masterySnapshot;
    parentReviewsSnap = parentReviewsSnap || loadedCoreData.parentReviewsSnapshot;
    attemptsSnap = attemptsSnap || loadedCoreData.examAttemptsSnapshot;
    reviewsSnap = reviewsSnap || loadedCoreData.reviewsSnapshot;
    subAttemptsSnap = subAttemptsSnap || loadedCoreData.attemptsSnapshot;
    objAssignmentsSnap = objAssignmentsSnap || { docs: loadedCoreData.rawAssignments.objectiveDocs };
    subAssignmentsSnap = subAssignmentsSnap || { docs: loadedCoreData.rawAssignments.subjectiveDocs };
    evalsSnap = evalsSnap || loadedCoreData.evaluationsSnapshot;
  }

  // Identify absent exams and collect their topics
  const attemptedExamIds = new Set([
    ...(attemptsSnap?.docs || []).map((d: any) => d.data().examId),
    ...(reviewsSnap?.docs || []).map((d: any) => d.data().examId),
    ...(subAttemptsSnap?.docs || []).map((d: any) => d.data().examId),
    ...(evalsSnap?.docs || []).map((d: any) => {
      const dt = d.data();
      if (dt.examId) return dt.examId;
      if (dt.legacyId && dt.legacyId.includes('_ST-')) return dt.legacyId.split('_ST-')[0];
      if (dt.attemptId && dt.attemptId.includes('_ST-')) return dt.attemptId.split('_ST-')[0];
      return null;
    })
  ].filter(Boolean));

  const now = new Date();
  const absentExamIds = new Set<string>();

  objAssignmentsSnap.docs.forEach((d: any) => {
    const data = d.data();
    const eid = data.examId;
    if (!eid || attemptedExamIds.has(eid)) return;
    if (data.examType === 'entrance') return;

    let endAt: Date | null = null;
    if (data.endAt) {
      endAt = data.endAt?.toDate ? data.endAt.toDate() : new Date(data.endAt);
    } else if (data.startAt) {
      const startAt = data.startAt?.toDate ? data.startAt.toDate() : new Date(data.startAt);
      endAt = new Date(startAt.getTime() + (data.duration || 60) * 60000);
    }

    // Only consider absent if the exam window has already closed in the past
    if (endAt && now > endAt) {
      absentExamIds.add(eid);
    }
  });

  subAssignmentsSnap.docs.forEach((d: any) => {
    const data = d.data();
    const eid = data.examId;
    if (!eid || attemptedExamIds.has(eid)) return;

    let endAt: Date | null = null;
    if (data.endAt) {
      endAt = data.endAt?.toDate ? data.endAt.toDate() : new Date(data.endAt);
    } else if (data.availableUntil) {
      endAt = data.availableUntil?.toDate ? data.availableUntil.toDate() : new Date(data.availableUntil);
    } else if (data.scheduledDate) {
      const todayDateStr = getDateKeyIST(now);
      if (data.scheduledDate < todayDateStr) {
        absentExamIds.add(eid);
      }
      return;
    }

    if (endAt && now > endAt) {
      absentExamIds.add(eid);
    }
  });

  const absentTopicCodes = new Set<string>();

  // Resolve conducted topic codes via SSOT
  const conductedTopicCodes = await getConductedTopicCodesForStudent({
    studentCode,
    batchIds,
    studentClass: String(userData.class || userData.className || ''),
    bypassCache
  });

  // Identify absent topics from missed exams
  if (absentExamIds.size > 0) {
    const absentIds = Array.from(absentExamIds);
    const chunks = [];
    for (let i = 0; i < absentIds.length; i += 30) chunks.push(absentIds.slice(i, i + 30));
    const absentExams = await Promise.all(
      chunks.map(chunk =>
        Promise.all([
          adminDb.collection('exams').where('__name__', 'in', chunk).get().catch(() => ({ docs: [] } as any)),
          adminDb.collection('subjectiveExams').where('__name__', 'in', chunk).get().catch(() => ({ docs: [] } as any))
        ])
      )
    );
    absentExams.forEach(([eSnap, subSnap]) => {
      [...eSnap.docs, ...subSnap.docs].forEach((doc: any) => {
        const data = doc.data();
        const processTopic = (tc?: string) => {
          if (!tc || !tc.includes('-')) return;
          const norm = normalizeTopicCode(tc);
          if (norm) absentTopicCodes.add(norm);
        };
        if (data.topicCode) processTopic(data.topicCode);
        (data.topicCodes || data.topics || []).forEach((tc: string) => processTopic(tc));
      });
    });
  }

  // 3. Fetch standard syllabus topic index docs for all enrolled student classes (In-Memory Cached from 16 root docs)
  const classesArr = Array.from(allClasses).sort();
  const cachedTopicsMap = await getCachedSyllabusTopicsMap(classesArr);
  let syllabusTopics: any[] = Array.from(cachedTopicsMap.values());

  // Populate masteryMap
  const masteryMap = new Map<string, any>();
  masterySnaps.docs.forEach((doc: any) => {
    const data = doc.data();
    if (data.topicCode) {
      masteryMap.set(data.topicCode, data);
    }
  });

  // Check for topic codes present in mastery, absent exams, or conducted topics but missing in syllabus topics
  const currentTopicCodes = new Set(syllabusTopics.map((t: any) => t.topicCode).filter(Boolean));
  const missingTopicCodes: string[] = [];
  masteryMap.forEach((_, tCode) => {
    if (!currentTopicCodes.has(tCode)) {
      missingTopicCodes.push(tCode);
    }
  });
  absentTopicCodes.forEach(tCode => {
    if (!currentTopicCodes.has(tCode)) {
      missingTopicCodes.push(tCode);
    }
  });
  conductedTopicCodes.forEach(tCode => {
    if (!currentTopicCodes.has(tCode)) {
      missingTopicCodes.push(tCode);
    }
  });

  if (missingTopicCodes.length > 0) {
    const extraMap = await fetchTopicIndexByCodes(missingTopicCodes);
    extraMap.forEach((d, code) => {
      if (d && !currentTopicCodes.has(code)) {
        syllabusTopics.push(d);
        currentTopicCodes.add(code);
      }
    });
  }

  // Synthesize any remaining topic codes that exist in mastery, absent exams, or conducted topics but are absent in syllabusTopicIndex
  const currentIndexedMap = new Map(syllabusTopics.map((t: any) => [t.topicCode, t]));
  const allEncounteredCodes = new Set([...masteryMap.keys(), ...absentTopicCodes, ...conductedTopicCodes]);
  
  allEncounteredCodes.forEach(tCode => {
    if (!tCode || currentIndexedMap.has(tCode)) return;

    const mData = masteryMap.get(tCode);
    const parsed = parseTopicCode(tCode);
    
    // Find matching parent topic if any (e.g. CBSE-8-CURI-5-5.1 for CBSE-8-CURI-5-5.1.1)
    let parentTopic = null;
    const lastDot = tCode.lastIndexOf('.');
    if (lastDot !== -1) {
      const parentCode = tCode.substring(0, lastDot);
      parentTopic = currentIndexedMap.get(parentCode) || syllabusTopics.find((t: any) => t.topicCode === parentCode);
    }
    if (!parentTopic) {
      parentTopic = syllabusTopics.find((t: any) => t.topicCode && tCode.startsWith(t.topicCode));
    }

    const subCode = parsed?.subjectCode || parentTopic?.subjectCode || (tCode.includes('-') ? tCode.split('-')[2] : '') || '';
    const subName = parentTopic?.subjectName || getCanonicalSubjectName(subCode, tCode, parentTopic?.chapterName);
    const chapName = mData?.chapterName || parentTopic?.chapterName || (parsed?.chapterNumber ? `Chapter ${parsed.chapterNumber}` : 'General');
    const chapNum = parsed?.chapterNumber || parentTopic?.chapterNumber || '';
    const topName = mData?.topicName || (parentTopic ? `${parentTopic.topicName} (${parsed?.topicNumber || tCode})` : (mData?.name || `Topic ${parsed?.topicNumber || tCode}`));

    const synthesizedTopic = {
      topicCode: tCode,
      topicName: topName,
      topicNumber: parsed?.topicNumber || parentTopic?.topicNumber || '',
      chapterCode: parentTopic?.chapterCode || (chapNum ? `${parsed?.boardCode || ''}-${parsed?.classNum || ''}-${subCode}-${chapNum}` : ''),
      chapterName: chapName,
      chapterNumber: chapNum,
      subjectCode: subCode,
      subjectName: subName,
      classCode: `${parsed?.boardCode || ''}-${parsed?.classNum || ''}`,
      targetQuestions: parentTopic?.targetQuestions || 30,
      totalQuestions: parentTopic?.totalQuestions || 30
    };

    syllabusTopics.push(synthesizedTopic);
    currentIndexedMap.set(tCode, synthesizedTopic);
    currentTopicCodes.add(tCode);
  });

  const syllabusTopicsMap = new Map<string, any>(syllabusTopics.map((t: any) => [t.topicCode, t]));
  const masteryList = masterySnaps.docs.map((doc: any) => doc.data());
  const practiceReviewsList = parentReviewsSnap.docs.map((doc: any) => doc.data());
  const objectiveReviewsList = reviewsSnap ? reviewsSnap.docs.map((doc: any) => doc.data()) : [];

  const classified = classifyAssignedTopics({
    assignedTopicCodes: conductedTopicCodes,
    topicMasteries: masteryList,
    syllabusTopicsMap,
    absentTopicCodes,
    practiceReviews: practiceReviewsList,
    objectiveReviews: objectiveReviewsList,
    srsEnabled: Boolean(userData?.srsEnabled)
  });

  const needsAttention: any[] = [...classified.needsAttention];
  const continuePractice: any[] = [...classified.practicing];
  const practiceReady: any[] = [...classified.practiceReady];
  const revision: any[] = [];
  const mastered: any[] = [...classified.mastered];

  const sortFn = (a: any, b: any) => {
    // For revision, prioritize overdue SRS topics first
    if (a.state === 'revision' && b.state === 'revision') {
      const aOverdue = a.srsSchedule?.daysOverdue || 0;
      const bOverdue = b.srsSchedule?.daysOverdue || 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue;
    }
    return b.priorityScore - a.priorityScore;
  };

  needsAttention.sort(sortFn);
  continuePractice.sort(sortFn);
  practiceReady.sort(sortFn);
  revision.sort(sortFn);
  if (Boolean(userData?.srsEnabled)) {
    mastered.sort((a: any, b: any) => (a.srsSchedule?.daysUntilDue || 0) - (b.srsSchedule?.daysUntilDue || 0));
  } else {
    mastered.sort((a: any, b: any) => (b.mastery || 0) - (a.mastery || 0));
  }

  const result = {
    studentCode,
    needsAttention,
    continuePractice,
    practiceReady,
    revision,
    mastered,
    counts: {
      masteredCount: classified.masteredCount,
      practiceReadyCount: classified.practiceReadyCount,
      practicingCount: classified.practicingCount,
      needsAttentionCount: classified.needsAttentionCount,
      totalAssignedCount: classified.totalAssignedCount,
      uniqueTopicsPracticed: classified.uniqueTopicsPracticed
    },
    stats: {
      masteredCount: classified.masteredCount,
      practiceReadyCount: classified.practiceReadyCount,
      practicingCount: classified.practicingCount,
      needsAttentionCount: classified.needsAttentionCount,
      totalAssignedCount: classified.totalAssignedCount,
      uniqueTopicsPracticed: classified.uniqueTopicsPracticed
    }
  };

  setInCache(cacheKey, result, 300000); // 5 min in-memory TTL (invalidated/patched on submit)
  await ReportCacheManager.setReport(learnKey, result, 14400); // 4h persistent Firestore cache (invalidated on submit)
  return result;
}

/**
 * Practice Permission Gatekeeper (Rule SSOT):
 * Students can ONLY access practice on topics where an exam has actually been conducted
 * or explicitly assigned by a teacher.
 */
export async function isTopicConductedForStudent(
  userData: any,
  rawTopicCode: string,
  bypassCache: boolean = false
): Promise<{ conducted: boolean; reason?: string }> {
  if (!rawTopicCode || !userData) {
    return { conducted: false, reason: 'missing_parameters' };
  }

  if (getStudentMode(userData) === 'limited') {
    return { conducted: false, reason: 'limited_mode' };
  }

  return isTopicConductedForStudentServer(userData, rawTopicCode, bypassCache);
}
