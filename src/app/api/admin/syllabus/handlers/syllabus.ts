import { NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole, verifyAnyRole } from '@/lib/auth';
import { getCachedSyllabusList, getFromCache, setInCache, invalidateCache } from '@/lib/firebase/cache';
import { 
  getCanonicalBoardCode, 
  getCanonicalBoardName, 
  getCanonicalClass, 
  getCanonicalSubjectCode,
  buildSyllabusHierarchyFromDocs,
  matchTopicCode 
} from '@/lib/syllabusUtils';
import { isSubjectiveType, isQuestionInVault } from '@/lib/questionTypes';
import {
  SYLLABUS_STATS_COLLECTION,
  SYLLABUS_STATS_VERSION,
  SyllabusStatsDoc,
  VaultCounts,
  ChapterStatsEntry,
  TopicStatsEntry,
} from '@/lib/syllabusStats';

function emptyVaultCounts(): VaultCounts {
  return {
    exam: { objective: 0, subjective: 0 },
    practice: { objective: 0, subjective: 0 },
  };
}

function sumVaultCounts(vc?: VaultCounts): { obj: number; subj: number } {
  if (!vc) return { obj: 0, subj: 0 };
  return {
    obj: (vc.exam?.objective || 0) + (vc.practice?.objective || 0),
    subj: (vc.exam?.subjective || 0) + (vc.practice?.subjective || 0),
  };
}

function addVaultCounts(target: VaultCounts, source?: VaultCounts) {
  if (!source) return;
  (['exam', 'practice'] as const).forEach((v) => {
    target[v].objective += source[v]?.objective ?? 0;
    target[v].subjective += source[v]?.subjective ?? 0;
  });
}

export async function GET(req: NextRequest) {
  try {
    const authResult = await verifyAnyRole(req, ['admin']);
    if (!authResult) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const subjectId = searchParams.get('subjectId') || '';
    const refresh = searchParams.get('refresh') === 'true';

    if (subjectId) {
      const cacheKey = `syllabus_subject_${subjectId}`;
      if (!refresh) {
        const cached = getFromCache<any>(cacheKey);
        if (cached) {
          return NextResponse.json(cached, {
            headers: {
              'Cache-Control': 'private, max-age=30, stale-while-revalidate=60'
            }
          });
        }
      }

      const [docSnap, statsSnap] = await Promise.all([
        adminDb.collection('syllabus').doc(subjectId).get(),
        !refresh
          ? adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(subjectId).get().catch(() => null)
          : Promise.resolve(null),
      ]);

      if (!docSnap.exists) {
        return NextResponse.json({ message: 'Subject not found.' }, { status: 404 });
      }

      const subjectData = docSnap.data()!;
      const bCode = getCanonicalBoardCode(subjectData.boardCode || subjectData.board || '');
      const cls = getCanonicalClass(subjectData.class);
      const sCode = getCanonicalSubjectCode(bCode, cls, subjectData.subjectCode || subjectData.subject || '');
      const canonicalTopicPrefix = `${bCode}-${cls}-${sCode}`;

      let existingStats: SyllabusStatsDoc | null = null;
      if (!refresh && statsSnap && statsSnap.exists) {
        const candidate = statsSnap.data() as SyllabusStatsDoc;
        if (candidate && candidate.version === SYLLABUS_STATS_VERSION && !candidate.questionsStale) {
          existingStats = candidate;
        }
      }

      // 1. Hydrate question vaultCounts from syllabusStats (1 read) or fallback to scoped .select() scan
      const qVaultCounts: Record<string, VaultCounts> = {};
      const usedCachedStats = Boolean(existingStats);

      if (!existingStats) {
        try {
          const boardVal = subjectData.board || '';
          const classVal = subjectData.class !== undefined ? subjectData.class : '';
          const subjectVal = subjectData.subject || '';
          const subjectCodeVal = subjectData.subjectCode || '';
          const cleanClassVal = String(classVal).replace(/\D/g, '');
          const classVariations = Array.from(new Set([cleanClassVal, Number(cleanClassVal), classVal].filter(v => v !== undefined && v !== '')));

          const questionSelectFields = [
            'boardCode', 'board', 'class', 'subjectCode', 'subject',
            'chapterNumber', 'topicNumber', 'subtopicNumber',
            'topicCode', 'subtopicCode', 'topic', 'subtopic',
            'type', 'vault', 'examCategory', 'category'
          ];

          let questionsSnap: admin.firestore.QuerySnapshot | null = null;
          if (subjectCodeVal) {
            const subjectAliases = Array.from(new Set([
              subjectCodeVal,
              subjectCodeVal.toLowerCase(),
              subjectCodeVal.toUpperCase(),
              ...(subjectCodeVal === 'MTH' ? ['MATH'] : subjectCodeVal === 'MATH' ? ['MTH'] : [])
            ]));
            // @firestore-guard-allow: syllabusStats recompute fallback on ?refresh=true
            questionsSnap = await adminDb.collection('questions')
              .where('class', 'in', classVariations)
              .where('subjectCode', 'in', subjectAliases)
              .select(...questionSelectFields)
              .get()
              .catch(() => null);
          }

          if (!questionsSnap || questionsSnap.empty) {
            // @firestore-guard-allow: syllabusStats recompute fallback on ?refresh=true
            questionsSnap = await adminDb.collection('questions')
              .where('class', '==', cleanClassVal)
              .select(...questionSelectFields)
              .get();
          }

          questionsSnap.docs.forEach(doc => {
            const q = doc.data();
            const qBCode = getCanonicalBoardCode(q.boardCode || q.board);
            const targetBCode = getCanonicalBoardCode(boardVal || subjectData.boardCode || subjectData.board);
            if (qBCode !== targetBCode) return;

            const s = String(q.subject || '').toLowerCase();
            const sc = String(q.subjectCode || '').toLowerCase();
            const targetSub = String(subjectVal || subjectData.subject || '').toLowerCase();
            const targetSubCode = String(subjectData.subjectCode || '').toLowerCase();
            const sMatch = s === targetSub || sc === targetSubCode || sc === targetSub || s === targetSubCode || (targetSub && s.includes(targetSub));
            if (!sMatch) return;

            const chNum = String(q.chapterNumber || '').trim();
            const topNum = String(q.topicNumber || '').trim();
            const subNum = String(q.subtopicNumber || '').trim();
            const tCode = String(q.topicCode || q.topic || '').trim();
            const sCodeField = String(q.subtopicCode || q.subtopic || '').trim();
            const isSubj = isSubjectiveType(q.type || '');
            const vault: 'exam' | 'practice' = isQuestionInVault(q, 'practice')
              ? 'practice'
              : 'exam';

            const increment = (k: string) => {
              if (!k) return;
              if (!qVaultCounts[k]) qVaultCounts[k] = emptyVaultCounts();
              if (isSubj) qVaultCounts[k][vault].subjective++;
              else qVaultCounts[k][vault].objective++;
            };

            increment(tCode);
            increment(sCodeField);
            if (chNum && topNum) increment(`${chNum}_${topNum}`);
            if (chNum && subNum) increment(`${chNum}_${subNum}`);

            if (tCode.includes('-')) {
              const parts = tCode.split('-');
              if (parts.length >= 5) {
                increment(`${parts[3]}_${parts[4]}`);
              }
            }
            if (sCodeField.includes('-')) {
              const parts = sCodeField.split('-');
              if (parts.length >= 5) {
                increment(`${parts[3]}_${parts[4]}`);
              }
            }
          });
        } catch (err) {
          console.warn('Syllabus questions count error bypassed:', err);
        }
      }

      // 2. Fetch exams to count test coverage (using .select() to avoid downloading full question arrays)
      let examsList: any[] = [];
      let subjectiveExamsList: any[] = [];
      try {
        const cleanClassVal = String(subjectData.class !== undefined ? subjectData.class : '').replace(/\D/g, '');
        const classVariations = Array.from(new Set([cleanClassVal, Number(cleanClassVal), subjectData.class].filter(v => v !== undefined && v !== '')));
        const examSelectFields = ['name', 'examCode', 'type', 'isPractice', 'boardCode', 'board', 'class', 'subjectCode', 'subject', 'subjects', 'topicCodes', 'questionIds', 'topics'];
        const [examsSnap, subjectiveExamsSnap] = await Promise.all([
          adminDb.collection('exams')
            .where('class', 'in', classVariations)
            .select(...examSelectFields)
            .get(),
          adminDb.collection('subjectiveExams')
            .where('class', 'in', classVariations)
            .select(...examSelectFields)
            .get()
        ]);

        const isExamForSubject = (exam: any) => {
          const isPractice = exam.id.startsWith('PRACTICE_') ||
            exam.type === 'practice' ||
            exam.type === 'home_practice' ||
            exam.isPractice === true;
          if (isPractice) return false;

          const targetSubjCode = getCanonicalSubjectCode(subjectData.boardCode || subjectData.board, subjectData.class, subjectData.subjectCode || subjectData.subject);
          const examSubjCode = getCanonicalSubjectCode(exam.boardCode || exam.board || subjectData.boardCode || subjectData.board, exam.class || subjectData.class, exam.subjectCode || exam.subject || (Array.isArray(exam.subjects) ? exam.subjects[0] : ''));
          if (examSubjCode !== targetSubjCode) return false;

          return true;
        };

        examsList = examsSnap.docs
          .map(doc => ({ id: doc.id, ...doc.data() as any }))
          .filter(exam => isExamForSubject(exam));

        subjectiveExamsList = subjectiveExamsSnap.docs
          .map(doc => ({ id: doc.id, ...doc.data() as any }))
          .filter(exam => isExamForSubject(exam));
      } catch (examErr) {
        console.warn('Exams count query bypassed:', examErr);
      }

      const getUniqueTests = (testsArr: any[]) => {
        const seen = new Set();
        return (testsArr || []).filter(t => {
          if (!t || seen.has(t.id)) return false;
          seen.add(t.id);
          return true;
        });
      };

      const chapters = Array.isArray(subjectData.chapters) ? subjectData.chapters : [];
      try {
        chapters.forEach((chap: any) => {
          if (!chap || typeof chap !== 'object') return;
          const chapVault = emptyVaultCounts();
          const allTestsCountsUnderChapter: number[] = [];
          const chapNumStr = String(chap.number ?? '').trim();

          const topics = Array.isArray(chap.topics) ? chap.topics : [];
          topics.forEach((top: any) => {
            if (!top || typeof top !== 'object') return;
            const topNumStr = String(top.number ?? '').trim();
            const topicCode = top.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${topNumStr}`;
            const cleanTopicCode = String(topicCode).trim();

            const topicKey = `${chapNumStr}_${topNumStr}`;
            const topVault = emptyVaultCounts();
            if (existingStats) {
              const stEntry = existingStats.topics?.[cleanTopicCode] || existingStats.topics?.[`${chapNumStr}:${topNumStr}`];
              addVaultCounts(topVault, stEntry?.vaultCounts);
            } else {
              addVaultCounts(topVault, qVaultCounts[cleanTopicCode] || qVaultCounts[topicKey]);
            }

            // Count tests covering this topic directly
            let directTopicTests = 0;
            const directTopicTestsList: any[] = [];
            
            // Match objective exams
            examsList.forEach(exam => {
              const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
              const isMatch = matchTopicCode(topicCodes, cleanTopicCode, topNumStr, chapNumStr);
              if (isMatch) {
                directTopicTests++;
                directTopicTestsList.push({ id: exam.id, name: exam.name || exam.examCode || exam.id, type: 'objective' });
              }
            });

            // Match subjective exams
            subjectiveExamsList.forEach(exam => {
              const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
              let isMatch = matchTopicCode(topicCodes, cleanTopicCode, topNumStr, chapNumStr);

              // Fallback 1: first question code
              if (!isMatch) {
                const qIds = Array.isArray(exam.questionIds) ? exam.questionIds : [];
                if (qIds.length > 0) {
                  const qId = String(qIds[0] || '');
                  const cleanCode = qId.replace(/[-_]\d+$/, '');
                  const parts = cleanCode.split(/[-_]/);
                  if (parts.length >= 5) {
                    let derived = '';
                    if (parts[4].includes('.')) {
                      derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[3]}-${parts[4]}`;
                    } else if (parts.length >= 7 && /^\d+$/.test(parts[4]) && /^\d+$/.test(parts[5]) && /^\d+$/.test(parts[6])) {
                      derived = `${parts[0]}-${parts[1]}-${parts[2]}-${parts[4]}-${parts[5]}.${parts[6]}`;
                    }
                    if (derived === cleanTopicCode) isMatch = true;
                  }
                }
              }

              // Fallback 2: topic name match
              if (!isMatch) {
                const examTopics = Array.isArray(exam.topics) ? exam.topics : [];
                if (examTopics.some((tName: any) => String(tName || '').toLowerCase() === String(top.name || '').toLowerCase())) {
                  isMatch = true;
                }
              }

              if (isMatch) {
                directTopicTests++;
                directTopicTestsList.push({ id: exam.id, name: exam.name || exam.id, type: 'subjective' });
              }
            });

            // Subtopics processing
            const subtopics = Array.isArray(top.subtopics) ? top.subtopics : [];
            const subAggVault = emptyVaultCounts();
            subtopics.forEach((sub: any) => {
              if (!sub || typeof sub !== 'object') return;
              const subNumStr = String(sub.number ?? '').trim();
              const subCode = sub.subtopicCode || sub.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`;
              const cleanSubCode = String(subCode).trim();

              const subtopicKey = `${chapNumStr}_${subNumStr}`;
              const subVault = emptyVaultCounts();
              if (existingStats) {
                const subEntry = existingStats.topics?.[cleanSubCode] || existingStats.topics?.[`${chapNumStr}:${subNumStr}`];
                addVaultCounts(subVault, subEntry?.vaultCounts);
              } else {
                addVaultCounts(subVault, qVaultCounts[cleanSubCode] || qVaultCounts[subtopicKey]);
              }

              const subTotals = sumVaultCounts(subVault);
              sub.vaultCounts = subVault;
              sub.objectiveCount = subTotals.obj;
              sub.subjectiveCount = subTotals.subj;

              // Count tests for subtopic
              let subTests = 0;
              const subTestsList: any[] = [];
              examsList.forEach(exam => {
                const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
                if (matchTopicCode(topicCodes, cleanSubCode, subNumStr, chapNumStr)) {
                  subTests++;
                  subTestsList.push({ id: exam.id, name: exam.name || exam.examCode || exam.id, type: 'objective' });
                }
              });
              subjectiveExamsList.forEach(exam => {
                const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
                if (matchTopicCode(topicCodes, cleanSubCode, subNumStr, chapNumStr)) {
                  subTests++;
                  subTestsList.push({ id: exam.id, name: exam.name || exam.id, type: 'subjective' });
                }
              });

              sub.testsCount = subTests;
              sub.tests = subTestsList;
              allTestsCountsUnderChapter.push(subTests);

              addVaultCounts(subAggVault, subVault);
            });

            // If subtopics exist and cached stats stored parent aggregate, avoid double-counting by taking subAggVault when non-empty
            if (subtopics.length > 0) {
              const subTotals = sumVaultCounts(subAggVault);
              const directTotals = sumVaultCounts(topVault);
              if (existingStats && directTotals.obj + directTotals.subj > 0 && subTotals.obj + subTotals.subj > 0) {
                // In syllabusStats, parent topic already holds sum of subtopics; use subAggVault
                top.vaultCounts = subAggVault;
              } else {
                addVaultCounts(topVault, subAggVault);
                top.vaultCounts = topVault;
              }
            } else {
              top.vaultCounts = topVault;
            }

            const topTotals = sumVaultCounts(top.vaultCounts);
            top.objectiveCount = topTotals.obj;
            top.subjectiveCount = topTotals.subj;
            
            // Topic tests count rule: must equal highest subtopic count if subtopics exist
            top.testsCount = subtopics.length > 0 
              ? Math.max(0, ...subtopics.map((s: any) => s.testsCount || 0))
              : directTopicTests;
            
            // Topic tests list: if subtopics exist, aggregate their unique tests, else use direct tests
            if (subtopics.length > 0) {
              const accumTests: any[] = [];
              subtopics.forEach((s: any) => {
                if (Array.isArray(s.tests)) accumTests.push(...s.tests);
              });
              top.tests = getUniqueTests(accumTests);
            } else {
              top.tests = directTopicTestsList;
            }
            
            allTestsCountsUnderChapter.push(top.testsCount);

            addVaultCounts(chapVault, top.vaultCounts);
          });

          const chapTotals = sumVaultCounts(chapVault);
          chap.vaultCounts = chapVault;
          chap.objectiveCount = chapTotals.obj;
          chap.subjectiveCount = chapTotals.subj;
          
          // Chapter tests list: union of all child topic tests
          const chapAccumTests: any[] = [];
          topics.forEach((t: any) => {
            if (Array.isArray(t.tests)) chapAccumTests.push(...t.tests);
          });
          chap.tests = getUniqueTests(chapAccumTests);
          
          // Chapter tests count rule: must equal the highest test topic or subtopic count.
          chap.testsCount = allTestsCountsUnderChapter.length > 0 
            ? Math.max(0, ...allTestsCountsUnderChapter) 
            : 0;

          let leafTopicsTotal = 0;
          let leafTopicsTested = 0;
          topics.forEach((t: any) => {
            const subs = Array.isArray(t.subtopics) ? t.subtopics : [];
            if (subs.length > 0) {
              subs.forEach((s: any) => {
                leafTopicsTotal++;
                if ((s.testsCount || 0) > 0) leafTopicsTested++;
              });
            } else {
              leafTopicsTotal++;
              if ((t.testsCount || 0) > 0) leafTopicsTested++;
            }
          });
          chap.totalTopicsCount = leafTopicsTotal;
          chap.conductedTopicsCount = leafTopicsTested;
          chap.examStatus = (leafTopicsTested > 0 && leafTopicsTested >= leafTopicsTotal)
            ? 'all_conducted'
            : (leafTopicsTested > 0 ? 'partial_conducted' : 'unconducted');
        });

        // Persist freshly computed stats to syllabusStats/{subjectId} so future loads take 1 read
        if (!existingStats) {
          const chaptersStatsMap: Record<string, ChapterStatsEntry> = {};
          const topicsStatsMap: Record<string, TopicStatsEntry> = {};
          chapters.forEach((chap: any) => {
            if (!chap || typeof chap !== 'object') return;
            const chapNumStr = String(chap.number ?? '').trim();
            chaptersStatsMap[chapNumStr] = {
              vaultCounts: chap.vaultCounts || emptyVaultCounts(),
              totalTopicsCount: chap.totalTopicsCount || 0,
              conductedTopicsCount: chap.conductedTopicsCount || 0,
              examStatus: chap.examStatus || 'unconducted',
              testsCount: chap.testsCount || 0,
            };
            (Array.isArray(chap.topics) ? chap.topics : []).forEach((top: any) => {
              if (!top || typeof top !== 'object') return;
              const topNumStr = String(top.number ?? '').trim();
              const cleanTopicCode = String(top.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${topNumStr}`).trim();
              topicsStatsMap[cleanTopicCode] = {
                vaultCounts: top.vaultCounts || emptyVaultCounts(),
                testsCount: top.testsCount || 0,
              };
              (Array.isArray(top.subtopics) ? top.subtopics : []).forEach((sub: any) => {
                if (!sub || typeof sub !== 'object') return;
                const subNumStr = String(sub.number ?? '').trim();
                const cleanSubCode = String(sub.subtopicCode || sub.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`).trim();
                topicsStatsMap[cleanSubCode] = {
                  vaultCounts: sub.vaultCounts || emptyVaultCounts(),
                  testsCount: sub.testsCount || 0,
                };
              });
            });
          });

          const statsToSave: SyllabusStatsDoc = {
            version: SYLLABUS_STATS_VERSION,
            docId: subjectId,
            boardCode: bCode,
            class: cls,
            subjectCode: sCode,
            questionsStale: false,
            examsStale: false,
            updatedAt: Date.now(),
            chapters: chaptersStatsMap,
            topics: topicsStatsMap,
          };
          adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(subjectId).set(statsToSave, { merge: true }).catch(saveErr => {
            console.warn('Failed to persist syllabusStats from syllabus API:', saveErr);
          });
        }
      } catch (loopErr) {
        console.warn('Syllabus chapter aggregation loop error bypassed:', loopErr);
      }

      const responseData = { 
        id: docSnap.id, 
        ...subjectData,
        chapters,
        statsSource: usedCachedStats ? 'syllabusStats' : 'recomputed',
        statsUpdatedAt: existingStats?.updatedAt || Date.now(),
      };

      setInCache(cacheKey, responseData, 60000); // 60s cache

      return NextResponse.json(responseData, {
        headers: {
          'Cache-Control': 'private, max-age=30, stale-while-revalidate=60'
        }
      });
    }

    // Return list of all subjects (cached in memory to reduce serverless CPU usage)
    const subjects = await getCachedSyllabusList();

    return NextResponse.json(subjects, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300'
      }
    });

  } catch (error: any) {
    console.error('API load syllabus subjects error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

async function syncSyllabusConfigTree() {
  try {
    invalidateCache('syllabus');
    invalidateCache('config');

    const syllabusSnap = await adminDb.collection('syllabus').get();
    const boardCodes: Record<string, string> = {
      'Maharashtra Board': 'MH',
      'CBSE': 'CBSE',
      'ICSE': 'ICSE'
    };

    const { subjectsMap, boardCodes: builtBoards, subjectCodes } = buildSyllabusHierarchyFromDocs(syllabusSnap.docs, false);
    Object.assign(boardCodes, builtBoards);

    await Promise.all([
      adminDb.collection('config').doc('syllabusSubjects').set({
        subjects: subjectsMap,
        version: 1,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true }),
      adminDb.collection('config').doc('boardCodes').set(boardCodes, { merge: true }),
      adminDb.collection('config').doc('subjectCodes').set(subjectCodes, { merge: true })
    ]);
  } catch (err) {
    console.warn('Failed to sync syllabus config tree:', err);
  }
}

// 2. POST - Save/edit a syllabus subject document
export async function POST(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const { docId, board, classNum, subjectName, chapters } = body;

    if (!docId || !board || !classNum || !subjectName) {
      return NextResponse.json({ message: 'Missing parameters (docId, board, classNum, subjectName).' }, { status: 400 });
    }

    const finalBoard = getCanonicalBoardName(board);
    const bCode = getCanonicalBoardCode(board);
    const cleanClass = getCanonicalClass(classNum);
    const subjectCode = body.subjectCode || getCanonicalSubjectCode(bCode, cleanClass, subjectName);

    // Check existing to carry forward chapters if empty/unset
    const existingSnap = await adminDb.collection('syllabus').doc(docId).get();
    const existingData = existingSnap.exists ? existingSnap.data()! : {};

    const subjectData = {
      board: finalBoard,
      boardCode: bCode,
      class: cleanClass,
      subject: subjectName.trim(),
      subjectCode,
      chapters: Array.isArray(chapters) ? chapters : (existingData.chapters || []),
      updatedAt: new Date()
    };

    await adminDb.collection('syllabus').doc(docId).set(subjectData, { merge: true });
    await syncSyllabusConfigTree();

    return NextResponse.json({ success: true, message: 'Subject saved successfully.' });

  } catch (error: any) {
    console.error('API save syllabus subject error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

// 3. DELETE - Delete a subject syllabus document & clean up unused questions
export async function DELETE(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const subjectId = searchParams.get('subjectId') || '';

    if (!subjectId) {
      return NextResponse.json({ message: 'Missing parameters (subjectId).' }, { status: 400 });
    }

    const subjectRef = adminDb.collection('syllabus').doc(subjectId);
    const subjectSnap = await subjectRef.get();
    if (!subjectSnap.exists) {
      return NextResponse.json({ message: 'Subject not found.' }, { status: 404 });
    }
    const subjectData = subjectSnap.data()!;

    // 1. Delete the syllabus subject document
    await subjectRef.delete();
    await syncSyllabusConfigTree();

    // 2. Cascade delete unused questions matching board/class/subject
    let questionsDeleted = 0;
    let questionsSkippedUsed = 0;

    if (subjectData.board && subjectData.class && subjectData.subject) {
      // @firestore-guard-allow: admin subject deletion cascade
      const questionsSnap = await adminDb.collection('questions')
        .where('board', '==', subjectData.board)
        .where('class', '==', subjectData.class)
        .where('subject', '==', subjectData.subject)
        .get();

      const candidates = questionsSnap.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() as any }));
      const unused = candidates.filter(q => !q.timesUsed);
      questionsSkippedUsed = candidates.length - unused.length;

      if (unused.length > 0) {
        // Run batch deletes (max 450 writes per batch)
        for (let i = 0; i < unused.length; i += 450) {
          const chunk = unused.slice(i, i + 450);
          const batch = adminDb.batch();
          chunk.forEach(q => batch.delete(q.ref));
          await batch.commit();
          questionsDeleted += chunk.length;
        }
      }
    }

    return NextResponse.json({ 
      success: true, 
      questionsDeleted, 
      questionsSkippedUsed 
    });

  } catch (error: any) {
    console.error('API delete syllabus subject error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

// 4. PUT - Save syllabus hierarchy (chapters list) or edit subject metadata
export async function PUT(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const docId = body.id || body.docId;

    if (!docId) {
      return NextResponse.json({ message: 'Missing subject ID parameter (id or docId).' }, { status: 400 });
    }

    // Case 1: Editing subject metadata (board, classNum, subjectName, subjectCode)
    if (body.board || body.classNum || body.subjectName || body.subjectCode) {
      const { board, classNum, subjectName } = body;
      const updateData: Record<string, any> = { updatedAt: new Date() };

      if (board) {
        updateData.board = getCanonicalBoardName(board);
        updateData.boardCode = getCanonicalBoardCode(board);
      }
      if (classNum) {
        updateData.class = getCanonicalClass(classNum);
      }
      if (subjectName) {
        updateData.subject = subjectName.trim();
      }
      if (body.subjectCode) {
        updateData.subjectCode = body.subjectCode;
      } else if (updateData.boardCode && updateData.class && updateData.subject) {
        updateData.subjectCode = getCanonicalSubjectCode(updateData.boardCode, updateData.class, updateData.subject);
      }

      if (Array.isArray(body.chapters)) {
        updateData.chapters = body.chapters;
      }

      await adminDb.collection('syllabus').doc(docId).set(updateData, { merge: true });
      await syncSyllabusConfigTree();

      return NextResponse.json({ success: true, message: 'Subject details updated successfully.' });
    }

    // Case 2: Hierarchy / chapters reorder or update
    if (Array.isArray(body.chapters)) {
      await adminDb.collection('syllabus').doc(docId).update({
        chapters: body.chapters,
        updatedAt: new Date()
      });
      await syncSyllabusConfigTree();

      return NextResponse.json({ success: true, message: 'Syllabus hierarchy updated successfully.' });
    }

    return NextResponse.json({ message: 'Missing parameters (chapters or subject details).' }, { status: 400 });

  } catch (error: any) {
    console.error('API update syllabus error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
