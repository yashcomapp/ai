import { QuestionHistoryItem } from '@/types/user.types';
import { getDateKeyIST } from '@/lib/dateUtils';
import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { parseTopicCode, deriveTopicCodeFromQuestionCode } from '@/lib/questionTypes';
import { invalidateCache } from '@/lib/firebase/cache';
import { getRequiredConfidence } from '@/lib/dashboardMetrics';
import { assertCanonicalStudentCode, assertCanonicalTopicCode } from '@/lib/canonicalValidation';
import { patchMasterySummaryTopics } from '@/lib/studentMasterySummary';

export class MasteryService {
  /**
   * Helper to check if a class or topic code belongs to Class 10
   */
  static isClass10(studentClass?: string | number | null, topicCode?: string | null): boolean {
    if (studentClass !== undefined && studentClass !== null) {
      if (String(studentClass).replace(/\D/g, '') === '10') {
        return true;
      }
    }
    if (topicCode) {
      const parsed = parseTopicCode(topicCode);
      if (parsed && (parsed.class === '10' || parsed.classNum === '10')) {
        return true;
      }
    }
    return false;
  }

  /**
   * Helper to calculate bloom taxonomy weights
   */
  static getBloomWeight(bloomLevel?: string): number {
    const bloomWeights: { [key: string]: number } = {
      Remember: 1,
      Understand: 2,
      Apply: 3,
      Analyze: 4,
      Evaluate: 5,
      Create: 6
    };
    return (bloomLevel && bloomWeights[bloomLevel]) ? bloomWeights[bloomLevel] : 2;
  }

  static readonly HIGHER_ORDER_BLOOMS = ['Apply', 'Analyze', 'Evaluate', 'Create'];

  static isHigherOrderQuestion(difficulty?: string, bloomLevel?: string): boolean {
    return difficulty === 'hard' || (!!bloomLevel && MasteryService.HIGHER_ORDER_BLOOMS.includes(bloomLevel));
  }

  /**
   * Single Source of Truth for evaluating a single non-disputed question's mastery deltas.
   */
  static evaluateQuestionDelta(
    ev: {
      id: string;
      difficulty?: string;
      bloomLevel?: string;
      isCorrect?: boolean;
      marksAwarded?: number;
      maxMarks?: number;
      isDisputed?: boolean;
      examCategory?: string;
    },
    prevAttempt?: QuestionHistoryItem
  ) {
    const diffWeight = ev.difficulty === 'easy' ? 1 : (ev.difficulty === 'hard' ? 3 : 2);
    const bloomWeight = this.getBloomWeight(ev.bloomLevel || 'Understand');
    const weight = diffWeight * bloomWeight;
    const isFoundation = ev.examCategory === 'foundation';
    const isHigherOrder = MasteryService.isHigherOrderQuestion(ev.difficulty, ev.bloomLevel);

    // Handle subjective partial credit or objective boolean isCorrect
    let earnedRatio: number;
    let isPassed: boolean;
    if (ev.marksAwarded !== undefined && ev.maxMarks !== undefined && ev.maxMarks > 0) {
      earnedRatio = Math.max(0, Math.min(1, ev.marksAwarded / ev.maxMarks));
      isPassed = earnedRatio >= 0.5;
    } else {
      isPassed = !!ev.isCorrect;
      earnedRatio = isPassed ? 1 : 0;
    }

    const isRemediation = Boolean(prevAttempt && !prevAttempt.wasCorrect && isPassed);
    const isRegression = Boolean(prevAttempt && prevAttempt.wasCorrect && !isPassed);

    let questionsCorrectDelta = 0;
    let questionsWrongDelta = 0;
    let weightedPointsEarnedDelta = 0;
    let weightedPointsPossibleDelta = 0;

    if (isRemediation) {
      // Remediated previous mistake: convert previous wrong into correct
      questionsCorrectDelta = 1;
      questionsWrongDelta = -1;
      weightedPointsEarnedDelta = weight * earnedRatio;
    } else if (isRegression) {
      // Regressed on previously correct question: decrement correct, increment wrong
      questionsCorrectDelta = -1;
      questionsWrongDelta = 1;
      weightedPointsEarnedDelta = -weight;
    } else if (prevAttempt && prevAttempt.wasCorrect && isPassed) {
      // Repeatedly correct on the same question: already counted in earned and possible
    } else if (isPassed) {
      // Fresh question passed
      questionsCorrectDelta = 1;
      weightedPointsEarnedDelta = weight * earnedRatio;
      weightedPointsPossibleDelta = weight;
    } else {
      // Fresh question missed
      questionsWrongDelta = 1;
      weightedPointsPossibleDelta = isFoundation ? weight * 0.3 : weight;
    }

    return {
      weight,
      earnedRatio,
      isPassed,
      isRemediation,
      isRegression,
      isHigherOrder,
      questionsAttemptedDelta: 1,
      questionsCorrectDelta,
      questionsWrongDelta,
      weightedPointsEarnedDelta,
      weightedPointsPossibleDelta,
      higherOrderCorrectDelta: isHigherOrder && isPassed ? 1 : 0,
      higherOrderAttemptedDelta: isHigherOrder ? 1 : 0
    };
  }

  /**
   * Aggregates points and computes updated mastery values for a topic
   */
  static calculateTopicMasteryUpdate(
    existing: any,
    evaluations: {
      id: string;
      difficulty?: string;
      bloomLevel?: string;
      isCorrect?: boolean;
      marksAwarded?: number;
      maxMarks?: number;
      isDisputed?: boolean;
      examCategory?: string;
    }[],
    examId: string,
    sessionTimestamp?: Date | string | number,
    options?: { skipPracticeAcceleration?: boolean }
  ): any {
    const eventDate = (() => {
      if (!sessionTimestamp) return new Date();
      const d = typeof (sessionTimestamp as any)?.toDate === 'function' ? (sessionTimestamp as any).toDate() : new Date(sessionTimestamp);
      return isNaN(d.getTime()) ? new Date() : d;
    })();
    const data = { ...existing };
    let questionsAttemptedDelta = 0;
    let questionsCorrectDelta = 0;
    let questionsWrongDelta = 0;
    let weightedPointsPossibleDelta = 0;
    let weightedPointsEarnedDelta = 0;
    let higherOrderCorrectDelta = 0;
    let higherOrderAttemptedDelta = 0;
    let sessionAttemptedCount = 0;
    let sessionCorrectCount = 0;

    // Track previous attempt state per question to support remediation and prevent denominator inflation
    const existingHistoryMap = new Map<string, QuestionHistoryItem>();
    ((data.questionHistory || []) as QuestionHistoryItem[]).forEach(h => {
      existingHistoryMap.set(h.questionId, h);
    });

    evaluations.forEach(ev => {
      if ((ev as any).isDisputed) return;

      const prevAttempt = existingHistoryMap.get(ev.id);
      const delta = this.evaluateQuestionDelta(ev, prevAttempt);

      questionsAttemptedDelta += delta.questionsAttemptedDelta;
      sessionAttemptedCount += 1;
      if (delta.isPassed) sessionCorrectCount += 1;
      questionsCorrectDelta += delta.questionsCorrectDelta;
      questionsWrongDelta += delta.questionsWrongDelta;
      weightedPointsEarnedDelta += delta.weightedPointsEarnedDelta;
      weightedPointsPossibleDelta += delta.weightedPointsPossibleDelta;
      higherOrderCorrectDelta += delta.higherOrderCorrectDelta;
      higherOrderAttemptedDelta += delta.higherOrderAttemptedDelta;
    });

    const isPractice = (examId || '').toUpperCase().includes('PRACTICE') || (examId || '').startsWith('ST-');
    if (isPractice) {
      data.practiceQuestionsAttempted = (data.practiceQuestionsAttempted || 0) + questionsAttemptedDelta;
      const eventDateIST = getDateKeyIST(eventDate);
      if (data.lastPracticeDate === eventDateIST) {
        data.dailyPracticeSessionsCount = (data.dailyPracticeSessionsCount || 0) + 1;
      } else {
        data.lastPracticeDate = eventDateIST;
        data.dailyPracticeSessionsCount = 1;
      }
    } else {
      data.examQuestionsAttempted = (data.examQuestionsAttempted || 0) + questionsAttemptedDelta;
    }

    data.questionsAttempted = Math.max(0, (data.questionsAttempted || 0) + questionsAttemptedDelta);
    data.questionsCorrect = Math.max(0, (data.questionsCorrect || 0) + questionsCorrectDelta);
    data.questionsWrong = Math.max(0, (data.questionsWrong || 0) + questionsWrongDelta);
    data.weightedPointsEarned = Math.max(0, (data.weightedPointsEarned || 0) + weightedPointsEarnedDelta);
    data.weightedPointsPossible = Math.max(0, (data.weightedPointsPossible || 0) + weightedPointsPossibleDelta);
    data.higherOrderCorrectCount = Math.max(0, (Number(data.higherOrderCorrectCount) || 0) + higherOrderCorrectDelta);
    data.higherOrderAttemptedCount = Math.max(0, (Number(data.higherOrderAttemptedCount) || 0) + higherOrderAttemptedDelta);

    // Guard against potential rounding/overflow where earned slightly exceeds possible
    if (data.weightedPointsEarned > data.weightedPointsPossible) {
      data.weightedPointsPossible = data.weightedPointsEarned;
    }

    data.mastery = data.weightedPointsPossible > 0
      ? Math.min(100, Math.max(0, Math.round((data.weightedPointsEarned / data.weightedPointsPossible) * 100)))
      : 0;

    // Pedagogical Practice Acceleration Invariant:
    // When a student completes a practice session with high accuracy (>= 80% or 100%),
    // current demonstrated mastery must not be dampened by historical denominator inflation from old exam mistakes.
    if (isPractice && evaluations.length > 0 && !options?.skipPracticeAcceleration) {
      const correctRatio = sessionAttemptedCount > 0 ? (sessionCorrectCount / sessionAttemptedCount) : 0;
      if (correctRatio >= 0.8) {
        const prevMastery = Number(existing.mastery || 0);
        const gain = correctRatio >= 1
          ? Math.max(15, Math.round((100 - prevMastery) * 0.6))
          : Math.max(8, Math.round((correctRatio * 100 - prevMastery) * 0.5));
        const targetMastery = Math.min(100, Math.max(data.mastery, prevMastery + gain));
        if (correctRatio >= 1 && (prevMastery >= 75 || (data.confidence || 0) >= 12)) {
          data.mastery = Math.max(targetMastery, 90);
        } else {
          data.mastery = targetMastery;
        }
        if (data.weightedPointsPossible > 0) {
          data.weightedPointsEarned = Math.round((data.mastery / 100) * data.weightedPointsPossible);
        }
      }
    }

    // Quality-Weighted Cognitive Confidence:
    // Confidence is neither a bare headcount of questions nor hardcoded to 12.
    // It scales by the cognitive depth (Difficulty * Bloom * Type) of questions solved.
    // 1 Quality Confidence Unit = 3 cognitive quality points earned.
    // Reaching ~36 quality points (achievable across 2 rigorous practice sets) yields full confidence (12 units = 100%).
    const qualityPointsEarned = data.weightedPointsEarned || 0;
    const qualityConfidenceUnits = Math.round(qualityPointsEarned / 3);
    
    // Automatic Quota Fulfillment: Completing full canonical topic quota with high mastery (>= 90%)
    // guarantees certified confidence (at least requiredConfidence units).
    const quotaSetsReq = Number(data.setsRequired) > 0 ? Number(data.setsRequired) : 2;
    const quotaReqConf = Number(data.requiredConfidence) > 0 ? Number(data.requiredConfidence) : quotaSetsReq * 6;
    const isQuotaMastered = Boolean(
      ((data.dailyPracticeSessionsCount || 0) >= quotaSetsReq || (data.practiceCount || 0) >= quotaSetsReq || (data.practiceQuestionsAttempted || 0) >= quotaReqConf) &&
      data.mastery >= 90
    );

    data.confidence = isQuotaMastered 
      ? Math.max(quotaReqConf, qualityConfidenceUnits, data.questionsAttempted)
      : Math.min(100, Math.max(qualityConfidenceUnits, data.questionsAttempted));

    // Update question seen history (excluding disputed questions)
    let questionHistory: QuestionHistoryItem[] = data.questionHistory || [];
    const seenAt = eventDate;
    evaluations.forEach(ev => {
      if ((ev as any).isDisputed) return;
      const isPassed = (ev.marksAwarded !== undefined && ev.maxMarks !== undefined && ev.maxMarks > 0)
        ? (ev.marksAwarded / ev.maxMarks >= 0.5)
        : !!ev.isCorrect;
      questionHistory = questionHistory.filter(h => h.questionId !== ev.id);
      questionHistory.push({ questionId: ev.id, seenAt, wasCorrect: isPassed });
    });

    if (questionHistory.length > 100) {
      questionHistory = questionHistory.slice(-100);
    }
    data.questionHistory = questionHistory;

    if (!data.requiredConfidence) {
      data.requiredConfidence = getRequiredConfidence(data.topicClassification, data.targetQuestions);
    }

    data.lastExamCode = examId;
    data.updatedAt = eventDate;

    return data;
  }

  static buildInitialTopicMastery(studentCode: string, topicCode: string, existing?: any) {
    if (existing) return { ...existing };
    return {
      studentCode,
      topicCode,
      mastery: 0,
      confidence: 0,
      questionsAttempted: 0,
      questionsCorrect: 0,
      questionsWrong: 0,
      weightedPointsEarned: 0,
      weightedPointsPossible: 0,
      higherOrderCorrectCount: 0,
      higherOrderAttemptedCount: 0,
      lastExamCode: '',
      questionHistory: [] as any[],
      createdAt: new Date()
    };
  }

  /**
   * Shared helper to resolve canonical topic codes and group question evaluations by topicCode.
   */
  static groupQuestionEvaluationsByTopic(evaluations: any[]): { [topicCode: string]: any[] } {
    const topicBuckets: { [topicCode: string]: any[] } = {};
    if (!Array.isArray(evaluations)) return topicBuckets;

    evaluations.forEach(ev => {
      if (!ev) return;
      let topicCode = ev.topicCode || '';
      if ((!topicCode || topicCode.split('-').length < 5) && ev.questionCode) {
        topicCode = deriveTopicCodeFromQuestionCode(String(ev.questionCode));
      }
      if (topicCode) {
        assertCanonicalTopicCode(topicCode);
        if (!topicBuckets[topicCode]) topicBuckets[topicCode] = [];
        topicBuckets[topicCode].push({ ...ev, topicCode });
      }
    });

    return topicBuckets;
  }

  static groupSubjectiveEvaluationsByTopic(
    questions: any[],
    questionReviews: any[],
    studentClass?: string
  ): { topicBuckets: { [topicCode: string]: any[] }; topicCodes: string[]; isClass10Target: boolean } {
    const questionMap = new Map<string, any>();
    if (Array.isArray(questions)) {
      questions.forEach((q: any) => {
        if (q) {
          if (q.id) questionMap.set(String(q.id), q);
          if (q.questionCode) questionMap.set(String(q.questionCode), q);
        }
      });
    }

    const topicBuckets: { [topicCode: string]: any[] } = {};
    const isClass10Target = MasteryService.isClass10(studentClass);

    if (Array.isArray(questionReviews)) {
      questionReviews.forEach((qr: any) => {
        const q = questionMap.get(String(qr.questionId)) || {};
        const qCode = q.questionCode || qr.questionId;
        const topicCode = q.topicCode || deriveTopicCodeFromQuestionCode(qCode);

        if (topicCode) {
          if (!topicBuckets[topicCode]) {
            topicBuckets[topicCode] = [];
          }
          topicBuckets[topicCode].push({
            id: qr.questionId,
            questionCode: qCode,
            topicCode: topicCode,
            difficulty: q.difficulty || 'medium',
            bloomLevel: q.bloomLevel || (q.type === 'subjective_long' ? 'Analyze' : 'Apply'),
            marksAwarded: Number(qr.marksAwarded) || 0,
            maxMarks: Number(qr.maxMarks) || q.marks || 2,
            isCorrect: (Number(qr.marksAwarded) || 0) >= ((Number(qr.maxMarks) || 2) * 0.5)
          });
        }
      });
    }

    const topicCodes = Object.keys(topicBuckets);
    return { topicBuckets, topicCodes, isClass10Target };
  }

  /**
   * Processes and updates topic mastery for subjective exams across all classes (8, 9, 10).
   */
  static async processSubjectiveMasteryUpdate(params: {
    studentCode: string;
    studentId?: string;
    examId: string;
    questions: any[];
    questionReviews: { questionId: string; marksAwarded: number; maxMarks: number; feedback?: string }[];
    studentClass?: string;
    tx?: admin.firestore.Transaction;
  }): Promise<{ updatedCount: number; isClass10: boolean }> {
    const { studentCode, studentId, examId, questions, questionReviews, studentClass, tx } = params;
    if (!studentCode || !questionReviews || questionReviews.length === 0) {
      return { updatedCount: 0, isClass10: false };
    }
    assertCanonicalStudentCode(studentCode);

    // 1. Resolve student class if not provided
    let resolvedClass = studentClass;
    if (!resolvedClass) {
      try {
        if (studentId) {
          const directSnap = await adminDb.collection('users').doc(studentId).get();
          if (directSnap.exists) {
            resolvedClass = directSnap.data()?.class;
          }
        }
        if (!resolvedClass) {
          const userSnap = await adminDb.collection('users')
            .where('role', '==', 'student')
            .where('studentCode', '==', studentCode)
            .limit(1)
            .get();
          if (!userSnap.empty) {
            resolvedClass = userSnap.docs[0].data()?.class;
          }
        }
      } catch (err) {
        console.warn('Could not resolve student class for mastery:', err);
      }
    }

    // 2. Group evaluations by topicCode across all classes (8, 9, 10)
    const { topicBuckets, topicCodes, isClass10Target } = MasteryService.groupSubjectiveEvaluationsByTopic(
      questions,
      questionReviews,
      resolvedClass
    );

    if (topicCodes.length === 0) {
      return { updatedCount: 0, isClass10: isClass10Target };
    }

    topicCodes.forEach(tCode => assertCanonicalTopicCode(tCode));

    // 3. Update studentTopicMastery for each topic
    if (tx) {
      // Run inside existing Firestore Transaction
      const docRefs = topicCodes.map(tCode => ({
        tCode,
        ref: adminDb.collection('studentTopicMastery').doc(`${studentCode}_${tCode}`)
      }));
      const docSnaps = await Promise.all(docRefs.map(m => tx.get(m.ref)));

      docRefs.forEach((m, idx) => {
        const snap = docSnaps[idx];
        const existing = snap.exists ? snap.data()! : null;
        const initialData = MasteryService.buildInitialTopicMastery(studentCode, m.tCode, existing);

        const updatedData = MasteryService.calculateTopicMasteryUpdate(
          initialData,
          topicBuckets[m.tCode],
          examId
        );

        tx.set(m.ref, updatedData, { merge: true });
      });
    } else {
      // Run in standalone batch write with batched read
      const docRefs = topicCodes.map(tCode => adminDb.collection('studentTopicMastery').doc(`${studentCode}_${tCode}`));
      const snaps = docRefs.length > 0 ? await adminDb.getAll(...docRefs) : [];
      const batch = adminDb.batch();

      const summaryUpdates: Record<string, any> = {};
      snaps.forEach((snap, idx) => {
        const tCode = topicCodes[idx];
        const ref = docRefs[idx];
        const existing = snap.exists ? snap.data()! : null;
        const initialData = MasteryService.buildInitialTopicMastery(studentCode, tCode, existing);

        const updatedData = MasteryService.calculateTopicMasteryUpdate(
          initialData,
          topicBuckets[tCode],
          examId
        );

        batch.set(ref, updatedData, { merge: true });
        summaryUpdates[tCode] = updatedData;
      });
      await batch.commit();
      await patchMasterySummaryTopics(studentCode, summaryUpdates);
    }

    return { updatedCount: topicCodes.length, isClass10: true };
  }

  /**
   * Recalculates or completely purges studentTopicMastery records for a student when an exam is deleted or an attempt is reset.
   * If there are 0 surviving exam attempts or practice sessions for that topic, the studentTopicMastery document is DELETED.
   * If surviving attempts exist, the topic mastery is cleanly recalculated using only the surviving records.
   */
  static async recalculateOrPurgeTopicsForStudent(params: {
    studentCode: string;
    excludedExamId: string;
    candidateTopicCodes: string[];
  }): Promise<{ deletedCount: number; updatedCount: number }> {
    const { studentCode, excludedExamId, candidateTopicCodes } = params;
    if (!studentCode) return { deletedCount: 0, updatedCount: 0 };
    assertCanonicalStudentCode(studentCode);

    let deletedCount = 0;
    let updatedCount = 0;

    // 1. Fetch student's existing studentTopicMastery documents
    // @firestore-guard-allow: rare exam deletion mastery recompute
    const masterySnap = await adminDb.collection('studentTopicMastery')
      .where('studentCode', '==', studentCode)
      .get();

    if (masterySnap.empty && candidateTopicCodes.length === 0) {
      return { deletedCount: 0, updatedCount: 0 };
    }

    // Identify candidate topics to inspect
    const targetTopics = new Set<string>(candidateTopicCodes.filter(Boolean));
    masterySnap.docs.forEach(doc => {
      const data = doc.data();
      if (data.lastExamCode === excludedExamId) {
        if (data.topicCode) targetTopics.add(data.topicCode);
      }
    });

    if (targetTopics.size === 0) {
      return { deletedCount: 0, updatedCount: 0 };
    }

    // 2. Fetch all surviving objective reviews, subjective evaluations, and practice reviews in parallel
    const [objReviewsSnap, subjEvalsSnap, practicesSnap] = await Promise.all([
      adminDb.collection('reviews').where('studentCode', '==', studentCode).get(),
      adminDb.collection('evaluations').where('studentCode', '==', studentCode).get(),
      // @firestore-guard-allow: rare exam deletion mastery recompute
      adminDb.collection('parentReviews').where('studentCode', '==', studentCode).where('type', '==', 'practice').get()
    ]);

    const survivingObjReviews = objReviewsSnap.docs
      .filter(d => d.data().examId !== excludedExamId && d.id !== `${excludedExamId}_${studentCode}`)
      .map(d => ({ _docId: d.id, ...d.data() }) as any);

    const survivingSubjEvals = subjEvalsSnap.docs
      .filter(d => d.data().examId !== excludedExamId && !d.id.startsWith(`${excludedExamId}_`))
      .map(d => ({ _docId: d.id, ...d.data() }) as any);

    const survivingPractices = practicesSnap.docs
      .filter(d => d.data().examId !== excludedExamId)
      .map(d => ({ _docId: d.id, ...d.data() }) as any);

    const getRecordTimestamp = (rec: any): number => {
      const raw = rec?.submittedAt || rec?.evaluatedAt || rec?.completedAt || rec?.createdAt || rec?.timestamp;
      if (!raw) return 0;
      const d = typeof raw.toDate === 'function' ? raw.toDate() : new Date(raw);
      return isNaN(d.getTime()) ? 0 : d.getTime();
    };

    const existingMasteryByTopic = new Map<string, any>();
    masterySnap.docs.forEach(doc => {
      const d = doc.data();
      if (d.topicCode) existingMasteryByTopic.set(d.topicCode, { ref: doc.ref, data: d });
    });

    const summaryUpdates: Record<string, any> = {};
    const summaryDeletes: string[] = [];

    // 3. For each candidate topic, replay surviving sessions chronologically
    for (const tCode of Array.from(targetTopics)) {
      type EvalItem = {
        id: string;
        difficulty?: string;
        bloomLevel?: string;
        isCorrect?: boolean;
        marksAwarded?: number;
        maxMarks?: number;
        isDisputed?: boolean;
        examCategory?: string;
      };
      const survivingSessions: Array<{ ts: number; examCode: string; evaluations: EvalItem[] }> = [];

      // Check surviving objective reviews (Issue 22: use boolean isCorrect, never marksAwarded = qd.marks)
      survivingObjReviews.forEach(rev => {
        const details = rev.questionDetails || [];
        const items: EvalItem[] = [];
        details.forEach((qd: any) => {
          const qTopic = qd.topicCode || deriveTopicCodeFromQuestionCode(qd.questionCode);
          if (qTopic === tCode || (qTopic && qTopic.startsWith(tCode + '.'))) {
            items.push({
              id: qd.id || qd.questionCode || `qd_${Math.random()}`,
              difficulty: qd.difficulty || 'medium',
              bloomLevel: qd.bloomLevel || 'Understand',
              isCorrect: !!qd.isCorrect,
              isDisputed: !!qd.isDisputed,
              examCategory: rev.examCategory || 'standard'
            });
          }
        });
        if (items.length > 0) {
          survivingSessions.push({
            ts: getRecordTimestamp(rev),
            examCode: rev.examId || rev._docId || 'OBJ_EXAM',
            evaluations: items
          });
        }
      });

      // Check surviving subjective evaluations
      survivingSubjEvals.forEach(ev => {
        const qReviews = ev.questionReviews || [];
        const items: EvalItem[] = [];
        qReviews.forEach((qr: any) => {
          const qTopic = qr.topicCode || deriveTopicCodeFromQuestionCode(qr.questionCode || qr.questionId);
          if (qTopic === tCode || (qTopic && qTopic.startsWith(tCode + '.'))) {
            const earnedRatio = (qr.maxMarks > 0) ? (qr.marksAwarded / qr.maxMarks) : 0;
            items.push({
              id: qr.questionId || qr.questionCode || `qr_${Math.random()}`,
              difficulty: qr.difficulty || 'medium',
              bloomLevel: qr.bloomLevel || 'Understand',
              isCorrect: earnedRatio >= 0.5,
              marksAwarded: qr.marksAwarded,
              maxMarks: qr.maxMarks,
              isDisputed: false,
              examCategory: 'standard'
            });
          }
        });
        if (items.length > 0) {
          survivingSessions.push({
            ts: getRecordTimestamp(ev),
            examCode: ev.examId || ev._docId || 'SUBJ_EXAM',
            evaluations: items
          });
        }
      });

      // Check surviving practice reviews (Issues 23 & 24: preserve PRACTICE_ prefix and unique synthetic IDs)
      survivingPractices.forEach((pr, prIdx) => {
        if (pr.topicCode === tCode || (pr.topicCode && pr.topicCode.startsWith(tCode + '.'))) {
          const items: EvalItem[] = [];
          if (Array.isArray(pr.questionDetails) && pr.questionDetails.length > 0) {
            pr.questionDetails.forEach((qd: any) => {
              items.push({
                id: qd.id || qd.questionCode || `pr_${pr._docId || prIdx}_${Math.random()}`,
                difficulty: qd.difficulty || 'medium',
                bloomLevel: qd.bloomLevel || 'Understand',
                isCorrect: !!qd.isCorrect,
                isDisputed: !!qd.isDisputed,
                examCategory: 'standard'
              });
            });
          } else {
            const qCount = Number(pr.questionsCount || pr.totalQuestions || 0);
            const scorePct = Number(pr.scorePercent || 0);
            const correctCount = Math.round((scorePct / 100) * qCount);
            const sessionTag = pr._docId || `s${prIdx}`;
            for (let i = 0; i < qCount; i++) {
              items.push({
                id: `pr_syn_${sessionTag}_${tCode}_${i}`,
                difficulty: 'medium',
                bloomLevel: 'Understand',
                isCorrect: i < correctCount,
                isDisputed: false,
                examCategory: 'standard'
              });
            }
          }
          if (items.length > 0) {
            const prExamCode = (pr.examId && String(pr.examId).toUpperCase().includes('PRACTICE'))
              ? pr.examId
              : `PRACTICE_${pr._docId || tCode}`;
            survivingSessions.push({
              ts: getRecordTimestamp(pr),
              examCode: prExamCode,
              evaluations: items
            });
          }
        }
      });

      survivingSessions.sort((a, b) => a.ts - b.ts);

      const existingEntry = existingMasteryByTopic.get(tCode);
      const masteryRef = existingEntry ? existingEntry.ref : adminDb.collection('studentTopicMastery').doc(`${studentCode}_${tCode}`);

      if (survivingSessions.length === 0) {
        // Zero surviving records: DELETE the document so the topic completely disappears
        if (existingEntry) {
          await masteryRef.delete();
          summaryDeletes.push(tCode);
          deletedCount++;
        }
      } else {
        // Replay each surviving session chronologically
        const existingData = existingEntry ? existingEntry.data : {};
        let currentState: any = {
          ...MasteryService.buildInitialTopicMastery(studentCode, tCode),
          practiceQuestionsAttempted: 0,
          examQuestionsAttempted: 0,
          createdAt: existingData.createdAt || new Date(),
          topicName: existingData.topicName || '',
          chapterName: existingData.chapterName || '',
          topicClassification: 'standard'
        };

        for (const sess of survivingSessions) {
          currentState = MasteryService.calculateTopicMasteryUpdate(
            currentState,
            sess.evaluations,
            sess.examCode,
            sess.ts > 0 ? new Date(sess.ts) : undefined
          );
        }
        await masteryRef.set(currentState, { merge: false });
        summaryUpdates[tCode] = currentState;
        updatedCount++;
      }
    }

    await patchMasterySummaryTopics(studentCode, summaryUpdates, summaryDeletes);

    // Invalidate caches for this student
    try {
      invalidateCache(studentCode);
      invalidateCache(`learning_data_${studentCode}`);
      invalidateCache(`student_dashboard_fn_${studentCode}`);
      invalidateCache(`student_results_${studentCode}`);
      invalidateCache(`parent_reviews_${studentCode}`);
    } catch {}

    return { deletedCount, updatedCount };
  }
}
