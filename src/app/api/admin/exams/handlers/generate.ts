import { NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase/admin';
import { OBJECTIVE_QUESTION_TYPES, SUBJECTIVE_QUESTION_TYPES, toCanonicalQuestionType, CANONICAL_OBJECTIVE_TYPES, CANONICAL_SUBJECTIVE_TYPES, cleanStringForMatch, isQuestionQuarantined, getCanonicalQuestionVault, isQuestionInVault, validateQuestion } from '@/lib/questionTypes';
import { evaluateQuestionConsistency } from '@/app/api/admin/questions/handlers/auditConsistency';
import { areQuestionsTooSimilar } from '@/lib/questionSimilarity';
import { verifyRole } from '@/lib/auth';
import { ChunkedBatch } from '@/lib/firebase/batch';
import { ExamRepository } from '@/repositories/exam.repository';
import { 
  getCanonicalBoardCode, 
  getCanonicalBoardName, 
  getCanonicalClass, 
  getCanonicalSubjectCode,
  buildSyllabusHierarchyFromDocs,
  matchTopicCode 
} from '@/lib/syllabusUtils';
import { getCachedSyllabus, getCachedTemplates, invalidateCache } from '@/lib/firebase/cache';
import { assertCanonicalExamPayload } from '@/lib/canonicalValidation';
import { isTopicPurelyQualitative } from '@/lib/curriculumGuard';
import { resolveLeafTopicCodes } from '@/lib/conductedTopicsServerUtils';
import {
  SYLLABUS_STATS_COLLECTION,
  SYLLABUS_STATS_VERSION,
  SyllabusStatsDoc,
  applySyllabusStatsToSubjectDoc,
  markSyllabusStatsStale,
  ChapterStatsEntry,
  TopicStatsEntry,
} from '@/lib/syllabusStats';


const INITIAL_METADATA_TTL = 300000; // 5 minutes
let INITIAL_METADATA_CACHE: { data: any; timestamp: number } | null = null;

const SYLLABUS_DOC_TTL = 120000; // 2 minutes cache for calculated counts (invalidated on exam write)
const SYLLABUS_DOC_CACHE = new Map<string, { data: any; timestamp: number }>();

const POOL_CACHE_TTL = 300000; // 5 minutes cache for candidate question pools (invalidated on exam write)
const POOL_CACHE = new Map<string, { data: any; timestamp: number }>();

const USED_IN_EXAMS_TTL = 120000; // 2 minutes cache for used question codes per class
const USED_IN_EXAMS_CACHE = new Map<string, { data: Set<string>; timestamp: number }>();

export async function GET(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const docId = searchParams.get('docId') || '';
    const action = searchParams.get('action') || '';

    // Action A: Fetch candidate questions pool
    if (action === 'fetchPool') {
      const board = searchParams.get('board') || '';
      const classNum = searchParams.get('classNum') || '';
      const subject = searchParams.get('subject') || '';
      const subjectCodeParam = searchParams.get('subjectCode') || '';
      const chapterNumbers = searchParams.get('chapterNumbers') ? searchParams.get('chapterNumbers')!.split(',').map(c => c.trim().replace(/^Ch\.?\s*/i, '')).filter(Boolean) : [];
      const topicNumbers = searchParams.get('topicNumbers') ? searchParams.get('topicNumbers')!.split(',') : [];
      const topicCodesParam = searchParams.get('topicCodes') ? searchParams.get('topicCodes')!.split(',').map(c => c.trim()).filter(Boolean) : [];
      const questionType = searchParams.get('questionType') || 'objective';
      const examCategory = searchParams.get('examCategory') || 'standard';
      const verifiedOnly = searchParams.get('verifiedOnly') === 'true';

      if (!board || !classNum || (!subject && !subjectCodeParam)) {
        return NextResponse.json({ message: 'Missing parameters (board, classNum, subject/subjectCode).' }, { status: 400 });
      }

      const canonicalBoard = getCanonicalBoardCode(board);
      const cleanClass = getCanonicalClass(classNum);
      const classVariations = Array.from(new Set([cleanClass, Number(cleanClass), classNum].filter(v => v !== undefined && v !== '')));

      // Strict SSOT: Resolve canonical subject codes from either subject name or subjectCode
      const rawSubjectInputs = `${subject},${subjectCodeParam}`.split(',').map(s => s.trim()).filter(Boolean);
      const canonicalSubjectCodes = Array.from(new Set(
        rawSubjectInputs.map(s => getCanonicalSubjectCode(canonicalBoard, cleanClass, s)).filter(Boolean)
      ));

      const poolCacheKey = `${canonicalBoard}_${cleanClass}_${canonicalSubjectCodes.slice().sort().join('|')}_${chapterNumbers.slice().sort().join('|')}_${topicNumbers.slice().sort().join('|')}_${questionType}_${examCategory}_${verifiedOnly ? 'v1' : 'v0'}`;
      const cachedPool = POOL_CACHE.get(poolCacheKey);
      if (cachedPool && (Date.now() - cachedPool.timestamp < POOL_CACHE_TTL)) {
        return NextResponse.json(cachedPool.data);
      }

      let questionsQuery: FirebaseFirestore.Query = adminDb.collection('questions')
        .where('class', 'in', classVariations);

      if (canonicalBoard) {
        questionsQuery = questionsQuery.where('boardCode', '==', canonicalBoard);
      }

      if (canonicalSubjectCodes.length === 1) {
        questionsQuery = questionsQuery.where('subjectCode', '==', canonicalSubjectCodes[0]);
      } else if (canonicalSubjectCodes.length > 1 && canonicalSubjectCodes.length <= 10) {
        questionsQuery = questionsQuery.where('subjectCode', 'in', canonicalSubjectCodes);
      }

      const chapterVariations = Array.from(new Set(
        chapterNumbers.flatMap(c => [c, Number(c)].filter(v => !isNaN(Number(v)) || typeof v === 'string'))
      ));

      if (chapterVariations.length > 0 && chapterVariations.length <= 30) {
        questionsQuery = questionsQuery.where('chapterNumber', 'in', chapterVariations);
      }

      // Fast-path: when specific topicCodes (<=30) are selected, query directly by topicCode instead of scanning entire chapters/subject
      let questionsDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];
      if (topicCodesParam.length > 0 && topicCodesParam.length <= 30) {
        const topicSnap = await adminDb.collection('questions')
          .where('topicCode', 'in', topicCodesParam)
          .get()
          .catch(() => null);
        if (topicSnap && !topicSnap.empty) {
          questionsDocs = topicSnap.docs;
        }
      }

      if (questionsDocs.length === 0) {
        const questionsSnap = await questionsQuery.get();
        questionsDocs = questionsSnap.docs;
        // Fallback: if scoped chapter query returned 0, try without chapter filter in case questions stored chapter in alternate format
        if (questionsDocs.length === 0 && chapterVariations.length > 0) {
          let fallbackQuery: FirebaseFirestore.Query = adminDb.collection('questions')
            .where('class', 'in', classVariations);
          if (canonicalBoard) fallbackQuery = fallbackQuery.where('boardCode', '==', canonicalBoard);
          if (canonicalSubjectCodes.length === 1) fallbackQuery = fallbackQuery.where('subjectCode', '==', canonicalSubjectCodes[0]);
          else if (canonicalSubjectCodes.length > 1 && canonicalSubjectCodes.length <= 10) fallbackQuery = fallbackQuery.where('subjectCode', 'in', canonicalSubjectCodes);
          const fallbackSnap = await fallbackQuery.limit(500).get().catch(() => null);
          if (fallbackSnap && !fallbackSnap.empty) {
            questionsDocs = fallbackSnap.docs;
          }
        }
      }

      // Collect all question codes/IDs that have been used in any existing exam (cached per class for 2 mins)
      const usedCacheKey = classVariations.map(String).sort().join(',');
      const cachedUsed = USED_IN_EXAMS_CACHE.get(usedCacheKey);
      let usedInExamsSet: Set<string>;
      if (cachedUsed && (Date.now() - cachedUsed.timestamp < USED_IN_EXAMS_TTL)) {
        usedInExamsSet = cachedUsed.data;
      } else {
        const [existingObjExamsSnap, existingSubjExamsSnap] = await Promise.all([
          adminDb.collection('exams')
            .where('class', 'in', classVariations)
            .select('questionCodes', 'questionIds')
            .get(),
          adminDb.collection('subjectiveExams')
            .where('class', 'in', classVariations)
            .select('questionCodes', 'questionIds')
            .get()
        ]);

        usedInExamsSet = new Set<string>();
        existingObjExamsSnap.docs.forEach(doc => {
          const edata = doc.data();
          const codes = edata.questionCodes || edata.questionIds || [];
          codes.forEach((c: string) => { if (c) usedInExamsSet.add(String(c).trim()); });
          if (Array.isArray(edata.questions)) {
            edata.questions.forEach((q: any) => {
              if (q?.id) usedInExamsSet.add(String(q.id).trim());
              if (q?.questionCode) usedInExamsSet.add(String(q.questionCode).trim());
            });
          }
        });
        existingSubjExamsSnap.docs.forEach(doc => {
          const edata = doc.data();
          const codes = edata.questionIds || edata.questionCodes || [];
          codes.forEach((c: string) => { if (c) usedInExamsSet.add(String(c).trim()); });
          if (Array.isArray(edata.questions)) {
            edata.questions.forEach((q: any) => {
              if (q?.id) usedInExamsSet.add(String(q.id).trim());
              if (q?.questionCode) usedInExamsSet.add(String(q.questionCode).trim());
            });
          }
        });
        USED_IN_EXAMS_CACHE.set(usedCacheKey, { data: usedInExamsSet, timestamp: Date.now() });
      }

      const OBJECTIVE_TYPES = OBJECTIVE_QUESTION_TYPES.map(t => t.id);
      const SUBJECTIVE_TYPES = SUBJECTIVE_QUESTION_TYPES.map(t => t.id);
      const targetTypes = questionType === 'subjective' ? SUBJECTIVE_TYPES : OBJECTIVE_TYPES;

      const boardLower = String(board).toLowerCase();
      const searchSubjects = subject.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

      const pool = questionsDocs.map(doc => ({ id: doc.id, ...doc.data() as any }))
        .filter(q => {
          if (isQuestionQuarantined(q)) return false;
          if (verifiedOnly && q.verified !== true && q.isVerified !== true) return false;
          // Pre-publish SSOT integrity gate: never pull a question with answer-key/option/LaTeX defects into an exam
          if (validateQuestion(q, questionType === 'subjective' ? 'subjective' : 'objective').length > 0) return false;
          const consistencyAnomaly = evaluateQuestionConsistency(q, q.id);
          if (consistencyAnomaly && consistencyAnomaly.confidence === 'HIGH') return false;
          if (board) {
            const qBCode = getCanonicalBoardCode(q.boardCode || q.board);
            const targetBCode = getCanonicalBoardCode(board);
            if (qBCode !== targetBCode) return false;
          }

          // Strict Canonical Subject Match SSOT (Rule 2.R & 2.L):
          // Match questions strictly by canonical subjectCode derived from syllabusUtils SSOT
          const qBoardCode = getCanonicalBoardCode(q.boardCode || q.board || board);
          const qClass = getCanonicalClass(q.class || cleanClass);
          const qSubjCode = getCanonicalSubjectCode(qBoardCode, qClass, q.subjectCode || (q.questionCode ? q.questionCode.split('-')[2] : '') || q.subject);
          
          if (canonicalSubjectCodes.length > 0 && !canonicalSubjectCodes.includes(qSubjCode)) {
            return false;
          }

          const qCanonicalType = toCanonicalQuestionType(q.type);
          if (questionType !== 'subjective' && qCanonicalType === 'ONE' && isTopicPurelyQualitative(q.topicCode, q.chapterName || q.chapterTitle, q.subject)) {
            return false;
          }
          const typeMatch = questionType === 'subjective'
            ? CANONICAL_SUBJECTIVE_TYPES.includes(qCanonicalType)
            : CANONICAL_OBJECTIVE_TYPES.includes(qCanonicalType);
          const isUsed = q.usedInClassroomTest === true || 
                         usedInExamsSet.has(String(q.id || '').trim()) || 
                         usedInExamsSet.has(String(q.questionCode || '').trim());
          const unusedMatch = !isUsed;
          // Strict Category / Vault Isolation SSOT:
          // 'board_practice' tests ONLY pull from 'exam' vault AND boardPractice === true
          // 'exam' / 'standard' tests ONLY pull from 'exam' vault (excluding boardPractice === true)
          // 'practice' tests ONLY pull from 'practice' vault (excluding boardPractice === true)
          // 'foundation' / 'mock' tests source ONLY hard / higher-order questions (excluding boardPractice === true)
          const normCat = String(examCategory || '').trim().toLowerCase();
          const isBoardPracticeQ = q.boardPractice === true;
          let categoryMatch = false;
          if (normCat === 'board_practice') {
            categoryMatch = isQuestionInVault(q, 'exam') && isBoardPracticeQ;
          } else if (isBoardPracticeQ) {
            categoryMatch = false;
          } else if (normCat === 'foundation' || normCat === 'mock') {
            const qDiff = String(q.difficulty || '').trim().toLowerCase();
            const qBloom = String(q.bloomLevel || '').trim().toLowerCase();
            const isHigherOrderBloom = ['analyze', 'analyse', 'evaluate', 'create'].includes(qBloom);
            categoryMatch = qDiff === 'hard' || (qDiff !== 'easy' && isHigherOrderBloom);
          } else {
            categoryMatch = isQuestionInVault(q, examCategory);
          }

          // Chapter boundary check if chapterNumbers are provided
          if (chapterNumbers.length > 0) {
            const qCh = String(q.chapterNumber || q.chapter || '').replace(/^Ch\.?\s*/i, '').trim();
            const qCodeParts = String(q.questionCode || '').split('-');
            const qCodeCh = qCodeParts.length >= 4 ? qCodeParts[3].trim() : '';
            const chMatch = chapterNumbers.some(c => c === qCh || c === qCodeCh);
            if (!chMatch) return false;
          }

          const searchTopics = Array.from(new Set([...topicNumbers, ...topicCodesParam].map(t => String(t).trim()).filter(Boolean)));
          if (searchTopics.length === 0) return typeMatch && unusedMatch && categoryMatch;

          const qTopNum = String(q.topicNumber || '').trim();
          const qSubNum = String(q.subtopicNumber || '').trim();
          const qTopCode = String(q.topicCode || '').trim();
          const qSubCode = String(q.subtopicCode || '').trim();
          const qTopicName = String(q.topic || q.topicName || '').trim().toLowerCase();
          const qSubtopicName = String(q.subtopic || q.subtopicName || '').trim().toLowerCase();
          const qConceptTag = String(q.conceptTag || '').trim().toLowerCase();
          const qCode = String(q.questionCode || q.id || '').trim();
          const normalizeCode = (c: string) => String(c || '').trim().replace('-MATH-', '-MTH-');
          const normQTopCode = normalizeCode(qTopCode);
          const normQSubCode = normalizeCode(qSubCode);
          const normQCode = normalizeCode(qCode);

          const qDerivedTopic = qCode ? qCode.split('-').slice(0, 5).join('-') : '';

          const topicMatch = searchTopics.some(tNum => {
            const normTNum = normalizeCode(tNum);
            // 1. Exact canonical topic code or subtopic code match
            if (normQTopCode === normTNum || normQSubCode === normTNum) return true;
            // 2. Exact topic number match
            if (qTopNum === tNum || qSubNum === tNum) return true;
            // 3. Exact question code prefix match
            if (normQCode.startsWith(`${normTNum}-`)) return true;
            // 4. Boundary-aware suffix match (e.g. topicCode ends with -7.1.1)
            if (normQTopCode.endsWith(`-${normTNum}`) || normQSubCode.endsWith(`-${normTNum}`)) return true;
            // 5. Question code derived topic match
            if (qDerivedTopic && (qDerivedTopic === normTNum || normalizeCode(qDerivedTopic) === normTNum)) return true;

            return false;
          });

          return typeMatch && unusedMatch && categoryMatch && topicMatch;
        });

      const poolResponse = { success: true, count: pool.length, questions: pool, pool };
      if (pool.length > 0) {
        POOL_CACHE.set(poolCacheKey, { data: poolResponse, timestamp: Date.now() });
      }
      return NextResponse.json(poolResponse);
    }

    // Action B: Fetch single syllabus document with live calculated question counts
    const reqBoard = searchParams.get('board') || '';
    const reqClass = searchParams.get('classNum') || searchParams.get('class') || '';
    const reqSubject = searchParams.get('subject') || '';
    const reqCategory = searchParams.get('examCategory') || searchParams.get('vault') || 'standard';
    const refresh = searchParams.get('refresh') === 'true';
    const activeVault: 'exam' | 'practice' | 'combined' =
      (reqCategory === 'combined' || reqCategory === 'foundation' || reqCategory === 'mock')
        ? 'combined'
        : (reqCategory === 'practice' ? 'practice' : 'exam');
    const isSingleDocQuery = Boolean(docId || (reqBoard && reqClass && reqSubject));

    if (isSingleDocQuery) {
      const cacheKey = docId ? `${docId}_${activeVault}` : `${reqBoard}_${reqClass}_${reqSubject}_${activeVault}`;
      if (!refresh) {
        const cached = SYLLABUS_DOC_CACHE.get(cacheKey);
        if (cached && (Date.now() - cached.timestamp < SYLLABUS_DOC_TTL)) {
          return NextResponse.json(cached.data);
        }
      }

      let resolvedDocId = docId;
      let subjectData: any = null;

      if (docId) {
        const cachedSyllabus = await getCachedSyllabus();
        const cachedDoc = cachedSyllabus.docs.find((d: any) => d.id === docId);
        if (cachedDoc) {
          subjectData = JSON.parse(JSON.stringify(cachedDoc.data()));
        } else {
          const docSnap = await adminDb.collection('syllabus').doc(docId).get();
          if (docSnap.exists) {
            subjectData = docSnap.data()!;
          }
        }
      } else {
        const bCode = getCanonicalBoardCode(reqBoard);
        const cNum = getCanonicalClass(reqClass);
        const cachedSyllabus = await getCachedSyllabus();
        for (const sDoc of cachedSyllabus.docs) {
          const sData = sDoc.data();
          const sBCode = getCanonicalBoardCode(sData.boardCode || sData.board);
          const sClass = getCanonicalClass(sData.class);
          if (sBCode === bCode && sClass === cNum && (sData.subject === reqSubject || sData.subjectCode === reqSubject)) {
            resolvedDocId = sDoc.id;
            subjectData = JSON.parse(JSON.stringify(sData));
            break;
          }
        }
      }

      if (!subjectData || !resolvedDocId) {
        return NextResponse.json({ message: 'Subject syllabus not found.' }, { status: 404 });
      }

      // Check Firestore-persisted syllabusStats/{resolvedDocId} (1 read instead of 12,000+ question reads)
      let existingStats: SyllabusStatsDoc | null = null;
      if (!refresh) {
        try {
          const statsSnap = await adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(resolvedDocId).get();
          if (statsSnap.exists) {
            const candidate = statsSnap.data() as SyllabusStatsDoc;
            if (candidate && candidate.version === SYLLABUS_STATS_VERSION) {
              existingStats = candidate;
            }
          }
        } catch (statsErr) {
          console.warn('Failed to read syllabusStats cache:', statsErr);
        }
      }

      // Persistent syllabusStats is used to hydrate expensive question vault counts (saving 12,000+ reads).
      // Live exam coverage is always computed dynamically below against the lightweight exams collection (~15 reads),
      // ensuring zero stale-cache drift, instant self-healing, and complete immunity to offline script updates.
      const needQuestionsRecompute = refresh || !existingStats || Boolean(existingStats.questionsStale);
      let questionsList: any[] = [];

      const boardVal = subjectData.board || '';
      const classVal = subjectData.class !== undefined ? subjectData.class : '';
      const subjectVal = subjectData.subject || '';
      const subjectCodeVal = subjectData.subjectCode || '';
      const cleanClassVal = String(classVal).replace(/\D/g, '');
      const classVariations = Array.from(new Set([cleanClassVal, Number(cleanClassVal), classVal].filter(v => v !== undefined && v !== '')));

      const bCode = getCanonicalBoardCode(subjectData.boardCode || subjectData.board || boardVal);
      const cls = cleanClassVal;
      const sCode = getCanonicalSubjectCode(bCode, cls, subjectCodeVal || subjectVal);
      const canonicalTopicPrefix = `${bCode}-${cls}-${sCode}`;

      if (needQuestionsRecompute) {
        try {
          const questionSelectFields = [
            'boardCode', 'board', 'class', 'subjectCode', 'subject', 'questionCode',
            'chapterNumber', 'chapter', 'topicNumber', 'subtopicNumber',
            'topicCode', 'subtopicCode', 'topic', 'topicName',
            'subtopic', 'subtopicName', 'conceptTag', 'type',
            'vault', 'examCategory', 'category'
          ];

          let questionsSnap: admin.firestore.QuerySnapshot | null = null;
          if (subjectCodeVal) {
            const subjectAliases = [
              subjectCodeVal, 
              subjectCodeVal.toLowerCase(), 
              subjectCodeVal.toUpperCase(),
              ...(subjectCodeVal === 'MTH' ? ['MATH'] : subjectCodeVal === 'MATH' ? ['MTH'] : [])
            ];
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
              .where('class', 'in', classVariations)
              .select(...questionSelectFields)
              .get();
          }

          questionsList = questionsSnap.docs
            .map(doc => {
              const q = doc.data();
              const qBCode = getCanonicalBoardCode(q.boardCode || q.board);
              const targetBCode = getCanonicalBoardCode(boardVal || subjectData.boardCode || subjectData.board);
              if (qBCode !== targetBCode) return null;

              const qSubjCode = getCanonicalSubjectCode(qBCode, q.class || cleanClassVal, q.subjectCode || (q.questionCode ? q.questionCode.split('-')[2] : '') || q.subject);
              const targetSubjCode = getCanonicalSubjectCode(targetBCode, cleanClassVal, subjectCodeVal || subjectVal);
              if (qSubjCode !== targetSubjCode) return null;

              let chNum = String(q.chapterNumber || q.chapter || '').replace(/^Ch\.?\s*/i, '').trim();
              const topNum = String(q.topicNumber || '').trim();
              const subNum = String(q.subtopicNumber || '').trim();
              const tCode = String(q.topicCode || '').trim();
              const sCode = String(q.subtopicCode || '').trim();
              const tName = String(q.topic || q.topicName || '').trim();
              const sName = String(q.subtopic || q.subtopicName || '').trim();
              const cTag = String(q.conceptTag || '').trim();
              const qtype = q.type || '';
              const isObjective = !qtype.startsWith('subjective');

              if (!chNum && tCode.includes('-')) {
                const parts = tCode.split('-');
                if (parts.length >= 4) { chNum = parts[3]; }
              }
              if (!chNum && doc.id.includes('-')) {
                const parts = doc.id.split('-');
                if (parts.length >= 4) { chNum = parts[3]; }
              }

              const qVault = getCanonicalQuestionVault(q);
              return { id: doc.id, chNum, topNum, subNum, tCode, sCode, tName, sName, cTag, isObjective, vault: qVault };
            })
            .filter(Boolean) as any[];
        } catch (err) {
          console.warn('Questions count query bypassed:', err);
        }
      }

      // SSOT: Fetch exams and subjective exams (strictly with .select() to avoid downloading embedded question payloads)
      let examsList: any[] = [];
      let subjectiveExamsList: any[] = [];
      try {
        const examSelectFields = ['boardCode', 'board', 'class', 'subjectCode', 'subject', 'subjects', 'type', 'isPractice', 'topicCodes', 'questionIds', 'topics'];
        const [examsSnap, subjectiveExamsSnap] = await Promise.all([
          adminDb.collection('exams')
            .where('class', 'in', classVariations)
            .select(...examSelectFields)
            .get()
            .catch(() => null),
          adminDb.collection('subjectiveExams')
            .where('class', 'in', classVariations)
            .select(...examSelectFields)
            .get()
            .catch(() => null)
        ]);

        const scLower = String(subjectData.subjectCode || '').toLowerCase().trim();
        const subjLower = String(subjectData.subject || '').toLowerCase().trim();

        const isExamForSubject = (exam: any, isSubjective = false) => {
          const isPractice = exam.id.startsWith('PRACTICE_') ||
            exam.type === 'practice' ||
            exam.type === 'home_practice' ||
            exam.isPractice === true;
          if (isPractice) return false;

          const targetSubjCode = sCode;
          const examSubjCode = getCanonicalSubjectCode(
            exam.boardCode || exam.board || bCode,
            exam.class || cls,
            exam.subjectCode || exam.subject || (Array.isArray(exam.subjects) ? exam.subjects[0] : '')
          );
          if (examSubjCode !== targetSubjCode) return false;

          return true;
        };

        if (examsSnap && !examsSnap.empty) {
          examsList = examsSnap.docs
            .map(doc => ({ id: doc.id, ...doc.data() as any }))
            .filter(exam => isExamForSubject(exam, false));
        }

        if (subjectiveExamsSnap && !subjectiveExamsSnap.empty) {
          subjectiveExamsList = subjectiveExamsSnap.docs
            .map(doc => ({ id: doc.id, ...doc.data() as any }))
            .filter(exam => isExamForSubject(exam, true));
        }
      } catch (examErr) {
        console.warn('Exams count query bypassed in generate handler:', examErr);
      }

      try {
        const chapters = Array.isArray(subjectData.chapters) ? subjectData.chapters : [];
        chapters.forEach((chap: any) => {
          if (!chap || typeof chap !== 'object') return;
          const chapNumStr = String(chap.number ?? '').trim();
          const allTestsCountsUnderChapter: number[] = [];
          let leafTopicsTotal = 0;
          let leafTopicsTested = 0;
          
          const chapQuestions = questionsList.filter(q => {
            if (!q) return false;
            if (q.chNum && q.chNum === chapNumStr) return true;
            const tParts = String(q.tCode || '').split('-');
            if (tParts.length >= 4 && tParts[3] === chapNumStr) return true;
            const idParts = String(q.id || '').split('-');
            if (idParts.length >= 4 && idParts[3] === chapNumStr) return true;
            return false;
          });

          const topics = Array.isArray(chap.topics) ? chap.topics : [];
          topics.forEach((top: any) => {
            if (!top || typeof top !== 'object') return;
            const topNumStr = String(top.number ?? '').trim();
            const cleanTopicCode = String(top.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${topNumStr}`).trim();
            const topTitle = String(top.name || top.title || '').trim();
            const cleanTopTitle = cleanStringForMatch(topTitle);
            let directTopicTests = 0;
            examsList.forEach(exam => {
              const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
              if (matchTopicCode(topicCodes, cleanTopicCode, topNumStr, chapNumStr)) {
                directTopicTests++;
              }
            });
            subjectiveExamsList.forEach(exam => {
              const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
              let isMatch = matchTopicCode(topicCodes, cleanTopicCode, topNumStr, chapNumStr);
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
              if (!isMatch) {
                const examTopics = Array.isArray(exam.topics) ? exam.topics : [];
                if (examTopics.some((tName: any) => cleanTopTitle && String(tName || '').toLowerCase() === cleanTopTitle.toLowerCase())) {
                  isMatch = true;
                }
              }
              if (isMatch) {
                directTopicTests++;
              }
            });

            const rawSubtopics = Array.isArray(top.subtopics) ? top.subtopics : [];
            const subtopics = rawSubtopics.map((sub: any, subIdx: number) => {
              if (typeof sub === 'string') {
                const subNum = `${topNumStr}.${subIdx + 1}`;
                return {
                  name: sub,
                  number: subNum,
                  subtopicNumber: subNum,
                  subtopicCode: `${cleanTopicCode}.${subIdx + 1}`,
                  objectiveCount: 0,
                  subjectiveCount: 0
                };
              }
              return sub;
            });
            top.subtopics = subtopics;

            const topicBranchQuestions = chapQuestions.filter(q => {
              if (!q) return false;
              const tCode = String(q.tCode || '');
              const sCode = String(q.sCode || '');
              const topNum = String(q.topNum || '');
              const subNum = String(q.subNum || '');
              const id = String(q.id || '');
              const qTopicClean = cleanStringForMatch(q.tName);
              const qConceptClean = cleanStringForMatch(q.cTag);

              if (topNum === topNumStr || topNum.startsWith(`${topNumStr}.`)) return true;
              if (tCode === cleanTopicCode || tCode.startsWith(`${cleanTopicCode}.`)) return true;
              if (tCode === `${chapNumStr}.${topNumStr}` || tCode.endsWith(`-${chapNumStr}.${topNumStr}`)) return true;
              if (tCode.endsWith(`-${topNumStr}`) || tCode.includes(`-${topNumStr}.`) || tCode.includes(`-${topNumStr}-`)) return true;
              const tParts = tCode.split('-');
              if (tParts.length >= 5 && (tParts[4] === topNumStr || tParts[4]?.startsWith(`${topNumStr}.`))) return true;
              const idParts = id.split('-');
              if (idParts.length >= 5 && (idParts[4] === topNumStr || idParts[4]?.startsWith(`${topNumStr}.`))) return true;
              if (sCode.includes(`-${topNumStr}.`)) return true;
              if (subNum.startsWith(`${topNumStr}.`)) return true;
              if (id.includes(`-${topNumStr}.`) || id.includes(`-${topNumStr}-`)) return true;

              // Title / Concept match (strictly require non-empty target string)
              if (cleanTopTitle && qTopicClean && (qTopicClean === cleanTopTitle || qTopicClean.includes(cleanTopTitle) || cleanTopTitle.includes(qTopicClean))) return true;
              if (cleanTopTitle && qConceptClean && (qConceptClean === cleanTopTitle || qConceptClean.includes(cleanTopTitle) || cleanTopTitle.includes(qConceptClean))) return true;

              // Check if matches any of its subtopics
              if (subtopics.some((st: any) => {
                const stClean = cleanStringForMatch(st.name || st.title);
                return stClean && (
                  (qTopicClean && (qTopicClean === stClean || qTopicClean.includes(stClean) || stClean.includes(qTopicClean))) ||
                  (qConceptClean && qConceptClean === stClean)
                );
              })) {
                return true;
              }

              return false;
            });

            if (subtopics.length > 0) {
              subtopics.forEach((sub: any) => {
                if (!sub || typeof sub !== 'object') return;
                const subNumStr = String(sub.number ?? '').trim();
                const cleanSubCode = String(sub.subtopicCode || sub.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`).trim();
                const subTitle = String(sub.name || sub.title || '').trim();
                const cleanSubTitle = cleanStringForMatch(subTitle);

                const subQuestions = topicBranchQuestions.filter(q => {
                  if (!q) return false;
                  const tCode = String(q.tCode || '');
                  const sCode = String(q.sCode || '');
                  const topNum = String(q.topNum || '');
                  const subNum = String(q.subNum || '');
                  const id = String(q.id || '');
                  const qTopicClean = cleanStringForMatch(q.tName);
                  const qSubtopicClean = cleanStringForMatch(q.sName);
                  const qConceptClean = cleanStringForMatch(q.cTag);

                  // 1. Direct number and suffix matching
                  if (topNum && (topNum === subNumStr || topNum.endsWith(`.${subNumStr}`))) return true;
                  if (subNum && (subNum === subNumStr || subNum === `${topNumStr}.${subNumStr}` || subNum === `${chapNumStr}.${subNumStr}` || subNum === `${chapNumStr}.${topNumStr}.${subNumStr}` || subNum.endsWith(`.${subNumStr}`))) {
                    return true;
                  }

                  // 2. Canonical topicCode & subtopicCode matching
                  if (tCode && (tCode === cleanSubCode || tCode.endsWith(`-${subNumStr}`) || tCode.endsWith(`_${subNumStr}`) || tCode.includes(`-${subNumStr}-`))) {
                    return true;
                  }
                  if (sCode && (sCode === cleanSubCode || sCode.endsWith(`-${subNumStr}`) || sCode.endsWith(`_${subNumStr}`) || sCode.endsWith(`.${subNumStr}`))) {
                    return true;
                  }

                  // 3. Question ID substring matching
                  if (id.includes(`-${subNumStr}-`) || id.includes(`-${subNumStr}.`)) {
                    return true;
                  }

                  // 4. Tokenized parts matching
                  const sParts = sCode.split(/[-_]/);
                  if (sParts.length >= 5 && (sParts[4] === subNumStr || sParts[5] === subNumStr || sParts[5] === `${topNumStr}.${subNumStr}`)) return true;
                  const tParts = tCode.split(/[-_]/);
                  if (tParts.length >= 5 && (tParts[4] === subNumStr || tParts[5] === subNumStr)) return true;
                  const idParts = id.split(/[-_]/);
                  if (idParts.length >= 5 && (idParts[4] === subNumStr || idParts[5] === subNumStr || idParts[5] === `${topNumStr}.${subNumStr}`)) return true;

                  // 5. Title / Concept textual matching
                  if (cleanSubTitle) {
                    if (qTopicClean && (qTopicClean === cleanSubTitle || qTopicClean.includes(cleanSubTitle) || cleanSubTitle.includes(qTopicClean))) return true;
                    if (qSubtopicClean && (qSubtopicClean === cleanSubTitle || qSubtopicClean.includes(cleanSubTitle) || cleanSubTitle.includes(qSubtopicClean))) return true;
                    if (qConceptClean && (qConceptClean === cleanSubTitle || qConceptClean.includes(cleanSubTitle) || cleanSubTitle.includes(qConceptClean))) return true;
                  }

                  return false;
                });

                const cachedSubStats = !needQuestionsRecompute ? (existingStats?.topics?.[cleanSubCode] || existingStats?.topics?.[`${chapNumStr}:${subNumStr}`]) : null;
                sub.vaultCounts = cachedSubStats?.vaultCounts || {
                  exam: {
                    objective: subQuestions.filter(q => q.isObjective && q.vault === 'exam').length,
                    subjective: subQuestions.filter(q => !q.isObjective && q.vault === 'exam').length
                  },
                  practice: {
                    objective: subQuestions.filter(q => q.isObjective && q.vault === 'practice').length,
                    subjective: subQuestions.filter(q => !q.isObjective && q.vault === 'practice').length
                  }
                };
                sub.objectiveCount = activeVault === 'combined'
                  ? (sub.vaultCounts.exam?.objective ?? 0) + (sub.vaultCounts.practice?.objective ?? 0)
                  : (sub.vaultCounts[activeVault]?.objective ?? 0);
                sub.subjectiveCount = activeVault === 'combined'
                  ? (sub.vaultCounts.exam?.subjective ?? 0) + (sub.vaultCounts.practice?.subjective ?? 0)
                  : (sub.vaultCounts[activeVault]?.subjective ?? 0);
                let subTests = 0;
                examsList.forEach(exam => {
                  const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
                  if (matchTopicCode(topicCodes, cleanSubCode, subNumStr, chapNumStr)) {
                    subTests++;
                  }
                });
                subjectiveExamsList.forEach(exam => {
                  const topicCodes = Array.isArray(exam.topicCodes) ? exam.topicCodes : [];
                  if (matchTopicCode(topicCodes, cleanSubCode, subNumStr, chapNumStr)) {
                    subTests++;
                  }
                });
                sub.testsCount = subTests > 0 ? subTests : directTopicTests;
                allTestsCountsUnderChapter.push(sub.testsCount);
                leafTopicsTotal++;
                if (sub.testsCount > 0) leafTopicsTested++;
              });
            }

            // Top-level topic objective/subjective count
            const directObjExam = topicBranchQuestions.filter(q => {
              if (!q.isObjective || q.vault !== 'exam') return false;
              const tCode = String(q.tCode || '');
              return tCode === cleanTopicCode || String(q.topNum || '') === topNumStr;
            }).length;
            const directSubjExam = topicBranchQuestions.filter(q => {
              if (q.isObjective || q.vault !== 'exam') return false;
              const tCode = String(q.tCode || '');
              return tCode === cleanTopicCode || String(q.topNum || '') === topNumStr;
            }).length;

            const directObjPractice = topicBranchQuestions.filter(q => {
              if (!q.isObjective || q.vault !== 'practice') return false;
              const tCode = String(q.tCode || '');
              return tCode === cleanTopicCode || String(q.topNum || '') === topNumStr;
            }).length;
            const directSubjPractice = topicBranchQuestions.filter(q => {
              if (q.isObjective || q.vault !== 'practice') return false;
              const tCode = String(q.tCode || '');
              return tCode === cleanTopicCode || String(q.topNum || '') === topNumStr;
            }).length;

            const cachedTopStats = !needQuestionsRecompute ? (existingStats?.topics?.[cleanTopicCode] || existingStats?.topics?.[`${chapNumStr}:${topNumStr}`]) : null;
            top.vaultCounts = cachedTopStats?.vaultCounts || {
              exam: {
                objective: subtopics.length > 0 ? (directObjExam + subtopics.reduce((acc: number, s: any) => acc + (s.vaultCounts?.exam?.objective || 0), 0)) : topicBranchQuestions.filter(q => q.isObjective && q.vault === 'exam').length,
                subjective: subtopics.length > 0 ? (directSubjExam + subtopics.reduce((acc: number, s: any) => acc + (s.vaultCounts?.exam?.subjective || 0), 0)) : topicBranchQuestions.filter(q => !q.isObjective && q.vault === 'exam').length
              },
              practice: {
                objective: subtopics.length > 0 ? (directObjPractice + subtopics.reduce((acc: number, s: any) => acc + (s.vaultCounts?.practice?.objective || 0), 0)) : topicBranchQuestions.filter(q => q.isObjective && q.vault === 'practice').length,
                subjective: subtopics.length > 0 ? (directSubjPractice + subtopics.reduce((acc: number, s: any) => acc + (s.vaultCounts?.practice?.subjective || 0), 0)) : topicBranchQuestions.filter(q => !q.isObjective && q.vault === 'practice').length
              }
            };
            top.objectiveCount = activeVault === 'combined'
              ? (top.vaultCounts.exam?.objective ?? 0) + (top.vaultCounts.practice?.objective ?? 0)
              : (top.vaultCounts[activeVault]?.objective ?? 0);
            top.subjectiveCount = activeVault === 'combined'
              ? (top.vaultCounts.exam?.subjective ?? 0) + (top.vaultCounts.practice?.subjective ?? 0)
              : (top.vaultCounts[activeVault]?.subjective ?? 0);

            if (subtopics.length > 0) {
              top.testsCount = Math.max(directTopicTests, ...subtopics.map((s: any) => s.testsCount || 0));
            } else {
              top.testsCount = directTopicTests;
              allTestsCountsUnderChapter.push(directTopicTests);
              leafTopicsTotal++;
              if (directTopicTests > 0) leafTopicsTested++;
            }
          });

          // Chapter total strictly reflects the active vault
          const cachedChapStats = !needQuestionsRecompute ? existingStats?.chapters?.[chapNumStr] : null;
          chap.vaultCounts = cachedChapStats?.vaultCounts || {
            exam: {
              objective: chapQuestions.filter(q => q.isObjective && q.vault === 'exam').length,
              subjective: chapQuestions.filter(q => !q.isObjective && q.vault === 'exam').length
            },
            practice: {
              objective: chapQuestions.filter(q => q.isObjective && q.vault === 'practice').length,
              subjective: chapQuestions.filter(q => !q.isObjective && q.vault === 'practice').length
            }
          };
          chap.objectiveCount = activeVault === 'combined'
            ? (chap.vaultCounts.exam?.objective ?? 0) + (chap.vaultCounts.practice?.objective ?? 0)
            : (chap.vaultCounts[activeVault]?.objective ?? 0);
          chap.subjectiveCount = activeVault === 'combined'
            ? (chap.vaultCounts.exam?.subjective ?? 0) + (chap.vaultCounts.practice?.subjective ?? 0)
            : (chap.vaultCounts[activeVault]?.subjective ?? 0);
          chap.testsCount = allTestsCountsUnderChapter.length > 0 ? Math.max(0, ...allTestsCountsUnderChapter) : 0;
          chap.totalTopicsCount = leafTopicsTotal;
          chap.conductedTopicsCount = leafTopicsTested;
          chap.examStatus = (leafTopicsTested > 0 && leafTopicsTested >= leafTopicsTotal)
            ? 'all_conducted'
            : (leafTopicsTested > 0 ? 'partial_conducted' : 'unconducted');
        });

        // Persist computed stats to syllabusStats/{resolvedDocId} for instant, 1-read future loads
        const chaptersStatsMap: Record<string, ChapterStatsEntry> = {};
        const topicsStatsMap: Record<string, TopicStatsEntry> = {};
        chapters.forEach((chap: any) => {
          if (!chap || typeof chap !== 'object') return;
          const chapNumStr = String(chap.number ?? '').trim();
          chaptersStatsMap[chapNumStr] = {
            vaultCounts: chap.vaultCounts,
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
              vaultCounts: top.vaultCounts,
              testsCount: top.testsCount || 0,
            };
            (Array.isArray(top.subtopics) ? top.subtopics : []).forEach((sub: any) => {
              if (!sub || typeof sub !== 'object') return;
              const subNumStr = String(sub.number ?? '').trim();
              const cleanSubCode = String(sub.subtopicCode || sub.topicCode || `${canonicalTopicPrefix}-${chapNumStr}-${subNumStr}`).trim();
              topicsStatsMap[cleanSubCode] = {
                vaultCounts: sub.vaultCounts,
                testsCount: sub.testsCount || 0,
              };
            });
          });
        });

        const statsToSave: SyllabusStatsDoc = {
          version: SYLLABUS_STATS_VERSION,
          docId: resolvedDocId,
          boardCode: bCode,
          class: cls,
          subjectCode: sCode,
          questionsStale: false,
          examsStale: false,
          updatedAt: Date.now(),
          chapters: chaptersStatsMap,
          topics: topicsStatsMap,
        };
        adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(resolvedDocId).set(statsToSave).catch(saveErr => {
          console.warn('Failed to persist syllabusStats:', saveErr);
        });
      } catch (countErr) {
        console.warn('Chapter questions aggregation error bypassed:', countErr);
      }

      SYLLABUS_DOC_CACHE.set(cacheKey, { data: subjectData, timestamp: Date.now() });
      SYLLABUS_DOC_CACHE.set(`${resolvedDocId}_${activeVault}`, { data: subjectData, timestamp: Date.now() });
      SYLLABUS_DOC_CACHE.set(resolvedDocId, { data: subjectData, timestamp: Date.now() });
      return NextResponse.json(subjectData);
    }

    // Default Action: Load templates, live syllabus collection, and metadata codes
    if (INITIAL_METADATA_CACHE && (Date.now() - INITIAL_METADATA_CACHE.timestamp < INITIAL_METADATA_TTL)) {
      return NextResponse.json(INITIAL_METADATA_CACHE.data);
    }

    const [
      templatesSnap,
      syllabusSnap,
      boardCodesSnap,
      subjectCodesSnap
    ] = await Promise.all([
      getCachedTemplates(),
      getCachedSyllabus(),
      adminDb.collection('config').doc('boardCodes').get(),
      adminDb.collection('config').doc('subjectCodes').get()
    ]);

    const templates = templatesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const boardCodes: Record<string, string> = {
      'Maharashtra Board': 'MH',
      'CBSE': 'CBSE',
      'ICSE': 'ICSE',
      ...(boardCodesSnap.exists ? boardCodesSnap.data()! : {})
    };
    const subjectCodes: Record<string, string> = {
      ...(subjectCodesSnap.exists ? subjectCodesSnap.data()! : {})
    };

    // Dynamically build syllabusSubjects directly from live syllabus collection
    const built = buildSyllabusHierarchyFromDocs(syllabusSnap.docs, true);
    Object.assign(boardCodes, built.boardCodes);
    Object.assign(subjectCodes, built.subjectCodes);

    const syllabusSubjects = {
      version: 1,
      subjects: built.subjectsMap
    };

    const initialData = {
      templates,
      syllabusSubjects,
      boardCodes,
      subjectCodes
    };

    INITIAL_METADATA_CACHE = { data: initialData, timestamp: Date.now() };
    return NextResponse.json(initialData);

  } catch (error: any) {
    console.error('API load exam generator metrics error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

// 2. POST - Handle saving generated questions OR creating final exams
export async function POST(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    if (!action) {
      return NextResponse.json({ message: 'Missing parameters (action).' }, { status: 400 });
    }

    // Compile and Save Final Exam
    if (action === 'saveExam') {
      const { 
        name, board, classNum, subjectName, subjects, subjectWeightage, weightageMode,
        chapter, chapterNumber, topicCodes, isMixed, totalMarks, questionCodes, templateId,
        templateDetails, duration, positiveMarks, negativeMarks, examType
      } = body;

      const validQuestionCodes = (Array.isArray(questionCodes) ? questionCodes : []).filter(Boolean);
      if (validQuestionCodes.length === 0) {
        return NextResponse.json({ message: 'Cannot save exam: No questions provided.' }, { status: 400 });
      }

      // Hardened SSOT verification: ensure 100% of questions actually exist in the database
      const questionDocs = await ExamRepository.getQuestionsForExam(validQuestionCodes);
      const existingCodeMap = new Map<string, any>();
      questionDocs.forEach((q: any) => {
        if (q.id) existingCodeMap.set(q.id, q);
        if (q.questionCode) existingCodeMap.set(q.questionCode, q);
      });

      const missingCodes = validQuestionCodes.filter(c => !existingCodeMap.has(c));
      if (missingCodes.length > 0) {
        return NextResponse.json({ 
          message: `Cannot save exam: ${missingCodes.length} question(s) do not exist in the Question Bank (${missingCodes.slice(0, 5).join(', ')}${missingCodes.length > 5 ? '...' : ''}). Please refresh or regenerate the question set.` 
        }, { status: 400 });
      }

      // Hardened Pre-Flight Exam Boundary Guard (SSOT):
      // Re-validate every single question selected for the exam immediately before persisting it live.
      const isObjExamForGate = examType !== 'subjective' && questionDocs.some((q: any) => {
        const qt = toCanonicalQuestionType(q.type);
        return CANONICAL_OBJECTIVE_TYPES.includes(qt);
      });
      const preflightFailures: Array<{ code: string; reasons: string[] }> = [];
      let verifiedInExam = 0;
      for (const q of questionDocs) {
        const qCode = String(q.questionCode || q.id || '');
        const reasons: string[] = [];
        if (q.verified === true || q.isVerified === true) verifiedInExam++;
        if (isQuestionQuarantined(q)) {
          reasons.push('Question is quarantined/archived');
        }
        const gateErrs = validateQuestion(q, isObjExamForGate ? 'objective' : 'subjective');
        if (gateErrs.length > 0) {
          reasons.push(...gateErrs);
        }
        const consistencyAnomaly = evaluateQuestionConsistency(q, q.id || qCode);
        if (consistencyAnomaly && consistencyAnomaly.confidence === 'HIGH') {
          reasons.push(`High-severity consistency anomaly: ${consistencyAnomaly.reason || 'check answer key/options'}`);
        }
        if (reasons.length > 0) {
          preflightFailures.push({ code: qCode, reasons });
        }
      }
      // Intra-exam near-duplicate & template-clone guard (SSOT: questionSimilarity.ts)
      for (let i = 0; i < questionDocs.length; i++) {
        for (let j = i + 1; j < questionDocs.length; j++) {
          const qi = questionDocs[i];
          const qj = questionDocs[j];
          const codeI = String(qi.questionCode || qi.id || '');
          const codeJ = String(qj.questionCode || qj.id || '');
          if (areQuestionsTooSimilar(qi, qj)) {
            preflightFailures.push({
              code: codeJ,
              reasons: [`Near-duplicate or number-swapped template clone of ${codeI}`],
            });
          }
        }
      }
      if (preflightFailures.length > 0) {
        const summary = preflightFailures
          .slice(0, 5)
          .map(f => `${f.code} (${f.reasons[0]})`)
          .join('; ');
        return NextResponse.json({
          message: `[PRE-FLIGHT EXAM GUARD] Cannot save exam: ${preflightFailures.length} question(s) failed live integrity checks: ${summary}${preflightFailures.length > 5 ? '...' : ''}. Replace or repair these questions before publishing.`,
          preflightFailures,
        }, { status: 400 });
      }
      const preflightReport = {
        totalQuestions: questionDocs.length,
        validatedPassed: questionDocs.length,
        quarantinedBlocked: 0,
        highSeverityAnomalies: 0,
        verifiedCount: verifiedInExam,
        unverifiedCount: questionDocs.length - verifiedInExam,
      };

      const boardCode = getCanonicalBoardCode(board);
      const cleanClass = getCanonicalClass(classNum);
      const subjectCode = getCanonicalSubjectCode(boardCode, cleanClass, subjectName);

      // Check if all selected questions are subjective
      let isAllSubjective = false;
      if (validQuestionCodes.length > 0) {
        const subjectiveTypes = [
          'numerical_short', 'numerical_long', 'subjective_short', 
          'subjective_long', 'subjective_reason', 'subjective_notes', 'subjective_define',
          'subjective_laws'
        ];
        const hasObjective = questionDocs.some((q: any) => !subjectiveTypes.includes(q.type));
        isAllSubjective = questionDocs.length > 0 && !hasObjective && examType !== 'obj' && examType !== 'objective';
      }

      const now = new Date();
      const dateStrYY = `${String(now.getDate()).padStart(2,'0')}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getFullYear()).slice(-2)}`;

      // Generate atomic sequence ID using class-only counter
      const counterId = `class-${classNum}`;
      const counterRef = adminDb.collection('examCounters').doc(counterId);

      let initialSeq = 1;
      const counterSnap = await counterRef.get();
      if (!counterSnap.exists) {
        const [objectiveQuery, subjectiveQuery] = await Promise.all([
          adminDb.collection('exams')
            .where('class', '==', classNum)
            .get(),
          adminDb.collection('subjectiveExams')
            .where('class', '==', classNum)
            .get()
        ]);
        initialSeq = objectiveQuery.size + subjectiveQuery.size + 1;
      }

      const nextSeq = await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(counterRef);
        const seqNow = (snap.exists && snap.data()?.nextSequence) || initialSeq;
        tx.set(counterRef, { nextSequence: seqNow + 1 }, { merge: true });
        return seqNow;
      });

      const seq3digit = String(nextSeq).padStart(3, '0');

      // Helper to truncate chapter name cleanly (SSOT: max ~18 chars, clean word break)
      const truncateChapter = (chap: string) => {
        if (!chap) return 'General';
        const clean = chap.replace(/^Ch\s*\d+\s*:\s*/i, '').trim();
        if (clean.length <= 18) return clean;
        const words = clean.split(/\s+/);
        let result = '';
        for (const w of words) {
          if ((result + ' ' + w).trim().length > 18) break;
          result = (result + ' ' + w).trim();
        }
        return result || clean.substring(0, 18);
      };

      // Helper to format topic(s) part cleanly for single, consecutive, and multi-topic exams
      const formatTopicPart = (rawTopicCodes?: string[], chNum?: string) => {
        if (!rawTopicCodes || rawTopicCodes.length === 0) {
          return chNum ? `Ch${chNum}` : '1.1';
        }

        const cleanList = Array.from(new Set(
          rawTopicCodes.map(t => {
            const str = String(t).trim();
            const numPart = str.includes('-') ? (str.split('-').pop() || str) : str;
            const parts = numPart.trim().split('.');
            if (parts.length >= 2) return `${parts[0]}.${parts[1]}`;
            return numPart.trim();
          }).filter(Boolean)
        ));

        if (cleanList.length === 0) {
          return chNum ? `Ch${chNum}` : '1.1';
        }

        if (cleanList.length === 1) {
          return cleanList[0];
        }

        if (cleanList.length === 2) {
          const [t1, t2] = cleanList;
          const [c1, s1] = t1.split('.').map(Number);
          const [c2, s2] = t2.split('.').map(Number);
          if (c1 === c2 && s2 === s1 + 1) {
            return `${t1}-${t2}`;
          }
          return `${t1}+${t2}`;
        }

        // 3+ topics
        const chaptersInvolved = Array.from(new Set(cleanList.map(t => t.split('.')[0])));
        if (chaptersInvolved.length === 1) {
          const ch = chaptersInvolved[0];
          const subNums = cleanList.map(t => Number(t.split('.')[1])).filter(n => !isNaN(n)).sort((a, b) => a - b);
          const isConsecutive = subNums.every((val, idx) => idx === 0 || val === subNums[idx - 1] + 1);
          if (isConsecutive && subNums.length >= 2) {
            const minSub = subNums[0];
            const maxSub = subNums[subNums.length - 1];
            return `${ch}.${minSub}-${ch}.${maxSub}`;
          }
          return `Ch${ch}`;
        }

        if (chaptersInvolved.length <= 3) {
          return chaptersInvolved.map(c => `Ch${c}`).join('+');
        }

        return 'Mixed';
      };

      const topicPart = formatTopicPart(topicCodes, chapterNumber);
      const chapTrunc = truncateChapter(chapter || subjectName || 'Exam');
      const examId = `${seq3digit}-${boardCode}-${classNum}-${chapTrunc}-${topicPart}-${dateStrYY}`;

      // Canonicalize topicCodes to full canonical SSOT format: {board}-{class}-{subject}-{chapter}-{topic}
      const canonicalTopicCodes = Array.from(new Set(
        (Array.isArray(topicCodes) ? topicCodes : []).map((tc: string) => {
          if (tc && String(tc).split('-').length >= 5) return String(tc).trim();
          const tStr = String(tc || '').trim();
          const ch = tStr.includes('.') ? tStr.split('.')[0] : (chapterNumber || '1');
          return `${boardCode}-${cleanClass}-${subjectCode}-${ch}-${tStr}`;
        })
      ));

      if (Array.isArray(validQuestionCodes)) {
        for (const qc of validQuestionCodes) {
          const parts = String(qc).split('-');
          if (parts.length >= 7) {
            canonicalTopicCodes.push(parts.slice(0, parts.length - 2).join('-'));
          }
        }
      }
      const finalTopicCodes = Array.from(resolveLeafTopicCodes(canonicalTopicCodes));

      // Strict SSOT Ingress Barrier (Rule 2.T & 2.L): Practice Vault Verification
      // Enforce that every topic tested in an exam has practice questions available in its Practice Vault.
      // If any topic has 0 practice questions, saving the exam is blocked to prevent assigning unpracticable topics to students.
      if (finalTopicCodes.length > 0) {
        const practiceCountsByTopic = new Map<string, number>();
        finalTopicCodes.forEach(tc => practiceCountsByTopic.set(tc, 0));

        // 1. Fast-path: Read syllabusStats/{board}_{class}_{subject} (1 read) instead of scanning all practice questions
        const statsTopicsMap: Record<string, any> = {};
        if (boardCode && cleanClass && subjectCode) {
          const candidateStatsId = `${boardCode}_${cleanClass}_${subjectCode}`.toLowerCase();
          const statsSnap = await adminDb.collection(SYLLABUS_STATS_COLLECTION).doc(candidateStatsId).get().catch(() => null);
          if (statsSnap && statsSnap.exists) {
            const sData = statsSnap.data() as SyllabusStatsDoc;
            if (sData && !sData.questionsStale && sData.topics) {
              Object.assign(statsTopicsMap, sData.topics);
            }
          }
        }

        const unresolvedTopics: string[] = [];
        for (const tc of finalTopicCodes) {
          const entry = statsTopicsMap[tc];
          if (entry && entry.vaultCounts && entry.vaultCounts.practice) {
            const pTotal = (entry.vaultCounts.practice.objective || 0) + (entry.vaultCounts.practice.subjective || 0);
            practiceCountsByTopic.set(tc, pTotal);
          } else {
            unresolvedTopics.push(tc);
          }
        }

        // 2. Fallback only for topics not resolved by syllabusStats: check existence with .limit(1) per topic
        if (unresolvedTopics.length > 0) {
          await Promise.all(
            unresolvedTopics.map(async (tc) => {
              const pSnap = await adminDb.collection('questions')
                .where('topicCode', '==', tc)
                .where('vault', '==', 'practice')
                .select('topicCode')
                .limit(1)
                .get()
                .catch(() => null);
              if (pSnap && !pSnap.empty) {
                practiceCountsByTopic.set(tc, 1);
              }
            })
          );
        }

        const zeroPracticeTopics = finalTopicCodes.filter(tc => (practiceCountsByTopic.get(tc) || 0) === 0);
        if (zeroPracticeTopics.length > 0) {
          return NextResponse.json({
            message: `[SSOT GUARD ERROR] Cannot save exam: ${zeroPracticeTopics.length} topic(s) have 0 questions in their Practice Vault (${zeroPracticeTopics.slice(0, 3).join(', ')}${zeroPracticeTopics.length > 3 ? '...' : ''}). As per Rule 2.T, all topics must have practice questions populated before exams can be created or assigned to students.`
          }, { status: 400 });
        }
      }

      const examData: any = {
        examId,
        id: examId,
        name: examId,
        title: examId,
        sequence: nextSeq,
        sequence3digit: seq3digit,
        board,
        boardCode,
        class: classNum,
        subjectCode,
        subject: subjectName || (Array.isArray(subjects) && subjects.length > 0 ? subjects[0] : ''),
        subjects: subjects || [subjectName],

        subjectWeightage: subjectWeightage || {},
        weightageMode: weightageMode || 'equal',
        chapter: chapter || '',
        chapterNumber: chapterNumber || '',
        topicCodes: finalTopicCodes,
        isMixed: !!isMixed,
        examType: examType || (isAllSubjective ? 'subjective' : 'obj'),
        examCategory: body.examCategory || templateDetails?.examCategory || 'standard',
        isMasteryExempt: body.isMasteryExempt ?? (body.examCategory === 'mock' || body.examCategory === 'foundation' || templateDetails?.examCategory === 'mock' || templateDetails?.examCategory === 'foundation'),
        totalMarks: isAllSubjective
          ? (Number(totalMarks) || 0)
          : (Array.isArray(questionCodes) && questionCodes.length > 0
              ? (Number(positiveMarks) || 4) * questionCodes.length
              : (Number(totalMarks) || 0)),
        questionCount: Array.isArray(questionCodes) ? questionCodes.length : 0,
        status: 'active',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        createdBy: (adminUser.decodedToken?.email || adminUser.userData?.email) || 'admin@yashcom.com',
        templateId: templateId || '',
        templateDetails: templateDetails || {},
        duration: Number(duration) || 30,
        source: 'exam_generator'
      };

      // Canonical Ingress Barrier (Rule 2.R & 2.L & 2.K)
      assertCanonicalExamPayload(examData);

      if (isAllSubjective) {
        examData.questionIds = questionCodes || [];
        examData.mode = 'home';
        examData.totalTime = Number(duration) || 90;
        await adminDb.collection('subjectiveExams').doc(examId).set(examData);
      } else {
        examData.questionCodes = questionCodes || [];
        examData.positiveMarks = Number(positiveMarks) || 4;
        examData.negativeMarks = Number(negativeMarks) ?? 1;
        await adminDb.collection('exams').doc(examId).set(examData);
      }

      // Mark all selected candidate questions as used (update only existing documents to prevent creating ghost stubs)
      const batch = new ChunkedBatch(adminDb);
      const validCodes = (Array.isArray(questionCodes) ? questionCodes : []).filter(Boolean);
      
      if (validCodes.length > 0) {
        // @question-gate-allow: metadata-only usedInClassroomTest flag (no content mutation)
        const directRefs = validCodes.map((code: string) => adminDb.collection('questions').doc(code));
        const directSnaps = directRefs.length > 0 ? await adminDb.getAll(...directRefs).catch(() => []) : [];
        const updatedDocIds = new Set<string>();

        directSnaps.forEach((snap: any) => {
          if (snap && snap.exists && snap.data()?.text) {
            batch.update(snap.ref, { usedInClassroomTest: true });
            updatedDocIds.add(snap.id);
          }
        });

        const missingCodes = validCodes.filter((c: string) => !updatedDocIds.has(c));
        const chunks: string[][] = [];
        for (let i = 0; i < missingCodes.length; i += 30) {
          chunks.push(missingCodes.slice(i, i + 30));
        }
        await Promise.all(
          chunks.map(async chunk => {
            try {
              // @question-gate-allow: metadata-only usedInClassroomTest flag (no content mutation)
              const matchedSnap = await adminDb.collection('questions')
                .where('questionCode', 'in', chunk)
                .get();
              matchedSnap.docs.forEach(doc => {
                if (doc.data()?.text && !updatedDocIds.has(doc.id)) {
                  batch.update(doc.ref, { usedInClassroomTest: true });
                  updatedDocIds.add(doc.id);
                }
              });
            } catch (mErr) {
              console.warn('Matching questionCode lookup warning:', mErr);
            }
          })
        );
      }

      try {
        await batch.commit();
      } catch (bErr) {
        console.warn('Batch mark questions as used warning:', bErr);
      }

      // Selectively refresh generate caches: keep INITIAL_METADATA_CACHE & patch USED_IN_EXAMS_CACHE in-place
      SYLLABUS_DOC_CACHE.clear();
      POOL_CACHE.clear();
      for (const [, entry] of USED_IN_EXAMS_CACHE.entries()) {
        validCodes.forEach((c: string) => entry.data.add(c));
      }
      invalidateCache('admin_exams_full_payload');
      await markSyllabusStatsStale({ type: 'exams', boardCode, classNum: cleanClass, subjectCode });
      return NextResponse.json({ success: true, examId, preflightReport });
    }

    return NextResponse.json({ message: 'Action not found.' }, { status: 400 });

  } catch (error: any) {
    console.error('API create generated exam error:', error);
    const status = error.message?.includes('[CANONICAL BARRIER VIOLATION]') ? 400 : 500;
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status });
  }
}
