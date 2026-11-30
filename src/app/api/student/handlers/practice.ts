import { getStudentMode } from '@/types/user.types';
import { NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole, isStudentLimited } from '@/lib/auth';
import { QuestionRepository } from '@/repositories/question.repository';
import { PracticeService } from '@/services/practice.service';
import { shuffleArray, isObjectiveType, isSingleChoiceType, isMultipleChoiceType, isAssertionReasonType, isQuestionQuarantined, DEFAULT_ASSERTION_REASON_OPTIONS, isQuestionInVault, validateQuestion } from '@/lib/questionTypes';
import { evaluateQuestionConsistency } from '@/app/api/admin/questions/handlers/auditConsistency';
import { getDateKeyIST } from '@/lib/dateUtils';
import { getRequiredConfidence } from '@/lib/studentDb';
import { MASTERY_THRESHOLDS } from '@/lib/dashboardMetrics';
import { filterDistinctCandidates, areQuestionsTooSimilar } from '@/lib/questionSimilarity';
import { getSrsMicroSetSize, selectSrsQuestions } from '@/lib/srsRotation';
import { invalidateCache } from '@/lib/firebase/cache';
import { isTopicPurelyQualitative } from '@/lib/curriculumGuard';


async function getQuestionsByTopic(topicCode: string) {
  return QuestionRepository.getQuestionsByTopic(topicCode);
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

    // Check if maximum 3 practices completed limit has been reached
    const countSnap = await adminDb.collection('parentReviews')
      .where('studentCode', '==', studentCode)
      .where('topicCode', '==', topicCode)
      .where('type', '==', 'practice')
      .count()
      .get();
    const completedPractices = countSnap.data().count;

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

    let topicClassification = masterySnap.exists ? masterySnap.data()?.topicClassification : undefined;
    let targetQuestions = masterySnap.exists ? masterySnap.data()?.targetQuestions : undefined;
    if (!topicClassification || !targetQuestions) {
      try {
        const sSnap = await adminDb.collection('syllabusTopicIndex').doc(topicCode).get();
        if (sSnap.exists) {
          const sData = sSnap.data()!;
          topicClassification = topicClassification || sData.topicClassification;
          targetQuestions = targetQuestions || sData.targetQuestions;
        }
      } catch (e) {
        // silent fallback
      }
    }

    const now = new Date();
    const todayIST = getDateKeyIST(now);
    const isToday = lastPracticeDate === todayIST;
    const dailySessions = isToday ? (masterySnap.data()!.dailyPracticeSessionsCount || 0) : 0;
    const practiceQuestionsAttempted = masterySnap.exists ? (masterySnap.data()!.practiceQuestionsAttempted || 0) : 0;

    const maxSessionsAllowed = 2; // Fixed 2 practice tests per topic
    const maxQuestionsAllowed = 12; // Standard 2 sets x 6 Qs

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

    // Earned Set 3 Precision Sprint Gate:
    // If completedPractices === 2, check if student is in the striking zone (70% - 89%)
    // and demonstrated sincere deliberation (average time >= 25s per question). If so, unlock Set 3 (strictly 3 adaptive questions).
    const isSprintCandidate = !isTeacherAssigned && !isRevisionMode && completedPractices === 2 && mastery >= 70 && mastery < 90;
    let isSprintUnlocked = false;
    if (isSprintCandidate) {
      try {
        const prevReviewsSnap = await adminDb.collection('parentReviews')
          .where('studentCode', '==', studentCode)
          .where('topicCode', '==', topicCode)
          .where('type', '==', 'practice')
          .get();
        
        let totalDuration = 0;
        let totalQs = 0;
        prevReviewsSnap.forEach(d => {
          const rev = d.data();
          totalDuration += Number(rev.durationSpent || 0);
          totalQs += Number(rev.questionsCount || (rev.questions || rev.questionDetails || []).length || 6);
        });
        const avgDurationPerQ = totalQs > 0 ? (totalDuration / totalQs) : 30;
        if (avgDurationPerQ >= 25) {
          isSprintUnlocked = true;
        }
      } catch (e) {
        isSprintUnlocked = true;
      }
    }

    const isPracticeLimitReached = !isTeacherAssigned && !isRevisionMode && 
      (isSprintUnlocked ? completedPractices >= 3 : (completedPractices >= 2 || practiceQuestionsAttempted >= 15));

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
        message: 'You have completed both practice sets (2/2) for this topic. Self-directed practice is complete.'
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

    // 3. Daily Pacing Cap (Anti-Spam per Topic: Max 2 sessions for minor, 3 for medium/major, bypassed if teacher assigned)
    if (!isTeacherAssigned && dailySessions >= maxSessionsAllowed && !isRevisionMode) {
      return NextResponse.json({
        locked: true,
        requireTextbookStudy: true,
        lockType: 'daily',
        message: `You have completed ${maxSessionsAllowed} practice sessions on this topic today. Please review your textbook notes and return tomorrow with a fresh mind.`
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

    // Lock checks passed: silently close any existing in-progress practice attempts to allow seamless re-entry/retries
    const activeSnap = await adminDb.collection('practiceAttempts')
      .where('studentCode', '==', studentCode)
      .where('topicCode', '==', topicCode)
      .where('status', '==', 'in-progress')
      .get();
    
    if (!activeSnap.empty) {
      const batch = adminDb.batch();
      activeSnap.docs.forEach(doc => {
        batch.update(doc.ref, {
          status: 'completed',
          completedAt: new Date(),
          abandoned: true
        });
      });
      await batch.commit();
    }

    // Create a new in-progress attempt doc
    await adminDb.collection('practiceAttempts').add({
      studentCode,
      topicCode,
      status: 'in-progress',
      startedAt: new Date(),
      createdAt: new Date()
    });

    const isSprintWorkout = isSprintUnlocked && completedPractices === 2;
    const finalSize = isRevisionMode 
      ? (size || getSrsMicroSetSize(topicClassification)) 
      : (isSprintWorkout ? 3 : (size || 6));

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

    // Strict SSOT: Student Practice sessions strictly pull ONLY from Practice vault.
    // Never leak Exam vault or Foundation/Mock questions into practice.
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
      const sanitizedQuestions = pickedSrsQuestions.map((q: any) => {
        let assertion = q.assertion || '';
        let reason = q.reason || '';
        let options = q.options || [];

        if (isAssertionReasonType(q.type)) {
          if (!assertion && !reason && q.text) {
            const textStr = String(q.text);
            let assertionMatch = textStr.match(/Assertion\s*[:\-]?\s*([^R]*(?:R(?!eason)[^R]*)*)(?=Reason:|$)/i);
            let reasonMatch = textStr.match(/Reason\s*[:\-]?\s*(.*)$/is);
            if (assertionMatch && assertionMatch[1]) {
              assertion = assertionMatch[1].trim().replace(/^Assertion\s*[:\-]?\s*/i, '');
            }
            if (reasonMatch && reasonMatch[1]) {
              reason = reasonMatch[1].trim().replace(/^Reason\s*[:\-]?\s*/i, '');
            }
          }
          if (!options || options.length === 0) {
            options = [
              { text: 'Both A and R are true and R is the correct explanation of A', value: 'A' },
              { text: 'Both A and R are true but R is NOT the correct explanation of A', value: 'B' },
              { text: 'A is true but R is false', value: 'C' },
              { text: 'A is false but R is true', value: 'D' }
            ];
          }
        } else if (Array.isArray(options)) {
          options = options.map((opt: any) => (typeof opt === 'object' ? opt : { text: String(opt), value: String(opt) }));
        }

        return {
          id: q.id,
          questionCode: q.questionCode,
          text: q.text || q.assertion || '',
          type: q.type || 'OSC',
          options,
          assertion,
          reason,
          difficulty: q.difficulty || 'medium',
          bloomLevel: q.bloomLevel || 'Understand',
          correctAnswer: q.correctAnswer || '',
          correctAnswers: q.correctAnswers || [],
          solution: q.solution || q.explanation || ''
        };
      });

      const srsReqConfidence = getRequiredConfidence(topicClassification, targetQuestions);
      return NextResponse.json({
        topicCode,
        topicName,
        topicClassification: 'standard',
        targetQuestions: 90,
        requiredConfidence: srsReqConfidence,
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

    // 1.3 Separate questions by priority and difficulty
    const eligibleNewByDiff: Record<string, any[]> = { easy: [], medium: [], hard: [] };
    const eligibleWrongByDiff: Record<string, any[]> = { easy: [], medium: [], hard: [] };
    const eligibleCorrectByDiff: Record<string, any[]> = { easy: [], medium: [], hard: [] };

    allQuestions.forEach((q: any) => {
      const eligible = PracticeService.isQuestionEligible(q.id, questionHistory);
      const priority = PracticeService.getQuestionPriority(q.id, questionHistory);
      const rawDiff = String(q.difficulty || '').trim().toLowerCase();
      const diff = (rawDiff === 'easy' || rawDiff === 'medium' || rawDiff === 'hard') ? rawDiff : 'medium';
      
      if ((priority === 1 || priority === 2) && eligible) {
        if (priority === 2) {
          const record = questionHistory.find((h: any) => h.questionId === q.id);
          if (record && record.wasCorrect === false) {
            eligibleNewByDiff[diff].push(q);
          }
        } else {
          eligibleNewByDiff[diff].push(q);
        }
      }
      else if (priority === 3 && eligible) eligibleWrongByDiff[diff].push(q);
      else if (priority === 4 && eligible) eligibleCorrectByDiff[diff].push(q);
    });

    // 1.4 Compute counts
    const difficultyDist = PracticeService.getDifficultyDistribution(mastery, category === 'revision', questionsAttempted);
    const categoryDist = PracticeService.getCategoryDistribution(category);
    const missingRequirements: any[] = [];

    // Redirections if difficulties are completely missing
    const hasEasy = (eligibleNewByDiff.easy.length + eligibleWrongByDiff.easy.length + eligibleCorrectByDiff.easy.length) > 0;
    const hasMedium = (eligibleNewByDiff.medium.length + eligibleWrongByDiff.medium.length + eligibleCorrectByDiff.medium.length) > 0;
    const hasHard = (eligibleNewByDiff.hard.length + eligibleWrongByDiff.hard.length + eligibleCorrectByDiff.hard.length) > 0;

    if (!hasMedium && difficultyDist.medium > 0) {
      difficultyDist.easy += difficultyDist.medium;
      difficultyDist.medium = 0;
      missingRequirements.push({
        type: 'new_questions',
        difficulty: 'medium',
        bloomLevel: 'Understand',
        count: 3,
        priority: 'medium',
        reason: 'No medium difficulty questions available for this topic'
      });
    }

    if (!hasHard && difficultyDist.hard > 0) {
      const toEasy = Math.floor(difficultyDist.hard / 2);
      const toMedium = difficultyDist.hard - toEasy;
      difficultyDist.easy += toEasy;
      difficultyDist.medium += toMedium;
      difficultyDist.hard = 0;
      missingRequirements.push({
        type: 'new_questions',
        difficulty: 'hard',
        bloomLevel: 'Analyze',
        count: 2,
        priority: 'medium',
        reason: 'No hard difficulty questions available for advanced practice'
      });
    }

    let easyNeeded = Math.round(finalSize * difficultyDist.easy / 100);
    let mediumNeeded = Math.round(finalSize * difficultyDist.medium / 100);
    let hardNeeded = finalSize - easyNeeded - mediumNeeded;

    const easyAvailable = eligibleNewByDiff.easy.length + eligibleWrongByDiff.easy.length + eligibleCorrectByDiff.easy.length;
    const mediumAvailable = eligibleNewByDiff.medium.length + eligibleWrongByDiff.medium.length + eligibleCorrectByDiff.medium.length;
    const hardAvailable = eligibleNewByDiff.hard.length + eligibleWrongByDiff.hard.length + eligibleCorrectByDiff.hard.length;

    if (easyNeeded > easyAvailable && easyAvailable > 0) easyNeeded = easyAvailable;
    if (mediumNeeded > mediumAvailable && mediumAvailable > 0) mediumNeeded = mediumAvailable;
    if (hardNeeded > hardAvailable && hardAvailable > 0) hardNeeded = hardAvailable;


    // Helper to prioritize conceptual depth, word problems, and math formulas over trivial recall, while capping OTF (True/False)
    const prioritizeCognitiveDepth = (pool: any[], currentSelected: any[], maxOtf = 1): any[] => {
      const currentOtfCount = currentSelected.filter((q: any) => q.type === 'OTF' || q.type === 'true_false').length;
      
      const scored = pool.map((q: any) => {
        const isOtf = q.type === 'OTF' || q.type === 'true_false';
        const text = String(q.text || q.assertion || '');
        const isMath = text.includes('\\frac') || text.includes('\\sqrt') || text.includes('\\int') || text.includes('=') || /[0-9]+\s*[\+\-\*\/]\s*[0-9]+/.test(text);
        const isNum = q.type === 'ONE' || q.type === 'numerical' || q.isNumerical;
        const isAr = q.type === 'OAR' || q.type === 'assertion_reason';
        const isMulti = q.type === 'OMC' || q.type === 'multiple_mcq';

        let weight = 10;
        if (isNum || (isMath && !isOtf)) weight = 40;
        else if (isAr || isMulti || text.length > 140) weight = 35;
        else if (text.length > 80) weight = 25;
        else if (isOtf) weight = 2;

        const jitter = Math.random() * 12;
        return { q, score: weight + jitter, isOtf };
      });

      const nonOtf = scored.filter(s => !s.isOtf);
      const otf = scored.filter(s => s.isOtf);

      let allowed: any[];
      if (currentOtfCount >= maxOtf && nonOtf.length > 0) {
        allowed = nonOtf;
      } else {
        allowed = [...nonOtf, ...otf];
      }

      allowed.sort((a, b) => b.score - a.score);
      return allowed.map(s => s.q);
    };

    const selectForDifficulty = (
      needed: number,
      newPool: any[],
      wrongPool: any[],
      correctPool: any[],
      existingSelected: any[]
    ) => {
      if (needed <= 0) return [];
      const selected: any[] = [];
      const currentSelected = [...existingSelected];

      const newCount = Math.round(needed * categoryDist.new / 100);
      const wrongCount = Math.round(needed * categoryDist.wrong / 100);
      const correctCount = needed - newCount - wrongCount;

      const pickFromPool = (pool: any[], count: number) => {
        if (count <= 0) return;
        const prioritized = prioritizeCognitiveDepth(pool, currentSelected, 1);
        const distinct = filterDistinctCandidates(prioritized, currentSelected);
        const picked = distinct.slice(0, count);
        selected.push(...picked);
        currentSelected.push(...picked);
      };

      pickFromPool(newPool, newCount);
      pickFromPool(wrongPool, wrongCount);
      pickFromPool(correctPool, correctCount);

      // If still need more to reach 'needed' from this difficulty
      if (selected.length < needed) {
        const pool = [...newPool, ...wrongPool, ...correctPool];
        const prioritized = prioritizeCognitiveDepth(pool, currentSelected, 1);
        const distinct = filterDistinctCandidates(prioritized, currentSelected);
        const extra = distinct.slice(0, needed - selected.length);
        selected.push(...extra);
        currentSelected.push(...extra);
      }

      return selected;
    };

    const finalQuestions: any[] = [];
    const easyQuestions = selectForDifficulty(easyNeeded, eligibleNewByDiff.easy, eligibleWrongByDiff.easy, eligibleCorrectByDiff.easy, finalQuestions);
    finalQuestions.push(...easyQuestions);

    const mediumQuestions = selectForDifficulty(mediumNeeded, eligibleNewByDiff.medium, eligibleWrongByDiff.medium, eligibleCorrectByDiff.medium, finalQuestions);
    finalQuestions.push(...mediumQuestions);

    const hardQuestions = selectForDifficulty(hardNeeded, eligibleNewByDiff.hard, eligibleWrongByDiff.hard, eligibleCorrectByDiff.hard, finalQuestions);
    finalQuestions.push(...hardQuestions);

    if (finalQuestions.length < finalSize) {
      const allEligible = [
        ...eligibleNewByDiff.easy, ...eligibleNewByDiff.medium, ...eligibleNewByDiff.hard,
        ...eligibleWrongByDiff.easy, ...eligibleWrongByDiff.medium, ...eligibleWrongByDiff.hard,
        ...eligibleCorrectByDiff.easy, ...eligibleCorrectByDiff.medium, ...eligibleCorrectByDiff.hard
      ];
      if (allEligible.length > 0) {
        const prioritized = prioritizeCognitiveDepth(allEligible, finalQuestions, 1);
        const distinctEligible = filterDistinctCandidates(prioritized, finalQuestions);
        const additionalNeeded = finalSize - finalQuestions.length;
        finalQuestions.push(...distinctEligible.slice(0, additionalNeeded));
      }
      
      // Secondary fallback: pull from all available topic questions (including seen/unseen)
      if (finalQuestions.length < finalSize && allQuestions.length > 0) {
        const prioritizedAll = prioritizeCognitiveDepth(allQuestions, finalQuestions, 1);
        const distinctAll = filterDistinctCandidates(prioritizedAll, finalQuestions);
        if (distinctAll.length > 0) {
          const additionalNeeded = finalSize - finalQuestions.length;
          finalQuestions.push(...distinctAll.slice(0, additionalNeeded));
        }
      }
    }

    // Shuffle final questions
    let finalDeduplicatedQuestions = filterDistinctCandidates(shuffleArray(finalQuestions));
    if (finalDeduplicatedQuestions.length === 0 && allQuestions.length > 0) {
      finalDeduplicatedQuestions = shuffleArray(allQuestions).slice(0, finalSize);
    }

    // Strip answers or pass them selectively. For topic practice mode, the client needs correctAnswer/correctAnswers for immediate feedback.
    const sanitizedQuestions = finalDeduplicatedQuestions.map((q: any) => {
      let assertion = q.assertion || '';
      let reason = q.reason || '';
      let options = q.options || [];

      if (isAssertionReasonType(q.type)) {
        // Parse from text if assertion/reason are empty
        if (!assertion && !reason && q.text) {
          const textStr = String(q.text);
          let assertionMatch = textStr.match(/Assertion\s*[:\-]?\s*([^R]*(?:R(?!eason)[^R]*)*)(?=Reason:|$)/i);
          let reasonMatch = textStr.match(/Reason\s*[:\-]?\s*(.*)$/is);

          if (assertionMatch && assertionMatch[1]) {
            assertion = assertionMatch[1].trim().replace(/^Assertion\s*[:\-]?\s*/i, '');
          }
          if (reasonMatch && reasonMatch[1]) {
            reason = reasonMatch[1].trim().replace(/^Reason\s*[:\-]?\s*/i, '');
          }

          if (!assertion && q.text) {
            let parts = textStr.split(/Reason:|R\./i);
            if (parts.length >= 2) {
              assertion = parts[0].replace(/Assertion:|A\./i, '').trim();
              reason = parts[1].trim();
            } else {
              assertion = textStr;
            }
          }
        }

        // Standard Options for assertion_reason questions
        if (!options || options.length === 0) {
          options = DEFAULT_ASSERTION_REASON_OPTIONS.map((optText, idx) => ({
            text: optText,
            value: String.fromCharCode(65 + idx)
          }));
        }
      } else if (Array.isArray(options)) {
        options = options.map((opt: any) => (typeof opt === 'object' ? opt : { text: String(opt), value: String(opt) }));
      }

      return {
        id: q.id,
        questionCode: q.questionCode,
        text: q.text || q.assertion || '',
        type: q.type || 'OSC',
        options: options,
        assertion: assertion,
        reason: reason,
        difficulty: q.difficulty || 'medium',
        bloomLevel: q.bloomLevel || 'Understand',
        correctAnswer: q.correctAnswer || '',
        correctAnswers: q.correctAnswers || [],
        solution: q.solution || q.explanation || q.solutionText || q.explanationText || ''
      };
    });

    const reqConfidence = getRequiredConfidence(topicClassification, targetQuestions);
    const currentConfidence = masterySnap.exists ? (Number(masterySnap.data()!.confidence ?? questionsAttempted)) : 0;
    const isFullyMastered = (mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && currentConfidence >= reqConfidence);
    const resolvedScope = 'standard';

    return NextResponse.json({
      topicCode,
      topicName,
      topicScope: resolvedScope,
      topicClassification: resolvedScope,
      targetQuestions: 90,
      requiredConfidence: reqConfidence,
      maxSessionsAllowed,
      currentSetNumber: dailySessions + 1,
      dailySessions,
      practiceQuestionsAttempted,
      totalQuestions: sanitizedQuestions.length,
      maxQuestionsAvailable: allQuestions.length,
      totalTopicPool: allQuestions.length,
      questions: sanitizedQuestions,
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
    const { action, category, answers, durationSpent, violations, sessionId, proctoringViolationTriggered, disputedQuestionIds } = body;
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

    const result = await PracticeService.submitPracticeGrade({
      studentCode,
      studentName,
      topicCode,
      category,
      answers,
      durationSpent: Number(durationSpent || 0),
      violations,
      sessionId,
      proctoringViolationTriggered: !!proctoringViolationTriggered,
      disputedQuestionIds: Array.isArray(disputedQuestionIds) ? disputedQuestionIds : []
    });

    // Close the in-progress practice attempt
    const activeSnap = await adminDb.collection('practiceAttempts')
      .where('studentCode', '==', studentCode)
      .where('topicCode', '==', topicCode)
      .where('status', '==', 'in-progress')
      .limit(1)
      .get();
    
    if (!activeSnap.empty) {
      await activeSnap.docs[0].ref.update({
        status: 'completed',
        completedAt: new Date()
      });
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

    return NextResponse.json({
      success: true,
      score: result.score,
      totalQuestions: result.totalQuestions,
      mastery: result.mastery,
      confidence: result.confidence,
      questions: result.questions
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

    const batch = adminDb.batch();
    batch.update(reviewRef, updatePayload);
    const subRef = adminDb.collection('practiceSubmissions').doc(reviewId);
    batch.update(subRef, updatePayload);
    await batch.commit();

    return NextResponse.json({
      success: true,
      message: 'Reflection submitted successfully. You may now start your next practice set.'
    });
  } catch (error: any) {
    console.error('API postPracticeReflect error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
