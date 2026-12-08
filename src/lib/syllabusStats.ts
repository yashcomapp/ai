import { adminDb } from '@/lib/firebase/admin';
import { getCachedSyllabus, invalidateCache } from '@/lib/firebase/cache';
import { getCanonicalBoardCode, getCanonicalClass, getCanonicalSubjectCode } from '@/lib/syllabusUtils';
import { validateQuestion, isSubjectiveType } from '@/lib/questionTypes';
import { validateQuestionCurriculum } from '@/lib/curriculumGuard';

export const SYLLABUS_STATS_COLLECTION = 'syllabusStats';
export const SYLLABUS_STATS_VERSION = 1;

export const SSOT_VAULT_QUOTAS = {
  exam: 35,
  practice: 30,
} as const;

export interface VaultCounts {
  exam: { objective: number; subjective: number };
  practice: { objective: number; subjective: number };
  foundation?: { objective: number; subjective: number };
}

export interface ChapterStatsEntry {
  vaultCounts: VaultCounts;
  totalTopicsCount: number;
  conductedTopicsCount: number;
  examStatus: 'all_conducted' | 'partial_conducted' | 'unconducted';
  testsCount: number;
  qualityDefects?: number;
}

export interface TopicStatsEntry {
  vaultCounts: VaultCounts;
  testsCount: number;
  qualityDefects?: number;
}

export interface SsotSummary {
  totalLeafTopics: number;
  qtyCompliantTopics: number;
  qualityDefectDocs: number;
  qualityDefectTopics: number;
}

export interface SyllabusStatsDoc {
  version: number;
  docId: string;
  boardCode: string;
  class: string;
  subjectCode: string;
  questionsStale: boolean;
  examsStale: boolean;
  updatedAt: number;
  chapters: Record<string, ChapterStatsEntry>;
  topics: Record<string, TopicStatsEntry>;
  ssotSummary?: SsotSummary;
}

/**
 * Returns true if a topic's vaultCounts satisfy the unified 35 Exam / 30 Practice SSOT quota (65 total).
 */
export function isTopicQtyCompliant(vc?: VaultCounts): boolean {
  if (!vc) return false;
  const exam = (vc.exam?.objective || 0) + (vc.exam?.subjective || 0);
  const practice =
    (vc.practice?.objective || 0) +
    (vc.practice?.subjective || 0) +
    (vc.foundation?.objective || 0) +
    (vc.foundation?.subjective || 0);
  return (
    exam >= SSOT_VAULT_QUOTAS.exam &&
    practice >= SSOT_VAULT_QUOTAS.practice
  );
}

const SKIP_OPT_MATCH_TYPES = new Set([
  'OFB', 'ONE', 'SUB', 'SDF', 'SLP', 'SSA', 'SSR', 'SSN', 'SLA', 'SLN',
]);

/**
 * Canonical SSOT quality check for a single question document.
 * Returns an empty array when the question is 100% SSOT-compliant.
 */
export function getQuestionSsotDefects(q: any): string[] {
  const errs: string[] = [];
  const curr = validateQuestionCurriculum(q);
  if (!curr.valid) errs.push(...curr.errors.map((e: string) => `curr:${e}`));

  const vErrs = validateQuestion(q, isSubjectiveType(q.type) ? 'subjective' : 'objective').filter((e: string) => {
    if (SKIP_OPT_MATCH_TYPES.has(q.type) && e.includes('Correct answer does not match any items in options list')) {
      return false;
    }
    return true;
  });
  errs.push(...vErrs);

  const rawVault = String(q.vault || '').trim().toLowerCase();
  if (rawVault && !['exam', 'practice', 'foundation', 'mock'].includes(rawVault)) {
    errs.push('invalid_vault');
  }
  if (!q.solution && !q.explanation && (!Array.isArray(q.answerLines) || q.answerLines.length === 0)) {
    errs.push('missing_solution');
  }
  return errs;
}

/**
 * Applies pre-computed stats from syllabusStats/{docId} onto a syllabus document's
 * chapters/topics/subtopics for the requested activeVault.
 */
export function applySyllabusStatsToSubjectDoc(
  subjectData: any,
  stats: SyllabusStatsDoc,
  activeVault: 'exam' | 'practice' | 'foundation' | 'combined'
) {
  const getCountsForActiveVault = (vc?: VaultCounts) => {
    if (!vc) return { objective: 0, subjective: 0 };
    if (activeVault === 'foundation' || activeVault === 'combined') {
      return {
        objective: (vc.exam?.objective ?? 0) + (vc.practice?.objective ?? 0) + (vc.foundation?.objective ?? 0),
        subjective: (vc.exam?.subjective ?? 0) + (vc.practice?.subjective ?? 0) + (vc.foundation?.subjective ?? 0),
      };
    }
    if (activeVault === 'practice') {
      return {
        objective: (vc.practice?.objective ?? 0) + (vc.foundation?.objective ?? 0),
        subjective: (vc.practice?.subjective ?? 0) + (vc.foundation?.subjective ?? 0),
      };
    }
    return {
      objective: vc.exam?.objective ?? 0,
      subjective: vc.exam?.subjective ?? 0,
    };
  };
  const bCode = getCanonicalBoardCode(subjectData.boardCode || subjectData.board || '');
  const cls = getCanonicalClass(subjectData.class);
  const sCode = getCanonicalSubjectCode(bCode, cls, subjectData.subjectCode || subjectData.subject || '');
  const canonicalTopicPrefix = `${bCode}-${cls}-${sCode}`;

  const chapters = Array.isArray(subjectData.chapters) ? subjectData.chapters : [];
  chapters.forEach((chap: any) => {
    if (!chap || typeof chap !== 'object') return;
    const chapNumStr = String(chap.number ?? '').trim();
    const chapStats = stats.chapters?.[chapNumStr];

    if (chapStats) {
      const counts = getCountsForActiveVault(chapStats.vaultCounts);
      chap.vaultCounts = chapStats.vaultCounts;
      chap.objectiveCount = counts.objective;
      chap.subjectiveCount = counts.subjective;
      chap.testsCount = chapStats.testsCount ?? 0;
      chap.totalTopicsCount = chapStats.totalTopicsCount ?? 0;
      chap.conductedTopicsCount = chapStats.conductedTopicsCount ?? 0;
      chap.examStatus = chapStats.examStatus ?? 'unconducted';
    }

    const topics = Array.isArray(chap.topics) ? chap.topics : [];
    topics.forEach((top: any) => {
      if (!top || typeof top !== 'object') return;
      const topNumStr = String(top.number ?? '').trim();
      const cleanTopicCode = String(top.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${topNumStr}`).trim();
      const topStats = stats.topics?.[cleanTopicCode] || stats.topics?.[`${chapNumStr}:${topNumStr}`];

      if (topStats) {
        const counts = getCountsForActiveVault(topStats.vaultCounts);
        top.vaultCounts = topStats.vaultCounts;
        top.objectiveCount = counts.objective;
        top.subjectiveCount = counts.subjective;
        top.testsCount = topStats.testsCount ?? 0;
      }

      const rawSubtopics = Array.isArray(top.subtopics) ? top.subtopics : [];
      top.subtopics = rawSubtopics.map((sub: any, subIdx: number) => {
        const subObj =
          typeof sub === 'string'
            ? {
                name: sub,
                number: `${topNumStr}.${subIdx + 1}`,
                subtopicNumber: `${topNumStr}.${subIdx + 1}`,
                subtopicCode: `${cleanTopicCode}.${subIdx + 1}`,
                objectiveCount: 0,
                subjectiveCount: 0,
              }
            : sub;

        if (!subObj || typeof subObj !== 'object') return subObj;
        const subNumStr = String(subObj.number ?? '').trim();
        const cleanSubCode = String(
          subObj.subtopicCode || subObj.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`
        ).trim();
        const subStats = stats.topics?.[cleanSubCode] || stats.topics?.[`${chapNumStr}:${subNumStr}`];

        if (subStats) {
          const counts = getCountsForActiveVault(subStats.vaultCounts);
          subObj.vaultCounts = subStats.vaultCounts;
          subObj.objectiveCount = counts.objective;
          subObj.subjectiveCount = counts.subjective;
          subObj.testsCount = subStats.testsCount ?? 0;
        }
        return subObj;
      });
    });
  });

  return subjectData;
}

/**
 * Marks matching syllabusStats documents as stale so they recompute incrementally
 * on next access without forcing a full-collection question scan on exam changes.
 */
export async function markSyllabusStatsStale(opts: {
  type: 'exams' | 'questions' | 'all';
  docId?: string;
  boardCode?: string;
  classNum?: string | number;
  subjectCode?: string;
}) {
  try {
    invalidateCache('syllabus-all');

    const updatePayload: Record<string, any> = {
      updatedAt: Date.now(),
    };
    if (opts.type === 'exams' || opts.type === 'all') updatePayload.examsStale = true;
    if (opts.type === 'questions' || opts.type === 'all') updatePayload.questionsStale = true;

    if (opts.docId) {
      await adminDb
        .collection(SYLLABUS_STATS_COLLECTION)
        .doc(opts.docId)
        .set(updatePayload, { merge: true });
      return;
    }

    const syllabusSnap = await getCachedSyllabus();
    const targetBoard = opts.boardCode ? getCanonicalBoardCode(opts.boardCode) : '';
    const targetClass = opts.classNum !== undefined && opts.classNum !== '' ? getCanonicalClass(opts.classNum) : '';
    const targetSubj =
      targetBoard && targetClass && opts.subjectCode
        ? getCanonicalSubjectCode(targetBoard, targetClass, opts.subjectCode)
        : '';

    const matchingDocIds: string[] = [];
    syllabusSnap.docs.forEach((doc: any) => {
      const data = typeof doc.data === 'function' ? doc.data() : doc;
      const bCode = getCanonicalBoardCode(data.boardCode || data.board || '');
      const cls = getCanonicalClass(data.class);
      const sCode = getCanonicalSubjectCode(bCode, cls, data.subjectCode || data.subject || '');

      if (targetBoard && bCode !== targetBoard) return;
      if (targetClass && cls !== targetClass) return;
      if (targetSubj && sCode !== targetSubj) return;
      matchingDocIds.push(doc.id);
    });

    if (matchingDocIds.length === 0) return;

    const batch = adminDb.batch();
    matchingDocIds.forEach(id => {
      batch.set(adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(id), updatePayload, { merge: true });
    });
    await batch.commit();
  } catch (err) {
    console.warn('[syllabusStats] Failed to mark stats stale:', err);
  }
}
