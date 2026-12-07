import { deriveScorePercent, deriveQuestionCount } from '@/lib/scoreUtils';
import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { getDateKeyIST } from '@/lib/dateUtils';
import { deriveTopicCodeFromQuestionCode, normalizeTopicCode } from '@/lib/questionTypes';
import { 
  StudentData, 
  QuotientResult, 
  QuotientComponentResult,
  ParameterCalculator, 
  ScoreResult 
} from '@/types/quotient.types';
import { evaluateSessionSincerity } from '@/lib/practiceTimeUtils';
import { isDemoUser, getRequiredConfidence } from '@/lib/studentDb';
import {
  calculateUnifiedMetrics,
  extractConductedTopicCodes,
  isExamConductedOrPast,
  MASTERY_THRESHOLDS,
  EXAM_ATTEMPT_SSOT_FIELDS,
  EVALUATION_SSOT_FIELDS,
  PRACTICE_REVIEW_SSOT_FIELDS,
  ASSIGNMENT_SSOT_FIELDS,
  INTEGRITY_SSOT_FIELDS,
  STUDENT_TOPIC_MASTERY_SSOT_FIELDS
} from '@/lib/dashboardMetrics';
import { getCachedSyllabusTopicsMap } from '@/lib/syllabusServerUtils';
import { getAssignmentsForBatches } from '@/services/exam.service';
import { getConductedTopicCodesForBatches, getConductedTopicCodesForStudent, resolveLeafTopicCodes } from '@/lib/conductedTopicsServerUtils';

export { MASTERY_THRESHOLDS };

// Strategy 1: Exam Performance & Absenteeism
export class ExamPerformanceCalculator implements ParameterCalculator {
  id = 'exam';
  name = 'Exam';
  weight = 0.30;

  calculate(data: StudentData): ScoreResult {
    const { assignments, attempts } = data;
    const conductedExams = (data as any).conductedExams || assignments || [];

    if (data.unifiedMetrics) {
      const totalAssigned = conductedExams.length;
      const completedCount = typeof (data as any).uniqueAttemptedConductedCount === 'number'
        ? (data as any).uniqueAttemptedConductedCount
        : Math.min(totalAssigned, data.unifiedMetrics.uniqueExamIdsAttempted ?? data.unifiedMetrics.examCount);
      const absentCount = Math.max(0, totalAssigned - completedCount);
      return {
        score: data.unifiedMetrics.averageMarks,
        details: {
          totalAssigned,
          completed: completedCount,
          absent: absentCount,
          attendanceRate: totalAssigned > 0 ? Math.round((completedCount / totalAssigned) * 100) : 100,
          objectiveAvg: data.unifiedMetrics.objectiveAvg,
          subjectiveAvg: data.unifiedMetrics.subjectiveAvg
        }
      };
    }
    
    if (conductedExams.length === 0) {
      const evaluations = (data as any).evaluations || [];
      const fallbackExamPcts: number[] = [];
      attempts.forEach(att => {
        const denom = Number(att.totalMarks || (att as any).maxMarks || 0);
        const pct = att.percentage != null && !isNaN(Number(att.percentage))
          ? Number(att.percentage)
          : (denom > 0 ? (Number(att.score || 0) / denom) * 100 : 0);
        fallbackExamPcts.push(pct);
      });
      evaluations.forEach((ev: any) => {
        const denom = Number(ev.totalMaxMarks || ev.maxMarks || 0);
        const awarded = Number(ev.totalMarksAwarded ?? ev.score ?? 0);
        const pct = ev.percentage != null && !isNaN(Number(ev.percentage))
          ? Number(ev.percentage)
          : (denom > 0 ? (awarded / denom) * 100 : 0);
        fallbackExamPcts.push(pct);
      });
      if (fallbackExamPcts.length > 0) {
        const totalScoreSum = fallbackExamPcts.reduce((sum, p) => sum + p, 0);
        return {
          score: Math.round(totalScoreSum / fallbackExamPcts.length),
          details: {
            totalAssigned: 0,
            completed: fallbackExamPcts.length,
            absent: 0,
            note: 'Calculated average of attempts/evaluations since no explicit assignments exist'
          }
        };
      }
      return { score: 0, details: { totalAssigned: 0, completed: 0, absent: 0, reason: 'No exams conducted yet' } };
    }

    const attemptPercentages = new Map<string, number>();
    attempts.forEach(att => {
      if (att.examId) {
        const denom = Number(att.totalMarks || (att as any).maxMarks || 0);
        const pct = att.percentage != null && !isNaN(Number(att.percentage))
          ? Number(att.percentage)
          : (denom > 0 ? (Number(att.score || 0) / denom) * 100 : 0);
        attemptPercentages.set(att.examId, pct);
      }
    });
    ((data as any).evaluations || []).forEach((ev: any) => {
      const eId = ev.examId || ev.attemptId || ev.legacyId;
      if (eId) {
        const denom = Number(ev.totalMaxMarks || ev.maxMarks || 0);
        const awarded = Number(ev.totalMarksAwarded ?? ev.score ?? 0);
        const pct = ev.percentage != null && !isNaN(Number(ev.percentage))
          ? Number(ev.percentage)
          : (denom > 0 ? (awarded / denom) * 100 : 0);
        attemptPercentages.set(eId, pct);
      }
    });

    let completedCount = 0;
    let totalScoreSum = 0;

    conductedExams.forEach((exam: any) => {
      const eId = exam.id || exam.examId;
      if (attemptPercentages.has(eId)) {
        completedCount++;
        totalScoreSum += attemptPercentages.get(eId)!;
      }
    });

    const totalAssigned = conductedExams.length;
    const absentCount = Math.max(0, totalAssigned - completedCount);
    const score = completedCount > 0 ? Math.round(totalScoreSum / completedCount) : 0;

    return {
      score,
      details: {
        totalAssigned,
        completed: completedCount,
        absent: absentCount,
        attendanceRate: totalAssigned > 0 ? Math.round((completedCount / totalAssigned) * 100) : 0
      }
    };
  }
}

// Strategy 2: Practice Engagement & Quality (Coverage & Accuracy)
export class PracticeEngagementCalculator implements ParameterCalculator {
  id = 'practice';
  name = 'Practice';
  weight = 0.25;

  calculate(data: StudentData): ScoreResult {
    const { practiceRecords, assignedTopics = [] } = data;
    const parentReviews = data.parentReviews || [];

    if (data.unifiedMetrics) {
      const totalAssignedTopics = data.unifiedMetrics.totalTopicsCount;
      const topicsAttemptedCount =
        data.unifiedMetrics.classifiedTopics?.uniqueTopicsPracticed ??
        data.unifiedMetrics.uniqueTopicsPracticed ??
        0;
      const coveragePercent = Math.min(100, Math.round((topicsAttemptedCount / Math.max(1, totalAssignedTopics)) * 100));

      return {
        score: data.unifiedMetrics.effortsPercent,
        details: {
          totalQuestionsAttempted: data.unifiedMetrics.totalQuestionsPracticed,
          averagePracticeScore: data.unifiedMetrics.practiceAvg,
          topicsAttemptedCount,
          totalAssignedTopics,
          coveragePercent,
          volumeEffortPercent: data.unifiedMetrics.effortsPercent,
          practicesCompletedCount: data.unifiedMetrics.practicesCompletedCount,
          averageQuestionsPerTopic: topicsAttemptedCount > 0
            ? Math.round((data.unifiedMetrics.totalQuestionsPracticed / topicsAttemptedCount) * 10) / 10
            : 0
        }
      };
    }
    
    if (parentReviews.length === 0) {
      return { 
        score: 0, 
        details: { 
          totalQuestionsAttempted: 0, 
          averageMastery: 0, 
          topicsAttemptedCount: 0, 
          totalAssignedTopics: assignedTopics.length,
          coveragePercent: 0,
          averageQuestionsPerTopic: 0 
        } 
      };
    }

    const totalQuestionsAttempted = parentReviews.reduce((sum: number, rev: any) => sum + deriveQuestionCount(rev, 0), 0);

    const topicPracticeMap = new Map<string, number>();
    const sessionScores: number[] = [];
    parentReviews.forEach((rev: any) => {
      const tCode = rev.topicCode ? normalizeTopicCode(String(rev.topicCode).trim()) : '';
      if (tCode) {
        topicPracticeMap.set(tCode, (topicPracticeMap.get(tCode) || 0) + deriveQuestionCount(rev, 0));
      }
      const sPercent = deriveScorePercent(rev);
      if (!isNaN(sPercent)) sessionScores.push(sPercent);
    });

    const avgPracticeScore = sessionScores.length > 0
      ? Math.round(sessionScores.reduce((sum, v) => sum + v, 0) / sessionScores.length)
      : 0;

    const totalAssignedTopics = Math.max(1, assignedTopics.length > 0 ? assignedTopics.length : topicPracticeMap.size);
    const coveragePercent = Math.min(100, Math.round((topicPracticeMap.size / totalAssignedTopics) * 100));

    const volumeEffortPercent = Math.min(100, Math.round((parentReviews.length / totalAssignedTopics) * 100));

    const score = Math.min(100, Math.round(0.60 * coveragePercent + 0.40 * volumeEffortPercent));

    const averageQuestionsPerTopic = topicPracticeMap.size > 0
      ? Math.round((totalQuestionsAttempted / topicPracticeMap.size) * 10) / 10
      : 0;

    return {
      score,
      details: {
        totalQuestionsAttempted,
        averagePracticeScore: avgPracticeScore,
        topicsAttemptedCount: topicPracticeMap.size,
        totalAssignedTopics,
        coveragePercent,
        volumeEffortPercent,
        averageQuestionsPerTopic
      }
    };
  }
}

export class PracticeQualityCalculator implements ParameterCalculator {
  id = 'quality';
  name = 'Quality';
  weight = 0.15;

  calculate(data: StudentData): ScoreResult {
    const { practiceRecords, attempts = [], assignedTopics = [] } = data;
    const parentReviews = data.parentReviews || [];
    
    if (parentReviews.length === 0) {
      return { 
        score: 0, 
        details: { 
          totalQuestionsAttempted: 0, 
          topicsAttemptedCount: 0, 
          averageQuestionsPerTopic: 0,
          pacingScore: 0,
          efficiencyScore: 0,
          accuracyScore: 0
        } 
      };
    }

    const totalQuestionsAttempted = parentReviews.reduce((sum: number, rev: any) => sum + deriveQuestionCount(rev, 0), 0);

    // 1. Session Score Accuracy (40%)
    const sessionScores: number[] = [];
    let totalPacingScore = 0;
    let rushedCount = 0;
    let fluencyCount = 0;

    parentReviews.forEach((rev: any) => {
      const sPercent = deriveScorePercent(rev);
      if (!isNaN(sPercent)) sessionScores.push(sPercent);

      let pacing = rev.sincerityPacingScore;
      if (typeof pacing !== 'number') {
        const qCount = deriveQuestionCount(rev, 6);
        const resolvedDuration = rev.durationSpent != null && !isNaN(Number(rev.durationSpent))
          ? Number(rev.durationSpent)
          : qCount * 35;
        const resolvedScorePct = rev.scorePercent != null && !isNaN(Number(rev.scorePercent))
          ? Number(rev.scorePercent)
          : sPercent;
        const sincerity = evaluateSessionSincerity({
          questions: rev.questions || rev.questionDetails || [],
          durationSpent: resolvedDuration,
          scorePercent: resolvedScorePct
        });
        pacing = sincerity.sincerityPacingScore;
        if (sincerity.isSolvedTooFast) rushedCount++;
        if (sincerity.isFastFluency) fluencyCount++;
      } else {
        if (rev.isSolvedTooFast) rushedCount++;
        if (rev.isFastFluency) fluencyCount++;
      }
      totalPacingScore += pacing;
    });

    const averageAccuracyScore = sessionScores.length > 0
      ? Math.round(sessionScores.reduce((sum, v) => sum + v, 0) / sessionScores.length)
      : 0;

    const averagePacingScore = parentReviews.length > 0
      ? Math.round(totalPacingScore / parentReviews.length)
      : 100;

    // 2. Mastery Efficiency Score per topic (30%)
    const topicPracticeMap = new Map<string, number>();
    parentReviews.forEach((rev: any) => {
      const tCode = rev.topicCode ? normalizeTopicCode(String(rev.topicCode).trim()) : '';
      if (tCode) {
        topicPracticeMap.set(tCode, (topicPracticeMap.get(tCode) || 0) + deriveQuestionCount(rev, 0));
      }
    });

    const masteryMap = new Map<string, number>();
    const confidenceMap = new Map<string, number>();
    const requiredConfidenceMap = new Map<string, number>();
    practiceRecords.forEach(rec => {
      if (rec.topicCode) {
        const normCode = normalizeTopicCode(String(rec.topicCode).trim());
        masteryMap.set(normCode, rec.mastery || 0);
        confidenceMap.set(normCode, rec.confidence || 0);
        requiredConfidenceMap.set(normCode, getRequiredConfidence(rec.topicClassification, rec.targetQuestions));
      }
    });

    const defaultReqConf = getRequiredConfidence();
    let totalEfficiencyScore = 0;
    topicPracticeMap.forEach((q, topicCode) => {
      const mastery = masteryMap.get(topicCode) || 0;
      const confidence = confidenceMap.get(topicCode) || 0;
      const reqConf = requiredConfidenceMap.get(topicCode) || defaultReqConf;
      
      let topicEfficiency = 0;
      if (mastery >= MASTERY_THRESHOLDS.MASTERED_MASTERY && confidence >= reqConf) {
        const excess = Math.max(0, q - 15);
        topicEfficiency = Math.max(40, 100 - excess * 1.5);
      } else {
        const excess = Math.max(0, q - 15);
        topicEfficiency = Math.max(0, mastery - excess * 1.5);
      }
      totalEfficiencyScore += topicEfficiency;
    });

    const averageEfficiencyScore = topicPracticeMap.size > 0 
      ? Math.round(totalEfficiencyScore / topicPracticeMap.size)
      : 100;

    // 3. Authenticity & Breadth Verification Factor
    let authenticityFactor = 1.0;
    if (data.unifiedMetrics && data.unifiedMetrics.examCount > 0) {
      authenticityFactor = Math.min(1.0, Math.max(0.60, 0.50 + 0.50 * (data.unifiedMetrics.averageMarks / 100)));
    } else if (attempts.length > 0) {
      const totalExamPct = attempts.reduce((sum: number, att: any) => {
        const denom = Number(att.totalMarks || att.maxMarks || 0);
        const pct = att.percentage != null && !isNaN(Number(att.percentage))
          ? Number(att.percentage)
          : (denom > 0 ? (Number(att.score || 0) / denom) * 100 : 0);
        return sum + pct;
      }, 0);
      const avgExamPct = totalExamPct / attempts.length;
      authenticityFactor = Math.min(1.0, Math.max(0.60, 0.50 + 0.50 * (avgExamPct / 100)));
    }

    const totalAssignedTopics = Math.max(1, assignedTopics.length > 0 ? assignedTopics.length : topicPracticeMap.size);

    // Quality Score = 40% Verified Accuracy + 30% Pacing Sincerity + 30% Mastery Efficiency (pure session quality)
    const rawQuality = averageAccuracyScore * 0.40 * authenticityFactor + 
                       averagePacingScore * 0.30 + 
                       averageEfficiencyScore * 0.30;

    const qualityScore = Math.max(0, Math.min(100, Math.round(rawQuality)));

    const averageQuestionsPerTopic = topicPracticeMap.size > 0
      ? Math.round((totalQuestionsAttempted / topicPracticeMap.size) * 10) / 10
      : 0;

    return {
      score: qualityScore,
      details: {
        totalQuestionsAttempted,
        topicsAttemptedCount: topicPracticeMap.size,
        averageQuestionsPerTopic,
        accuracyScore: averageAccuracyScore,
        pacingScore: averagePacingScore,
        efficiencyScore: averageEfficiencyScore,
        rushedCount,
        fluencyCount
      }
    };
  }
}

// Strategy 3: Topic Health (Continuous Mastery & Retention)
export class TopicHealthCalculator implements ParameterCalculator {
  id = 'topicHealth';
  name = 'Topic Health';
  weight = 0.30;

  calculate(data: StudentData): ScoreResult {
    const { practiceRecords, assignedTopics, conductedExams = [], attempts = [] } = data;

    if (data.unifiedMetrics) {
      return {
        score: data.unifiedMetrics.lqScore,
        details: {
          totalTopics: data.unifiedMetrics.totalTopicsCount,
          masteredCount: data.unifiedMetrics.masteredTopicsCount,
          practicingCount: data.unifiedMetrics.practicingTopicsCount ?? 0,
          attentionCount: data.unifiedMetrics.needsAttentionTopicsCount,
          unattemptedCount: data.unifiedMetrics.unattemptedTopicsCount ?? 0,
          srsDueCount: data.unifiedMetrics.srsDueTopicsCount,
          srsOverdueCount: data.unifiedMetrics.srsOverdueTopicsCount,
          averageRetention: data.unifiedMetrics.averageRetention,
          nominalMastery: data.unifiedMetrics.overallMastery,
          masteryRatio: data.unifiedMetrics.totalTopicsCount > 0
            ? Math.round((data.unifiedMetrics.masteredTopicsCount / data.unifiedMetrics.totalTopicsCount) * 100)
            : 0
        }
      };
    }
    
    const unified = calculateUnifiedMetrics({
      objectiveReviews: attempts,
      topicMasteries: data.allPracticeRecords || practiceRecords,
      practiceReviews: data.parentReviews || [],
      assignedTopicCodes: assignedTopics
    });

    return {
      score: unified.lqScore,
      details: {
        totalTopics: unified.totalTopicsCount,
        masteredCount: unified.masteredTopicsCount,
        practicingCount: unified.practicingTopicsCount,
        attentionCount: unified.needsAttentionTopicsCount,
        unattemptedCount: unified.unattemptedTopicsCount,
        srsDueCount: unified.srsDueTopicsCount,
        srsOverdueCount: unified.srsOverdueTopicsCount,
        averageRetention: unified.averageRetention,
        nominalMastery: unified.overallMastery,
        masteryRatio: unified.totalTopicsCount > 0
          ? Math.round((unified.masteredTopicsCount / unified.totalTopicsCount) * 100)
          : 0
      }
    };
  }
}

// Strategy 4: Proctoring Integrity Average
export class IntegrityScoreCalculator implements ParameterCalculator {
  id = 'integrity';
  name = 'Proctoring Integrity';
  weight = 0.00;

  calculate(data: StudentData): ScoreResult {
    const { integrityRecords } = data;
    if (integrityRecords.length === 0) {
      return { score: 100, details: { weeksLogged: 0, reason: 'No integrity scores logged yet' } };
    }

    const totalScoreSum = integrityRecords.reduce((sum, rec) => sum + (rec.integrityScore ?? 100), 0);
    const score = Math.round(totalScoreSum / integrityRecords.length);

    return {
      score,
      details: {
        weeksLogged: integrityRecords.length,
        averageWeeklyViolations: Math.round(
          (integrityRecords.reduce((sum, rec) => sum + (rec.violationsCount || 0), 0) / integrityRecords.length) * 10
        ) / 10
      }
    };
  }
}

const getTopicCodeFromQuestionCode = deriveTopicCodeFromQuestionCode;

function resolveSubjectCode(subjectName: string, classNum?: string | number): string {
  const s = String(subjectName || '').toLowerCase();
  const c = String(classNum || '');
  if (s.includes('science and tech') && (s.includes('2') || s.includes('part 2') || s.includes('part - 2'))) return 'SCIT2';
  if (s.includes('science and tech') && (s.includes('1') || s.includes('part 1') || s.includes('part - 1'))) return 'SCIT1';
  if (s.includes('curiosity') || (s.includes('science') && c === '8')) return 'CURI';
  if (s.includes('exploration') || (s.includes('science') && c === '9')) return 'SCIE';
  if (s.includes('science')) return 'SCIT';
  if (s.includes('algebra') || (s.includes('math') && (s.includes('1') || s.includes('part 1') || s.includes('part - 1')))) return 'MTH1';
  if (s.includes('geometry') || (s.includes('math') && (s.includes('2') || s.includes('part 2') || s.includes('part - 2')))) return 'MTH2';
  if (s.includes('ganit') || (s.includes('math') && c === '8')) return 'MGP1';
  if (s.includes('math')) return 'MTH';
  return 'SCIT2';
}

export function getObjectiveExamTopics(exam: any): string[] {
  const topics = new Set<string>();
  if (!exam) return [];

  const addNorm = (tc?: string) => {
    if (!tc || typeof tc !== 'string') return;
    const norm = normalizeTopicCode(tc.trim());
    if (norm) topics.add(norm);
  };

  addNorm(exam.topicCode);
  addNorm(exam.resolvedTopicCode);
  if (Array.isArray(exam.topicCodes)) exam.topicCodes.forEach(addNorm);
  if (Array.isArray(exam.topics)) exam.topics.forEach(addNorm);

  if (Array.isArray(exam.questionCodes)) {
    exam.questionCodes.forEach((qc: string) => addNorm(deriveTopicCodeFromQuestionCode(qc)));
  }
  if (Array.isArray(exam.questionIds)) {
    exam.questionIds.forEach((qid: string) => addNorm(deriveTopicCodeFromQuestionCode(qid)));
  }
  if (Array.isArray(exam.questions)) {
    exam.questions.forEach((q: any) => {
      if (q?.topicCode) addNorm(q.topicCode);
      if (q?.questionCode) addNorm(deriveTopicCodeFromQuestionCode(q.questionCode));
    });
  }

  return Array.from(resolveLeafTopicCodes(topics));
}

export function getSubjectiveExamTopics(exam: any): string[] {
  const topics = new Set<string>();
  if (!exam) return [];

  const addNorm = (tc?: string) => {
    if (!tc || typeof tc !== 'string') return;
    const norm = normalizeTopicCode(tc.trim());
    if (norm) topics.add(norm);
  };

  addNorm(exam.topicCode);
  addNorm(exam.resolvedTopicCode);
  if (Array.isArray(exam.topicCodes)) exam.topicCodes.forEach(addNorm);
  if (Array.isArray(exam.topics)) exam.topics.forEach(addNorm);

  if (Array.isArray(exam.questionIds)) {
    exam.questionIds.forEach((qCode: string) => addNorm(deriveTopicCodeFromQuestionCode(qCode)));
  }
  if (Array.isArray(exam.questionCodes)) {
    exam.questionCodes.forEach((qCode: string) => addNorm(deriveTopicCodeFromQuestionCode(qCode)));
  }
  if (Array.isArray(exam.questions)) {
    exam.questions.forEach((q: any) => {
      if (q?.topicCode) addNorm(q.topicCode);
      if (q?.questionCode) addNorm(deriveTopicCodeFromQuestionCode(q.questionCode));
    });
  }

  return Array.from(resolveLeafTopicCodes(topics));
}

export function getExamDateKey(exam: any): string {
  if (exam.scheduledDate) return String(exam.scheduledDate);
  if (exam.dateKey) return String(exam.dateKey);
  if (exam.createdAt) {
    if (typeof exam.createdAt.toDate === 'function') {
      return getDateKeyIST(exam.createdAt.toDate());
    }
    const d = new Date(exam.createdAt);
    if (!isNaN(d.getTime())) return getDateKeyIST(d);
  }
  const idStr = String(exam.id || '');
  const idMatch = idStr.match(/(\d{2})(\d{2})(\d{2})$/);
  if (idMatch) {
    const day = idMatch[1];
    const month = idMatch[2];
    const year = '20' + idMatch[3];
    return `${year}-${month}-${day}`;
  }
  return '';
}

export function isExamForStudent(exam: any, studentCode: string, bIds: string[], studentClass?: string): boolean {
  if (!exam) return false;

  // Exclude unassigned, draft, vault, or unpublished exams
  if (
    exam.status === 'unassigned' ||
    exam.status === 'archived_vault' ||
    exam.status === 'draft' ||
    exam.published === false ||
    exam.isAssigned === false ||
    exam.isArchivedVault === true ||
    exam.assignmentStatus === 'unassigned'
  ) {
    return false;
  }

  // Direct student targeting
  if (exam.targetStudents && Array.isArray(exam.targetStudents) && exam.targetStudents.includes(studentCode)) {
    return true;
  }

  // Direct batch targeting
  if (exam.batchId && bIds.includes(exam.batchId)) {
    return true;
  }
  if (Array.isArray(exam.batchIds) && exam.batchIds.some((b: string) => bIds.includes(b))) {
    return true;
  }
  if (Array.isArray(exam.targetBatches) && exam.targetBatches.some((b: string) => bIds.includes(b))) {
    return true;
  }

  // Class-wide fallback: ONLY if exam has active/published status and is not assigned to other batches
  if (studentClass && (exam.status === 'active' || exam.published === true)) {
    const normStudent = String(studentClass).replace(/\D/g, '');
    const normExam = String(exam.class || exam.className || '').replace(/\D/g, '');
    if (normExam && normStudent && normExam === normStudent) {
      const hasSpecificBatches = (Array.isArray(exam.batchIds) && exam.batchIds.length > 0) ||
                                (Array.isArray(exam.targetBatches) && exam.targetBatches.length > 0) ||
                                (exam.batchId);
      if (hasSpecificBatches) {
        return (
          (exam.batchId && bIds.includes(exam.batchId)) ||
          (Array.isArray(exam.batchIds) && exam.batchIds.some((b: string) => bIds.includes(b))) ||
          (Array.isArray(exam.targetBatches) && exam.targetBatches.some((b: string) => bIds.includes(b)))
        );
      }
      return true;
    }
  }
  return false;
}

export interface ExamIndex {
  byStudent: Map<string, any[]>;
  byBatch: Map<string, any[]>;
  byClass: Map<string, any[]>;
  universal: any[];
}

function buildExamIndex(exams: any[]): ExamIndex {
  const byStudent = new Map<string, any[]>();
  const byBatch = new Map<string, any[]>();
  const byClass = new Map<string, any[]>();
  const universal: any[] = [];

  exams.forEach(exam => {
    if (
      exam.status === 'unassigned' ||
      exam.status === 'archived_vault' ||
      exam.status === 'draft' ||
      exam.published === false ||
      exam.isAssigned === false ||
      exam.isArchivedVault === true ||
      exam.assignmentStatus === 'unassigned'
    ) {
      return;
    }

    let hasSpecificTarget = false;

    // Student index
    if (Array.isArray(exam.targetStudents) && exam.targetStudents.length > 0) {
      hasSpecificTarget = true;
      exam.targetStudents.forEach((st: string) => {
        if (!byStudent.has(st)) byStudent.set(st, []);
        byStudent.get(st)!.push(exam);
      });
    }

    // Batch index
    const batches = new Set<string>();
    if (exam.batchId) batches.add(exam.batchId);
    if (Array.isArray(exam.batchIds)) exam.batchIds.forEach((b: string) => batches.add(b));
    if (Array.isArray(exam.targetBatches)) exam.targetBatches.forEach((b: string) => batches.add(b));

    if (batches.size > 0) {
      hasSpecificTarget = true;
      batches.forEach(bId => {
        if (!byBatch.has(bId)) byBatch.set(bId, []);
        byBatch.get(bId)!.push(exam);
      });
    }

    // Class index
    const rawClass = exam.class || exam.className;
    if (rawClass) {
      const normClass = String(rawClass).replace(/\D/g, '');
      if (normClass) {
        if (!byClass.has(normClass)) byClass.set(normClass, []);
        byClass.get(normClass)!.push(exam);
      }
    }

    if (!hasSpecificTarget && !rawClass) {
      universal.push(exam);
    }
  });

  return { byStudent, byBatch, byClass, universal };
}

function getRelevantExamsForStudent(index: ExamIndex, studentCode: string, bIds: string[], studentClass?: string): any[] {
  const matchedMap = new Map<string, any>();

  // 1. Direct student matches
  const directStudents = index.byStudent.get(studentCode) || [];
  directStudents.forEach(e => matchedMap.set(e.id || e.examId, e));

  // 2. Batch matches
  bIds.forEach(bId => {
    const batchExams = index.byBatch.get(bId) || [];
    batchExams.forEach(e => matchedMap.set(e.id || e.examId, e));
  });

  // 3. Class matches (filtered for class-wide exams)
  if (studentClass) {
    const normStudentClass = String(studentClass).replace(/\D/g, '');
    if (normStudentClass) {
      const classExams = index.byClass.get(normStudentClass) || [];
      classExams.forEach(e => {
        if (isExamForStudent(e, studentCode, bIds, studentClass)) {
          matchedMap.set(e.id || e.examId, e);
        }
      });
    }
  }

  // 4. Universal exams
  index.universal.forEach(e => {
    if (isExamForStudent(e, studentCode, bIds, studentClass)) {
      matchedMap.set(e.id || e.examId, e);
    }
  });

  return Array.from(matchedMap.values());
}

export class QuotientService {
  private static calculators: ParameterCalculator[] = [
    new ExamPerformanceCalculator(),
    new PracticeEngagementCalculator(),
    new PracticeQualityCalculator(),
    new TopicHealthCalculator(),
    new IntegrityScoreCalculator()
  ];



  /**
   * Fetches all records from Firestore and calculates the overall student LQ scorecard.
   */
  static getStartDateForDuration(duration: string): Date | null {
    const now = new Date();
    const istOffset = 5.5 * 60 * 60 * 1000;
    const nowIst = new Date(Date.now() + istOffset);
    
    if (duration === 'all') {
      return null;
    }
    if (duration === 'weekly') {
      const day = nowIst.getUTCDay();
      const diff = nowIst.getUTCDate() - day + (day === 0 ? -6 : 1);
      const startOfWeek = new Date(nowIst);
      startOfWeek.setUTCDate(diff);
      startOfWeek.setUTCHours(0, 0, 0, 0);
      return new Date(startOfWeek.getTime() - istOffset);
    } else if (duration === 'monthly') {
      const startOfMonth = new Date(nowIst);
      startOfMonth.setUTCDate(1);
      startOfMonth.setUTCHours(0, 0, 0, 0);
      return new Date(startOfMonth.getTime() - istOffset);
    }

    // Parse customized values: e.g. "7d", "30d", "2w", "3m", "6m"
    const match = duration.match(/^(\d+)([dwm])$/);
    if (match) {
      const value = parseInt(match[1], 10);
      const unit = match[2];
      const targetDate = new Date(nowIst);

      if (unit === 'd') {
        targetDate.setUTCDate(targetDate.getUTCDate() - value);
      } else if (unit === 'w') {
        targetDate.setUTCDate(targetDate.getUTCDate() - (value * 7));
      } else if (unit === 'm') {
        targetDate.setUTCMonth(targetDate.getUTCMonth() - value);
      }

      targetDate.setUTCHours(0, 0, 0, 0);
      return new Date(targetDate.getTime() - istOffset);
    }

    return null;
  }

  static isWithinDateRange(timestampVal: any, startDate: Date | null): boolean {
    if (!startDate) return true;
    if (!timestampVal) return false;
    try {
      let d: Date;
      if (typeof timestampVal.toDate === 'function') {
        d = timestampVal.toDate();
      } else {
        d = new Date(timestampVal);
      }
      return d.getTime() >= startDate.getTime();
    } catch (e) {
      return false;
    }
  }

  static filterByDate(list: any[], dateFieldNames: string[], startDate: Date | null): any[] {
    if (!startDate) return list;
    return list.filter((item: any) => {
      for (const field of dateFieldNames) {
        if (this.isWithinDateRange(item[field], startDate)) {
          return true;
        }
      }
      return false;
    });
  }

  static computeStudentQuotientScore(
    studentCode: string,
    duration: string,
    bIds: string[],
    rawAttempts: any[],
    rawAssignments: any[],
    rawPractice: any[],
    rawIntegrity: any[],
    rawObservations: any[],
    rawReviews: any[],
    examsMap: Map<string, any>,
    subjectiveExamsList: any[],
    studentClass?: string,
    rawEvaluations: any[] = [],
    prebuiltObjIndex?: ExamIndex,
    prebuiltSubjIndex?: ExamIndex,
    srsEnabled?: boolean,
    syllabusTopicsMap?: Map<string, any>,
    prebuiltAssignedTopics?: Set<string>
  ): QuotientResult {
    const now = new Date();
    const todayDateStr = getDateKeyIST(now);
    const startDate = duration ? this.getStartDateForDuration(duration) : null;

    const filteredAttempts = this.filterByDate(rawAttempts, ['timestamp', 'createdAt', 'completedAt'], startDate);
    const filteredAssignments = this.filterByDate(rawAssignments, ['createdAt', 'dueDate'], startDate);
    const filteredEvaluations = this.filterByDate(rawEvaluations, ['createdAt', 'evaluatedAt', 'timestamp', 'date'], startDate);

    // Fast indexed candidate resolution (O(1) lookups instead of scanning entire collection)
    const objIndex = prebuiltObjIndex || buildExamIndex(Array.from(examsMap.values()));
    const candidateObjExams = getRelevantExamsForStudent(objIndex, studentCode, bIds, studentClass);

    const subjIndex = prebuiltSubjIndex || buildExamIndex(subjectiveExamsList);
    const candidateSubjExams = getRelevantExamsForStudent(subjIndex, studentCode, bIds, studentClass);
    const filteredSubjectiveExams = this.filterByDate(candidateSubjExams, ['scheduledDate', 'createdAt'], startDate);

    const conductedObjectiveExamsMap = new Map<string, any>();

    // 1. Gather all conducted objective exams matching student batch or class (from indexed candidate subset)
    candidateObjExams.forEach((exam: any) => {
      if (!isExamConductedOrPast(exam, now, todayDateStr)) return;
      const examDateRef = exam.scheduledDate || exam.startAt || exam.createdAt || getExamDateKey(exam);
      const withinDate = this.isWithinDateRange(examDateRef, startDate);

      if (withinDate) {
        const eId = exam.id || exam.examId;
        if (eId) conductedObjectiveExamsMap.set(eId, exam);
      }
    });

    // 2. Sourcing from actual objective exam attempts (including ad-hoc/direct)
    filteredAttempts.forEach((attData: any) => {
      const exam = examsMap.get(attData.examId);
      if (exam) {
        const eId = exam.id || exam.examId;
        if (eId) conductedObjectiveExamsMap.set(eId, exam);
      }
    });

    // 3. Sourcing from assignments (merge assignment overrides onto exam before isExamConductedOrPast)
    filteredAssignments.forEach((assData: any) => {
      const exam = examsMap.get(assData.examId);
      if (!exam) return;
      const mergedExam = {
        ...exam,
        ...(assData.startAt !== undefined ? { startAt: assData.startAt } : {}),
        ...(assData.endAt !== undefined ? { endAt: assData.endAt } : {}),
        ...(assData.scheduledDate !== undefined ? { scheduledDate: assData.scheduledDate } : {}),
        ...(assData.examDuration !== undefined || assData.duration !== undefined ? { duration: assData.examDuration ?? assData.duration } : {}),
        ...(assData.status !== undefined ? { status: assData.status } : {})
      };
      if (isExamConductedOrPast(mergedExam, now, todayDateStr)) {
        const eId = exam.id || exam.examId;
        if (eId) conductedObjectiveExamsMap.set(eId, mergedExam);
      }
    });

    const conductedObjectiveExams = Array.from(conductedObjectiveExamsMap.values());

    // 4. Gather all conducted subjective exams matching student batch or class (from indexed candidate subset)
    const conductedSubjectiveExamsMap = new Map<string, any>();
    filteredSubjectiveExams.forEach((subExam: any) => {
      if (isExamConductedOrPast(subExam, now, todayDateStr)) {
        const sId = subExam.id || subExam.examId;
        if (sId) conductedSubjectiveExamsMap.set(sId, subExam);
      }
    });
    const conductedSubjectiveExams = Array.from(conductedSubjectiveExamsMap.values());

    // 5. Practice reviews filter
    const filteredReviews = this.filterByDate(rawReviews, ['timestamp', 'createdAt'], startDate);

    // 6. Keep full cumulative studentTopicMastery (rawPractice) so windowed durations never wipe prior mastery
    // while dividing by all-time conductedTopicCodes (Phase 0 Invariant 2 / Bug 23)
    const filteredPractice = rawPractice;

    // Single Source of Truth Topic Extraction
    const conductedTopicCodes = prebuiltAssignedTopics !== undefined
      ? prebuiltAssignedTopics
      : extractConductedTopicCodes({
          masteryList: filteredPractice,
          classroomExams: conductedSubjectiveExams,
          homePractice: conductedSubjectiveExams,
          assignments: filteredAssignments,
          objectiveExams: conductedObjectiveExams,
          objectiveReviews: filteredAttempts
        });

    const assignedTopics = Array.from(conductedTopicCodes);
    const conductedExams = [...conductedObjectiveExams, ...conductedSubjectiveExams];
    const totalCoveredTopicsCount = Math.max(1, assignedTopics.length > 0 ? assignedTopics.length : (filteredPractice.length > 0 ? filteredPractice.length : 1));

    const filteredIntegrity = this.filterByDate(rawIntegrity, ['timestamp', 'createdAt'], startDate);
    const filteredObservations = this.filterByDate(rawObservations, ['observedAt', 'timestamp'], startDate);

    let resolvedIntegrityScore = 100;
    if (filteredIntegrity.length > 0) {
      const totalInt = filteredIntegrity.reduce((sum: number, item: any) => {
        const val = item.integrityScore !== undefined ? item.integrityScore : item.score;
        return sum + (val !== undefined ? Number(val) : 100);
      }, 0);
      resolvedIntegrityScore = Math.round(totalInt / filteredIntegrity.length);
    }

    // Identify absent / missed exams to flag them consistently in topic mastery diagnostics
    const attemptedObjExamIds = new Set(filteredAttempts.map((a: any) => a.examId || a.id).filter(Boolean));
    const attemptedSubExamIds = new Set<string>();
    filteredEvaluations.forEach((e: any) => {
      if (e.examId) attemptedSubExamIds.add(String(e.examId));
      [e.attemptId, e.legacyId].forEach((refId: any) => {
        if (typeof refId === 'string' && refId) {
          attemptedSubExamIds.add(refId);
          if (refId.includes('_ST-')) {
            attemptedSubExamIds.add(refId.split('_ST-')[0]);
          }
        }
      });
    });

    const absentTopicCodes = new Set<string>();
    const addAbsentTopic = (tc: string) => {
      const norm = normalizeTopicCode(String(tc || '').trim());
      if (!norm) return;
      absentTopicCodes.add(norm);
      // Expand parent topic codes to any matching leaf subtopics in conductedTopicCodes
      conductedTopicCodes.forEach(leaf => {
        if (leaf.startsWith(norm + '.')) {
          absentTopicCodes.add(leaf);
        }
      });
    };
    conductedObjectiveExams.forEach((exam: any) => {
      const eId = exam.id || exam.examId;
      if (eId && !attemptedObjExamIds.has(eId)) {
        getObjectiveExamTopics(exam).forEach(addAbsentTopic);
      }
    });

    conductedSubjectiveExams.forEach((subExam: any) => {
      const sId = subExam.id || subExam.examId;
      if (sId && !attemptedSubExamIds.has(sId)) {
        getSubjectiveExamTopics(subExam).forEach(addAbsentTopic);
      }
    });

    // Single Source of Truth Unified Metrics Calculation
    const unifiedMetrics = calculateUnifiedMetrics({
      objectiveReviews: filteredAttempts,
      subjectiveEvaluations: filteredEvaluations,
      topicMasteries: filteredPractice,
      practiceReviews: filteredReviews,
      integrityScore: resolvedIntegrityScore,
      totalCoveredTopics: totalCoveredTopicsCount,
      assignedTopicCodes: conductedTopicCodes,
      srsEnabled: Boolean(srsEnabled),
      isTimeWindowed: Boolean(startDate),
      syllabusTopicsMap,
      absentTopicCodes
    });

    const studentData: StudentData = {
      studentCode,
      attempts: filteredAttempts,
      assignments: filteredAssignments,
      conductedExams,
      practiceRecords: filteredPractice,
      integrityRecords: filteredIntegrity,
      observations: filteredObservations,
      assignedTopics,
      parentReviews: filteredReviews,
      allPracticeRecords: rawPractice,
      unifiedMetrics
    };

    const qualityResult = new PracticeQualityCalculator().calculate(studentData);

    let uniqueConductedAttemptedCount = 0;
    conductedObjectiveExams.forEach((exam: any) => {
      const eId = exam.id || exam.examId;
      if (eId && attemptedObjExamIds.has(eId)) uniqueConductedAttemptedCount++;
    });
    conductedSubjectiveExams.forEach((subExam: any) => {
      const sId = subExam.id || subExam.examId;
      if (sId && attemptedSubExamIds.has(sId)) uniqueConductedAttemptedCount++;
    });

    const absentExamsCount = Math.max(0, conductedExams.length - uniqueConductedAttemptedCount);
    const attendanceRate = conductedExams.length > 0
      ? Math.round((uniqueConductedAttemptedCount / conductedExams.length) * 100)
      : 100;

    // Academic Pillar Weights (Classroom observations completely removed per pedagogical SSOT):
    // Exam Performance: 30%, Topic Mastery: 30%, Practice Efforts: 25%, Practice Quality: 15%
    const hasConductedExams = conductedExams.length > 0;
    const examWeight = hasConductedExams ? 0.30 : 0.00;
    const healthWeight = hasConductedExams ? 0.30 : 0.45;
    const practiceWeight = hasConductedExams ? 0.25 : 0.35;
    const qualityWeight = hasConductedExams ? 0.15 : 0.20;

    const components: QuotientComponentResult[] = [
      {
        parameterId: 'exam',
        parameterName: 'Exam Performance',
        score: unifiedMetrics.averageMarks,
        weight: examWeight,
        contribution: Math.round(unifiedMetrics.averageMarks * examWeight * 10) / 10,
        details: {
          totalAssigned: conductedExams.length,
          completed: uniqueConductedAttemptedCount,
          absent: absentExamsCount,
          attendanceRate,
          objectiveAvg: unifiedMetrics.objectiveAvg,
          subjectiveAvg: unifiedMetrics.subjectiveAvg
        }
      },
      {
        parameterId: 'practice',
        parameterName: 'Practice Efforts',
        score: unifiedMetrics.effortsPercent,
        weight: practiceWeight,
        contribution: Math.round(unifiedMetrics.effortsPercent * practiceWeight * 10) / 10,
        details: {
          totalQuestionsAttempted: unifiedMetrics.totalQuestionsPracticed,
          averagePracticeScore: unifiedMetrics.practiceAvg,
          topicsAttemptedCount: unifiedMetrics.classifiedTopics?.uniqueTopicsPracticed ?? unifiedMetrics.uniqueTopicsPracticed ?? 0,
          totalAssignedTopics: unifiedMetrics.totalTopicsCount,
          coveragePercent: unifiedMetrics.coveragePercent ?? 0,
          volumeEffortPercent: unifiedMetrics.effortsPercent,
          practicesCompletedCount: unifiedMetrics.practicesCompletedCount,
          averageQuestionsPerTopic: (unifiedMetrics.classifiedTopics?.uniqueTopicsPracticed ?? unifiedMetrics.uniqueTopicsPracticed ?? 0) > 0
            ? Math.round((unifiedMetrics.totalQuestionsPracticed / (unifiedMetrics.classifiedTopics?.uniqueTopicsPracticed ?? unifiedMetrics.uniqueTopicsPracticed ?? 1)) * 10) / 10
            : 0
        }
      },
      {
        parameterId: 'quality',
        parameterName: 'Practice Quality',
        score: qualityResult.score,
        weight: qualityWeight,
        contribution: Math.round(qualityResult.score * qualityWeight * 10) / 10,
        details: qualityResult.details
      },
      {
        parameterId: 'topicHealth',
        parameterName: 'Topic Mastery',
        score: unifiedMetrics.lqScore,
        weight: healthWeight,
        contribution: Math.round(unifiedMetrics.lqScore * healthWeight * 10) / 10,
        details: {
          totalTopics: unifiedMetrics.totalTopicsCount,
          masteredCount: unifiedMetrics.masteredTopicsCount,
          practicingCount: unifiedMetrics.practicingTopicsCount ?? 0,
          attentionCount: unifiedMetrics.needsAttentionTopicsCount,
          unattemptedCount: unifiedMetrics.unattemptedTopicsCount ?? 0,
          srsDueCount: unifiedMetrics.srsDueTopicsCount,
          srsOverdueCount: unifiedMetrics.srsOverdueTopicsCount,
          averageRetention: unifiedMetrics.averageRetention,
          nominalMastery: unifiedMetrics.overallMastery,
          masteryRatio: unifiedMetrics.totalTopicsCount > 0
            ? Math.round((unifiedMetrics.masteredTopicsCount / unifiedMetrics.totalTopicsCount) * 100)
            : 0
        }
      },
      {
        parameterId: 'integrity',
        parameterName: 'Proctoring Integrity',
        score: unifiedMetrics.integrityScore,
        weight: 0.00,
        contribution: 0,
        details: {
          score: unifiedMetrics.integrityScore,
          recordsCount: filteredIntegrity.length
        }
      }
    ];

    const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
    const overallQuotient = totalWeight > 0
      ? Math.max(0, Math.min(100, Math.round(components.reduce((sum, c) => sum + (c.score * c.weight), 0) / totalWeight)))
      : 0;

    return {
      studentCode,
      overallQuotient,
      components,
      calculatedAt: new Date()
    };
  }

  static async calculateStudentQuotient(studentCode: string, duration: string = 'monthly'): Promise<QuotientResult> {

    // 1. Fetch user doc first to resolve batchIds and class
    const studentUserQuery = await adminDb.collection('users')
      .where('role', '==', 'student')
      .where('studentCode', '==', studentCode)
      .limit(1)
      .get();

    let bIds: string[] = [];
    let studentClass = '';
    let srsEnabled = false;
    if (!studentUserQuery.empty) {
      const userData = studentUserQuery.docs[0].data();
      bIds = userData.batchIds || (userData.batchId ? [userData.batchId] : []);
      studentClass = userData.class || userData.className || '';
      srsEnabled = Boolean(userData.srsEnabled);
    }

    const cleanClass = String(studentClass).replace(/\D/g, '');

    // 2. Targeted batch assignment queries via unified getAssignmentsForBatches (both objective & subjective)
    const baPromise = getAssignmentsForBatches(bIds, {
      type: 'all',
      status: null,
      studentCode
    });

    // 3. Targeted class-scoped exams queries (fallback to recent if class unknown)
    const objExamsQuery = cleanClass 
      ? adminDb.collection('exams').where('class', '==', cleanClass).get()
      : adminDb.collection('exams').limit(200).get();

    const subjExamsQuery = cleanClass
      ? adminDb.collection('subjectiveExams').where('class', '==', cleanClass).get()
      : adminDb.collection('subjectiveExams').limit(200).get();

    // 4. Fetch student specific records and targeted exams in parallel
    const [
      attemptsSnap,
      assignmentsSnap,
      practiceSnap,
      integritySnap,
      parentReviewsSnap,
      examsSnap,
      subjectiveExamsSnap,
      evaluationsSnap,
      baResult
    ] = await Promise.all([
      adminDb.collection('examAttempts').where('studentCode', '==', studentCode).get(),
      adminDb.collection('assignments').where('studentCode', '==', studentCode).get(),
      // studentTopicMastery: Full document required for retention, SRS schedule, attempts, and confidence calculations
      adminDb.collection('studentTopicMastery').where('studentCode', '==', studentCode).select(...STUDENT_TOPIC_MASTERY_SSOT_FIELDS).get(),
      adminDb.collection('integrityScores').where('studentCode', '==', studentCode).get(),
      // parentReviews: Full document required for calculateUnifiedMetrics (scorePercent, percentage, totalQuestions, questionsCount, topicCode, status) and PracticeQualityCalculator (pacing, sincerity)
      adminDb.collection('parentReviews').where('studentCode', '==', studentCode).get(),
      objExamsQuery,
      subjExamsQuery,
      adminDb.collection('evaluations').where('studentCode', '==', studentCode).get(),
      baPromise
    ]);

    const examsMap = new Map();
    examsSnap.docs.forEach(doc => {
      examsMap.set(doc.id, { id: doc.id, ...doc.data() });
    });

    // Hydrate any referenced objective exams not in class subset (from attempts, assignments & batch assignments)
    const referencedExamIds = new Set<string>();
    attemptsSnap.docs.forEach(d => { const eId = d.data().examId; if (eId) referencedExamIds.add(eId); });
    assignmentsSnap.docs.forEach(d => { const eId = d.data().examId; if (eId) referencedExamIds.add(eId); });
    baResult.objectiveDocs.forEach((d: any) => { const eId = d.data()?.examId; if (eId) referencedExamIds.add(eId); });
    const missingExamIds = Array.from(referencedExamIds).filter(id => !examsMap.has(id));
    if (missingExamIds.length > 0) {
      const refs = missingExamIds.map(id => adminDb.collection('exams').doc(id));
      const missingDocs = await adminDb.getAll(...refs);
      missingDocs.forEach(doc => {
        if (doc.exists) {
          examsMap.set(doc.id, { id: doc.id, ...doc.data() });
        }
      });
    }

    baResult.objectiveDocs.forEach(doc => {
      const bData = doc.data();
      if (bData.examId && examsMap.has(bData.examId)) {
        const ex = examsMap.get(bData.examId);
        const tBatches = new Set([...(ex.targetBatches || []), ...(bData.targetBatches || [])]);
        const tStudents = new Set([...(ex.targetStudents || []), ...(bData.targetStudents || [])]);
        ex.targetBatches = Array.from(tBatches);
        ex.targetStudents = Array.from(tStudents);
        if (bData.startAt && !ex.startAt) ex.startAt = bData.startAt;
        if (bData.endAt && !ex.endAt) ex.endAt = bData.endAt;
        if (bData.scheduledDate && !ex.scheduledDate) ex.scheduledDate = bData.scheduledDate;
        if ((bData.examDuration || bData.duration) && !ex.duration) ex.duration = bData.examDuration || bData.duration;
      }
    });

    // Hydrate subjective exams and any referenced subjective exams not in class subset
    const subjectiveExamsMap = new Map<string, any>();
    subjectiveExamsSnap.docs.forEach(doc => {
      subjectiveExamsMap.set(doc.id, { id: doc.id, ...doc.data() });
    });
    const referencedSubjIds = new Set<string>();
    evaluationsSnap.docs.forEach(d => { const eId = d.data().examId; if (eId) referencedSubjIds.add(eId); });
    baResult.subjectiveDocs.forEach((d: any) => { const eId = d.data()?.examId; if (eId) referencedSubjIds.add(eId); });
    const missingSubjIds = Array.from(referencedSubjIds).filter(id => !subjectiveExamsMap.has(id));
    if (missingSubjIds.length > 0) {
      const refs = missingSubjIds.map(id => adminDb.collection('subjectiveExams').doc(id));
      const missingDocs = await adminDb.getAll(...refs);
      missingDocs.forEach(doc => {
        if (doc.exists) {
          subjectiveExamsMap.set(doc.id, { id: doc.id, ...doc.data() });
        }
      });
    }
    baResult.subjectiveDocs.forEach((doc: any) => {
      const bData = doc.data();
      const sId = bData?.examId || doc.id;
      if (sId && subjectiveExamsMap.has(sId)) {
        const subEx = subjectiveExamsMap.get(sId);
        const tBatches = new Set([...(subEx.targetBatches || []), ...(bData.targetBatches || [])]);
        const tStudents = new Set([...(subEx.targetStudents || []), ...(bData.targetStudents || [])]);
        subEx.targetBatches = Array.from(tBatches);
        subEx.targetStudents = Array.from(tStudents);
        if (bData.startAt && !subEx.startAt) subEx.startAt = bData.startAt;
        if (bData.endAt && !subEx.endAt) subEx.endAt = bData.endAt;
        if (bData.scheduledDate && !subEx.scheduledDate) subEx.scheduledDate = bData.scheduledDate;
        if ((bData.examDuration || bData.duration) && !subEx.duration) subEx.duration = bData.examDuration || bData.duration;
      }
    });
    const subjectiveExamsList = Array.from(subjectiveExamsMap.values());

    const rawAttempts = attemptsSnap.docs.map((doc: any) => doc.data() as any).filter((att: any) => att.examType !== 'entrance');
    const rawAssignments = assignmentsSnap.docs.map((doc: any) => doc.data() as any).filter((ass: any) => ass.examType !== 'entrance');
    const rawPractice = practiceSnap.docs.map((doc: any) => doc.data() as any);
    const rawIntegrity = integritySnap.docs.map((doc: any) => doc.data() as any);
    const rawObservations: any[] = [];
    const rawReviews = parentReviewsSnap.docs.map((doc: any) => doc.data() as any).filter((r: any) => r.type === 'practice');
    const rawEvaluations = evaluationsSnap.docs.map((doc: any) => doc.data() as any);
    const syllabusTopicsMap = await getCachedSyllabusTopicsMap(studentClass ? [studentClass] : []);
    const assignedTopicsSet = await getConductedTopicCodesForStudent({
      studentCode,
      batchIds: bIds,
      studentClass
    });

    return this.computeStudentQuotientScore(
      studentCode,
      duration,
      bIds,
      rawAttempts,
      rawAssignments,
      rawPractice,
      rawIntegrity,
      rawObservations,
      rawReviews,
      examsMap,
      subjectiveExamsList,
      studentClass,
      rawEvaluations,
      undefined,
      undefined,
      srsEnabled,
      syllabusTopicsMap,
      assignedTopicsSet
    );
  }

  static async calculateBulkQuotients(studentCodes: string[], duration: string = 'monthly'): Promise<Record<string, QuotientResult>> {

    if (!studentCodes || studentCodes.length === 0) {
      return {};
    }

    const uniqueStudentCodes = Array.from(new Set(studentCodes.map(c => (c || '').trim()).filter(Boolean)));
    if (uniqueStudentCodes.length === 0) {
      return {};
    }

    // 1. Chunk student codes into batches of 30 for Firestore 'in' queries
    const studentChunks: string[][] = [];
    for (let i = 0; i < uniqueStudentCodes.length; i += 30) {
      studentChunks.push(uniqueStudentCodes.slice(i, i + 30));
    }

    // 2. Fetch targeted users in parallel to extract batches, classes, and filter active/non-demo
    const userSnaps = await Promise.all(
      studentChunks.map(chunk =>
        adminDb.collection('users')
          .where('role', '==', 'student')
          .where('studentCode', 'in', chunk)
          .get()
      )
    );

    const studentBatchesMap = new Map<string, string[]>();
    const studentClassMap = new Map<string, string>();
    const studentSrsMap = new Map<string, boolean>();
    const allBatchIds = new Set<string>();
    const allClasses = new Set<string>();

    userSnaps.forEach(snap => {
      snap.docs.forEach(doc => {
        const data = doc.data();
        if (data.studentCode && !isDemoUser(data) && data.status !== 'inactive') {
          const bIds = (data.batchIds || (data.batchId ? [data.batchId] : [])).filter(Boolean);
          studentBatchesMap.set(data.studentCode, bIds);
          bIds.forEach((b: string) => allBatchIds.add(b));

          studentSrsMap.set(data.studentCode, Boolean(data.srsEnabled));

          const rawClass = data.class || data.className || '';
          studentClassMap.set(data.studentCode, rawClass);
          const cleanClass = String(rawClass).replace(/\D/g, '');
          if (cleanClass) allClasses.add(cleanClass);
        }
      });
    });

    const activeStudentCodes = Array.from(studentBatchesMap.keys());
    if (activeStudentCodes.length === 0) {
      return {};
    }

    const activeStudentChunks: string[][] = [];
    for (let i = 0; i < activeStudentCodes.length; i += 30) {
      activeStudentChunks.push(activeStudentCodes.slice(i, i + 30));
    }

    // 3. Batch assignments query chunks via unified getAssignmentsForBatches (both objective & subjective)
    const baPromise = getAssignmentsForBatches(Array.from(allBatchIds), {
      type: 'all',
      status: null,
      studentCodes: activeStudentCodes
    });

    // 4. Exams and Subjective Exams scoped by class if available
    const classList = Array.from(allClasses);
    let objExamsPromise: Promise<{ docs: any[] }>;
    let subjExamsPromise: Promise<{ docs: any[] }>;

    if (classList.length > 0) {
      const classChunks: string[][] = [];
      for (let i = 0; i < classList.length; i += 30) {
        classChunks.push(classList.slice(i, i + 30));
      }
      objExamsPromise = Promise.all(
        classChunks.map(chunk => adminDb.collection('exams').where('class', 'in', chunk).get().catch(() => null))
      ).then(snaps => ({ docs: snaps.filter(Boolean).flatMap(s => s!.docs) }));

      subjExamsPromise = Promise.all(
        classChunks.map(chunk => adminDb.collection('subjectiveExams').where('class', 'in', chunk).get().catch(() => null))
      ).then(snaps => ({ docs: snaps.filter(Boolean).flatMap(s => s!.docs) }));
    } else {
      // When class is unknown, start empty and rely on targeted exam ID hydration from attempts, assignments & batch assignments
      objExamsPromise = Promise.resolve({ docs: [] });
      subjExamsPromise = Promise.resolve({ docs: [] });
    }

    // 5. Fetch all student-scoped operational collections in targeted chunked parallel queries
    const [
      attemptsSnaps,
      assignmentsSnaps,
      practiceSnaps,
      integritySnaps,
      reviewsSnaps,
      evaluationsSnaps,
      assignedPracticesSnaps,
      examsSnap,
      subjectiveExamsSnap,
      baResult,
      batchConductedTopicsMap
    ] = await Promise.all([
      Promise.all(activeStudentChunks.map(chunk => adminDb.collection('examAttempts').where('studentCode', 'in', chunk).select(...EXAM_ATTEMPT_SSOT_FIELDS).get().catch(() => null as any))),
      Promise.all(activeStudentChunks.map(chunk => adminDb.collection('assignments').where('studentCode', 'in', chunk).select(...ASSIGNMENT_SSOT_FIELDS).get().catch(() => null as any))),
      // studentTopicMastery: Full document required per Query Integrity Contract (practiceQuestionsAttempted, dailyPracticeSessionsCount, examQuestionsAttempted, lastScore, questionsCorrect, SRS fields)
      Promise.all(activeStudentChunks.map(chunk => adminDb.collection('studentTopicMastery').where('studentCode', 'in', chunk).select(...STUDENT_TOPIC_MASTERY_SSOT_FIELDS).get().catch(() => null as any))),
      Promise.all(activeStudentChunks.map(chunk => adminDb.collection('integrityScores').where('studentCode', 'in', chunk).select(...INTEGRITY_SSOT_FIELDS).get().catch(() => null as any))),
      // parentReviews: Targeted fields for calculateUnifiedMetrics and PracticeQualityCalculator
      Promise.all(activeStudentChunks.map(chunk => adminDb.collection('parentReviews').where('studentCode', 'in', chunk).select(...PRACTICE_REVIEW_SSOT_FIELDS).get().catch(() => null as any))),
      Promise.all(activeStudentChunks.map(chunk => adminDb.collection('evaluations').where('studentCode', 'in', chunk).select(...EVALUATION_SSOT_FIELDS).get().catch(() => null as any))),
      Promise.resolve([] as any[]),
      objExamsPromise,
      subjExamsPromise,
      baPromise,
      getConductedTopicCodesForBatches(Array.from(allBatchIds))
    ]);

    const examsMap = new Map<string, any>();
    examsSnap.docs.forEach((doc: any) => {
      examsMap.set(doc.id, { id: doc.id, ...doc.data() });
    });

    const subjectiveExamsMap = new Map<string, any>();
    subjectiveExamsSnap.docs.forEach((doc: any) => {
      subjectiveExamsMap.set(doc.id, { id: doc.id, ...doc.data() });
    });

    // Flatten chunked student documents
    const flattenDocs = (snaps: any[]) => snaps.filter(Boolean).flatMap(s => s.docs);
    const rawAttempts = flattenDocs(attemptsSnaps).map((d: any) => d.data()).filter((att: any) => att.examType !== 'entrance' && !isDemoUser(att));
    const rawAssignments = flattenDocs(assignmentsSnaps).map((d: any) => d.data()).filter((ass: any) => ass.examType !== 'entrance' && !isDemoUser(ass));
    const rawPractice = flattenDocs(practiceSnaps).map((d: any) => d.data()).filter((p: any) => !isDemoUser(p));
    const rawIntegrity = flattenDocs(integritySnaps).map((d: any) => d.data()).filter((i: any) => !isDemoUser(i));
    const rawObservations: any[] = [];
    const rawReviews = flattenDocs(reviewsSnaps).map((d: any) => d.data()).filter((r: any) => !isDemoUser(r) && r.type === 'practice');
    const rawEvaluations = flattenDocs(evaluationsSnaps).map((d: any) => d.data()).filter((e: any) => !isDemoUser(e));
    const rawAssignedPractices = flattenDocs(assignedPracticesSnaps).map((d: any) => d.data());

    // Hydrate any referenced objective exams missing from class query (from attempts, assignments & batch assignments)
    const referencedExamIds = new Set<string>();
    rawAttempts.forEach((d: any) => { if (d.examId) referencedExamIds.add(d.examId); });
    rawAssignments.forEach((d: any) => { if (d.examId) referencedExamIds.add(d.examId); });
    baResult.objectiveDocs.forEach((doc: any) => {
      const bData = doc.data();
      if (bData?.examId) referencedExamIds.add(bData.examId);
    });

    const missingExamIds = Array.from(referencedExamIds).filter(id => !examsMap.has(id));
    if (missingExamIds.length > 0) {
      const chunks: string[][] = [];
      for (let i = 0; i < missingExamIds.length; i += 100) {
        chunks.push(missingExamIds.slice(i, i + 100));
      }
      const missingDocs = (await Promise.all(chunks.map(chunk => adminDb.getAll(...chunk.map(id => adminDb.collection('exams').doc(id)))))).flat();
      missingDocs.forEach(doc => {
        if (doc && doc.exists) {
          examsMap.set(doc.id, { id: doc.id, ...doc.data() });
        }
      });
    }

    // Process batch assignments into examsMap
    baResult.objectiveDocs.forEach((doc: any) => {
      const bData = doc.data();
      if (bData.examId && examsMap.has(bData.examId)) {
        const ex = examsMap.get(bData.examId);
        const tBatches = new Set([...(ex.targetBatches || []), ...(bData.targetBatches || [])]);
        const tStudents = new Set([...(ex.targetStudents || []), ...(bData.targetStudents || [])]);
        ex.targetBatches = Array.from(tBatches);
        ex.targetStudents = Array.from(tStudents);
        if (bData.startAt && !ex.startAt) ex.startAt = bData.startAt;
        if (bData.endAt && !ex.endAt) ex.endAt = bData.endAt;
        if (bData.scheduledDate && !ex.scheduledDate) ex.scheduledDate = bData.scheduledDate;
      }
    });

    // Hydrate any referenced subjective exams missing from class query (from evaluations & batch assignments)
    const referencedSubjIds = new Set<string>();
    rawEvaluations.forEach((d: any) => { if (d.examId) referencedSubjIds.add(d.examId); });
    baResult.subjectiveDocs.forEach((doc: any) => {
      const bData = doc.data();
      if (bData?.examId) referencedSubjIds.add(bData.examId);
    });
    const missingSubjIds = Array.from(referencedSubjIds).filter(id => !subjectiveExamsMap.has(id));
    if (missingSubjIds.length > 0) {
      const chunks: string[][] = [];
      for (let i = 0; i < missingSubjIds.length; i += 100) {
        chunks.push(missingSubjIds.slice(i, i + 100));
      }
      const missingDocs = (await Promise.all(chunks.map(chunk => adminDb.getAll(...chunk.map(id => adminDb.collection('subjectiveExams').doc(id)))))).flat();
      missingDocs.forEach(doc => {
        if (doc && doc.exists) {
          subjectiveExamsMap.set(doc.id, { id: doc.id, ...doc.data() });
        }
      });
    }
    baResult.subjectiveDocs.forEach((doc: any) => {
      const bData = doc.data();
      const sId = bData?.examId || doc.id;
      if (sId && subjectiveExamsMap.has(sId)) {
        const subEx = subjectiveExamsMap.get(sId);
        const tBatches = new Set([...(subEx.targetBatches || []), ...(bData.targetBatches || [])]);
        const tStudents = new Set([...(subEx.targetStudents || []), ...(bData.targetStudents || [])]);
        subEx.targetBatches = Array.from(tBatches);
        subEx.targetStudents = Array.from(tStudents);
        if (bData.startAt && !subEx.startAt) subEx.startAt = bData.startAt;
        if (bData.endAt && !subEx.endAt) subEx.endAt = bData.endAt;
        if (bData.scheduledDate && !subEx.scheduledDate) subEx.scheduledDate = bData.scheduledDate;
        if ((bData.examDuration || bData.duration) && !subEx.duration) subEx.duration = bData.examDuration || bData.duration;
      }
    });

    const subjectiveExamsList = Array.from(subjectiveExamsMap.values());

    const groupByStudent = (list: any[]) => {
      const map: Record<string, any[]> = {};
      list.forEach(item => {
        const code = item.studentCode;
        if (code) {
          if (!map[code]) map[code] = [];
          map[code].push(item);
        }
      });
      return map;
    };

    const attemptsMap = groupByStudent(rawAttempts);
    const assignmentsMap = groupByStudent(rawAssignments);
    const practiceMap = groupByStudent(rawPractice);
    const integrityMap = groupByStudent(rawIntegrity);
    const observationsMap = groupByStudent(rawObservations);
    const parentReviewsMap = groupByStudent(rawReviews);
    const evaluationsMap = groupByStudent(rawEvaluations);
    const assignedPracticesMap = groupByStudent(rawAssignedPractices);

    // Precompute direct student conducted exam topics from baResult (objective + subjective) and subjectiveExamsList
    const directStudentTopicsMap = new Map<string, Set<string>>();
    const nowBulk = new Date();
    const todayISTBulk = getDateKeyIST(nowBulk);
    const addDirectTopics = (sc: string, tCodes: string[]) => {
      if (!directStudentTopicsMap.has(sc)) directStudentTopicsMap.set(sc, new Set());
      const sSet = directStudentTopicsMap.get(sc)!;
      tCodes.forEach(tc => sSet.add(tc));
    };
    baResult.objectiveDocs.forEach((doc: any) => {
      const bData = doc.data();
      const targetStudents: string[] = Array.isArray(bData.targetStudents) ? bData.targetStudents : [];
      if (targetStudents.length === 0 || !bData.examId) return;
      const ex = examsMap.get(bData.examId);
      if (!ex) return;
      const merged = {
        ...ex,
        ...(bData.startAt !== undefined ? { startAt: bData.startAt } : {}),
        ...(bData.endAt !== undefined ? { endAt: bData.endAt } : {}),
        ...(bData.scheduledDate !== undefined ? { scheduledDate: bData.scheduledDate } : {}),
        ...(bData.examDuration !== undefined || bData.duration !== undefined ? { duration: bData.examDuration ?? bData.duration } : {}),
        ...(bData.status !== undefined ? { status: bData.status } : {})
      };
      if (!isExamConductedOrPast(merged, nowBulk, todayISTBulk)) return;
      const tCodes = getObjectiveExamTopics(ex);
      targetStudents.forEach((sc: string) => addDirectTopics(sc, tCodes));
    });
    baResult.subjectiveDocs.forEach((doc: any) => {
      const bData = doc.data();
      const targetStudents: string[] = Array.isArray(bData.targetStudents) ? bData.targetStudents : [];
      if (targetStudents.length === 0) return;
      const subEx = subjectiveExamsMap.get(bData.examId || doc.id) || { id: doc.id, ...bData };
      const merged = {
        ...subEx,
        ...(bData.startAt !== undefined ? { startAt: bData.startAt } : {}),
        ...(bData.endAt !== undefined ? { endAt: bData.endAt } : {}),
        ...(bData.scheduledDate !== undefined ? { scheduledDate: bData.scheduledDate } : {}),
        ...(bData.examDuration !== undefined || bData.duration !== undefined ? { duration: bData.examDuration ?? bData.duration } : {}),
        ...(bData.status !== undefined ? { status: bData.status } : {})
      };
      if (!isExamConductedOrPast(merged, nowBulk, todayISTBulk)) return;
      const tCodes = getSubjectiveExamTopics(subEx);
      targetStudents.forEach((sc: string) => addDirectTopics(sc, tCodes));
    });
    subjectiveExamsList.forEach((subEx: any) => {
      const targetStudents: string[] = Array.isArray(subEx.targetStudents) ? subEx.targetStudents : [];
      if (targetStudents.length === 0) return;
      if (!isExamConductedOrPast(subEx, nowBulk, todayISTBulk)) return;
      const tCodes = getSubjectiveExamTopics(subEx);
      targetStudents.forEach((sc: string) => addDirectTopics(sc, tCodes));
    });

    const resultsMap: Record<string, QuotientResult> = {};
    const prebuiltObjIndex = buildExamIndex(Array.from(examsMap.values()));
    const prebuiltSubjIndex = buildExamIndex(subjectiveExamsList);

    const batchSyllabusTopicsMap = await getCachedSyllabusTopicsMap(Array.from(allClasses));

    studentCodes.forEach(code => {
      const bIds = studentBatchesMap.get(code) || [];
      const studentClass = studentClassMap.get(code) || '';
      const sAttempts = attemptsMap[code] || [];
      const sAssignments = assignmentsMap[code] || [];
      const sPractice = practiceMap[code] || [];
      const sIntegrity = integrityMap[code] || [];
      const sObservations = observationsMap[code] || [];
      const sReviews = parentReviewsMap[code] || [];
      const sEvaluations = evaluationsMap[code] || [];

      const rawAssignedSet = new Set<string>();
      bIds.forEach(bId => {
        const bTopics = batchConductedTopicsMap.get(bId);
        if (bTopics) {
          bTopics.forEach(t => rawAssignedSet.add(t));
        }
      });
      const directTopics = directStudentTopicsMap.get(code);
      if (directTopics) {
        directTopics.forEach(t => rawAssignedSet.add(t));
      }
      const assignedTopicsSet = resolveLeafTopicCodes(rawAssignedSet);

      resultsMap[code] = this.computeStudentQuotientScore(
        code,
        duration,
        bIds,
        sAttempts,
        sAssignments,
        sPractice,
        sIntegrity,
        sObservations,
        sReviews,
        examsMap,
        subjectiveExamsList,
        studentClass,
        sEvaluations,
        prebuiltObjIndex,
        prebuiltSubjIndex,
        studentSrsMap.get(code),
        batchSyllabusTopicsMap,
        assignedTopicsSet
      );
    });

    return resultsMap;
  }


}
