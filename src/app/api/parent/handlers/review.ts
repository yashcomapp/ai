import { NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { deriveTopicCodeFromQuestionCode, parseTopicCode, getCanonicalSubjectName } from '@/lib/questionTypes';
import { ReportCacheManager } from '@/lib/reportCache';
import { chunkArray } from '@/lib/firestoreUtils';
import { getDateKeyIST } from '@/lib/dateUtils';
import { MasteryService } from '@/services/mastery.service';
import { ExamService } from '@/services/exam.service';
import { getFromCache, setInCache, invalidateCache } from '@/lib/firebase/cache';
import { invalidateStudentComputedCaches } from '@/lib/studentDb';
import { invalidateEvalSummaryForStudents } from '@/lib/studentEvalSummary';
import { resolveParentStudentCodes } from '@/lib/dashboardDbUtils';
import { fetchTopicIndexByCodes } from '@/lib/syllabusServerUtils';
import { deriveScoreMetrics } from '@/lib/scoreUtils';
import { shouldBypassCache } from '@/lib/cacheBypassGuard';
import { getStudentMode } from '@/types/user.types';


function safeDateToISO(val: any): string | null {
  if (!val) return null;
  if (typeof val?.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch {
      return null;
    }
  }
  if (typeof val === 'string') {
    try {
      const d = new Date(val);
      return !isNaN(d.getTime()) ? d.toISOString() : val;
    } catch {
      return val;
    }
  }
  if (val instanceof Date) {
    return !isNaN(val.getTime()) ? val.toISOString() : null;
  }
  if (typeof val === 'number') {
    try {
      return new Date(val).toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

function safeDateToTimestamp(val: any): number {
  if (!val) return 0;
  if (typeof val?.toDate === 'function') {
    try {
      return val.toDate().getTime();
    } catch {
      return 0;
    }
  }
  if (val instanceof Date) {
    return !isNaN(val.getTime()) ? val.getTime() : 0;
  }
  if (typeof val === 'number') {
    return val;
  }
  if (typeof val === 'string') {
    const t = new Date(val).getTime();
    return !isNaN(t) ? t : 0;
  }
  return 0;
}

const resolveChildrenCodes = resolveParentStudentCodes;

// 1. GET - Load reviews for child student
export async function GET(req: NextRequest) {
  try {
    const parent = await verifyRole(req, 'parent').catch(() => null);
    const admin = !parent ? await verifyRole(req, 'admin').catch(() => null) : null;
    if (!parent && !admin) {
      return NextResponse.json({ message: 'Unauthorized. Parent or Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const attemptId = searchParams.get('attemptId');
    const studentCode = searchParams.get('studentCode') || '';

    if (attemptId) {
      const attemptSnap = await adminDb.collection('subjectiveAttempts').doc(attemptId).get();
      if (!attemptSnap.exists) {
        return NextResponse.json({ message: 'Attempt not found.' }, { status: 404 });
      }
      const attemptData = attemptSnap.data()!;
      
      // Parallelize children validation, exam loading, and review lookup
      const [childrenCodes, examSnap, reviewSnap] = await Promise.all([
        parent ? resolveChildrenCodes(parent.userData) : Promise.resolve([]),
        attemptData.examId ? adminDb.collection('subjectiveExams').doc(attemptData.examId).get() : Promise.resolve({ exists: false, data: () => ({}) } as any),
        adminDb.collection('subjectiveReviews')
          .where('attemptId', '==', attemptId)
          .limit(1)
          .get()
          .catch(() => ({ empty: true, docs: [] } as any))
      ]);

      if (parent) {
        if (!childrenCodes.includes(attemptData.studentCode)) {
          return NextResponse.json({ message: 'Access denied.' }, { status: 403 });
        }
        const studentUserSnap = await adminDb.collection('users')
          .where('role', '==', 'student')
          .where('studentCode', '==', attemptData.studentCode)
          .limit(1)
          .get()
          .catch(() => null);
        if (studentUserSnap && !studentUserSnap.empty && getStudentMode(studentUserSnap.docs[0].data()) !== 'regular') {
          return NextResponse.json({ message: 'Access denied. Parent review is disabled for Autonomous and Limited student accounts.' }, { status: 403 });
        }
      }

      const examData = examSnap.exists ? examSnap.data()! : {};

      let questions = attemptData.questionSnapshot || [];
      if (questions.length === 0) {
        const questionIds = attemptData.questionIds || examData.questionIds || [];
        if (questionIds.length > 0) {
          const refs = questionIds.map((qid: string) => adminDb.collection('questions').doc(qid));
          const snaps = await adminDb.getAll(...refs).catch(() => []);
          questions = snaps
            .filter((s: any) => !!s && s.exists)
            .map(s => ({ id: s.id, ...s.data() }));
        }
      }

      const existingReview = !reviewSnap.empty ? reviewSnap.docs[0].data() : null;

      return NextResponse.json({
        attempt: { id: attemptSnap.id, ...attemptData },
        exam: { id: examSnap.id, ...examData },
        questions,
        existingReview
      });
    }

    if (!studentCode) {
      return NextResponse.json({ message: 'Missing studentCode parameter.' }, { status: 400 });
    }

    if (parent) {
      const childrenCodes = await resolveChildrenCodes(parent.userData);
      if (!childrenCodes.includes(studentCode)) {
        return NextResponse.json({ message: 'Access denied. Student is not mapped to parent.' }, { status: 403 });
      }
    }

    const bypassCache = shouldBypassCache(req, studentCode);

    const cacheKey = `parent_reviews_${studentCode}`;
    if (!bypassCache) {
      const cached = getFromCache<any>(cacheKey);
      if (cached) {
        return NextResponse.json(cached);
      }
    }

    // Fetch student profile to see if they are autonomous and verify status
    const studentUserSnap = await adminDb.collection('users')
      .where('role', '==', 'student')
      .where('studentCode', '==', studentCode)
      .limit(1)
      .get();
    
    if (studentUserSnap.empty || studentUserSnap.docs[0].data()?.status === 'inactive') {
      return NextResponse.json({ message: 'Access denied. Student is not active.' }, { status: 403 });
    }

    if (parent && getStudentMode(studentUserSnap.docs[0].data()) !== 'regular') {
      return NextResponse.json({ message: 'Access denied. Parent review is disabled for Autonomous and Limited student accounts.' }, { status: 403 });
    }

    const isAutonomous = studentUserSnap.docs[0].data()?.autonomous === true;

    // Fetch parent reviews info
    const [objSnaps, pracSnaps, subjSnaps, evalSnaps] = await Promise.all([
      // Objective Reviews
      adminDb.collection('reviews')
        .where('studentCode', '==', studentCode)
        .get(),
      // Practice Reviews: skipped for parent callers (practice is auto-approved and never uses parent approvals).
      // For admin callers (student dossier), project only summary fields to avoid downloading question payloads.
      parent
        ? Promise.resolve({ docs: [] as FirebaseFirestore.QueryDocumentSnapshot[] })
        : adminDb.collection('parentReviews')
            .where('studentCode', '==', studentCode)
            .orderBy('createdAt', 'desc')
            .limit(30)
            .select(
              'type', 'practiceSessionId', 'topicCode', 'topicName', 'subjectName', 'chapterName',
              'reviewedByActor', 'startedAt', 'createdAt', 'updatedAt', 'scorePercent', 'correctCount',
              'totalQuestions', 'score', 'totalMarks', 'percentage', 'masteryBefore', 'masteryAfter',
              'masteryChange', 'strengths', 'needsAttention', 'suspiciousLevel', 'durationSpent',
              'idealTimeSeconds', 'minRealisticTimeSeconds', 'sincerityPacingScore', 'isFastFluency',
              'isSolvedTooFast', 'feedbackBadge', 'parentAdvisory', 'parentAdvisoryMr',
              'proctoringViolationTriggered'
            )
            .get()
            .catch(() =>
              adminDb.collection('parentReviews')
                .where('studentCode', '==', studentCode)
                .limit(30)
                .select(
                  'type', 'practiceSessionId', 'topicCode', 'topicName', 'subjectName', 'chapterName',
                  'reviewedByActor', 'startedAt', 'createdAt', 'updatedAt', 'scorePercent', 'correctCount',
                  'totalQuestions', 'score', 'totalMarks', 'percentage', 'masteryBefore', 'masteryAfter',
                  'masteryChange', 'strengths', 'needsAttention', 'suspiciousLevel', 'durationSpent',
                  'idealTimeSeconds', 'minRealisticTimeSeconds', 'sincerityPacingScore', 'isFastFluency',
                  'isSolvedTooFast', 'feedbackBadge', 'parentAdvisory', 'parentAdvisoryMr',
                  'proctoringViolationTriggered'
                )
                .get()
            ),
      // Subjective Reviews (always fetch so history is visible to Admins and in student dossier)
      adminDb.collection('subjectiveAttempts')
        .where('studentCode', '==', studentCode)
        .get(),
      // Existing Parent Evaluations (source of truth for approvals)
      adminDb.collection('evaluations')
        .where('studentCode', '==', studentCode)
        .where('evaluatorType', '==', 'parent')
        .get()
    ]);

    // Map parent evaluations by attempt/legacy/exam id
    const evalMap = new Map<string, any>();
    evalSnaps.docs.forEach(doc => {
      const data = doc.data();
      if (data.attemptId) evalMap.set(data.attemptId, data);
      if (data.legacyId) evalMap.set(data.legacyId, data);
      if (data.examId) evalMap.set(data.examId, data);
      if (doc.id) evalMap.set(doc.id, data);
    });

    const subjectiveExamsIds = Array.from(new Set(subjSnaps.docs.map(doc => doc.data().examId).filter(Boolean)));
    const examRefs = subjectiveExamsIds.map(id => adminDb.collection('subjectiveExams').doc(id));
    const examSnaps = examRefs.length > 0 ? await adminDb.getAll(...examRefs).catch(() => []) : [];

    const examsMap = new Map<string, any>();
    examSnaps.forEach(snap => {
      if (snap && snap.exists) examsMap.set(snap.id, snap.data());
    });

    // Gather all unique topic codes across objective reviews, practice reviews, and subjective exams
    const allTopicCodes = new Set<string>();

    // Topic codes from practice reviews
    pracSnaps.docs.forEach(doc => {
      const tc = doc.data().topicCode;
      if (tc) {
        allTopicCodes.add(tc);
        const parsed = parseTopicCode(tc);
        if (parsed && parsed.topicNumber && parsed.topicNumber.includes('.')) {
          const parts = parsed.topicNumber.split('.');
          if (parts.length > 2) {
            const parentNum = parts.slice(0, 2).join('.');
            allTopicCodes.add(`${parsed.boardCode}-${parsed.classNum}-${parsed.subjectCode}-${parsed.chapterNumber}-${parentNum}`);
          }
        }
      }
    });

    // Topic codes from objective reviews (derived from questionCodes / questionDetails)
    objSnaps.docs.forEach(doc => {
      const data = doc.data();
      if (data.examType === 'practice') return;
      const qCodes = data.questionCodes || [];
      const qDetails = data.questionDetails || [];
      const uniqueCodes = Array.from(new Set<string>([
        ...qCodes,
        ...qDetails.map((qd: any) => qd.questionCode).filter(Boolean)
      ]));
      uniqueCodes.forEach(code => {
        const tCode = deriveTopicCodeFromQuestionCode(code);
        if (tCode) allTopicCodes.add(tCode);
      });
    });

    // Topic codes from subjective exams
    examsMap.forEach((examData: any) => {
      const codes = examData.topicCodes || [];
      codes.forEach((c: string) => {
        if (c) allTopicCodes.add(c);
      });
    });

    // Query past scheduled assignments to identify unacknowledged absent exams via shared SSOT service
    const studentUser = studentUserSnap.docs[0]?.data();
    const studentBatchIds = studentUser?.batchIds || (studentUser?.batchId ? [studentUser?.batchId] : []);
    const absentReviews = await ExamService.getStudentPastExamAbsenceReviews({
      studentCode,
      studentBatchIds,
      objSnaps,
      subjSnaps,
      evalSnaps
    });

    // Query active assignments to identify currently active / reassigned exams
    const { objAssignments, subAssignments } = await ExamService.fetchStudentActiveAssignments(studentCode, studentBatchIds);
    const activeExamStartMap = new Map<string, Date>();
    const now = new Date();
    [...objAssignments, ...subAssignments].forEach(d => {
      const data = d.data();
      if (data.examId && data.endAt) {
        const endAtDate = data.endAt.toDate ? data.endAt.toDate() : new Date(data.endAt);
        if (now <= endAtDate) {
          const startAtDate = data.startAt?.toDate ? data.startAt.toDate() : (data.startAt ? new Date(data.startAt) : new Date(0));
          activeExamStartMap.set(data.examId, startAtDate);
        }
      }
    });

    // Batch query syllabusTopicIndex via unified fetchTopicIndexByCodes
    const syllabusMap = await fetchTopicIndexByCodes(Array.from(allTopicCodes));
    const pendingAutoHeals: Promise<any>[] = [];
    // 1. Map Objective reviews
    const allObjectiveMapped = objSnaps.docs
      .map(doc => {
        const data = doc.data();
        // Skip practice sessions stored in reviews collection
        if (data.examType === 'practice') return null;

        // If this exam has been reassigned or currently has an active schedule:
        // Any previous attempt/review from before the active assignment is excluded so parents never see stale attempts
        if (data.examId && activeExamStartMap.has(data.examId)) {
          const activeStart = activeExamStartMap.get(data.examId)!;
          const revDate = data.completedAt?.toDate ? data.completedAt.toDate() : (data.completedAt ? new Date(data.completedAt) : (data.startedAt?.toDate ? data.startedAt.toDate() : (data.startedAt ? new Date(data.startedAt) : null)));
          if (!revDate || revDate < activeStart) {
            return null;
          }
        }

        let topicName = '';
        const examTopics = new Set<string>();
        const qCodes = data.questionCodes || [];
        const qDetails = data.questionDetails || [];
        const uniqueCodes = Array.from(new Set<string>([
          ...qCodes,
          ...qDetails.map((qd: any) => qd.questionCode).filter(Boolean)
        ]));
        uniqueCodes.forEach(code => {
          const tCode = deriveTopicCodeFromQuestionCode(code);
          if (tCode) {
            const sData = syllabusMap.get(tCode);
            if (sData && sData.topicName) examTopics.add(sData.topicName);
          }
        });
        if (examTopics.size > 0) {
          topicName = Array.from(examTopics).join(', ');
        }

        const isReviewed = data.status === 'approved' || 
                           data.parentStatus === 'approved' || 
                           evalMap.has(doc.id) || 
                           (data.examId && evalMap.has(data.examId)) || 
                           (data.examCode && evalMap.has(data.examCode)) ||
                           (data.examId && evalMap.has(`${data.examId}_${studentCode}`));
        
        // Auto-heal status in Firestore if parent evaluation exists but review status is not approved
        if (isReviewed && data.status !== 'approved') {
          pendingAutoHeals.push(adminDb.collection('reviews').doc(doc.id).update({ status: 'approved' }).catch(() => null));
        }

        const resolvedActor = data.reviewedByActor || evalMap.get(doc.id)?.reviewedByActor || (isReviewed ? 'parent' : null);
        const startedIso = safeDateToISO(data.startedAt);
        const completedIso = safeDateToISO(data.completedAt) || safeDateToISO(data.submittedAt);
        return {
          id: doc.id,
          type: 'objective',
          examType: data.examType || 'objective',
          name: topicName || data.examName || data.examCode || 'Objective Exam',
          subject: data.subjectName || data.subject || 'General',
          chapter: data.chapterName || data.chapter || '-',
          date: completedIso || startedIso || null,
          startedAt: startedIso,
          completedAt: completedIso,
          score: data.score || 0,
          totalMarks: data.totalMarks || data.totalQuestions || 0,
          percentage: data.percentage || 0,
          tabViolations: data.tabViolations || 0,
          proctoringViolations: data.proctoringViolations || data.violations || {},
          status: isReviewed ? 'approved' : 'pending',
          reviewedByActor: resolvedActor,
          proctoringViolationTriggered: data.proctoringViolationTriggered || false,
          wrongAnswers: data.wrongAnswers || [],
          unattemptedQuestions: data.unattemptedQuestions || [],
          wrongAnswerReasons: data.wrongAnswerReasons || {}
        };
      })
      .filter(Boolean) as any[];

    const objectiveReviews = [...absentReviews, ...allObjectiveMapped.filter(r => r.examType !== 'entrance')];
    const entranceReviews = allObjectiveMapped.filter(r => r.examType === 'entrance');

    // 2. Map Practice reviews
    const mappedPracticeReviews = pracSnaps.docs
      .filter(doc => {
        const d = doc.data();
        if (d.type === 'daily_5min_sync' || doc.id.startsWith('daily-sync-') || !d.topicCode) return false;
        return d.type === 'practice' || !!d.practiceSessionId;
      })
      .map(doc => {
      const data = doc.data();
      const status = 'approved';
      const resolvedActor = data.reviewedByActor || evalMap.get(doc.id)?.reviewedByActor || (isAutonomous ? 'autonomous' : 'auto_approved');
      
      let sData = syllabusMap.get(data.topicCode || '');
      const parsed = data.topicCode ? parseTopicCode(data.topicCode) : null;
      if (!sData && parsed) {
        if (parsed && parsed.topicNumber && parsed.topicNumber.includes('.')) {
          const parts = parsed.topicNumber.split('.');
          if (parts.length > 2) {
            const parentNum = parts.slice(0, 2).join('.');
            const parentCode = `${parsed.boardCode}-${parsed.classNum}-${parsed.subjectCode}-${parsed.chapterNumber}-${parentNum}`;
            sData = syllabusMap.get(parentCode);
          }
        }
      }
      let displayName = data.topicName;
      if (!displayName || displayName === data.topicCode || displayName === 'Practice Set' || displayName.startsWith('MH-') || displayName.startsWith('CBSE-')) {
        displayName = sData?.topicName || sData?.title || sData?.name || displayName || 'Practice Set';
      }
      let displaySubject = data.subjectName;
      if (!displaySubject || displaySubject === 'General') {
        displaySubject = sData?.subjectName || sData?.subject || (parsed?.subjectCode ? getCanonicalSubjectName(parsed.subjectCode, data.topicCode) : '') || displaySubject || 'Science & Technology';
      }
      let displayChapter = data.chapterName;
      if (!displayChapter || displayChapter === 'General' || displayChapter === '-') {
        displayChapter = sData?.chapterName || sData?.chapterTitle || sData?.chapter || (sData?.chapterNumber ? (String(sData.chapterNumber).startsWith('Chapter') ? String(sData.chapterNumber) : `Chapter ${sData.chapterNumber}`) : displayChapter) || 'General';
      }

      const startIso = safeDateToISO(data.startedAt);
      const createdIso = safeDateToISO(data.createdAt);
      const updatedIso = safeDateToISO(data.updatedAt);
      const rawTimestamp = safeDateToTimestamp(data.startedAt) || safeDateToTimestamp(data.createdAt) || safeDateToTimestamp(data.updatedAt);

      const scoreMetrics = deriveScoreMetrics(data);

      return {
        id: doc.id,
        type: 'practice',
        name: displayName,
        topicCode: data.topicCode || null,
        subject: displaySubject,
        chapter: displayChapter,
        date: startIso || createdIso || updatedIso || null,
        rawTimestamp,
        scorePercent: scoreMetrics.scorePercent,
        correctCount: scoreMetrics.score,
        totalQuestions: scoreMetrics.totalQuestions,
        masteryBefore: data.masteryBefore || 0,
        masteryAfter: data.masteryAfter || 0,
        masteryChange: data.masteryChange || 0,
        strengths: data.strengths || [],
        needsAttention: data.needsAttention || [],
        suspiciousLevel: data.suspiciousLevel || 'none',
        durationSpent: data.durationSpent || 0,
        idealTimeSeconds: data.idealTimeSeconds || 0,
        minRealisticTimeSeconds: data.minRealisticTimeSeconds || 0,
        sincerityPacingScore: data.sincerityPacingScore ?? null,
        isFastFluency: data.isFastFluency || false,
        isSolvedTooFast: data.isSolvedTooFast || false,
        feedbackBadge: data.feedbackBadge || null,
        parentAdvisory: data.parentAdvisory || null,
        parentAdvisoryMr: data.parentAdvisoryMr || null,
        status,
        reviewedByActor: resolvedActor,
        proctoringViolationTriggered: data.proctoringViolationTriggered || false
      };
    });

    // Sort chronologically (oldest first) to compute stable sequential numbers
    const chronologicalPrac = [...mappedPracticeReviews].sort((a, b) => a.rawTimestamp - b.rawTimestamp);
    const pracSequenceMap = new Map<string, number>();
    const pracTopicCounts = new Map<string, number>();

    chronologicalPrac.forEach(r => {
      const tCode = r.topicCode || 'unknown';
      const nextSeq = (pracTopicCounts.get(tCode) || 0) + 1;
      pracTopicCounts.set(tCode, nextSeq);
      pracSequenceMap.set(r.id, nextSeq);
    });

    const practiceReviews = mappedPracticeReviews.map(r => {
      const seqNum = pracSequenceMap.get(r.id) || 1;
      return {
        ...r,
        name: `${r.name} #${seqNum}`
      };
    });

    // 3. Map Subjective reviews
    const subjectiveReviews = subjSnaps.docs.map(doc => {
      const data = doc.data();

      // If this exam has been reassigned or currently has an active schedule:
      // Any previous attempt/review from before the active assignment is excluded so parents never see stale attempts
      if (data.examId && activeExamStartMap.has(data.examId)) {
        const activeStart = activeExamStartMap.get(data.examId)!;
        const attemptDate = data.completedAt?.toDate ? data.completedAt.toDate() : (data.completedAt ? new Date(data.completedAt) : (data.createdAt?.toDate ? data.createdAt.toDate() : null));
        if (!attemptDate || attemptDate < activeStart) {
          return null;
        }
      }

      const exam = examsMap.get(data.examId) || {};
      const isReviewed = data.status === 'approved' || 
                         data.parentStatus === 'approved' || 
                         evalMap.has(doc.id) || 
                         (data.examId && evalMap.has(data.examId)) || 
                         (data.examId && evalMap.has(`${data.examId}_${studentCode}`));
      const resolvedActor = data.reviewedByActor || evalMap.get(doc.id)?.reviewedByActor || (isReviewed ? 'parent' : null);

      let topicName = '';
      const examTopics = new Set<string>();
      const codes = exam.topicCodes || [];
      codes.forEach((c: string) => {
        if (c) {
          const sData = syllabusMap.get(c);
          if (sData && sData.topicName) examTopics.add(sData.topicName);
        }
      });
      if (examTopics.size > 0) {
        topicName = Array.from(examTopics).join(', ');
      }

      const completedIso = safeDateToISO(data.completedAt) || safeDateToISO(data.createdAt);
      const startedIso = safeDateToISO(data.startedAt);

      return {
        id: doc.id,
        attemptId: doc.id,
        examId: data.examId,
        type: 'subjective',
        name: topicName || exam.name || 'Subjective Exam',
        subject: exam.subjects?.[0] || exam.subjectName || 'General',
        chapter: exam.chapter || exam.chapterName || '-',
        date: completedIso || startedIso || null,
        startedAt: startedIso,
        completedAt: completedIso,
        tabViolations: data.tabViolations || 0,
        noFaceCount: data.noFaceCount || 0,
        multipleFacesCount: data.multipleFacesCount || 0,
        awayTimeTotal: data.awayTimeTotal || 0,
        timeSpentSeconds: data.timeSpentSeconds || 0,
        mode: data.mode || 'home',
        status: isReviewed ? 'approved' : 'pending',
        reviewedByActor: resolvedActor,
        proctoringViolationTriggered: data.proctoringViolationTriggered || false
      };
    }).filter(Boolean) as any[];

    const sortByDateDesc = (a: any, b: any) => {
      const timeA = safeDateToTimestamp(a.date || a.completedAt || a.startedAt);
      const timeB = safeDateToTimestamp(b.date || b.completedAt || b.startedAt);
      return timeB - timeA;
    };

    const sortedObjectiveReviews = objectiveReviews.sort(sortByDateDesc);
    const sortedPracticeReviews = practiceReviews.sort(sortByDateDesc);
    const sortedSubjectiveReviews = subjectiveReviews.sort(sortByDateDesc);
    const sortedEntranceReviews = entranceReviews.sort(sortByDateDesc);

    const responseData = {
      objectiveReviews: sortedObjectiveReviews,
      practiceReviews: sortedPracticeReviews,
      subjectiveReviews: sortedSubjectiveReviews,
      entranceReviews: sortedEntranceReviews,
      isAutonomousChild: isAutonomous
    };

    setInCache(cacheKey, responseData, 45000); // 45s in-memory cache

    if (pendingAutoHeals.length > 0) {
      await Promise.allSettled(pendingAutoHeals);
    }

    return NextResponse.json(responseData, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate'
      }
    });

  } catch (error: any) {
    console.error('API parent get reviews error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

// 2. POST - Approve review
export async function POST(req: NextRequest) {
  try {
    const parent = await verifyRole(req, 'parent');
    if (!parent) {
      return NextResponse.json({ message: 'Unauthorized. Parent role required.' }, { status: 403 });
    }

    const parentEmail = parent.userData?.email || 'parent@yashcom.com';
    const parentReviewerCode = parent.userData?.reviewerCode || 'PARENT_REV';

    const body = await req.json();
    const { reviewId, type, childStudentCode, reviewedByActor, reviewIds, photoThumbnail } = body;

    const isBulk = type === 'bulk_practice';
    if ((isBulk ? (!reviewIds || !Array.isArray(reviewIds)) : !reviewId) || !type || !childStudentCode) {
      return NextResponse.json({ message: 'Missing parameters (reviewId or reviewIds, type, childStudentCode).' }, { status: 400 });
    }

    const actor = reviewedByActor === 'student' ? 'student' : 'parent';
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;

    // Verify access and fetch child user details in parallel
    const [childrenCodes, studentQuerySnap] = await Promise.all([
      resolveChildrenCodes(parent.userData),
      adminDb.collection('users')
        .where('role', '==', 'student')
        .where('studentCode', '==', childStudentCode)
        .limit(1)
        .get()
        .catch(() => null)
    ]);

    if (!childrenCodes.includes(childStudentCode)) {
      return NextResponse.json({ message: 'Access denied to this student review.' }, { status: 403 });
    }

    if (!studentQuerySnap || studentQuerySnap.empty || studentQuerySnap.docs[0].data()?.status === 'inactive') {
      return NextResponse.json({ message: 'Access denied. Student is not active.' }, { status: 403 });
    }

    if (getStudentMode(studentQuerySnap.docs[0].data()) !== 'regular') {
      return NextResponse.json({ message: 'Access denied. Parent review is disabled for Autonomous and Limited student accounts.' }, { status: 403 });
    }

    const childName = studentQuerySnap.docs[0].data()?.name || childStudentCode;

    let success = false;

    if (type === 'objective') {
      const reviewRef = adminDb.collection('reviews').doc(reviewId);
      const snap = await reviewRef.get();
      if (!snap.exists) {
        return NextResponse.json({ message: 'Objective review doc not found.' }, { status: 404 });
      }
      const rData = snap.data()!;

      // IDOR Protection: Verify review belongs to childStudentCode
      if (rData.studentCode !== childStudentCode) {
        return NextResponse.json({ message: 'Access Denied. Review document does not match this child.' }, { status: 403 });
      }



      if (rData.status === 'approved') {
        return NextResponse.json({ success: true, message: 'Review successfully approved!' });
      }

      // 1. Update review status across both reviews and examAttempts collections
      const approvalUpdates = {
        status: 'approved',
        reviewedAt: new Date(),
        reviewedBy: parentEmail,
        reviewedByActor: actor
      };

      await reviewRef.update(approvalUpdates).catch(() => null);
      await adminDb.collection('examAttempts').doc(reviewId).update(approvalUpdates).catch(() => null);

      if (rData.examId && childStudentCode) {
        const altId = `${rData.examId}_${childStudentCode}`;
        await adminDb.collection('reviews').doc(altId).update(approvalUpdates).catch(() => null);
        await adminDb.collection('examAttempts').doc(altId).update(approvalUpdates).catch(() => null);
      }

      // 2. Create parent evaluation record
      const evaluationData = {
        studentCode: childStudentCode,
        studentName: childName,
        questionId: null,
        evaluatorType: 'parent',
        evaluatorId: parentReviewerCode,
        evaluatorName: parentEmail,
        marksAwarded: rData.score || 0,
        maxMarks: rData.totalMarks || rData.totalQuestions || 0,
        feedback: `Objective review approved by parent`,
        rubricUsed: null,
        modelAnswerVersion: 'objective',
        examId: rData.examId || rData.examData?.id || null,
        attemptId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        source: 'objective_review_approval',
        legacyId: reviewId,
        reviewedByActor: actor
      };

      await adminDb.collection('evaluations').add(evaluationData);
      
      const targetExamId = rData.examId || rData.examData?.id;
      if (targetExamId) {
        await ReportCacheManager.invalidateReport(`exam-report-objective-${targetExamId}`).catch(() => null);
        await ReportCacheManager.invalidateReport(`exam-report-subjective-${targetExamId}`).catch(() => null);
        await ReportCacheManager.invalidateReport(`truth-test-report-${targetExamId}`).catch(() => null);
      }

      success = true;

    } else if (type === 'practice') {
      const reviewRef = adminDb.collection('parentReviews').doc(reviewId);
      const snap = await reviewRef.get();
      if (!snap.exists) {
        return NextResponse.json({ message: 'Practice review doc not found.' }, { status: 404 });
      }
      const rData = snap.data()!;

      // IDOR Protection: Verify review belongs to childStudentCode
      if (rData.studentCode !== childStudentCode) {
        return NextResponse.json({ message: 'Access Denied. Review document does not match this child.' }, { status: 403 });
      }

      if (rData.parentStatus === 'approved' || rData.status === 'approved') {
        if (rData.parentStatus !== 'approved' || rData.status !== 'approved') {
          await reviewRef.update({ status: 'approved', parentStatus: 'approved' }).catch(() => null);
        }
        return NextResponse.json({ success: true, message: 'Review successfully approved!' });
      }

      // 1. Update review parentStatus and status for SSOT parity
      await reviewRef.update({
        status: 'approved',
        parentStatus: 'approved',
        reviewedAt: new Date(),
        reviewedBy: parentEmail,
        reviewedByActor: actor
      });

      // 2. Create evaluation
      const evaluationData = {
        studentCode: childStudentCode,
        studentName: childName,
        questionId: null,
        evaluatorType: 'parent',
        evaluatorId: parentReviewerCode,
        evaluatorName: parentEmail,
        marksAwarded: rData.scorePercent || 0,
        maxMarks: 100,
        feedback: `Practice review approved by parent: ${rData.strengths?.join(', ') || ''} | Needs attention: ${rData.needsAttention?.join(', ') || ''}`,
        rubricUsed: null,
        modelAnswerVersion: 'practice',
        examId: null,
        attemptId: reviewId,
        createdAt: new Date(),
        updatedAt: new Date(),
        source: 'practice_review_approval',
        legacyId: reviewId,
        reviewedByActor: actor
      };

      await adminDb.collection('evaluations').add(evaluationData);
      success = true;

    } else if (type === 'bulk_practice') {
      const { reviewIds } = body;
      if (!Array.isArray(reviewIds) || reviewIds.length === 0) {
        return NextResponse.json({ message: 'Missing or empty reviewIds list.' }, { status: 400 });
      }
      
      const refs = reviewIds.map(rId => adminDb.collection('parentReviews').doc(rId));
      const snaps = await adminDb.getAll(...refs).catch(() => []);

      const batch = adminDb.batch();
      for (const snap of snaps) {
        if (snap && snap.exists) {
          const ref = snap.ref;
          const rId = snap.id;
          const rData = snap.data()!;
          if (rData.studentCode === childStudentCode && (rData.parentStatus !== 'approved' || rData.status !== 'approved')) {
            batch.update(ref, {
              status: 'approved',
              parentStatus: 'approved',
              reviewedAt: new Date(),
              reviewedBy: parentEmail,
              reviewedByActor: actor
            });
            
            // Create evaluation
            const evalRef = adminDb.collection('evaluations').doc();
            batch.set(evalRef, {
              studentCode: childStudentCode,
              studentName: childName,
              questionId: null,
              evaluatorType: 'parent',
              evaluatorId: parentReviewerCode,
              evaluatorName: parentEmail,
              marksAwarded: rData.scorePercent || 0,
              maxMarks: 100,
              feedback: `Bulk practice review approved by parent`,
              rubricUsed: null,
              modelAnswerVersion: 'practice',
              examId: null,
              attemptId: rId,
              createdAt: new Date(),
              updatedAt: new Date(),
              source: 'practice_review_approval',
              legacyId: rId,
              reviewedByActor: actor
            });
          }
        }
      }
      await batch.commit();
      success = true;

    } else if (type === 'subjective') {
      const { questionReviews, totalScore } = body;
      if (!questionReviews || totalScore === undefined) {
        return NextResponse.json({ message: 'Missing parameters (questionReviews, totalScore).' }, { status: 400 });
      }

      const attemptRef = adminDb.collection('subjectiveAttempts').doc(reviewId);
      const snap = await attemptRef.get();
      if (!snap.exists) {
        return NextResponse.json({ message: 'Subjective attempt doc not found.' }, { status: 404 });
      }
      const aData = snap.data()!;

      // IDOR Protection: Verify attempt belongs to childStudentCode
      if (aData.studentCode !== childStudentCode) {
        return NextResponse.json({ message: 'Access Denied. Attempt document does not match this child.' }, { status: 403 });
      }

      const batch = adminDb.batch();

      for (const qr of questionReviews) {
        const evalRef = adminDb.collection('evaluations').doc();
        const evalData = {
          studentCode: childStudentCode,
          studentName: childName,
          questionId: qr.questionId,
          evaluatorType: 'parent',
          evaluatorId: parentReviewerCode,
          evaluatorName: parentEmail,
          marksAwarded: Number(qr.marksAwarded) || 0,
          maxMarks: Number(qr.maxMarks) || 0,
          feedback: qr.feedback || '',
          rubricUsed: qr.questionId,
          modelAnswerVersion: 'model_v1.0',
          examId: aData.examId || null,
          attemptId: reviewId,
          createdAt: new Date(),
          updatedAt: new Date(),
          source: 'parent_subjective_review',
          reviewedByActor: actor
        };
        batch.set(evalRef, evalData);
      }

      // Save to subjectiveReviews collection
      const reviewDocRef = adminDb.collection('subjectiveReviews').doc();
      const reviewDocData = {
        attemptId: reviewId,
        examId: aData.examId || null,
        reviewerId: parentEmail,
        reviewerType: 'parent',
        revieweeCode: childStudentCode,
        questionReviews: questionReviews,
        totalScore: Number(totalScore) || 0,
        isFinal: true,
        submittedAt: new Date(),
        createdAt: new Date(),
        reviewedByActor: actor
      };
      batch.set(reviewDocRef, reviewDocData);

      // Update attempt document
      batch.update(attemptRef, {
        status: 'approved',
        parentReviewedAt: new Date(),
        parentScore: Number(totalScore) || 0,
        reviewedBy: parentEmail,
        reviewedByActor: actor
      });

      await batch.commit();

      // Process topic mastery updates for Class 10 students
      try {
        let questions: any[] = [];
        if (Array.isArray(aData.questionSnapshot) && aData.questionSnapshot.length > 0) {
          questions = aData.questionSnapshot;
        } else if (aData.examId) {
          const examSnap = await adminDb.collection('subjectiveExams').doc(aData.examId).get();
          if (examSnap.exists) {
            questions = examSnap.data()?.questions || [];
          }
        }

        await MasteryService.processSubjectiveMasteryUpdate({
          studentCode: childStudentCode,
          examId: aData.examId || reviewId,
          questions,
          questionReviews
        });
      } catch (masteryErr: any) {
        console.warn('Could not update topic mastery from parent subjective review:', masteryErr?.message || masteryErr);
      }

      if (aData.examId) {
        await ReportCacheManager.invalidateReport(`exam-report-objective-${aData.examId}`).catch(() => null);
        await ReportCacheManager.invalidateReport(`exam-report-subjective-${aData.examId}`).catch(() => null);
        await ReportCacheManager.invalidateReport(`truth-test-report-${aData.examId}`).catch(() => null);
      }
      success = true;
    } else if (type === 'absent_exam' || type === 'absence_acknowledgement') {
      const targetExamId = body.examId || (reviewId ? reviewId.replace('absent_', '').replace(`_${childStudentCode}`, '') : '');
      if (targetExamId && childStudentCode) {
        const reasonDocRef = adminDb.collection('examAbsenceReasons').doc(`${childStudentCode}_${targetExamId}`);
        await reasonDocRef.set({
          studentCode: childStudentCode,
          examId: targetExamId,
          acknowledgedByParent: true,
          acknowledgedAt: new Date(),
          acknowledgedBy: parentEmail,
          reason: body.reason || 'Acknowledged by parent via Parent Portal',
          remarks: body.remarks || '',
          updatedAt: new Date()
        }, { merge: true });

        const evaluationData = {
          studentCode: childStudentCode,
          studentName: childName,
          questionId: null,
          evaluatorType: 'parent',
          evaluatorId: parentReviewerCode,
          evaluatorName: parentEmail,
          marksAwarded: 0,
          maxMarks: 0,
          feedback: `Exam absence acknowledged by parent: ${body.reason || 'Acknowledged'}`,
          rubricUsed: null,
          modelAnswerVersion: 'absence',
          examId: targetExamId,
          attemptId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          source: 'absence_acknowledgement',
          legacyId: reviewId,
          reviewedByActor: actor
        };
        await adminDb.collection('evaluations').add(evaluationData);
      }
      success = true;
    }

    if (success) {
      // Invalidate in-memory + persistent parent/student caches
      await invalidateEvalSummaryForStudents([childStudentCode]);
      invalidateCache(`parent_reviews_${childStudentCode}`);
      invalidateCache(`student_results_${childStudentCode}`);
      invalidateCache(childStudentCode);
      invalidateStudentComputedCaches(childStudentCode);
      const safeParentKey = (parentEmail || 'unknown').toLowerCase().trim().replace(/[^a-z0-9_-]/g, '_');
      await Promise.all([
        ReportCacheManager.invalidateReport('parent-sincerity-report').catch(() => null),
        ReportCacheManager.invalidatePattern(`parent_dash_${safeParentKey}`).catch(() => null)
      ]);

      // Write parent sincerity log with 2-point camera verification & duration
      const resolvedDuration = Number(body.reviewDurationSeconds ?? body.durationSeconds) || 0;
      const sincerityLog = {
        reviewId: reviewId || (Array.isArray(reviewIds) ? reviewIds.join(',') : 'bulk'),
        type,
        studentCode: childStudentCode,
        studentName: childName,
        reviewedByActor: actor,
        reviewedByEmail: parentEmail,
        photoThumbnail: actor === 'parent' ? (photoThumbnail || null) : null,
        startPhotoThumbnail: actor === 'parent' ? (body.startPhotoThumbnail || null) : null,
        durationSeconds: actor === 'parent' ? resolvedDuration : 0,
        startedAt: body.startedAt || null,
        completedAt: body.completedAt || null,
        expiresAt: expiresAt,
        photoPurged: false,
        timestamp: new Date().toISOString(),
        createdAt: new Date()
      };

      await adminDb.collection('parentSincerityLogs').add(sincerityLog).catch(err => {
        console.warn('Failed to log parent sincerity record:', err);
      });
    }

    return NextResponse.json({ success, message: 'Review successfully approved!' });

  } catch (error: any) {
    console.error('API parent approve error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
