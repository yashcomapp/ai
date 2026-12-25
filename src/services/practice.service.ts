import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { evaluateQuestionAnswer, parseTopicCode, isMultipleChoiceType, parseAnswerList, toCanonicalQuestionType, shuffleArray } from '@/lib/questionTypes';
import { filterDistinctCandidates } from '@/lib/questionSimilarity';
import { evaluateQuestionPsychometrics, hasCrossQuestionLeakage } from '@/lib/psychometricGuard';
import { QuestionRepository } from '@/repositories/question.repository';
import { PracticeRepository } from '@/repositories/practice.repository';
import { TopicMasteryRecord, TopicRecommendation } from '@/types/practice.types';
import { IntegrityService } from '@/services/integrity.service';
import { MasteryService } from '@/services/mastery.service';
import { EvaluationService } from '@/services/evaluation.service';
import { invalidateCache } from '@/lib/firebase/cache';
import { evaluateSessionSincerity } from '@/lib/practiceTimeUtils';
import { calculateSrsSchedule } from '@/lib/srsRotation';
import { getRequiredConfidence, refreshStudentCorePartial } from '@/lib/studentDb';
import { incrementStudentSummaryPractice } from '@/lib/studentSummary';
import { patchMasterySummaryTopics } from '@/lib/studentMasterySummary';
import { MASTERY_THRESHOLDS } from '@/lib/dashboardMetrics';
import { fetchTopicIndexByCodes } from '@/lib/syllabusServerUtils';
import { assertCanonicalStudentCode, assertCanonicalTopicCode } from '@/lib/canonicalValidation';

// Mastery weights are owned by MasteryService.evaluateQuestionDelta (SSOT)

export class PracticeService {
  /**
   * Evaluates student mastery and topic data to recommend practice sets.
   */
  static getDifficultyDistribution(mastery: number, revisionMode: boolean, questionsAttempted?: number) {
    if (revisionMode) {
      return { easy: 0, medium: 40, hard: 60 };
    }
    // Challenging questions (100% hard) for practice should be given to any student who achieves mastery (>= 80) in less than 15 questions
    if (mastery >= 80 && questionsAttempted !== undefined && questionsAttempted < 15) {
      return { easy: 0, medium: 0, hard: 100 };
    }
    // Sincerity-Proof Pacing: Zero trivial recall (Easy) in standard practice; blend Conceptual (Medium) and High-Rigor (Hard)
    if (mastery < 30) return { easy: 0, medium: 70, hard: 30 };
    if (mastery < 60) return { easy: 0, medium: 60, hard: 40 };
    if (mastery < 85) return { easy: 0, medium: 40, hard: 60 };
    return { easy: 0, medium: 30, hard: 70 };
  }

  /**
   * Sincerity-Proof 6-Question Practice Set Builder.
   * Balances Difficulty, Bloom's Taxonomy, and Question Type diversity so that
   * only serious, sincere students (not casual guessers) can score 6/6.
   */
  static selectSincerePracticeSet(params: {
    allQuestions: any[];
    questionHistory: any[];
    targetSize: number;
    mastery: number;
    completedPractices: number;
    hasNumericalFocus?: boolean;
    weakSubtopicCodes?: string[];
  }): {
    selected: any[];
    missingRequirements: any[];
  } {
    const {
      allQuestions,
      questionHistory,
      targetSize,
      mastery,
      completedPractices,
      hasNumericalFocus = false,
      weakSubtopicCodes = [],
    } = params;
    const weakSubtopicSet = new Set(weakSubtopicCodes.map(c => String(c || '').trim()).filter(Boolean));

    if (!allQuestions || allQuestions.length === 0 || targetSize <= 0) {
      return { selected: [], missingRequirements: [] };
    }

    type SlotSpec = {
      label: string;
      preferredDiffs: string[];
      preferredBlooms: string[];
      preferredTypes: string[];
    };

    const normalizeBloom = (b?: string): string => {
      const s = String(b || '').trim().toLowerCase();
      if (s === 'remember' || s === 'recall') return 'Remember';
      if (s === 'understand' || s === 'comprehension') return 'Understand';
      if (s === 'apply' || s === 'application') return 'Apply';
      if (s === 'analyze' || s === 'analyse' || s === 'analysis') return 'Analyze';
      if (s === 'evaluate' || s === 'evaluation') return 'Evaluate';
      if (s === 'create' || s === 'synthesis') return 'Create';
      return 'Understand';
    };

    const slots: SlotSpec[] = [];
    if (targetSize === 3) {
      // Precision Sprint (Set 3): 1 Analytical + 2 High-Rigor Boss
      slots.push(
        { label: 'analytical', preferredDiffs: ['medium', 'hard'], preferredBlooms: ['Apply', 'Analyze'], preferredTypes: hasNumericalFocus ? ['ONE', 'OAR', 'OMC'] : ['OAR', 'OMC', 'OSC'] },
        { label: 'boss_1', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate', 'Create'], preferredTypes: hasNumericalFocus ? ['ONE', 'OMC'] : ['ONE', 'OMC', 'OSC'] },
        { label: 'boss_2', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate', 'Create'], preferredTypes: hasNumericalFocus ? ['ONE', 'OAR'] : ['OMC', 'OAR', 'ONE'] },
      );
    } else if (completedPractices >= 1 && mastery < 50) {
      // Set 2 Remedial Rigor: 3 Conceptual Repair (Medium, Understand/Apply) + 2 Analytical + 1 Boss Hard
      slots.push(
        { label: 'concept_1', preferredDiffs: ['medium'], preferredBlooms: ['Understand', 'Apply'], preferredTypes: ['OSC', 'OAR'] },
        { label: 'concept_2', preferredDiffs: ['medium'], preferredBlooms: ['Understand', 'Apply'], preferredTypes: ['OAR', 'OSC'] },
        { label: 'concept_3', preferredDiffs: ['medium'], preferredBlooms: ['Apply', 'Understand'], preferredTypes: hasNumericalFocus ? ['ONE', 'OSC'] : ['OSC', 'OMC'] },
        { label: 'analytical_1', preferredDiffs: ['medium', 'hard'], preferredBlooms: ['Apply', 'Analyze'], preferredTypes: ['OAR', 'OMC'] },
        { label: 'analytical_2', preferredDiffs: ['hard', 'medium'], preferredBlooms: ['Analyze', 'Apply'], preferredTypes: ['OMC', 'ONE', 'OAR'] },
        { label: 'boss_1', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate', 'Create'], preferredTypes: ['ONE', 'OMC', 'OSC'] },
      );
    } else if (completedPractices >= 1 && mastery >= 70) {
      // Set 2 High-Performer Mastery Gate: 1 Conceptual Trap + 2 Analytical + 3 High-Rigor Boss
      slots.push(
        { label: 'trap_1', preferredDiffs: ['medium'], preferredBlooms: ['Apply', 'Analyze'], preferredTypes: ['OAR', 'OSC'] },
        { label: 'analytical_1', preferredDiffs: ['hard', 'medium'], preferredBlooms: ['Analyze', 'Apply'], preferredTypes: ['OMC', 'OAR'] },
        { label: 'analytical_2', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate'], preferredTypes: ['OAR', 'OMC'] },
        { label: 'boss_1', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate', 'Create'], preferredTypes: ['ONE', 'OMC', 'OSC'] },
        { label: 'boss_2', preferredDiffs: ['hard'], preferredBlooms: ['Evaluate', 'Analyze', 'Create'], preferredTypes: ['OMC', 'ONE', 'OAR'] },
        { label: 'boss_3', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate', 'Create'], preferredTypes: hasNumericalFocus ? ['ONE', 'OMC'] : ['OSC', 'ONE', 'OMC'] },
      );
    } else {
      // Standard / Set 1 Diagnostic Baseline (2 Conceptual + 2 Analytical + 2 Boss Hard)
      slots.push(
        { label: 'concept_1', preferredDiffs: ['medium'], preferredBlooms: ['Understand', 'Apply'], preferredTypes: ['OSC', 'OAR'] },
        { label: 'concept_2', preferredDiffs: ['medium'], preferredBlooms: ['Apply', 'Understand'], preferredTypes: ['OAR', 'OSC'] },
        { label: 'analytical_1', preferredDiffs: ['medium', 'hard'], preferredBlooms: ['Apply', 'Analyze'], preferredTypes: ['OAR', 'OMC'] },
        { label: 'analytical_2', preferredDiffs: ['hard', 'medium'], preferredBlooms: ['Analyze', 'Apply'], preferredTypes: ['OMC', 'ONE', 'OAR'] },
        { label: 'boss_1', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate', 'Create'], preferredTypes: ['ONE', 'OMC', 'OSC'] },
        { label: 'boss_2', preferredDiffs: ['hard'], preferredBlooms: ['Analyze', 'Evaluate', 'Create'], preferredTypes: hasNumericalFocus ? ['ONE', 'OMC'] : ['OMC', 'ONE', 'OSC'] },
      );
    }

    // Pad or trim slots if a non-standard size is requested
    while (slots.length < targetSize) {
      slots.push({
        label: `extra_${slots.length + 1}`,
        preferredDiffs: ['hard', 'medium'],
        preferredBlooms: ['Apply', 'Analyze', 'Evaluate'],
        preferredTypes: ['OMC', 'OAR', 'ONE', 'OSC'],
      });
    }
    const activeSlots = slots.slice(0, targetSize);

    const hasFigureMedia = (q: any): boolean => {
      const t = String(q.text || q.assertion || '');
      if (t.includes('<svg') || t.includes('<img')) return true;
      return Boolean(q.imageUrl || q.figureUrl || q.mediaUrl || q.svg || q.diagram);
    };

    const selected: any[] = [];
    const selectedIds = new Set<string>();
    const typeCounts: Record<string, number> = {};
    const subtopicCounts: Record<string, number> = {};
    const oarAnswerCounts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
    let selectedFigureCount = 0;

    const annotatedPool = allQuestions.map((q: any) => {
      const rawDiff = String(q.difficulty || '').trim().toLowerCase();
      const diff = (rawDiff === 'easy' || rawDiff === 'medium' || rawDiff === 'hard') ? rawDiff : 'medium';
      const bloom = normalizeBloom(q.bloomLevel);
      const qType = toCanonicalQuestionType(q.type || 'OSC');
      const eligible = PracticeService.isQuestionEligible(q.id, questionHistory);
      const priority = PracticeService.getQuestionPriority(q.id, questionHistory);
      const text = String(q.text || q.assertion || '');
      const hasMath = text.includes('\\frac') || text.includes('\\sqrt') || text.includes('=') || /[0-9]+\s*[\+\-\*\/]\s*[0-9]+/.test(text);
      const psych = evaluateQuestionPsychometrics(q);
      const hasFigure = hasFigureMedia(q) && !psych.hasFigureLeak;
      return { q, diff, bloom, qType, eligible, priority, textLen: text.length, hasMath, psych, hasFigure };
    });

    const poolHasCleanFigure = annotatedPool.some(item => item.hasFigure);

    for (const slot of activeSlots) {
      const remaining = annotatedPool.filter(item => !selectedIds.has(item.q.id));
      if (remaining.length === 0) break;

      // Enforce near-duplicate protection AND cross-question answer/keyword leakage protection
      const distinctQs = new Set(
        filterDistinctCandidates(remaining.map(r => r.q), selected).map((q: any) => q.id)
      );
      const distinctCandidates = remaining.filter(r => distinctQs.has(r.q.id));
      const nonLeaking = distinctCandidates.filter(r => !hasCrossQuestionLeakage(r.q, selected));
      const poolToScore = nonLeaking.length > 0 ? nonLeaking : (distinctCandidates.length > 0 ? distinctCandidates : remaining);

      const scored = poolToScore.map(item => {
        let score = 0;

        // 1. Cooldown & History Priority
        if (item.eligible) score += 45;
        if (item.priority === 1) score += 30;
        else if (item.priority === 2) score += 22;
        else if (item.priority === 3) score += 16;
        else score -= 12;

        // 2. Difficulty Match
        const diffIdx = slot.preferredDiffs.indexOf(item.diff);
        if (diffIdx === 0) score += 55;
        else if (diffIdx > 0) score += 30;
        else if (item.diff === 'easy') score -= 45; // Strongly avoid trivial easy questions
        else score += 10;

        // 3. Bloom's Taxonomy Match
        const bloomIdx = slot.preferredBlooms.indexOf(item.bloom);
        if (bloomIdx === 0) score += 40;
        else if (bloomIdx > 0) score += 25;
        else if (item.bloom === 'Remember') score -= 35; // Penalize pure rote recall
        else if (['Analyze', 'Evaluate', 'Create'].includes(item.bloom)) score += 18;

        // 4. Question Type Rigor & Variety
        const typeIdx = slot.preferredTypes.indexOf(item.qType);
        if (hasNumericalFocus && item.qType === 'ONE') score += 50;
        if (typeIdx === 0) score += 35;
        else if (typeIdx > 0) score += 22;

        if (item.qType === 'OTF') score -= 110; // Eliminate 50% guessing traps unless no alternative
        else if (item.qType === 'OFB') score -= 18;

        const existingTypeCount = typeCounts[item.qType] || 0;
        if (item.qType === 'OSC' && existingTypeCount >= 2) score -= 28;
        else if (existingTypeCount >= 2) score -= 35;
        else if (existingTypeCount === 1) score -= 8;

        // 5. Conceptual Depth / Multi-step signal
        if (item.hasMath && item.qType !== 'OTF') score += 10;
        if (item.textLen > 120) score += 6;

        // 6. Psychometric Anti-Exploit Scoring (demote length-biased, odd-one-out, SVG-leaking, and OAR='A' heavy items)
        if (item.psych.hasFigureLeak) score -= 150;
        if (item.psych.isLengthBiased) score -= 65;
        if (item.psych.isOddOneOut) score -= 65;
        if (item.qType === 'OAR' && item.psych.oarAnswer) {
          const ans = item.psych.oarAnswer;
          if (ans === 'A') {
            if ((oarAnswerCounts.A || 0) >= 1) score -= 55;
            else score -= 10; // Mildly prefer B/C/D when available to counter bank-wide A skew
          } else {
            score += (oarAnswerCounts[ans] || 0) === 0 ? 35 : -35;
          }
        }

        // 6b. Visual / Figure-Based Guarantee: ensure at least 1 figure-based question per practice set
        if (poolHasCleanFigure && selectedFigureCount === 0 && item.hasFigure) {
          score += selected.length >= activeSlots.length - 1 ? 250 : 95;
        } else if (selectedFigureCount >= 1 && item.hasFigure) {
          // Avoid overloading a single short set with too many diagrams
          score -= selectedFigureCount >= 2 ? 40 : 10;
        }

        // 7. Subtopic Stratification & Weak-Subtopic Targeting
        // For grouped Mastery Units containing multiple subtopic tags, ensure broad coverage
        // in Set 1 and boost missed subtopics in Set 2 (no-op when all questions share 1 tag).
        const itemSubCode = String(item.q.subtopicCode || item.q.topicCode || '').trim();
        if (itemSubCode) {
          const seenSubCount = subtopicCounts[itemSubCode] || 0;
          if (completedPractices === 0) {
            // Set 1 baseline: favor uncovered subtopics first
            if (seenSubCount === 0) score += 28;
            else if (seenSubCount >= 2) score -= 18;
          } else if (weakSubtopicSet.size > 0) {
            // Set 2 adaptive: prioritize subtopics missed previously
            if (weakSubtopicSet.has(itemSubCode)) score += seenSubCount < 2 ? 32 : 8;
            else if (seenSubCount >= 1) score -= 14;
          }
        }

        // Small jitter for variety across students
        score += Math.random() * 6;
        return { item, score };
      });

      scored.sort((a, b) => b.score - a.score);
      const chosen = scored[0].item;
      selected.push(chosen.q);
      selectedIds.add(chosen.q.id);
      if (chosen.hasFigure) selectedFigureCount++;
      typeCounts[chosen.qType] = (typeCounts[chosen.qType] || 0) + 1;
      const chosenSubCode = String(chosen.q.subtopicCode || chosen.q.topicCode || '').trim();
      if (chosenSubCode) {
        subtopicCounts[chosenSubCode] = (subtopicCounts[chosenSubCode] || 0) + 1;
      }
      if (chosen.qType === 'OAR' && chosen.psych.oarAnswer) {
        oarAnswerCounts[chosen.psych.oarAnswer] = (oarAnswerCounts[chosen.psych.oarAnswer] || 0) + 1;
      }
    }

    const missingRequirements: any[] = [];
    const hardCount = annotatedPool.filter(i => i.diff === 'hard' && i.eligible).length;
    const higherOrderCount = annotatedPool.filter(i => ['Analyze', 'Evaluate', 'Create'].includes(i.bloom) && i.eligible).length;
    const figureCount = annotatedPool.filter(i => i.hasFigure).length;
    if (figureCount === 0) {
      missingRequirements.push({
        type: 'new_questions',
        difficulty: 'medium',
        bloomLevel: 'Analyze',
        count: 1,
        priority: 'medium',
        reason: 'Missing figure-based question in practice vault (at least 1 figure-based question required per practice set)',
      });
    }
    if (hardCount < 2) {
      missingRequirements.push({
        type: 'new_questions',
        difficulty: 'hard',
        bloomLevel: 'Analyze',
        count: 2 - hardCount,
        priority: 'medium',
        reason: 'Low hard difficulty question supply for sincerity-proof practice sets',
      });
    }
    if (higherOrderCount < 2) {
      missingRequirements.push({
        type: 'new_questions',
        difficulty: 'hard',
        bloomLevel: 'Evaluate',
        count: 2 - higherOrderCount,
        priority: 'medium',
        reason: 'Low Analyze/Evaluate Bloom question supply for practice sets',
      });
    }

    return {
      selected: shuffleArray(selected),
      missingRequirements,
    };
  }

  static getCategoryDistribution(category: string) {
    switch (category) {
      case 'needsAttention':
        return { new: 70, wrong: 30, correct: 0 };
      case 'continuePractice':
      case 'practicing':
        return { new: 50, wrong: 50, correct: 0 };
      case 'revision':
        return { new: 20, wrong: 0, correct: 80 };
      default:
        return { new: 50, wrong: 50, correct: 0 };
    }
  }

  static getQuestionPriority(questionId: string, questionHistory: any[]) {
    const record = questionHistory.find(h => h.questionId === questionId);
    if (!record) return 1; // Never seen
    const seenAt = record.seenAt?.toDate ? record.seenAt.toDate() : new Date(record.seenAt);
    const seenDaysAgo = (Date.now() - seenAt.getTime()) / (1000 * 60 * 60 * 24);
    if (seenDaysAgo > 30) return 2; // Seen long ago
    if (!record.wasCorrect) return 3; // Seen recently but wrong
    return 4; // Seen recently and correct
  }

  static isQuestionEligible(questionId: string, questionHistory: any[]) {
    const record = questionHistory.find(h => h.questionId === questionId);
    if (!record) return true;
    const lastSeen = record.seenAt?.toDate ? record.seenAt.toDate() : new Date(record.seenAt);
    const daysSince = (Date.now() - lastSeen.getTime()) / (1000 * 60 * 60 * 24);
    return daysSince >= 30; // Cooldown days
  }

  static parseTopicCode = parseTopicCode;

  /**
   * Orchestrates the grading transaction and updates mastery states.
   */
  static async submitPracticeGrade(params: {
    studentCode: string;
    studentId?: string;
    studentName: string;
    topicCode: string;
    category: string;
    answers: any[];
    durationSpent?: number;
    awayTimeSeconds?: number;
    cameraActive?: boolean;
    violations?: any;
    sessionId?: string;
    proctoringViolationTriggered?: boolean;
    disputedQuestionIds?: string[];
  }) {
    const {
      studentCode,
      studentId,
      studentName,
      topicCode,
      category,
      answers,
      durationSpent,
      awayTimeSeconds = 0,
      cameraActive = true,
      violations,
      sessionId,
      proctoringViolationTriggered,
      disputedQuestionIds = []
    } = params;
    assertCanonicalStudentCode(studentCode);
    assertCanonicalTopicCode(topicCode);
    const disputedSet = new Set((disputedQuestionIds || []).map(id => String(id).trim().toLowerCase()));

    const questionIds = answers.map(a => a.questionId).filter(Boolean);
    if (!questionIds.length) {
      throw new Error('No questions submitted.');
    }
    const questionRefs = questionIds.map(id => adminDb.collection('questions').doc(id));
    const questionSnaps = questionRefs.length > 0 ? await adminDb.getAll(...questionRefs) : [];

    const questionsMap = new Map<string, any>();
    questionSnaps.forEach(snap => {
      if (snap.exists) {
        questionsMap.set(snap.id, snap.data());
      }
    });

    const evaluations: any[] = [];
    let correctCount = 0;
    let disputedCount = 0;
    let questionsAttemptedDelta = 0;
    let questionsCorrectDelta = 0;
    let questionsWrongDelta = 0;
    let weightedPointsEarnedDelta = 0;
    let weightedPointsPossibleDelta = 0;
    let sessionHigherOrderAttempted = 0;

    answers.forEach(ans => {
      const qData = questionsMap.get(ans.questionId);
      if (!qData) return;

      const isDisputed = disputedSet.has(String(ans.questionId).toLowerCase()) || (qData.questionCode && disputedSet.has(String(qData.questionCode).toLowerCase()));
      if (isDisputed) disputedCount++;

      const { isMultiple, canonicalCorrect: resolvedCorrectAnswer } = EvaluationService.resolveCanonicalCorrect(qData);

      let isCorrect = false;
      if (!isDisputed) {
        // Pass 1: Standard answer evaluation against Firestore options
        isCorrect = evaluateQuestionAnswer(
          qData.type || 'OSC',
          ans.answer,
          resolvedCorrectAnswer,
          qData.options
        );

        // Pass 2: Check ans.selectedOptionText against resolvedCorrectAnswer and qData.options
        if (!isCorrect && ans.selectedOptionText) {
          isCorrect = evaluateQuestionAnswer(
            qData.type || 'OSC',
            ans.selectedOptionText,
            resolvedCorrectAnswer,
            qData.options
          );
        }

        // Pass 3: Check optionsSnapshot if present
        if (!isCorrect && Array.isArray(ans.optionsSnapshot) && ans.optionsSnapshot.length > 0) {
          if (isMultiple) {
            try {
              const letters = parseAnswerList(ans.answer);
              const mappedTexts = letters.map((l: string) => {
                if (/^[A-Z]$/i.test(l)) {
                  const idx = l.toUpperCase().charCodeAt(0) - 65;
                  if (idx >= 0 && idx < ans.optionsSnapshot.length) {
                    const opt = ans.optionsSnapshot[idx];
                    return typeof opt === 'object' && opt ? (opt.text || opt.value || '') : String(opt);
                  }
                }
                return l;
              });
              isCorrect = evaluateQuestionAnswer(qData.type || 'OSC', mappedTexts, resolvedCorrectAnswer, qData.options);
            } catch {}
          } else if (typeof ans.answer === 'string' && /^[A-Z]$/i.test(ans.answer)) {
            const idx = ans.answer.toUpperCase().charCodeAt(0) - 65;
            if (idx >= 0 && idx < ans.optionsSnapshot.length) {
              const opt = ans.optionsSnapshot[idx];
              const optText = typeof opt === 'object' && opt ? (opt.text || opt.value || '') : String(opt);
              if (optText) {
                isCorrect = evaluateQuestionAnswer(qData.type || 'OSC', optText, resolvedCorrectAnswer, qData.options);
              }
            }
          }
        }
      }

      // Authoritative Answer Key Guard: Never copy stale correctAnswers[] on single-choice questions
      const evalTypeUpper = String(qData.type || 'OSC').toUpperCase();
      const isEvalMulti = evalTypeUpper === 'OMC' || isMultipleChoiceType(evalTypeUpper);
      const resolvedAnswerForStorage = (qData.correctAnswer !== undefined && qData.correctAnswer !== null && qData.correctAnswer !== '')
        ? qData.correctAnswer
        : (typeof resolvedCorrectAnswer === 'string' && resolvedCorrectAnswer !== ''
            ? resolvedCorrectAnswer
            : (Array.isArray(resolvedCorrectAnswer) && resolvedCorrectAnswer.length > 0
                ? resolvedCorrectAnswer.join(',')
                : (isEvalMulti && Array.isArray(qData.correctAnswers) && qData.correctAnswers.length > 0 ? qData.correctAnswers[0] : '')));

      const canonicalCorrectAnswers = isEvalMulti
        ? (Array.isArray(qData.correctAnswers) && qData.correctAnswers.length > 0
            ? qData.correctAnswers
            : (resolvedAnswerForStorage ? String(resolvedAnswerForStorage).split(',').map((s: string) => s.trim()).filter(Boolean) : []))
        : undefined;

      evaluations.push({
        id: ans.questionId,
        questionCode: qData.questionCode,
        text: qData.text || qData.assertion || '',
        type: qData.type || 'OSC',
        options: (ans.optionsSnapshot && ans.optionsSnapshot.length > 0) ? ans.optionsSnapshot : (qData.options || []),
        assertion: qData.assertion || '',
        reason: qData.reason || '',
        solution: qData.solution || qData.explanation || qData.solutionText || qData.explanationText || '',
        difficulty: qData.difficulty || 'medium',
        bloomLevel: qData.bloomLevel || 'Understand',
        userAnswer: ans.selectedOptionText || ans.answer,
        correctAnswer: resolvedAnswerForStorage,
        ...(canonicalCorrectAnswers ? { correctAnswers: canonicalCorrectAnswers } : {}),
        isCorrect,
        isDisputed,
        examCategory: qData.examCategory || 'standard'
      });

      if (!isDisputed) {
        const delta = MasteryService.evaluateQuestionDelta({
          id: ans.questionId,
          difficulty: qData.difficulty || 'medium',
          bloomLevel: qData.bloomLevel || 'Understand',
          isCorrect,
          examCategory: qData.examCategory || 'standard'
        });

        if (delta.isPassed) correctCount++;
        questionsAttemptedDelta += delta.questionsAttemptedDelta;
        questionsCorrectDelta += delta.questionsCorrectDelta;
        questionsWrongDelta += delta.questionsWrongDelta;
        weightedPointsEarnedDelta += delta.weightedPointsEarnedDelta;
        weightedPointsPossibleDelta += delta.weightedPointsPossibleDelta;
        sessionHigherOrderAttempted += delta.higherOrderAttemptedDelta;
      }
    });

    const sessionIdToUse = sessionId || `sess_${Date.now()}`;
    const practiceExamCode = `PRACTICE_${topicCode}_${sessionIdToUse}`;
    const logId = `${studentCode}_${practiceExamCode}`;

    const parentReviewsRef = adminDb.collection('parentReviews').doc(logId);
    const docId = `${studentCode}_${topicCode}`;
    const docRef = adminDb.collection('studentTopicMastery').doc(docId);

    let finalMastery = 0;
    let finalConfidence = 0;
    let existingMastery = 0;
    let isAlreadySubmitted = false;
    let appliedHigherOrderCorrectDelta = 0;
    let appliedHigherOrderAttemptedDelta = 0;
    let updatedTopicSummaryData: any = null;

    // Fetch student profile to determine SRS activation (default off) and autonomous mode
    let studentDocData: any = {};
    if (studentId) {
      const directUserSnap = await adminDb.collection('users').doc(studentId).get();
      if (directUserSnap.exists) {
        studentDocData = directUserSnap.data() || {};
      }
    }
    if (!studentDocData || Object.keys(studentDocData).length === 0) {
      const studentUserSnap = await adminDb.collection('users')
        .where('studentCode', '==', studentCode)
        .where('role', '==', 'student')
        .limit(1)
        .get();
      studentDocData = !studentUserSnap.empty ? (studentUserSnap.docs[0].data() || {}) : {};
    }
    const isSrsEnabled = Boolean(studentDocData?.srsEnabled);
    const isAutonomous = studentDocData?.autonomous === true;
    const finalStudentName = studentName || studentDocData?.name || studentDocData?.displayName || studentCode;

    // Fetch topic index metadata from cached SSOT for classification and confidence thresholds
    const topicIndexMap = await fetchTopicIndexByCodes([topicCode]);
    let sData = topicIndexMap.get(topicCode) || null;
    if (!sData) {
      const parsed = parseTopicCode(topicCode);
      if (parsed && parsed.topicNumber && parsed.topicNumber.includes('.')) {
        const parts = parsed.topicNumber.split('.');
        if (parts.length > 2) {
          const parentNum = parts.slice(0, 2).join('.');
          const parentCode = `${parsed.boardCode}-${parsed.classNum}-${parsed.subjectCode}-${parsed.chapterNumber}-${parentNum}`;
          const pMap = await fetchTopicIndexByCodes([parentCode]);
          sData = pMap.get(parentCode) || null;
        }
      }
    }

    let topicName = topicCode;
    let subjectName = 'General';
    let chapterName = 'General';
    if (sData) {
      topicName = sData.topicName || sData.title || sData.name || topicName;
      subjectName = sData.subjectName || sData.subject || subjectName;
      chapterName = sData.chapterName || sData.chapterTitle || sData.chapter || (sData.chapterNumber ? (String(sData.chapterNumber).startsWith('Chapter') ? String(sData.chapterNumber) : `Chapter ${sData.chapterNumber}`) : chapterName);
    }
    const resolvedTopicName = topicName;

    const fallbackClassification = 'standard';
    const fallbackTargetQuestions = sData?.targetQuestions || 65;
    const fallbackRequiredConfidence = sData?.requiredConfidence || getRequiredConfidence(fallbackClassification, fallbackTargetQuestions);

    const totalDuration = Number(durationSpent) || 0;
    const totalEvalCount = evaluations.length || 1;
    const avgSecondsPerQ = totalDuration / totalEvalCount;

    const validQuestionsCount = Math.max(1, evaluations.length - disputedCount);
    const scorePercent = Math.min(100, Math.max(0, Math.round((correctCount / validQuestionsCount) * 100)));

    // Guarding Fence Invariant: Prevent scorePercent and correctCount divergence
    if (correctCount > 0 && scorePercent === 0) {
      throw new Error(`[CRITICAL INVARIANT] Practice score calculation error: correctCount is ${correctCount}/${validQuestionsCount} but scorePercent computed as 0%`);
    }

    // Dispute Score Inflation Guard:
    // For standard sets (length >= 4), block acceleration/advancement if disputedCount > 1 or validQuestionsCount < 4.
    // For 3-question sprints, block if disputedCount > 0.
    const isSprintSet = evaluations.length === 3;
    const isDisputeInflationBlocked = isSprintSet
      ? disputedCount > 0
      : (evaluations.length >= 4 && (disputedCount > 1 || validQuestionsCount < 4));

    const strengths: string[] = [];
    const needsAttention: string[] = [];
    evaluations.forEach(ev => {
      if (ev.isCorrect) {
        strengths.push(ev.text);
      } else {
        needsAttention.push(ev.text);
      }
    });

    let suspiciousLevel = 'green';
    let integrityScore = 100;
    if (violations) {
      const { integrityScore: calcScore } = IntegrityService.calculateScore(
        violations.tabOutCount || 0,
        {
          noFace: violations.noFaceCount || 0,
          lookingAway: violations.lookingAwayCount || 0,
          multipleFaces: violations.multipleFacesCount || 0,
          headMovement: violations.headMovementCount || 0,
          cellPhone: violations.cellPhoneCount || 0
        }
      );
      integrityScore = calcScore;

      const tabOut = violations.tabOutCount || 0;
      const otherViolations = (violations.noFaceCount || 0) + 
                             (violations.lookingAwayCount || 0) + 
                             (violations.multipleFacesCount || 0) + 
                             (violations.headMovementCount || 0);
      if (tabOut > 1 || (violations.noFaceCount || 0) > 2 || (violations.lookingAwayCount || 0) > 3 || (tabOut + otherViolations) > 4 || proctoringViolationTriggered) {
        suspiciousLevel = 'red';
      } else if (tabOut > 0 || otherViolations > 0) {
        suspiciousLevel = 'yellow';
      }
    }

    // Strict Proctoring Honesty Score:
    // Combines proctoring integrity, sustained away-time, and camera presence.
    const awaySeconds = Math.max(0, Number(awayTimeSeconds) || 0);
    const awayPenalty = awaySeconds > 10 ? Math.min(40, Math.ceil((awaySeconds - 10) / 15) * 10) : 0;
    let effectiveHonestyScore = Math.max(0, integrityScore - awayPenalty);
    if (cameraActive === false) {
      effectiveHonestyScore = Math.min(effectiveHonestyScore, 60);
      if (suspiciousLevel === 'green') suspiciousLevel = 'yellow';
    }
    if (effectiveHonestyScore < 75) {
      suspiciousLevel = 'red';
    }

    const isIntegrityGreen = suspiciousLevel === 'green' && !proctoringViolationTriggered && effectiveHonestyScore >= 90;

    // Evaluate Speed + Accuracy + Integrity Sincerity
    const sincerity = evaluateSessionSincerity({
      questions: evaluations,
      durationSpent: totalDuration,
      scorePercent,
      isIntegrityGreen
    });

    const isRushedSession = (totalDuration === 0 || sincerity.isSolvedTooFast);
    const isIntegrityDisqualified = suspiciousLevel === 'red' || effectiveHonestyScore < 75 || Boolean(proctoringViolationTriggered);
    const isDisqualified = isRushedSession || isIntegrityDisqualified;

    const disqualificationReason = isDisqualified
      ? (isRushedSession && isIntegrityDisqualified
          ? `Disqualified: Completed in ${totalDuration}s (< ${sincerity.minRealisticTimeSeconds}s minimum deliberation threshold) with red-level integrity/proctoring violations (Honesty: ${effectiveHonestyScore}%). Session voided and a 30-minute review cooldown has been applied.`
          : isRushedSession
            ? `Rushed practice session: Completed in ${totalDuration}s (< ${sincerity.minRealisticTimeSeconds}s minimum deliberation threshold). Session voided to preserve quota. A 30-minute review cooldown has been applied.`
            : `Integrity violation: Practice session flagged for red-level proctoring/integrity risk (Honesty score: ${effectiveHonestyScore}%${proctoringViolationTriggered ? ', proctoring threshold exceeded' : ''}). Session voided and a 30-minute review cooldown has been applied.`)
      : null;

    // Query existing count for this student across this topic AND child subtopics (SSOT parity with dashboardMetrics.ts)
    let practiceNumber = 1;
    try {
      const familySnap = await adminDb.collection('parentReviews')
        .where('studentCode', '==', studentCode)
        .where('type', '==', 'practice')
        .select('topicCode')
        .limit(500)
        .get();
      const familyCount = familySnap.docs.filter(d => {
        const tc = String(d.data().topicCode || '');
        return tc === topicCode || tc.startsWith(topicCode + '.');
      }).length;
      practiceNumber = familyCount + 1;
    } catch (cErr) {
      console.warn('Failed to calculate practice test sequence number:', cErr);
    }

    const now = new Date();
    const sessionStartedAt = new Date(Date.now() - (durationSpent || 0) * 1000);

    // ATOMIC SSOT TRANSACTION: Locks studentTopicMastery and parentReviews together
    await adminDb.runTransaction(async (tx) => {
      const pReviewSnap = await tx.get(parentReviewsRef);

      if (pReviewSnap.exists) {
        const existingDoc = pReviewSnap.data()!;
        finalMastery = existingDoc.finalMastery || existingDoc.masteryAfter || 0;
        finalConfidence = existingDoc.finalConfidence || 0;
        correctCount = existingDoc.correctCount ?? existingDoc.score ?? 0;
        existingMastery = existingDoc.masteryBefore || 0;
        
        evaluations.length = 0;
        evaluations.push(...(existingDoc.questions || existingDoc.questionDetails || []));
        isAlreadySubmitted = true;
        return;
      }

      const snap = await tx.get(docRef);
      const existing = snap.exists ? snap.data()! : null;
      existingMastery = existing ? (existing.mastery || 0) : 0;

      const defaultRecord = {
        studentCode,
        topicCode,
        mastery: 0,
        confidence: 0,
        questionsAttempted: 0,
        questionsCorrect: 0,
        questionsWrong: 0,
        weightedPointsEarned: 0,
        weightedPointsPossible: 0,
        lastExamCode: '',
        questionHistory: [] as any[],
        createdAt: now
      };
      const recordToUpdate = existing || defaultRecord;
      const updatedData = MasteryService.calculateTopicMasteryUpdate(
        recordToUpdate,
        evaluations,
        practiceExamCode,
        now,
        { skipPracticeAcceleration: true }
      );

      // Ensure classification and required confidence are populated
      if (!updatedData.topicClassification) {
        updatedData.topicClassification = (recordToUpdate as any).topicClassification || fallbackClassification;
      }
      if (!updatedData.targetQuestions) {
        updatedData.targetQuestions = (recordToUpdate as any).targetQuestions || fallbackTargetQuestions;
      }
      if (!updatedData.requiredConfidence) {
        updatedData.requiredConfidence = (recordToUpdate as any).requiredConfidence || fallbackRequiredConfidence;
      }

      const sessionAccuracy = evaluations.length > 0 ? (correctCount / evaluations.length) * 100 : 0;

      // Persist accurate practiceCount & preserve higher-order depth counters (computed by MasteryService.calculateTopicMasteryUpdate)
      updatedData.practiceCount = (Number(existing?.practiceCount || 0)) + (isDisqualified ? 0 : 1);
      if (isDisqualified) {
        updatedData.higherOrderCorrectCount = Number(existing?.higherOrderCorrectCount || 0);
        updatedData.higherOrderAttemptedCount = Number(existing?.higherOrderAttemptedCount || 0);
      }

      // Regular Topic Mastery System: Once a topic is mastered (>= 90% mastery AND confidence >= reqConf), it stays Mastered!
      const existingConf = existing ? (existing.confidence || (existing as any).verifiedAttempts || 0) : 0;
      const targetReqConf = updatedData.requiredConfidence || fallbackRequiredConfidence;
      const isMasteredTopic = Boolean(existing && existing.mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && existingConf >= targetReqConf);
      if (isMasteredTopic) {
        updatedData.mastery = Math.max(updatedData.mastery, MASTERY_THRESHOLDS.MASTERED_MIN);
      }

      // Non-Degradation Ratchet Invariant:
      // A high-performance practice session (sessionAccuracy >= 90% or sessionAccuracy >= existingMastery)
      // must NEVER reduce a student's topic mastery!
      if (sessionAccuracy >= MASTERY_THRESHOLDS.MASTERED_MIN || sessionAccuracy >= existingMastery) {
        updatedData.mastery = Math.max(updatedData.mastery, existingMastery);
      }

      // Pedagogically Calibrated Practice Mastery Progression:
      // Enforces 2-set depth (12 questions) and higher-order competence instead of easy shortcuts.
      if (!isDisqualified && !isDisputeInflationBlocked && sessionAccuracy >= 80) {
        let acceleratedMastery = updatedData.mastery;
        const isSprintSession = evaluations.length === 3;

        const setsReq = Number(sData?.setsRequired || (updatedData as any).setsRequired || 2);
        const qPerSet = Number(sData?.questionsPerSet || (updatedData as any).questionsPerSet || 6);
        const reqConf = Number(sData?.requiredConfidence || (updatedData as any).requiredConfidence || setsReq * qPerSet);
        (updatedData as any).setsRequired = setsReq;
        (updatedData as any).questionsPerSet = qPerSet;
        (updatedData as any).requiredConfidence = reqConf;

        if (isSprintSession) {
          // Bonus Precision Sprint: require 3/3 (100%) and !isRushedSession to clinch Mastered
          if (correctCount === 3) {
            acceleratedMastery = Math.max(acceleratedMastery, MASTERY_THRESHOLDS.MASTERED_MIN);
          }
        } else if (sessionAccuracy >= 100) {
          // 100% correct: Genuine remediation boost; clinch Mastered only on practiceNumber >= setsReq AND existingMastery >= 75
          const gain = Math.max(12, Math.round((100 - existingMastery) * 0.5));
          acceleratedMastery = Math.min(100, Math.max(updatedData.mastery, existingMastery + gain));
          if (practiceNumber >= setsReq && existingMastery >= 75) {
            acceleratedMastery = Math.max(acceleratedMastery, MASTERY_THRESHOLDS.MASTERED_MIN);
          }
        } else if (sessionAccuracy >= 80) {
          // 80%–99%: Modest positive progression capped at 88 unless weighted mastery itself reaches >= 90 on practiceNumber >= setsReq
          const gain = Math.max(5, Math.round((sessionAccuracy - existingMastery) * 0.35));
          const cappedProgression = Math.min(88, existingMastery + gain);
          if (practiceNumber >= setsReq && updatedData.mastery >= MASTERY_THRESHOLDS.MASTERED_MIN) {
            acceleratedMastery = Math.max(updatedData.mastery, cappedProgression);
          } else {
            acceleratedMastery = Math.max(Math.min(updatedData.mastery, 88), cappedProgression);
          }
        }

        updatedData.mastery = Math.min(100, Math.max(existingMastery, acceleratedMastery));
      }

      const gateSetsReq = Number(sData?.setsRequired || (updatedData as any).setsRequired || 2);
      const gateQPerSet = Number(sData?.questionsPerSet || (updatedData as any).questionsPerSet || 6);
      const gateReqConf = Number(sData?.requiredConfidence || (updatedData as any).requiredConfidence || gateSetsReq * gateQPerSet);

      // No Set-1 Mastery Certification: Cap early sets at 85 until practice quota/confidence is met
      if (!isMasteredTopic && practiceNumber < gateSetsReq && (updatedData.practiceQuestionsAttempted || 0) < gateReqConf) {
        updatedData.mastery = Math.min(updatedData.mastery, 85);
      }

      // Cognitive Depth Gate: Require >= 2 higher-order questions solved correctly to cross 90% when higher-order questions were attempted
      const hasHigherOrderAttempted =
        (updatedData.higherOrderAttemptedCount || 0) > 0 ||
        (updatedData.higherOrderCorrectCount || 0) > 0 ||
        sessionHigherOrderAttempted > 0;
      if (!isMasteredTopic && updatedData.mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && hasHigherOrderAttempted) {
        if ((updatedData.higherOrderCorrectCount || 0) < 2) {
          updatedData.mastery = 88;
        }
      }

      // Prevent dispute score inflation from advancing mastery above existingMastery
      if (isDisputeInflationBlocked && !isMasteredTopic) {
        updatedData.mastery = Math.min(updatedData.mastery, existingMastery);
      }

      // Re-calibrate confidence & weighted points after all mastery gates
      if (!isDisqualified) {
        if (updatedData.mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && ((updatedData.practiceCount || 0) >= gateSetsReq || (updatedData.practiceQuestionsAttempted || 0) >= gateReqConf)) {
          updatedData.confidence = Math.max(updatedData.confidence || 0, gateReqConf);
        }
        if (updatedData.weightedPointsPossible > 0) {
          updatedData.weightedPointsEarned = Math.round((updatedData.mastery / 100) * updatedData.weightedPointsPossible);
        }
      }

      // Enforce Deliberation & Integrity Gate: Disqualified sessions do NOT advance mastery/confidence & trigger 30-min cooldown
      if (isDisqualified) {
        if (!isMasteredTopic) {
          updatedData.mastery = existingMastery;
          updatedData.confidence = existing ? (existing.confidence || 0) : 0;
        }
        updatedData.cooldownUntil = new Date(Date.now() + 30 * 60 * 1000);
        updatedData.isRushedDisqualified = isRushedSession;
        updatedData.isIntegrityDisqualified = isIntegrityDisqualified;
      }

      // SRS interval scheduling: ONLY active if student explicitly has srsEnabled === true
      if (isSrsEnabled && !isDisqualified && !isDisputeInflationBlocked && (category === 'revision' || (isMasteredTopic && sessionAccuracy >= 80))) {
        const currentStage = Number(existing?.srsStage || 0);
        if (sessionAccuracy >= 80) {
          // Passed SRS review with flying colors -> advance to next spaced interval stage
          const nextStage = Math.min(5, currentStage + 1);
          const sched = calculateSrsSchedule(now, nextStage);
          updatedData.srsStage = nextStage;
          updatedData.lastRevisedAt = now;
          updatedData.nextReviewDate = sched.nextReviewDate;
          updatedData.mastery = Math.max(updatedData.mastery, MASTERY_THRESHOLDS.MASTERED_MIN);
        } else if (sessionAccuracy < 60) {
          // Concept retention degraded -> reset SRS stage to 0 to rebuild
          updatedData.srsStage = 0;
          updatedData.lastRevisedAt = now;
          if (!isMasteredTopic) {
            updatedData.mastery = Math.min(updatedData.mastery, 85);
          }
        } else {
          // 60-79%: Keep at current stage and set refreshed review interval
          const sched = calculateSrsSchedule(now, currentStage);
          updatedData.srsStage = currentStage;
          updatedData.lastRevisedAt = now;
          updatedData.nextReviewDate = sched.nextReviewDate;
        }
      }

      finalMastery = updatedData.mastery;
      finalConfidence = updatedData.confidence;

      if (isDisqualified) {
        questionsAttemptedDelta = 0;
        questionsCorrectDelta = 0;
        questionsWrongDelta = 0;
        weightedPointsEarnedDelta = 0;
        weightedPointsPossibleDelta = 0;
        appliedHigherOrderCorrectDelta = 0;
        appliedHigherOrderAttemptedDelta = 0;
      } else {
        questionsAttemptedDelta = (Number(updatedData.questionsAttempted) || 0) - (Number(existing?.questionsAttempted) || 0);
        questionsCorrectDelta = (Number(updatedData.questionsCorrect) || 0) - (Number(existing?.questionsCorrect) || 0);
        questionsWrongDelta = (Number(updatedData.questionsWrong) || 0) - (Number(existing?.questionsWrong) || 0);
        weightedPointsEarnedDelta = (Number(updatedData.weightedPointsEarned) || 0) - (Number(existing?.weightedPointsEarned) || 0);
        weightedPointsPossibleDelta = (Number(updatedData.weightedPointsPossible) || 0) - (Number(existing?.weightedPointsPossible) || 0);
        appliedHigherOrderCorrectDelta = (Number(updatedData.higherOrderCorrectCount) || 0) - (Number(existing?.higherOrderCorrectCount) || 0);
        appliedHigherOrderAttemptedDelta = (Number(updatedData.higherOrderAttemptedCount) || 0) - (Number(existing?.higherOrderAttemptedCount) || 0);
      }
      // Lever 1: Generative Reflection Gate for Autonomous students with missed questions
      const wrongCount = Math.max(0, validQuestionsCount - correctCount);
      const needsStudentReflection = wrongCount > 0 && scorePercent < 80;
      const reflectionRequiredByGate = isAutonomous && needsStudentReflection;

      // Construct ONE Single Source of Truth Session Payload
      const unifiedSessionPayload = {
        studentCode,
        practiceSessionId: logId,
        type: isDisqualified ? 'practice_voided' : 'practice',
        examType: 'practice',
        topicCode,
        topicName,
        subjectName,
        chapterName,
        scorePercent,
        percentage: scorePercent,
        correctCount,
        score: correctCount,
        total: validQuestionsCount,
        totalQuestions: validQuestionsCount,
        disputedCount,
        finalMastery,
        finalConfidence,
        masteryBefore: existingMastery,
        masteryAfter: finalMastery,
        masteryChange: finalMastery - existingMastery,
        durationSpent: totalDuration,
        idealTimeSeconds: sincerity.idealTimeSeconds,
        minRealisticTimeSeconds: sincerity.minRealisticTimeSeconds,
        sincerityPacingScore: sincerity.sincerityPacingScore,
        isFastFluency: sincerity.isFastFluency,
        isSolvedTooFast: sincerity.isSolvedTooFast,
        feedbackBadge: isDisqualified
          ? (isRushedSession ? '⚠️ Rushed Attempt (Voided)' : '🚫 Integrity Violation (Voided)')
          : (sincerity.feedbackBadge || null),
        parentAdvisory: isDisqualified
          ? (isRushedSession
              ? `This session was completed in only ${totalDuration}s, which is below the minimum genuine deliberation threshold (${sincerity.minRealisticTimeSeconds}s). The session has been voided to preserve your practice quota. Topic mastery has not advanced, and a 30-minute review cooldown has been applied.`
              : `This session was flagged for integrity/proctoring violations (Honesty score: ${effectiveHonestyScore}%). The session has been voided, topic mastery has not advanced, and a 30-minute review cooldown has been applied.`)
          : (sincerity.parentAdvisory || null),
        parentAdvisoryMr: isDisqualified
          ? (isRushedSession
              ? `हे सराव सत्र फक्त ${totalDuration} सेकंदात पूर्ण केले गेले, जे किमान विचारपूर्वक सोडवण्याच्या निकषांपेक्षा (${sincerity.minRealisticTimeSeconds} सेकंद) कमी आहे. तुमचा सराव कोटा सुरक्षित ठेवण्यासाठी हे सत्र रद्द (voided) केले गेले आहे आणि ३० मिनिटांचा विश्राम कालावधी लागू केला आहे.`
              : `या सराव सत्रादरम्यान प्रॉक्टरिंग/प्रामाणिकपणाच्या नियमांचे उल्लंघन आढळले (प्रामाणिकपणा गुण: ${effectiveHonestyScore}%). हे सत्र रद्द (voided) केले गेले असून विषय प्राविण्य वाढवले गेलेले नाही व ३० मिनिटांचा विश्राम कालावधी लागू केला आहे.`)
          : (sincerity.parentAdvisoryMr || null),
        suspiciousLevel,
        integrityScore,
        effectiveHonestyScore,
        awayTimeSeconds: awaySeconds,
        cameraActive: cameraActive !== false,
        strengths: strengths.slice(0, 3),
        needsAttention: needsAttention.slice(0, 3),
        startedAt: sessionStartedAt,
        createdAt: now,
        timestamp: now.toISOString(),
        submittedAt: now,
        completedAt: now,
        updatedAt: now,
        parentStatus: 'approved',
        status: 'approved',
        reviewedByActor: isAutonomous ? 'autonomous' : 'auto_approved',
        needsStudentReflection,
        reflectionRequiredByGate,
        reflectionStatus: reflectionRequiredByGate ? 'pending' : (needsStudentReflection ? 'optional' : 'not_needed'),
        studentReflections: [],
        studentReviewCompletedAt: null,
        practiceNumber: practiceNumber,
        questions: evaluations,
        questionDetails: evaluations.map(e => ({
          questionId: e.questionId || e.id || '',
          questionCode: e.questionCode || '',
          questionText: e.text || e.assertion || '',
          text: e.text || e.assertion || '',
          type: e.type || 'OSC',
          options: e.options || [],
          userAnswer: e.userAnswer ?? '',
          studentAnswer: e.userAnswer ?? '',
          correctAnswer: e.correctAnswer ?? '',
          ...(Array.isArray(e.correctAnswers) && e.correctAnswers.length > 0 ? { correctAnswers: e.correctAnswers } : {}),
          isCorrect: !!e.isCorrect,
          solution: e.solution || '',
          difficulty: e.difficulty || 'medium',
          bloomLevel: e.bloomLevel || 'Understand',
          marks: e.marks || 1
        })),
        answers: answers || {},
        results: evaluations.reduce((acc, ev) => ({ ...acc, [ev.code || ev.questionCode || ev.id]: ev.isCorrect }), {}),
        violations: violations || null,
        tabViolations: violations?.tabOutCount || 0,
        proctoringViolationTriggered: Boolean(proctoringViolationTriggered),
        isRushedDisqualified: isRushedSession,
        isIntegrityDisqualified,
        disqualificationReason
      };

      // Atomic Writes in Single Transaction: SSOT parentReviews and studentTopicMastery
      tx.set(parentReviewsRef, unifiedSessionPayload);
      tx.set(docRef, updatedData, { merge: true });
      updatedTopicSummaryData = updatedData;
    });

    if (!isAlreadySubmitted && updatedTopicSummaryData) {
      await patchMasterySummaryTopics(studentCode, { [topicCode]: updatedTopicSummaryData });
    }

    if (!isAlreadySubmitted) {
      // Write masteryExamLog document for audit trail
      try {
        await adminDb.collection('masteryExamLog').doc(logId).set({
          studentCode,
          examCode: practiceExamCode,
          examType: 'practice',
          topicsUpdated: 1,
          topicsFailed: 0,
          topicDeltas: {
            [topicCode]: {
              questionsAttemptedDelta,
              questionsCorrectDelta,
              questionsWrongDelta,
              weightedPointsEarnedDelta,
              weightedPointsPossibleDelta,
              higherOrderCorrectDelta: appliedHigherOrderCorrectDelta,
              higherOrderAttemptedDelta: appliedHigherOrderAttemptedDelta,
              masteryBefore: existingMastery,
              masteryAfter: finalMastery
            }
          },
          reversed: false,
          processedAt: new Date()
        });
      } catch (logErr) {
        console.warn('Failed to write masteryExamLog:', logErr);
      }

      if (!isDisqualified) {
        await incrementStudentSummaryPractice(studentCode, scorePercent, validQuestionsCount);
      }

      // Practice submissions are auto-approved; parent approval notifications are not used.
    }

    // Incrementally patch student_core cache (1 read) & invalidate derived dashboard/learning views
    try {
      await refreshStudentCorePartial(studentCode, {
        scope: 'practice',
        topicCode,
        logId,
        practiceReviewData: {
          topicCode,
          score: correctCount,
          totalMarks: evaluations.length - disputedCount,
          percentage: scorePercent,
          createdAt: now,
          type: isDisqualified ? 'practice_voided' : 'practice',
          practiceSetNumber: practiceNumber,
          studentCode,
        },
      });
    } catch (e) {}

    return {
      score: correctCount,
      totalQuestions: evaluations.length - disputedCount,
      disputedCount,
      mastery: finalMastery,
      confidence: finalConfidence,
      practiceNumber,
      topicCode,
      topicName: resolvedTopicName,
      completedAt: new Date().toISOString(),
      questions: evaluations,
      isRushedDisqualified: isDisqualified,
      isIntegrityDisqualified,
      isVoided: isDisqualified,
      disqualificationReason
    };
  }
}
