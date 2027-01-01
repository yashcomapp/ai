import { getStudentMode } from '@/types/user.types';
import { NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole, isStudentLimited } from '@/lib/auth';
import { QuestionRepository } from '@/repositories/question.repository';
import { PracticeService } from '@/services/practice.service';
import { EvaluationService } from '@/services/evaluation.service';
import { shuffleArray, isObjectiveType, isSingleChoiceType, isMultipleChoiceType, isQuestionQuarantined, isQuestionInVault, validateQuestion, evaluateQuestionAnswer, mapAnswerLettersToOptionTexts } from '@/lib/questionTypes';
import { evaluateQuestionConsistency } from '@/app/api/admin/questions/handlers/auditConsistency';
import { getDateKeyIST } from '@/lib/dateUtils';
import { getRequiredConfidence } from '@/lib/studentDb';
import { MASTERY_THRESHOLDS, isTopicSprintEligible, getTopicPracticeQuota } from '@/lib/dashboardMetrics';
import { filterDistinctCandidates, areQuestionsTooSimilar } from '@/lib/questionSimilarity';
import { getSrsMicroSetSize, selectSrsQuestions } from '@/lib/srsRotation';
import { fetchTopicIndexByCodes } from '@/lib/syllabusServerUtils';
import { invalidateCache } from '@/lib/firebase/cache';
import { ReportCacheManager } from '@/lib/reportCache';
import { isTopicPurelyQualitative } from '@/lib/curriculumGuard';


async function getQuestionsByTopic(topicCode: string) {
  return QuestionRepository.getQuestionsByTopic(topicCode);
}

/**
 * Strips answer keys, solutions, and option-level correctness flags before sending questions to the client.
 */
function sanitizePracticeQuestion(q: any) {
  let options = q.options || [];
  if (Array.isArray(options)) {
    options = options.map((opt: any) => {
      if (typeof opt === 'object' && opt !== null) {
        const { isCorrect: _ic, correct: _c, ...rest } = opt;
        return rest;
      }
      return { text: String(opt), value: String(opt) };
    });
  }

  return {
    id: q.id,
    questionCode: q.questionCode,
    text: q.text || q.assertion || '',
    type: q.type || 'OSC',
    options,
    assertion: q.assertion || '',
    reason: q.reason || '',
    difficulty: q.difficulty || 'medium',
    bloomLevel: q.bloomLevel || 'Understand'
  };
}

export async function GET(req: NextRequest) {
  try {
    const student = await verifyRole(req, 'student');
    if (!student) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    if (isStudentLimited(student)) {
      return NextResponse.json({ message: 'Access Denied. Limited Mode students do not have access to practice sessions.' }, { status: 403 });
    }

    const studentCode = student.userData?.studentCode;
    const studentName = student.userData?.name || 'Student';
    if (!studentCode) {
      return NextResponse.json({ message: 'Missing student identifier profile.' }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const rawTopicCode = searchParams.get('topicCode') || '';
    const topicCode = QuestionRepository.normalizeTopicCode(rawTopicCode);
    const category = searchParams.get('category') || 'needsAttention';
    const size = Number(searchParams.get('size') || '5');
    // Clean mode parameters (Guided Recovery completely removed)

    if (!topicCode) {
      return NextResponse.json({ message: 'Missing topicCode parameter.' }, { status: 400 });
    }

    // 0. EXAM CONDUCTED ENFORCEMENT: Flow of our system is exam-based topic assignment.
    // Students can ONLY practice topics on which an exam has been conducted or assigned by teacher.
    const { isTopicConductedForStudent } = await import('@/lib/studentDb');
    const topicCheck = await isTopicConductedForStudent(student.userData, topicCode);
    if (!topicCheck.conducted) {
      return NextResponse.json({
        locked: true,
        requireTextbookStudy: true,
        lockType: 'exam_not_conducted',
        message: 'Practice for this topic is locked. Flow of our system is exam-based topic assignment. Practice unlocks once an exam on this topic has been conducted.'
      }, { status: 403 });
    }

    // Check completed practices across this topic AND its child subtopics (SSOT parity with dashboardMetrics.ts)
    const familySnap = await adminDb.collection('parentReviews')
      .where('studentCode', '==', studentCode)
      .where('type', '==', 'practice')
      .select('topicCode')
      .limit(500)
      .get();
    const completedPractices = familySnap.docs.filter(d => {
      const tc = String(d.data().topicCode || '');
      return tc === topicCode || tc.startsWith(topicCode + '.');
    }).length;

    // 1.1 Load mastery and history
    let mastery = 0;
    let questionHistory: any[] = [];
    let questionsAttempted = 0;
    let textbookReadConfirmed = false;
    let cooldownUntil: any = null;
    let dailyLockedUntil: any = null;
    let lastPracticeDate: string = '';


    const masteryDocId = `${studentCode}_${topicCode}`;
    const masterySnap = await adminDb.collection('studentTopicMastery').doc(masteryDocId).get();

    if (masterySnap.exists) {
      const mData = masterySnap.data()!;
      mastery = mData.mastery || 0;
      questionHistory = mData.questionHistory || [];
      questionsAttempted = mData.questionsAttempted || questionHistory.length || 0;
      textbookReadConfirmed = !!mData.textbookReadConfirmed;
      cooldownUntil = mData.cooldownUntil ? (mData.cooldownUntil.toDate ? mData.cooldownUntil.toDate() : new Date(mData.cooldownUntil)) : null;
      dailyLockedUntil = mData.dailyLockedUntil ? (mData.dailyLockedUntil.toDate ? mData.dailyLockedUntil.toDate() : new Date(mData.dailyLockedUntil)) : null;
      lastPracticeDate = mData.lastPracticeDate || '';

    }

    const cachedTopicMap = await fetchTopicIndexByCodes([topicCode]).catch(() => new Map<string, any>());
    const sMeta = cachedTopicMap.get(topicCode) || null;
    const mDataForMeta = masterySnap.exists ? masterySnap.data() : undefined;
    let topicClassification = mDataForMeta?.topicClassification || sMeta?.topicClassification;
    let targetQuestions = mDataForMeta?.targetQuestions || sMeta?.targetQuestions;
    // Universal 2x6 SSOT via getTopicPracticeQuota(sMeta) — never reads stale per-student studentTopicMastery quota fields
    const { setsRequired: setsReq, questionsPerSet: qPerSet, requiredConfidence: reqConf } = getTopicPracticeQuota(sMeta);

    const now = new Date();
    const todayIST = getDateKeyIST(now);
    const isToday = lastPracticeDate === todayIST;
    const dailySessions = isToday ? (masterySnap.data()!.dailyPracticeSessionsCount || 0) : 0;
    const practiceQuestionsAttempted = masterySnap.exists ? (masterySnap.data()!.practiceQuestionsAttempted || 0) : 0;

    const maxSessionsAllowed = setsReq; // Dynamic SSOT: 2/2/3/3 sets
    const maxQuestionsAllowed = reqConf; // Dynamic SSOT: 12/14/24/27 Qs

    const isRevisionMode = category === 'revision';

    // Check for Teacher-Assigned Practice (Assigned tracks bypass self-serve quotas and securely gate numerical focus)
    let isTeacherAssigned = false;
    let hasNumericalFocus = false;

    try {
      const assignedSnap = await adminDb.collection('assignedPractices').doc(`${studentCode}_${topicCode}`).get();
      if (assignedSnap.exists) {
        const aData = assignedSnap.data()!;
        if (aData.status === 'pending' && (Number(aData.setsCompleted) || 0) < (Number(aData.setsCount) || 1)) {
          isTeacherAssigned = true;
          hasNumericalFocus = aData.numericalFocus === true;
        }
      }
    } catch (e) {
      // silent fallback
    }

    // Earned Precision Sprint Gate (SSOT shared with dashboardMetrics.ts):
    // Completed setsReq practices with mastery in striking zone (70% - 89%) unlocks bonus Sprint (3 adaptive questions).
    const isSprintUnlocked = !isTeacherAssigned && !isRevisionMode && isTopicSprintEligible({
      practiceCount: completedPractices,
      mastery,
      setsRequired: setsReq,
    });

    const isPracticeLimitReached = !isTeacherAssigned && !isRevisionMode &&
      (isSprintUnlocked ? completedPractices >= setsReq + 1 : (completedPractices >= setsReq || practiceQuestionsAttempted >= reqConf + 3));

    // 0. Exam Reflection Gate: If student has an uncompleted exam reflection, gate practice until reflected!
    const pendingExamSnap = await adminDb.collection('reviews')
      .where('studentCode', '==', studentCode)
      .where('status', '==', 'student_review')
      .limit(1)
      .get()
      .catch(() => ({ empty: true, docs: [] } as any));

    if (!pendingExamSnap.empty) {
      const pendingDoc = pendingExamSnap.docs[0];
      const pendingExam = pendingDoc.data();
      const examRefDocId = pendingExam.examId || pendingDoc.id;

      // Check if student has ALREADY submitted their reflection in reviews or examReviews!
      const hasReasons = pendingExam.wrongAnswerReasons && Object.keys(pendingExam.wrongAnswerReasons).length > 0;
      const hasReviewedAt = Boolean(pendingExam.studentReviewedAt);

      let examReviewCompleted = hasReasons || hasReviewedAt;
      if (!examReviewCompleted) {
        const sCodeUpper = (studentCode || '').trim().toUpperCase();
        const examReviewDoc = await adminDb.collection('examReviews').doc(`${sCodeUpper}_${examRefDocId}`).get().catch(() => null);
        if (examReviewDoc && examReviewDoc.exists) {
          examReviewCompleted = true;
        }
      }

      if (examReviewCompleted) {
        // Auto-heal: student already submitted reflection! Unblock immediately
        const isAuto = getStudentMode(student.userData) === 'autonomous';
        await pendingDoc.ref.update({
          status: isAuto ? 'approved' : 'pending',
          autoHealedAt: new Date()
        }).catch(() => null);
      } else {
        return NextResponse.json({
          locked: true,
          lockType: 'exam_reflection_required',
          examId: examRefDocId,
          examName: pendingExam.examName || 'Scheduled Exam',
          message: `You have an incomplete mistake reflection for "${pendingExam.examName || 'Scheduled Exam'}". Please reflect on your exam errors before starting remedial practice.`
        }, { status: 200 });
      }
    }

    // 0. Lever 1: Autonomous Student Generative Reflection Gate
    // If student is in Autonomous Mode, require reflection on missed questions from previous session before continuing.
    const isAutonomous = getStudentMode(student.userData) === 'autonomous';
    if (isAutonomous && !isTeacherAssigned) {
      try {
        const lastPracticeSnap = await adminDb.collection('parentReviews')
          .where('studentCode', '==', studentCode)
          .where('topicCode', '==', topicCode)
          .where('type', '==', 'practice')
          .orderBy('createdAt', 'desc')
          .limit(1)
          .get();

        if (!lastPracticeSnap.empty) {
          const lastPractice = lastPracticeSnap.docs[0].data();
          if (lastPractice.reflectionRequiredByGate && !lastPractice.studentReviewCompletedAt) {
            const rawList = Array.isArray(lastPractice.questionDetails) && lastPractice.questionDetails.length > 0
              ? lastPractice.questionDetails
              : (Array.isArray(lastPractice.questions) ? lastPractice.questions : []);
            const missedQuestions = rawList.filter((q: any) => !q.isCorrect);
            return NextResponse.json({
              locked: true,
              lockType: 'reflection_required',
              reviewId: lastPracticeSnap.docs[0].id,
              practiceSessionId: lastPractice.practiceSessionId || lastPracticeSnap.docs[0].id,
              scorePercent: lastPractice.scorePercent,
              wrongCount: (lastPractice.total || 0) - (lastPractice.score || 0),
              questions: missedQuestions,
              message: 'Please complete your mistake reflection for the previous practice set before beginning a new set.'
            }, { status: 200 });
          }
        }
      } catch (gateErr) {
        console.warn('Autonomous reflection gate check warning:', gateErr);
      }
    }

    // 1. Quota Gate: Topic sets completed (bypassed if teacher explicitly assigned practice)
    if (isPracticeLimitReached) {
      return NextResponse.json({
        locked: true,
        requireTextbookStudy: true,
        lockType: 'quota_reached',
        message: `You have completed all practice sets (${completedPractices}/${setsReq}) for this topic. Self-directed practice is complete.`
      }, { status: 200 });
    }

    // 2. Anti-Rushing Deliberation / Cognitive Cooldown Lock
    if (cooldownUntil && cooldownUntil > now && !isRevisionMode) {
      const minutesLeft = Math.ceil((cooldownUntil.getTime() - now.getTime()) / 60000);
      return NextResponse.json({
        locked: true,
        requireTextbookStudy: true,
        lockType: 'cooldown',
        cooldownUntil: cooldownUntil.toISOString(),
        message: `Deliberation cooldown active (${minutesLeft} min remaining). Deliberate and review your textbook notes before attempting practice again.`
      }, { status: 200 });
    }

    // 3. Daily Pacing Cap (Anti-Spam per Topic: Max 2 sessions, or 3 when Bonus Sprint Set 3 is unlocked; bypassed if teacher assigned)
    const effectiveMaxDailySessions = isSprintUnlocked ? maxSessionsAllowed + 1 : maxSessionsAllowed;
    if (!isTeacherAssigned && dailySessions >= effectiveMaxDailySessions && !isRevisionMode) {
      return NextResponse.json({
        locked: true,
        requireTextbookStudy: true,
        lockType: 'daily',
        message: `You have completed ${effectiveMaxDailySessions} practice sessions on this topic today. Please review your textbook notes and return tomorrow with a fresh mind.`
      }, { status: 200 });
    }

    // Active daily lock check
    if (dailyLockedUntil && dailyLockedUntil > now && !isRevisionMode) {
      return NextResponse.json({
        locked: true,
        requireTextbookStudy: true,
        lockType: 'daily',
        message: "You have completed multiple practice sets on this topic today without reaching mastery. Please rest, review your textbook notes, and return tomorrow to try again."
      }, { status: 200 });
    }

    // 4. Textbook study break removed (fixed 2 practices per topic)

    // F5 Refresh-to-Cherry-Pick Prevention:
    // Check if an in-progress attempt exists within the last 30 minutes with a non-empty questionIds array.
    const activeSnap = await adminDb.collection('practiceAttempts')
      .where('studentCode', '==', studentCode)
      .where('topicCode', '==', topicCode)
      .where('status', '==', 'in-progress')
      .get();

    const thirtyMinutesMs = 30 * 60 * 1000;
    const sortedActiveDocs = [...activeSnap.docs].sort((a, b) => {
      const aData = a.data();
      const bData = b.data();
      const aMs = aData.startedAt?.toDate ? aData.startedAt.toDate().getTime() : new Date(aData.startedAt || 0).getTime();
      const bMs = bData.startedAt?.toDate ? bData.startedAt.toDate().getTime() : new Date(bData.startedAt || 0).getTime();
      return bMs - aMs;
    });

    const reusableAttemptDoc = sortedActiveDocs.find(doc => {
      const d = doc.data();
      const startedAtMs = d.startedAt?.toDate ? d.startedAt.toDate().getTime() : new Date(d.startedAt || 0).getTime();
      const isWithin30Min = Number.isFinite(startedAtMs) && (now.getTime() - startedAtMs) <= thirtyMinutesMs;
      const categoryMatches = !d.category || d.category === category;
      return isWithin30Min && categoryMatches && Array.isArray(d.questionIds) && d.questionIds.length > 0;
    });

    if (reusableAttemptDoc) {
      const attemptData = reusableAttemptDoc.data();
      const existingIds: string[] = attemptData.questionIds;
      const lockedAnswersMap: Record<string, any> = (attemptData.lockedAnswers && typeof attemptData.lockedAnswers === 'object')
        ? attemptData.lockedAnswers
        : {};
      const questionRefs = existingIds.map((id: string) => adminDb.collection('questions').doc(id));
      const questionSnaps = questionRefs.length > 0 ? await adminDb.getAll(...questionRefs) : [];
      const reFetchedQuestions = questionSnaps
        .filter(s => s.exists)
        .map(s => ({ id: s.id, ...s.data() }));

      if (reFetchedQuestions.length > 0) {
        const sanitizedExisting = reFetchedQuestions.map((q: any) => {
          const base = sanitizePracticeQuestion(q);
          const locked = lockedAnswersMap[q.id];
          if (locked) {
            return {
              ...base,
              correctAnswer: locked.correctAnswer,
              correctAnswers: locked.correctAnswers,
              solution: locked.solution || ''
            };
          }
          return base;
        });
        let existingTopicName = (reFetchedQuestions[0] as any).topicName || (reFetchedQuestions[0] as any).topic || topicCode;
        if (existingTopicName === topicCode) {
          try {
            const sSnap = await adminDb.collection('syllabusTopicIndex').doc(topicCode).get();
            if (sSnap.exists) {
              const sData = sSnap.data()!;
              existingTopicName = sData.topicName || sData.title || sData.name || existingTopicName;
            }
          } catch {}
        }

        const reqConfidence = reqConf;
        const currentConfidence = masterySnap.exists ? (Number(masterySnap.data()!.confidence ?? questionsAttempted)) : 0;
        const isFullyMastered = (mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && currentConfidence >= reqConfidence);
        const isSprintWorkout = isSprintUnlocked && completedPractices === setsReq;

        return NextResponse.json({
          attemptId: reusableAttemptDoc.id,
          topicCode,
          topicName: existingTopicName,
          topicScope: 'standard',
          topicClassification: 'standard',
          targetQuestions: targetQuestions || 65,
          requiredConfidence: reqConfidence,
          setsRequired: setsReq,
          questionsPerSet: qPerSet,
          maxSessionsAllowed,
          currentSetNumber: dailySessions + 1,
          dailySessions,
          practiceQuestionsAttempted,
          isSrsRevision: isRevisionMode || undefined,
          totalQuestions: sanitizedExisting.length,
          maxQuestionsAvailable: sanitizedExisting.length,
          totalTopicPool: sanitizedExisting.length,
          questions: sanitizedExisting,
          lockedAnswers: lockedAnswersMap,
          needRequest: false,
          isEligibleToRequest: false,
          fullyMastered: isRevisionMode ? true : isFullyMastered,
          isSprint: isSprintWorkout,
          availableNew: sanitizedExisting.length,
          requestedSize: sanitizedExisting.length,
          masteryAtStart: mastery,
          totalAttemptedCount: questionsAttempted,
          idealTimeSeconds: sanitizedExisting.length * 75,
          fallbackUsed: false,
          resumedAttempt: true
        });
      }
    }

    // Close any stale/empty in-progress practice attempts before dealing a fresh set
    // If a stale attempt already had checked/locked answers, enforce a 30-min cooldown to prevent fishing for easier sets.
    if (!activeSnap.empty) {
      let abandonedWithCheckedAnswers = false;
      const batch = adminDb.batch();
      activeSnap.docs.forEach(doc => {
        const d = doc.data();
        const checkedCount = (d.lockedAnswers && typeof d.lockedAnswers === 'object') ? Object.keys(d.lockedAnswers).length : 0;
        if (checkedCount > 0) abandonedWithCheckedAnswers = true;
        batch.update(doc.ref, {
          status: 'completed',
          completedAt: new Date(),
          abandoned: true,
          abandonedWithCheckedAnswers: checkedCount > 0
        });
      });
      await batch.commit();

      if (abandonedWithCheckedAnswers && !isRevisionMode) {
        const cooldownDate = new Date(Date.now() + 30 * 60 * 1000);
        await adminDb.collection('studentTopicMastery').doc(masteryDocId).set({
          cooldownUntil: cooldownDate,
          updatedAt: new Date()
        }, { merge: true });
        return NextResponse.json({
          locked: true,
          requireTextbookStudy: true,
          lockType: 'cooldown',
          cooldownUntil: cooldownDate.toISOString(),
          message: 'Your previous practice set was abandoned after viewing answer explanations. A 30-minute cooldown has been applied before starting a new set.'
        }, { status: 200 });
      }
    }

    const isSprintWorkout = isSprintUnlocked && completedPractices === setsReq;
    // Grouped-topic SSOT: always deal canonical qPerSet (6/7/8/9) from syllabus; never let client override standard set size
    const finalSize = isRevisionMode
      ? (size || getSrsMicroSetSize(topicClassification))
      : (isSprintWorkout ? 3 : qPerSet);

    // 1.2 Fetch all questions for this topic (STRICTLY Canonical Objective Types: OSC, OMC, OAR, OTF, ONE, OFB)
    const rawTopicQuestions = await getQuestionsByTopic(topicCode);

    // Filter out non-objective types, quarantined items, qualitative ONE violations, and malformed MCQs with <2 options
    const validObjectiveQuestions = rawTopicQuestions.filter((q: any) => {
      if (!q.type || !isObjectiveType(q.type)) return false;
      if (isQuestionQuarantined(q)) return false;
      if (validateQuestion(q, 'objective').length > 0) return false;
      const consistencyAnomaly = evaluateQuestionConsistency(q, q.id);
      if (consistencyAnomaly && consistencyAnomaly.confidence === 'HIGH') return false;
      if (q.type === 'ONE' && isTopicPurelyQualitative(q.topicCode || topicCode, q.chapterName || q.chapterTitle, q.subject)) {
        return false;
      }
      if (q.type !== 'ONE' && q.type !== 'OFB') {
        if (!Array.isArray(q.options) || q.options.length < 2) {
          return false;
        }
      }
      return true;
    });

    // If teacher requested focus on numerical questions, filter/prioritize ONE type questions
    let candidatePool = validObjectiveQuestions;
    if (hasNumericalFocus) {
      const numericalQs = validObjectiveQuestions.filter((q: any) => q.type === 'ONE');
      if (numericalQs.length >= finalSize) {
        candidatePool = numericalQs;
      } else if (numericalQs.length > 0) {
        const otherQs = validObjectiveQuestions.filter((q: any) => q.type !== 'ONE');
        candidatePool = [...numericalQs, ...otherQs];
      }
    }

    // Strict SSOT: Student Practice sessions strictly pull ONLY from Practice vault
    // (including high-rigor/Olympiad questions).
    // Never leak Exam vault questions into practice.
    const allQuestions: any[] = candidatePool.filter(q => isQuestionInVault(q, 'practice'));

    let topicName = topicCode;
    if (allQuestions.length > 0) {
      topicName = (allQuestions[0] as any).topicName || (allQuestions[0] as any).topic || topicCode;
    }
    if (topicName === topicCode) {
      try {
        const sSnap = await adminDb.collection('syllabusTopicIndex').doc(topicCode).get();
        if (sSnap.exists) {
          const sData = sSnap.data()!;
          topicName = sData.topicName || sData.title || sData.name || topicName;
        }
      } catch {}
    }

    if (allQuestions.length === 0) {
      return NextResponse.json({
        topicCode,
        totalQuestions: 0,
        questions: [],
        needRequest: true,
        availableNew: 0,
        requestedSize: size,
        masteryAtStart: mastery,
        idealTimeSeconds: size * 75
      });
    }

    

    // SPACED REPETITION WORKOUT MODE (SRS): Unseen First + Recency Decay + Mistake Verification
    if (category === 'revision') {
      const srsMicroSize = getSrsMicroSetSize(topicClassification);
      const targetSize = size ? Number(size) : srsMicroSize;

      const attemptLogs = questionHistory.map((h: any) => ({
        questionId: h.questionId,
        questionCode: h.questionCode,
        isCorrect: h.wasCorrect,
        timestamp: h.seenAt
      }));

      const pickedSrsQuestions = selectSrsQuestions(allQuestions, attemptLogs, targetSize);
      const sanitizedQuestions = pickedSrsQuestions.map(sanitizePracticeQuestion);

      if (sanitizedQuestions.length > 0) {
        await adminDb.collection('practiceAttempts').add({
          studentCode,
          topicCode,
          category,
          status: 'in-progress',
          questionIds: sanitizedQuestions.map((q: any) => q.id),
          startedAt: new Date(),
          createdAt: new Date()
        });
      }

      const srsReqConfidence = reqConf;
      return NextResponse.json({
        topicCode,
        topicName,
        topicClassification: 'standard',
        targetQuestions: targetQuestions || 65,
        requiredConfidence: srsReqConfidence,
        setsRequired: setsReq,
        questionsPerSet: qPerSet,
        dailySessions,
        practiceQuestionsAttempted,
        isSrsRevision: true,
        totalQuestions: sanitizedQuestions.length,
        maxQuestionsAvailable: allQuestions.length,
        totalTopicPool: allQuestions.length,
        questions: sanitizedQuestions,
        needRequest: false,
        isEligibleToRequest: false,
        fullyMastered: true,
        availableNew: allQuestions.length,
        requestedSize: sanitizedQuestions.length,
        masteryAtStart: mastery,
        totalAttemptedCount: questionsAttempted,
        idealTimeSeconds: sanitizedQuestions.length * 75
      });
    }

    // 1.3 Sincerity-Proof Slot-Based Selection (Difficulty + Bloom's Taxonomy + Type Spread)
    const {
      selected: finalQuestions,
      missingRequirements
    } = PracticeService.selectSincerePracticeSet({
      allQuestions,
      questionHistory,
      targetSize: finalSize,
      mastery,
      completedPractices,
      hasNumericalFocus
    });

    // Deduplicate final questions
    let finalDeduplicatedQuestions = filterDistinctCandidates(finalQuestions);
    if (finalDeduplicatedQuestions.length === 0 && allQuestions.length > 0) {
      finalDeduplicatedQuestions = shuffleArray(allQuestions).slice(0, finalSize);
    }

    // Strip answers, solutions, and option-level correctness flags before sending to client
    const sanitizedQuestions = finalDeduplicatedQuestions.map(sanitizePracticeQuestion);

    let newAttemptId: string | undefined;
    if (sanitizedQuestions.length > 0) {
      const attemptRef = await adminDb.collection('practiceAttempts').add({
        studentCode,
        topicCode,
        category,
        status: 'in-progress',
        questionIds: sanitizedQuestions.map((q: any) => q.id),
        lockedAnswers: {},
        startedAt: new Date(),
        createdAt: new Date()
      });
      newAttemptId = attemptRef.id;
    }

    const reqConfidence = reqConf;
    const currentConfidence = masterySnap.exists ? (Number(masterySnap.data()!.confidence ?? questionsAttempted)) : 0;
    const isFullyMastered = (mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && currentConfidence >= reqConfidence);
    const resolvedScope = 'standard';

    return NextResponse.json({
      attemptId: newAttemptId,
      topicCode,
      topicName,
      topicScope: resolvedScope,
      topicClassification: resolvedScope,
      targetQuestions: targetQuestions || 65,
      requiredConfidence: reqConfidence,
      setsRequired: setsReq,
      questionsPerSet: qPerSet,
      maxSessionsAllowed,
      currentSetNumber: dailySessions + 1,
      dailySessions,
      practiceQuestionsAttempted,
      totalQuestions: sanitizedQuestions.length,
      maxQuestionsAvailable: allQuestions.length,
      totalTopicPool: allQuestions.length,
      questions: sanitizedQuestions,
      lockedAnswers: {},
      fullyMastered: isFullyMastered,
      isSprint: isSprintWorkout,
      requestedSize: finalSize,
      masteryAtStart: mastery,
      totalAttemptedCount: questionsAttempted,
      idealTimeSeconds: finalSize * 75,
      fallbackUsed: missingRequirements.length > 0
    });

  } catch (error: any) {
    console.error('API get practice error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const student = await verifyRole(req, 'student');
    if (!student) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    if (isStudentLimited(student)) {
      return NextResponse.json({ message: 'Access Denied. Limited Mode students do not have access to practice sessions.' }, { status: 403 });
    }

    const studentCode = student.userData?.studentCode;
    const studentName = student.userData?.name || 'Student';
    if (!studentCode) {
      return NextResponse.json({ message: 'Missing student identifier profile.' }, { status: 400 });
    }

    const body = await req.json();
    const { action, category, answers, durationSpent, awayTimeSeconds, cameraActive, violations, sessionId, proctoringViolationTriggered, disputedQuestionIds } = body;

    if (action === 'check_answer') {
      return await evaluateSinglePracticeAnswer(body, studentCode);
    }

    const topicCode = QuestionRepository.normalizeTopicCode(body.topicCode || '');

    if (!topicCode || !Array.isArray(answers)) {
      return NextResponse.json({ message: 'Missing required parameters (topicCode, answers).' }, { status: 400 });
    }

    // EXAM CONDUCTED ENFORCEMENT: Reject submissions for unconducted topics
    const { isTopicConductedForStudent } = await import('@/lib/studentDb');
    const topicCheck = await isTopicConductedForStudent(student.userData, topicCode);
    if (!topicCheck.conducted) {
      return NextResponse.json({
        message: 'Access Denied. Practice submission rejected. No exam has been conducted on this topic.'
      }, { status: 403 });
    }

    // Server-Side Timer Verification: Fetch active in-progress attempt BEFORE grading
    const activeSnap = await adminDb.collection('practiceAttempts')
      .where('studentCode', '==', studentCode)
      .where('topicCode', '==', topicCode)
      .where('status', '==', 'in-progress')
      .get();

    const clientDuration = Math.max(0, Number(durationSpent || 0));
    let verifiedDurationSpent = clientDuration;
    let lockedAnswersForGrading: Record<string, any> = {};
    if (!activeSnap.empty) {
      const sortedDocs = [...activeSnap.docs].sort((a, b) => {
        const aData = a.data();
        const bData = b.data();
        const aMs = aData.startedAt?.toDate ? aData.startedAt.toDate().getTime() : new Date(aData.startedAt || 0).getTime();
        const bMs = bData.startedAt?.toDate ? bData.startedAt.toDate().getTime() : new Date(bData.startedAt || 0).getTime();
        return bMs - aMs;
      });
      const activeData = sortedDocs[0].data();
      const startedAtMs = activeData.startedAt?.toDate
        ? activeData.startedAt.toDate().getTime()
        : new Date(activeData.startedAt || Date.now()).getTime();
      const serverElapsedSeconds = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
      verifiedDurationSpent = clientDuration > 0
        ? Math.min(clientDuration, serverElapsedSeconds + 2)
        : serverElapsedSeconds;

      if (activeData.lockedAnswers && typeof activeData.lockedAnswers === 'object') {
        lockedAnswersForGrading = activeData.lockedAnswers;
      }
    }

    // Anti-Replay SSOT Guard: Any question already checked via /check MUST be graded from its server-locked first answer.
    const verifiedAnswers = answers.map((ans: any) => {
      const locked = ans?.questionId ? lockedAnswersForGrading[ans.questionId] : null;
      if (locked) {
        return {
          ...ans,
          answer: locked.answer ?? ans.answer,
          selectedOptionText: locked.selectedOptionText ?? ans.selectedOptionText,
          optionsSnapshot: Array.isArray(locked.optionsSnapshot) && locked.optionsSnapshot.length > 0
            ? locked.optionsSnapshot
            : ans.optionsSnapshot
        };
      }
      return ans;
    });

    const result = await PracticeService.submitPracticeGrade({
      studentCode,
      studentName,
      topicCode,
      category,
      answers: verifiedAnswers,
      durationSpent: verifiedDurationSpent,
      awayTimeSeconds: Number(awayTimeSeconds || 0),
      cameraActive: cameraActive !== false,
      violations,
      sessionId,
      proctoringViolationTriggered: !!proctoringViolationTriggered,
      disputedQuestionIds: Array.isArray(disputedQuestionIds) ? disputedQuestionIds : []
    });

    // Close all in-progress practice attempts for this student & topic
    if (!activeSnap.empty) {
      const batch = adminDb.batch();
      activeSnap.docs.forEach(doc => {
        batch.update(doc.ref, {
          status: 'completed',
          completedAt: new Date()
        });
      });
      await batch.commit();
    }

    // Check if this practice fulfills a teacher-assigned practice
    try {
      const assignedRef = adminDb.collection('assignedPractices').doc(`${studentCode}_${topicCode}`);
      const assignedSnap = await assignedRef.get();
      if (assignedSnap.exists) {
        const aData = assignedSnap.data()!;
        if (aData.status === 'pending') {
          const newCompleted = (Number(aData.setsCompleted) || 0) + 1;
          const targetSets = Number(aData.setsCount) || 1;
          const isFinished = newCompleted >= targetSets;
          await assignedRef.update({
            setsCompleted: newCompleted,
            status: isFinished ? 'completed' : 'pending',
            completedAt: isFinished ? new Date() : null,
            updatedAt: new Date()
          });
        }
      }
    } catch (err) {
      console.warn('Failed to update assignedPractices after grading:', err);
    }

    // Invalidate topic coverage cache so admin dashboard immediately reflects updated mastery
    invalidateCache('topic-coverage');

    // Invalidate today's cached daily practice snapshots so newly submitted sessions appear immediately
    const todayIST = getDateKeyIST(new Date());
    void Promise.all([
      ReportCacheManager.invalidateReport(`daily_practice_wa_${todayIST}_8am`),
      ReportCacheManager.invalidateReport(`daily_practice_wa_${todayIST}_11pm`)
    ]).catch(() => {});

    return NextResponse.json({
      success: true,
      score: result.score,
      totalQuestions: result.totalQuestions,
      mastery: result.mastery,
      confidence: result.confidence,
      practiceNumber: result.practiceNumber,
      topicCode: result.topicCode,
      topicName: result.topicName,
      completedAt: result.completedAt,
      questions: result.questions,
      isRushedDisqualified: result.isRushedDisqualified,
      isIntegrityDisqualified: result.isIntegrityDisqualified,
      isVoided: result.isVoided,
      disqualificationReason: result.disqualificationReason
    });

  } catch (error: any) {
    console.error('API grade practice error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}


/**
 * Lever 1: Generative Student Mistake Reflection Endpoint
 * Submits structured pedagogical reflection for autonomous students before next practice.
 */
export async function postPracticeReflect(req: NextRequest) {
  try {
    const student = await verifyRole(req, 'student');
    if (!student) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }
    if (isStudentLimited(student)) {
      return NextResponse.json({ message: 'Access Denied. Limited Mode students do not have access.' }, { status: 403 });
    }

    const studentCode = student.userData?.studentCode;
    if (!studentCode) {
      return NextResponse.json({ message: 'Missing student identifier profile.' }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    if (!body || !body.reviewId || !Array.isArray(body.reflections) || body.reflections.length === 0) {
      return NextResponse.json({ message: 'Missing reviewId or reflections array.' }, { status: 400 });
    }

    const { reviewId, reflections } = body;
    const reviewRef = adminDb.collection('parentReviews').doc(reviewId);
    const reviewDoc = await reviewRef.get();
    if (!reviewDoc.exists) {
      return NextResponse.json({ message: 'Practice review document not found.' }, { status: 404 });
    }

    const reviewData = reviewDoc.data()!;
    if (reviewData.studentCode !== studentCode) {
      return NextResponse.json({ message: 'Forbidden. You do not own this practice record.' }, { status: 403 });
    }

    // Tier 2 Generative Reflection Validation
    const validCategories = new Set([
      'conceptual_misunderstanding',
      'calculation_error',
      'misread_question',
      'silly_mistake',
      'over_thinking',
      'guessed'
    ]);

    const repetitiveCharRegex = /(.)\1{4,}/;
    const bannedTestPhrases = [
      'asdf', 'qwerty', 'test', 'idk', "i don't know", "dont know", "i dont know",
      'wrong answer', 'made a mistake', 'nothing', 'skip', 'just guessed', 'abcdef', 'xyz'
    ];

    const sanitizedReflections: any[] = [];
    for (const r of reflections) {
      const questionCode = String(r.questionCode || r.questionId || '').trim();
      const category = String(r.category || '').trim().toLowerCase();
      const explanation = String(r.studentExplanation || r.explanation || '').trim();

      if (!validCategories.has(category)) {
        return NextResponse.json({
          message: `Invalid reflection category for question ${questionCode || 'unknown'}. Must be one of: conceptual_misunderstanding, calculation_error, misread_question, silly_mistake, over_thinking, guessed.`
        }, { status: 400 });
      }

      if (explanation.length < 25) {
        return NextResponse.json({
          message: `Reflection for question ${questionCode || 'item'} is too brief (${explanation.length} characters). Explain your reasoning in at least 25 characters.`
        }, { status: 400 });
      }

      if (explanation.length > 350) {
        return NextResponse.json({
          message: `Reflection for question ${questionCode || 'item'} exceeds 350 characters.`
        }, { status: 400 });
      }

      if (repetitiveCharRegex.test(explanation)) {
        return NextResponse.json({
          message: `Reflection for question ${questionCode || 'item'} contains repetitive characters. Please provide a genuine explanation.`
        }, { status: 400 });
      }

      const lowerExpl = explanation.toLowerCase();
      for (const phrase of bannedTestPhrases) {
        if (lowerExpl === phrase || lowerExpl.startsWith(phrase + ' ') || lowerExpl.endsWith(' ' + phrase)) {
          return NextResponse.json({
            message: `Please provide a genuine pedagogical explanation instead of '${phrase}'.`
          }, { status: 400 });
        }
      }

      sanitizedReflections.push({
        questionCode,
        category,
        studentExplanation: explanation,
        submittedAt: new Date().toISOString()
      });
    }

    const now = new Date();
    const updatePayload: any = {
      studentReflections: sanitizedReflections,
      studentReviewCompletedAt: now,
      reflectionStatus: 'completed',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    await reviewRef.update(updatePayload);

    return NextResponse.json({
      success: true,
      message: 'Reflection submitted successfully. You may now start your next practice set.'
    });
  } catch (error: any) {
    console.error('API postPracticeReflect error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

/**
 * Evaluates a single practice question server-side (1 Firestore read) and returns feedback without leaking keys upfront.
 */
async function evaluateSinglePracticeAnswer(body: any, studentCode: string) {
  const { questionId, answer, selectedOptionText, optionsSnapshot, attemptId } = body || {};
  if (!questionId || typeof questionId !== 'string') {
    return NextResponse.json({ message: 'Missing questionId parameter.' }, { status: 400 });
  }

  // Anti-Replay Server Lock: Locate the active in-progress practiceAttempt containing this question.
  let targetAttemptRef: FirebaseFirestore.DocumentReference | null = null;
  if (attemptId && typeof attemptId === 'string') {
    const ref = adminDb.collection('practiceAttempts').doc(attemptId);
    const snap = await ref.get();
    if (snap.exists) {
      const d = snap.data()!;
      if (d.studentCode === studentCode && d.status === 'in-progress' && Array.isArray(d.questionIds) && d.questionIds.includes(questionId)) {
        targetAttemptRef = ref;
      }
    }
  }
  if (!targetAttemptRef) {
    const activeSnap = await adminDb.collection('practiceAttempts')
      .where('studentCode', '==', studentCode)
      .where('status', '==', 'in-progress')
      .limit(10)
      .get();
    const matchedDoc = activeSnap.docs.find(d => {
      const data = d.data();
      return Array.isArray(data.questionIds) && data.questionIds.includes(questionId);
    });
    if (matchedDoc) {
      targetAttemptRef = matchedDoc.ref;
    }
  }

  const qSnap = await adminDb.collection('questions').doc(questionId).get();
  if (!qSnap.exists) {
    return NextResponse.json({ message: 'Question not found.' }, { status: 404 });
  }

  const qData = qSnap.data()!;
  const qType = qData.type || 'OSC';
  const { isMultiple, canonicalCorrect: resolvedCorrectAnswer } = EvaluationService.resolveCanonicalCorrect(qData);

  let isCorrect = evaluateQuestionAnswer(qType, answer, resolvedCorrectAnswer, qData.options);

  if (!isCorrect && selectedOptionText) {
    isCorrect = evaluateQuestionAnswer(qType, selectedOptionText, resolvedCorrectAnswer, qData.options);
  }

  if (!isCorrect && Array.isArray(optionsSnapshot) && optionsSnapshot.length > 0) {
    const mappedTexts = mapAnswerLettersToOptionTexts(answer, optionsSnapshot, isMultiple);
    if (mappedTexts.length > 0) {
      isCorrect = evaluateQuestionAnswer(qType, isMultiple ? mappedTexts : mappedTexts[0], resolvedCorrectAnswer, qData.options);
    }
  }

  const resolvedAnswer = (qData.correctAnswer !== undefined && qData.correctAnswer !== null && qData.correctAnswer !== '')
    ? qData.correctAnswer
    : (typeof resolvedCorrectAnswer === 'string' && resolvedCorrectAnswer !== ''
        ? resolvedCorrectAnswer
        : (Array.isArray(resolvedCorrectAnswer) && resolvedCorrectAnswer.length > 0
            ? resolvedCorrectAnswer.join(',')
            : (Array.isArray(qData.correctAnswers) && qData.correctAnswers.length > 0 ? qData.correctAnswers[0] : '')));

  const correctAnswers = Array.isArray(qData.correctAnswers) && qData.correctAnswers.length > 0
    ? qData.correctAnswers
    : (Array.isArray(resolvedCorrectAnswer) && resolvedCorrectAnswer.length > 0
        ? resolvedCorrectAnswer
        : (resolvedAnswer ? [resolvedAnswer] : []));

  const solution = qData.solution || qData.explanation || qData.solutionText || qData.explanationText || '';

  // Write-once transaction: if already checked/locked, return the original locked attempt unchanged.
  if (targetAttemptRef) {
    const txResult = await adminDb.runTransaction(async (tx) => {
      const aSnap = await tx.get(targetAttemptRef!);
      if (!aSnap.exists) return null;
      const aData = aSnap.data()!;
      const lockedMap = (aData.lockedAnswers && typeof aData.lockedAnswers === 'object') ? aData.lockedAnswers : {};
      if (lockedMap[questionId]) {
        return { alreadyLocked: true, lockedEntry: lockedMap[questionId] };
      }
      const newEntry = {
        answer: answer ?? '',
        selectedOptionText: selectedOptionText ?? '',
        optionsSnapshot: Array.isArray(optionsSnapshot) ? optionsSnapshot : [],
        isCorrect,
        correctAnswer: resolvedAnswer,
        correctAnswers,
        solution,
        checkedAt: new Date().toISOString()
      };
      tx.update(targetAttemptRef!, {
        [`lockedAnswers.${questionId}`]: newEntry
      });
      return { alreadyLocked: false, lockedEntry: newEntry };
    });

    if (txResult?.alreadyLocked && txResult.lockedEntry) {
      const e = txResult.lockedEntry;
      return NextResponse.json({
        alreadyLocked: true,
        lockedAnswer: e.answer,
        isCorrect: Boolean(e.isCorrect),
        correctAnswer: e.correctAnswer,
        correctAnswers: e.correctAnswers,
        solution: e.solution
      });
    }
  }

  return NextResponse.json({
    alreadyLocked: false,
    lockedAnswer: answer ?? '',
    isCorrect,
    correctAnswer: resolvedAnswer,
    correctAnswers,
    solution
  });
}

export async function postPracticeCheck(req: NextRequest) {
  try {
    const student = await verifyRole(req, 'student');
    if (!student) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }
    if (isStudentLimited(student)) {
      return NextResponse.json({ message: 'Access Denied. Limited Mode students do not have access to practice sessions.' }, { status: 403 });
    }

    const studentCode = student.userData?.studentCode;
    if (!studentCode) {
      return NextResponse.json({ message: 'Missing student identifier profile.' }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    return await evaluateSinglePracticeAnswer(body, studentCode);
  } catch (error: any) {
    console.error('API postPracticeCheck error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
