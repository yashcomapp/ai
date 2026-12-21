import { adminDb } from '@/lib/firebase/admin';
import { getFromCache, setInCache } from '@/lib/firebase/cache';
import { ReportCacheManager } from '@/lib/reportCache';
import { getDateKeyIST } from '@/lib/dateUtils';
import { normalizeTopicCode, deriveTopicCodeFromQuestionCode } from '@/lib/questionTypes';
import { isExamConductedOrPast } from '@/lib/dashboardMetrics';
import { getCachedSyllabusTopicsMap } from '@/lib/syllabusServerUtils';

/**
 * Validates whether a topic code is in canonical standard format:
 * ${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}
 */
function isCanonicalTopicCode(code?: string): boolean {
  if (!code || typeof code !== 'string') return false;
  return /^[A-Za-z]{2,10}-\d+-[A-Za-z0-9]+-[A-Za-z0-9]+-[\d\.]+$/.test(code.trim());
}

/**
 * Resolves atomic leaf topic codes by deduplicating and pruning parent container codes.
 * E.g., if both 'CBSE-8-CURI-5-5.1' and 'CBSE-8-CURI-5-5.1.1' exist, the leaf '5.1.1' is retained.
 */
export function resolveLeafTopicCodes(codes: Iterable<string>): Set<string> {
  const valid = Array.from(codes)
    .map(c => normalizeTopicCode(String(c || '').trim()))
    .filter(isCanonicalTopicCode);
  
  const leaves = valid.filter(c => !valid.some(other => other !== c && other.startsWith(c + '.')));
  return new Set(Array.from(new Set(leaves)).sort());
}

/**
 * SSOT Mastery Unit Resolver:
 * Maps each conducted topic/subtopic code to its canonical `masteryUnitCode`
 * (parent Topic code when grouped; own subtopic code when `isStandaloneMastery === true`).
 * Falls back cleanly to `resolveLeafTopicCodes` when no syllabus map is supplied.
 */
export function resolveMasteryUnitCodes(
  codes: Iterable<string>,
  syllabusTopicsMap?: Map<string, any>
): Set<string> {
  const leaves = resolveLeafTopicCodes(codes);
  if (!syllabusTopicsMap || syllabusTopicsMap.size === 0) {
    return leaves;
  }
  const units = new Set<string>();
  leaves.forEach(code => {
    const meta = syllabusTopicsMap.get(code);
    if (meta && meta.masteryUnitCode) {
      units.add(String(meta.masteryUnitCode).trim());
    } else if (meta && meta.isStandaloneMastery === true) {
      units.add(code);
    } else if (meta && meta.parentTopicCode) {
      units.add(String(meta.parentTopicCode).trim());
    } else {
      units.add(code);
    }
  });
  return new Set(Array.from(units).sort());
}

/**
 * SINGLE SOURCE OF TRUTH (SSOT): Batch Conducted Topics Resolver.
 * Resolves the canonical set of unique curriculum leaf topic codes released through conducted exams
 * for each given batch ID. Results are cached in-memory for 60 seconds (Rule W).
 */
export async function getConductedTopicCodesForBatches(
  batchIds: string[],
  options: { bypassCache?: boolean } = {}
): Promise<Map<string, Set<string>>> {
  const result = new Map<string, Set<string>>();
  const cleanBatchIds = Array.from(new Set((batchIds || []).filter(Boolean)));
  if (cleanBatchIds.length === 0) return result;

  const memMissBatchIds: string[] = [];
  cleanBatchIds.forEach(bId => {
    const cacheKey = `batch_conducted_topics_v4_${bId}`;
    if (!options.bypassCache) {
      const cached = getFromCache<string[]>(cacheKey);
      if (cached && Array.isArray(cached)) {
        result.set(bId, new Set(cached));
        return;
      }
    }
    memMissBatchIds.push(bId);
  });

  if (memMissBatchIds.length === 0) {
    return result;
  }

  const uncachedBatchIds: string[] = [];
  if (!options.bypassCache) {
    await Promise.all(
      memMissBatchIds.map(async bId => {
        const cacheKey = `batch_conducted_topics_v4_${bId}`;
        const persisted = await ReportCacheManager.getReport<string[]>(cacheKey);
        if (persisted && Array.isArray(persisted)) {
          setInCache(cacheKey, persisted, 60000);
          result.set(bId, new Set(persisted));
          return;
        }
        uncachedBatchIds.push(bId);
      })
    );
  } else {
    uncachedBatchIds.push(...memMissBatchIds);
  }

  if (uncachedBatchIds.length === 0) {
    return result;
  }

  const now = new Date();
  const todayIST = getDateKeyIST(now);

  // Process uncached batches in parallel
  await Promise.all(
    uncachedBatchIds.map(async bId => {
      // 1. Fetch batch assignments, direct exams, and subjective exams for this batch
      const [
        baTargetSnap,
        baDirectSnap,
        directExamsTargetSnap,
        directExamsBatchSnap,
        subjBatchSnap,
        subjTargetSnap
      ] = await Promise.all([
        adminDb.collection('batchAssignments').where('targetBatches', 'array-contains', bId).get().catch(() => ({ docs: [] } as any)),
        adminDb.collection('batchAssignments').where('batchId', '==', bId).get().catch(() => ({ docs: [] } as any)),
        adminDb.collection('exams').where('targetBatches', 'array-contains', bId).get().catch(() => ({ docs: [] } as any)),
        adminDb.collection('exams').where('batchId', '==', bId).get().catch(() => ({ docs: [] } as any)),
        adminDb.collection('subjectiveExams').where('batchId', '==', bId).get().catch(() => ({ docs: [] } as any)),
        adminDb.collection('subjectiveExams').where('targetBatches', 'array-contains', bId).get().catch(() => ({ docs: [] } as any))
      ]);

      const assignmentList: any[] = [];
      const seenAssignmentIds = new Set<string>();
      [...baTargetSnap.docs, ...baDirectSnap.docs].forEach((d: any) => {
        if (!seenAssignmentIds.has(d.id)) {
          seenAssignmentIds.add(d.id);
          assignmentList.push({ id: d.id, ...d.data() });
        }
      });

      const examIds = new Set<string>();
      const assignmentMetaListByExam = new Map<string, any[]>();

      assignmentList.forEach(a => {
        if (a.examId) {
          examIds.add(a.examId);
          if (!assignmentMetaListByExam.has(a.examId)) {
            assignmentMetaListByExam.set(a.examId, []);
          }
          assignmentMetaListByExam.get(a.examId)!.push({
            startAt: a.startAt,
            endAt: a.endAt,
            scheduledDate: a.scheduledDate,
            duration: a.examDuration ?? a.duration,
            openMode: a.openMode,
            status: a.status
          });
        }
      });

      const rawTopicCodes = new Set<string>();
      const addCode = (code?: string) => {
        if (code && typeof code === 'string') {
          const norm = normalizeTopicCode(code.trim());
          if (isCanonicalTopicCode(norm)) rawTopicCodes.add(norm);
        }
      };

      const extractExamTopics = (examData: any) => {
        addCode(examData.topicCode);
        addCode(examData.resolvedTopicCode);
        if (Array.isArray(examData.topicCodes)) examData.topicCodes.forEach(addCode);
        if (Array.isArray(examData.topics)) examData.topics.forEach(addCode);
        if (Array.isArray(examData.questionCodes)) {
          examData.questionCodes.forEach((qc: string) => addCode(deriveTopicCodeFromQuestionCode(qc)));
        }
        if (Array.isArray(examData.questionIds)) {
          examData.questionIds.forEach((qid: string) => addCode(deriveTopicCodeFromQuestionCode(qid)));
        }
        if (Array.isArray(examData.questions)) {
          examData.questions.forEach((q: any) => {
            if (q?.topicCode) addCode(q.topicCode);
            if (q?.questionCode) addCode(deriveTopicCodeFromQuestionCode(q.questionCode));
          });
        }
      };

      // Direct exams matching batchId / targetBatches
      const directExamDocsMap = new Map<string, any>();
      [...directExamsTargetSnap.docs, ...directExamsBatchSnap.docs].forEach((doc: any) => {
        directExamDocsMap.set(doc.id, { id: doc.id, ...doc.data() });
      });
      directExamDocsMap.forEach((examData) => {
        if (isExamConductedOrPast(examData, now, todayIST)) {
          extractExamTopics(examData);
        }
      });

      // 2. Hydrate and evaluate objective exams from batchAssignments (assignmentMeta overrides template timestamps)
      if (examIds.size > 0) {
        const examIdArr = Array.from(examIds).filter(id => !directExamDocsMap.has(id));
        const chunks: string[][] = [];
        for (let i = 0; i < examIdArr.length; i += 30) {
          chunks.push(examIdArr.slice(i, i + 30));
        }

        const examSnaps = examIdArr.length > 0
          ? await Promise.all(
              chunks.map(chunk =>
                adminDb.collection('exams').where('__name__', 'in', chunk).get().catch(() => ({ docs: [] } as any))
              )
            )
          : [];

        const hydratedExams = new Map<string, any>(directExamDocsMap);
        examSnaps.forEach((snap: any) => {
          snap.docs.forEach((doc: any) => {
            hydratedExams.set(doc.id, { id: doc.id, ...doc.data() });
          });
        });

        assignmentMetaListByExam.forEach((metaList, eId) => {
          const baseExam = hydratedExams.get(eId);
          if (!baseExam) return;
          const anyConducted = metaList.some(meta => {
            const merged = {
              ...baseExam,
              ...(meta.startAt !== undefined ? { startAt: meta.startAt } : {}),
              ...(meta.endAt !== undefined ? { endAt: meta.endAt } : {}),
              ...(meta.scheduledDate !== undefined ? { scheduledDate: meta.scheduledDate } : {}),
              ...(meta.duration !== undefined ? { duration: meta.duration } : {}),
              ...(meta.status !== undefined ? { status: meta.status } : {})
            };
            return isExamConductedOrPast(merged, now, todayIST);
          });
          if (anyConducted) {
            extractExamTopics(baseExam);
          }
        });
      }

      // 3. Evaluate subjective exams (all types)
      const subjDocsMap = new Map<string, any>();
      [...subjBatchSnap.docs, ...subjTargetSnap.docs].forEach((doc: any) => {
        subjDocsMap.set(doc.id, { id: doc.id, ...doc.data() });
      });
      subjDocsMap.forEach((examData) => {
        if (isExamConductedOrPast(examData, now, todayIST)) {
          extractExamTopics(examData);
        }
      });

      const syllabusTopicsMap = await getCachedSyllabusTopicsMap();
      const leafTopics = resolveMasteryUnitCodes(rawTopicCodes, syllabusTopicsMap);
      result.set(bId, leafTopics);

      // Cache for 60s in-memory + 10m persistent Firestore cache across instances
      const leafArr = Array.from(leafTopics);
      setInCache(`batch_conducted_topics_v4_${bId}`, leafArr, 60000);
      await ReportCacheManager.setReport(`batch_conducted_topics_v4_${bId}`, leafArr, 600);
    })
  );

  return result;
}

/**
 * SINGLE SOURCE OF TRUTH (SSOT): Student Conducted Topics Resolver.
 * Resolves the complete canonical set of conducted curriculum topics assigned to a student.
 * Guarantees that every student enrolled in the same batch shares the exact same curriculum denominator.
 */
export async function getConductedTopicCodesForStudent(params: {
  studentCode: string;
  batchIds: string[];
  studentClass?: string;
  bypassCache?: boolean;
}): Promise<Set<string>> {
  const { studentCode, batchIds = [], bypassCache = false } = params;
  if (!studentCode && batchIds.length === 0) return new Set();

  const cacheKey = `student_conducted_topics_v3_${studentCode || 'unknown'}_${[...batchIds].sort().join('_')}`;
  if (!bypassCache) {
    const cached = getFromCache<string[]>(cacheKey);
    if (cached && Array.isArray(cached)) {
      return new Set(cached);
    }
  }

  // 1. Get batch-level conducted topics
  const batchConductedMap = await getConductedTopicCodesForBatches(batchIds, { bypassCache });
  const combinedTopics = new Set<string>();

  batchIds.forEach(bId => {
    const bTopics = batchConductedMap.get(bId);
    if (bTopics) {
      bTopics.forEach(t => combinedTopics.add(t));
    }
  });

  // 2. Union direct student-specific conducted exam assignments if any (never pending assignedPractices, keeping batch denominator consistent)
  if (studentCode) {
    try {
      const [directAssignmentsSnap, directSubjSnap] = await Promise.all([
        adminDb.collection('batchAssignments')
          .where('targetStudents', 'array-contains', studentCode)
          .get()
          .catch(() => ({ docs: [] } as any)),
        adminDb.collection('subjectiveExams')
          .where('targetStudents', 'array-contains', studentCode)
          .get()
          .catch(() => ({ docs: [] } as any))
      ]);

      const addCode = (code?: string) => {
        if (code && typeof code === 'string') {
          const norm = normalizeTopicCode(code.trim());
          if (isCanonicalTopicCode(norm)) combinedTopics.add(norm);
        }
      };

      const now = new Date();
      const todayIST = getDateKeyIST(now);

      directSubjSnap.docs.forEach((doc: any) => {
        const data = { id: doc.id, ...doc.data() };
        if (isExamConductedOrPast(data, now, todayIST)) {
          addCode(data.topicCode);
          addCode(data.resolvedTopicCode);
          if (Array.isArray(data.topicCodes)) data.topicCodes.forEach(addCode);
          if (Array.isArray(data.topics)) data.topics.forEach(addCode);
          if (Array.isArray(data.questionCodes)) {
            data.questionCodes.forEach((qc: string) => addCode(deriveTopicCodeFromQuestionCode(qc)));
          }
          if (Array.isArray(data.questionIds)) {
            data.questionIds.forEach((qid: string) => addCode(deriveTopicCodeFromQuestionCode(qid)));
          }
          if (Array.isArray(data.questions)) {
            data.questions.forEach((q: any) => {
              if (q?.topicCode) addCode(q.topicCode);
              if (q?.questionCode) addCode(deriveTopicCodeFromQuestionCode(q.questionCode));
            });
          }
        }
      });

      // Direct student exam assignments that are conducted
      const directExamIds = new Set<string>();
      const directMetaByExam = new Map<string, any>();
      directAssignmentsSnap.docs.forEach((d: any) => {
        const aData = d.data();
        if (aData.examId) {
          directExamIds.add(aData.examId);
          directMetaByExam.set(aData.examId, aData);
        }
      });

      if (directExamIds.size > 0) {
        const idArr = Array.from(directExamIds);
        const chunks: string[][] = [];
        for (let i = 0; i < idArr.length; i += 30) chunks.push(idArr.slice(i, i + 30));
        const directExams = await Promise.all(
          chunks.map(chunk => adminDb.collection('exams').where('__name__', 'in', chunk).get().catch(() => ({ docs: [] } as any)))
        );

        directExams.forEach((snap: any) => {
          snap.docs.forEach((doc: any) => {
            const baseData = doc.data();
            const meta = directMetaByExam.get(doc.id);
            const merged = meta ? {
              id: doc.id,
              ...baseData,
              ...(meta.startAt !== undefined ? { startAt: meta.startAt } : {}),
              ...(meta.endAt !== undefined ? { endAt: meta.endAt } : {}),
              ...(meta.scheduledDate !== undefined ? { scheduledDate: meta.scheduledDate } : {}),
              ...(meta.examDuration !== undefined || meta.duration !== undefined ? { duration: meta.examDuration ?? meta.duration } : {}),
              ...(meta.status !== undefined ? { status: meta.status } : {})
            } : { id: doc.id, ...baseData };
            if (isExamConductedOrPast(merged, now, todayIST)) {
              addCode(baseData.topicCode);
              addCode(baseData.resolvedTopicCode);
              if (Array.isArray(baseData.topicCodes)) baseData.topicCodes.forEach(addCode);
              if (Array.isArray(baseData.topics)) baseData.topics.forEach(addCode);
              if (Array.isArray(baseData.questionCodes)) {
                baseData.questionCodes.forEach((qc: string) => addCode(deriveTopicCodeFromQuestionCode(qc)));
              }
              if (Array.isArray(baseData.questionIds)) {
                baseData.questionIds.forEach((qid: string) => addCode(deriveTopicCodeFromQuestionCode(qid)));
              }
            }
          });
        });
      }
    } catch (e) {
      console.warn('[getConductedTopicCodesForStudent] Non-fatal student-specific resolution error:', e);
    }
  }

  const syllabusTopicsMap = await getCachedSyllabusTopicsMap();
  const finalLeafTopics = resolveMasteryUnitCodes(combinedTopics, syllabusTopicsMap);
  setInCache(cacheKey, Array.from(finalLeafTopics), 60000);
  return finalLeafTopics;
}

/**
 * SINGLE SOURCE OF TRUTH (SSOT): Practice Permission Gatekeeper.
 * Validates whether practice on a given topic is unlocked for a student.
 * Practice strictly unlocks ONLY once an exam on that topic has been conducted for the student's batch.
 */
export async function isTopicConductedForStudent(
  userData: any,
  rawTopicCode: string,
  bypassCache: boolean = false
): Promise<{ conducted: boolean; reason: string }> {
  if (!rawTopicCode || !userData) {
    return { conducted: false, reason: 'missing_params' };
  }

  const normTopic = normalizeTopicCode(rawTopicCode.trim());
  if (!normTopic) {
    return { conducted: false, reason: 'invalid_topic_code' };
  }

  const studentCode = userData.studentCode || '';
  const batchIds = (userData.batchIds || (userData.batchId ? [userData.batchId] : [])).filter(Boolean);
  const studentClass = userData.class || userData.className || '';

  const conductedTopics = await getConductedTopicCodesForStudent({
    studentCode,
    batchIds,
    studentClass,
    bypassCache
  });

  // Check exact match, parent container match, or subtopic match
  const isMatch = Array.from(conductedTopics).some(tCode => {
    return tCode === normTopic || tCode.startsWith(normTopic + '.') || normTopic.startsWith(tCode + '.');
  });

  if (isMatch) {
    return { conducted: true, reason: 'exam_conducted' };
  }

  return { conducted: false, reason: 'exam_not_conducted' };
}
