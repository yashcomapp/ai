import * as admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase/admin';
import { isSubjectiveType, isQuestionInVault } from '@/lib/questionTypes';
import { invalidateCache } from '@/lib/firebase/cache';
import {
  SYLLABUS_STATS_COLLECTION,
  VaultCounts,
  markSyllabusStatsStale,
  getQuestionSsotDefects,
  isTopicQtyCompliant,
} from '@/lib/syllabusStats';

function emptyVaultCounts(): VaultCounts {
  return {
    exam: { objective: 0, subjective: 0 },
    practice: { objective: 0, subjective: 0 },
    foundation: { objective: 0, subjective: 0 },
  };
}

function addVaultCounts(target: VaultCounts, source?: VaultCounts) {
  if (!source) return;
  (['exam', 'practice', 'foundation'] as const).forEach((v) => {
    target[v].objective += source[v]?.objective ?? 0;
    target[v].subjective += source[v]?.subjective ?? 0;
  });
}

/**
 * Real-time incremental syllabus, topic index, and syllabusStats register synchronization.
 * Queries ONLY the affected topicCodes (with .select) instead of scanning the entire subject,
 * keeping syllabus, syllabusTopicIndex, and syllabusStats up to date with minimal Firestore reads.
 */
export async function syncTopicCountsToSyllabus(topicCodes: string[]) {
  if (!topicCodes || !Array.isArray(topicCodes) || topicCodes.length === 0) return;
  const uniqueCodes = Array.from(new Set(topicCodes.filter(Boolean)));
  if (uniqueCodes.length === 0) return;

  // Group by (boardCode, class, subjectCode)
  const codesByTarget = new Map<string, Set<string>>();
  uniqueCodes.forEach(code => {
    const parts = code.split('-');
    if (parts.length >= 3) {
      const bCode = parts[0].toLowerCase();
      const cls = parts[1];
      const sCode = parts[2].toLowerCase();
      const targetKey = `${bCode}_${cls}_${sCode}`;
      if (!codesByTarget.has(targetKey)) codesByTarget.set(targetKey, new Set());
      codesByTarget.get(targetKey)!.add(code);
    }
  });

  await Promise.all(Array.from(codesByTarget.entries()).map(async ([targetKey, touchedCodes]) => {
    try {
      const [bCode, cls, sCode] = targetKey.split('_');

      // Find syllabus document
      let sylDocRef = adminDb.collection('syllabus').doc(targetKey);
      let sylDocSnap = await sylDocRef.get();

      if (!sylDocSnap.exists) {
        const qSnap = await adminDb.collection('syllabus')
          .where('class', '==', cls)
          .where('subjectCode', '==', sCode.toUpperCase())
          .limit(1)
          .get();
        if (!qSnap.empty) {
          sylDocSnap = qSnap.docs[0];
          sylDocRef = sylDocSnap.ref;
        }
      }

      if (!sylDocSnap.exists) return;
      const sylData = sylDocSnap.data()!;
      const boardCode = sylData.boardCode || (sylData.board === 'CBSE' ? 'CBSE' : 'MH');
      const classNum = String(sylData.class);
      const subjectCode = sylData.subjectCode;
      const chapters = sylData.chapters || [];

      // Expand touchedCodes to include subtopics (if parent touched) or parent topic (if subtopic touched)
      const codesToQuery = new Set<string>(touchedCodes);
      chapters.forEach((ch: any) => {
        const chNum = String(ch.number);
        (ch.topics || []).forEach((t: any, tIdx: number) => {
          const isObj = t && typeof t === 'object';
          const tNum = isObj ? String(t.number || `${chNum}.${tIdx + 1}`) : `${chNum}.${tIdx + 1}`;
          const tCode = isObj && t.topicCode ? t.topicCode : `${boardCode}-${classNum}-${subjectCode}-${chNum}-${tNum}`;
          if (isObj && Array.isArray(t.subtopics)) {
            const parentTouched = codesToQuery.has(tCode);
            t.subtopics.forEach((st: any, stIdx: number) => {
              const isStObj = st && typeof st === 'object';
              const stNum = isStObj ? String(st.number || `${tNum}.${stIdx + 1}`) : `${tNum}.${stIdx + 1}`;
              const stCode = isStObj && st.topicCode ? st.topicCode : `${boardCode}-${classNum}-${subjectCode}-${chNum}-${stNum}`;
              if (parentTouched) {
                codesToQuery.add(stCode);
              } else if (codesToQuery.has(stCode)) {
                codesToQuery.add(tCode);
              }
            });
          }
        });
      });

      // Query ONLY the touched topicCodes with minimal field projection (saves 2,000-10,000+ reads per edit)
      const queryCodeList = Array.from(codesToQuery);
      const topicObjCounts: Record<string, number> = {};
      const topicSubjCounts: Record<string, number> = {};
      const topicVaultCounts: Record<string, VaultCounts> = {};
      const topicQualityDefects: Record<string, number> = {};

      for (let i = 0; i < queryCodeList.length; i += 10) {
        const chunk = queryCodeList.slice(i, i + 10);
        const qSnap = await adminDb.collection('questions')
          .where('topicCode', 'in', chunk)
          .select(
            'topicCode', 'type', 'vault', 'examCategory', 'category',
            'text', 'questionText', 'options', 'correctAnswer', 'correctAnswers',
            'solution', 'explanation', 'answerLines', 'difficulty',
            'boardCode', 'class', 'subjectCode', 'chapterNumber', 'questionCode'
          )
          .get();

        qSnap.docs.forEach(qDoc => {
          const q: any = { ...qDoc.data(), id: qDoc.id };
          const tCode = q.topicCode;
          const type = q.type || '';
          if (!tCode) return;

          const isSubj = isSubjectiveType(type);
          if (isSubj) {
            topicSubjCounts[tCode] = (topicSubjCounts[tCode] || 0) + 1;
          } else {
            topicObjCounts[tCode] = (topicObjCounts[tCode] || 0) + 1;
          }

          if (!topicVaultCounts[tCode]) topicVaultCounts[tCode] = emptyVaultCounts();
          (['exam', 'practice', 'foundation'] as const).forEach((v) => {
            if (isQuestionInVault(q, v)) {
              if (isSubj) topicVaultCounts[tCode][v].subjective += 1;
              else topicVaultCounts[tCode][v].objective += 1;
            }
          });

          if (getQuestionSsotDefects(q).length > 0) {
            topicQualityDefects[tCode] = (topicQualityDefects[tCode] || 0) + 1;
          }
        });
      }

      const topicIndexBatch = adminDb.batch();
      let hasIndexUpdates = false;
      const touchedChapters = new Set<string>();

      const updatedChapters = chapters.map((ch: any) => {
        const chNum = String(ch.number);
        let chObj = 0;
        let chSubj = 0;

        const topics = ch.topics || [];
        const updatedTopics = topics.map((t: any, tIdx: number) => {
          const isObj = t && typeof t === 'object';
          const tNum = isObj ? String(t.number || `${chNum}.${tIdx + 1}`) : `${chNum}.${tIdx + 1}`;
          const tName = isObj ? (t.name || t.title || '') : String(t);
          const tCode = isObj && t.topicCode ? t.topicCode : `${boardCode}-${classNum}-${subjectCode}-${chNum}-${tNum}`;

          const isTopicTouched = codesToQuery.has(tCode);
          let topDirectObj = isTopicTouched ? (topicObjCounts[tCode] || 0) : (isObj ? (t.objectiveCount || 0) : 0);
          let topDirectSubj = isTopicTouched ? (topicSubjCounts[tCode] || 0) : (isObj ? (t.subjectiveCount || 0) : 0);

          let subtopicsObjSum = 0;
          let subtopicsSubjSum = 0;
          let anySubtopicTouched = false;
          let updatedSubtopics: any[] = [];

          if (isObj && Array.isArray(t.subtopics) && t.subtopics.length > 0) {
            updatedSubtopics = t.subtopics.map((st: any, stIdx: number) => {
              const isStObj = st && typeof st === 'object';
              const stNum = isStObj ? String(st.number || `${tNum}.${stIdx + 1}`) : `${tNum}.${stIdx + 1}`;
              const stName = isStObj ? (st.name || st.title || '') : String(st);
              const stCode = isStObj && st.topicCode ? st.topicCode : `${boardCode}-${classNum}-${subjectCode}-${chNum}-${stNum}`;

              const isSubTouched = codesToQuery.has(stCode);
              const subObj = isSubTouched ? (topicObjCounts[stCode] || 0) : (isStObj ? (st.objectiveCount || 0) : 0);
              const subSubj = isSubTouched ? (topicSubjCounts[stCode] || 0) : (isStObj ? (st.subjectiveCount || 0) : 0);

              subtopicsObjSum += subObj;
              subtopicsSubjSum += subSubj;

              if (isSubTouched) {
                anySubtopicTouched = true;
                touchedChapters.add(chNum);
                const idxRef = adminDb.collection('syllabusTopicIndex').doc(stCode);
                topicIndexBatch.set(idxRef, {
                  objectiveCount: subObj,
                  subjectiveCount: subSubj,
                  updatedAt: admin.firestore.FieldValue.serverTimestamp()
                }, { merge: true });
                hasIndexUpdates = true;
              }

              return {
                ...(isStObj ? st : {}),
                number: stNum,
                name: stName,
                topicCode: stCode,
                objectiveCount: subObj,
                subjectiveCount: subSubj
              };
            });
          }

          // If topic itself wasn't queried directly but a subtopic changed, preserve any direct questions via delta or keep existing if no subtopics
          const topObj = updatedSubtopics.length > 0
            ? (isTopicTouched ? (topDirectObj + subtopicsObjSum) : (anySubtopicTouched ? subtopicsObjSum : (isObj ? (t.objectiveCount || 0) : 0)))
            : topDirectObj;
          const topSubj = updatedSubtopics.length > 0
            ? (isTopicTouched ? (topDirectSubj + subtopicsSubjSum) : (anySubtopicTouched ? subtopicsSubjSum : (isObj ? (t.subjectiveCount || 0) : 0)))
            : topDirectSubj;

          chObj += topObj;
          chSubj += topSubj;

          if (isTopicTouched || anySubtopicTouched) {
            touchedChapters.add(chNum);
            const idxRef = adminDb.collection('syllabusTopicIndex').doc(tCode);
            topicIndexBatch.set(idxRef, {
              objectiveCount: topObj,
              subjectiveCount: topSubj,
              updatedAt: admin.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
            hasIndexUpdates = true;
          }

          return {
            ...(isObj ? t : {}),
            number: tNum,
            name: tName,
            topicCode: tCode,
            objectiveCount: topObj,
            subjectiveCount: topSubj,
            subtopics: updatedSubtopics
          };
        });

        return {
          ...ch,
          objectiveCount: chObj,
          subjectiveCount: chSubj,
          topics: updatedTopics
        };
      });

      const totalDocObj = updatedChapters.reduce((acc: number, c: any) => acc + (c.objectiveCount || 0), 0);
      const totalDocSubj = updatedChapters.reduce((acc: number, c: any) => acc + (c.subjectiveCount || 0), 0);

      await sylDocRef.update({
        chapters: updatedChapters,
        totalObjectiveQuestions: totalDocObj,
        totalSubjectiveQuestions: totalDocSubj,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      if (hasIndexUpdates) {
        await topicIndexBatch.commit();
      }

      // Incrementally update syllabusStats register so Exam Generator stays accurate with 0 full-subject scans
      try {
        const statsRef = adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(sylDocRef.id);
        const statsSnap = await statsRef.get();
        if (statsSnap.exists && !statsSnap.data()?.questionsStale) {
          const statsData = statsSnap.data()!;
          const updatedStatsTopics = { ...(statsData.topics || {}) };
          const updatedStatsChapters = { ...(statsData.chapters || {}) };

          queryCodeList.forEach(code => {
            const vc = topicVaultCounts[code] || emptyVaultCounts();
            const qd = topicQualityDefects[code] || 0;
            const existingEntry = updatedStatsTopics[code] || { testsCount: 0 };
            updatedStatsTopics[code] = {
              ...existingEntry,
              vaultCounts: vc,
              qualityDefects: qd,
            };
          });

          // Recompute chapter-level vaultCounts & qualityDefects for touched chapters, plus ssotSummary
          let totalLeafTopics = 0;
          let qtyCompliantTopics = 0;
          let qualityDefectDocs = 0;
          let qualityDefectTopics = 0;

          updatedChapters.forEach((ch: any) => {
            const chNum = String(ch.number);
            const isTouchedChap = touchedChapters.has(chNum);
            const chVault = emptyVaultCounts();
            let chDefects = 0;

            (ch.topics || []).forEach((t: any) => {
              const tCode = t.topicCode;
              const subs = Array.isArray(t.subtopics) ? t.subtopics : [];
              if (subs.length > 0) {
                const parentVault = emptyVaultCounts();
                let parentDefects = 0;
                subs.forEach((st: any) => {
                  const stEntry = updatedStatsTopics[st.topicCode];
                  totalLeafTopics++;
                  if (isTopicQtyCompliant(stEntry?.vaultCounts)) qtyCompliantTopics++;
                  const stDef = stEntry?.qualityDefects || 0;
                  if (stDef > 0) {
                    qualityDefectTopics++;
                    qualityDefectDocs += stDef;
                  }
                  if (isTouchedChap) {
                    addVaultCounts(chVault, stEntry?.vaultCounts);
                    addVaultCounts(parentVault, stEntry?.vaultCounts);
                    chDefects += stDef;
                    parentDefects += stDef;
                  }
                });
                if (isTouchedChap && tCode && updatedStatsTopics[tCode]) {
                  updatedStatsTopics[tCode] = {
                    ...updatedStatsTopics[tCode],
                    vaultCounts: parentVault,
                    qualityDefects: parentDefects,
                  };
                }
              } else if (tCode) {
                const tEntry = updatedStatsTopics[tCode];
                totalLeafTopics++;
                if (isTopicQtyCompliant(tEntry?.vaultCounts)) qtyCompliantTopics++;
                const tDef = tEntry?.qualityDefects || 0;
                if (tDef > 0) {
                  qualityDefectTopics++;
                  qualityDefectDocs += tDef;
                }
                if (isTouchedChap) {
                  addVaultCounts(chVault, tEntry?.vaultCounts);
                  chDefects += tDef;
                }
              }
            });
            if (isTouchedChap && updatedStatsChapters[chNum]) {
              updatedStatsChapters[chNum] = {
                ...updatedStatsChapters[chNum],
                vaultCounts: chVault,
                qualityDefects: chDefects,
              };
            }
          });

          await statsRef.set({
            topics: updatedStatsTopics,
            chapters: updatedStatsChapters,
            ssotSummary: {
              totalLeafTopics,
              qtyCompliantTopics,
              qualityDefectDocs,
              qualityDefectTopics,
            },
            questionsStale: false,
            updatedAt: Date.now(),
          }, { merge: true });
        } else {
          await markSyllabusStatsStale({ type: 'questions', docId: sylDocRef.id });
        }
      } catch (statsErr) {
        console.warn('[syllabusSync] Incremental syllabusStats update warning:', statsErr);
        await markSyllabusStatsStale({ type: 'questions', docId: sylDocRef.id });
      }

      // Invalidate relevant syllabus caches
      invalidateCache(`syllabus_subject_${sylDocRef.id}`);
      invalidateCache('syllabus-all');
      invalidateCache('syllabus_list');
    } catch (err) {
      console.error(`Error syncing syllabus counts for target ${targetKey}:`, err);
    }
  }));
}
