import { NextRequest, NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { QuestionRepository } from '@/repositories/question.repository';
import { ChunkedBatch } from '@/lib/firebase/batch';
import { validateQuestion, normalizeBloomLevel, OBJECTIVE_QUESTION_TYPES, SUBJECTIVE_QUESTION_TYPES, QUESTION_TYPE_MAP, cleanStringForMatch, toCanonicalQuestionType, isObjectiveType, isSubjectiveType, stripCitations, canonicalizeQuestionAnswers, isQuestionInVault, isMultipleChoiceType, extractAssertionAndReason, DEFAULT_ASSERTION_REASON_OPTIONS } from '@/lib/questionTypes';
import { validateBatchDistinctness, areQuestionsTooSimilar, getLoopTemplateSkeleton } from '@/lib/questionSimilarity';
import { validateQuestionCurriculum } from '@/lib/curriculumGuard';
import { evaluateQuestionPsychometrics, validateBatchOarBalance } from '@/lib/psychometricGuard';
import { getFromCache, setInCache, updateCachedEntriesByPrefix } from '@/lib/firebase/cache';
import { 
  getCanonicalBoardCode, 
  getCanonicalBoardName, 
  getCanonicalClass, 
  getCanonicalSubjectCode, 
  getCanonicalTopicCode, 
  getCanonicalQuestionCode, 
  extractChapterFromTopic 
} from '@/lib/syllabusUtils';
import { syncTopicCountsToSyllabus } from '@/lib/syllabusSync';
import { assertCanonicalQuestionPayload } from '@/lib/canonicalValidation';
import { canonicalizeQuestion } from '@/lib/canonicalQuestion';
import { AttemptService } from '@/services/attempt.service';

function matchesQbCacheKey(key: string, q: any): boolean {
  if (key.startsWith('qb_base_topic_')) {
    const targetTopicCode = key.slice('qb_base_topic_'.length);
    return q.topicCode === targetTopicCode || String(q.topicCode || '').startsWith(`${targetTopicCode}.`);
  }
  const parts = key.split('_'); // ['qb', 'base', board, cls, subj, 'ch...']
  if (parts.length < 6) return false;
  const [, , kBoard, kClass, kSubj, kChapRaw] = parts;
  if (kBoard && q.boardCode !== kBoard) return false;
  if (kClass && String(q.class) !== String(kClass)) return false;
  if (kSubj && q.subjectCode !== kSubj && q.subject !== kSubj) return false;
  if (kChapRaw && kChapRaw !== 'chall') {
    const kChap = kChapRaw.replace(/^ch/, '');
    if (String(q.chapterNumber) !== kChap) return false;
  }
  return true;
}

function patchQuestionBankCache({ upsertItems = [], removeIds = [] }: { upsertItems?: any[]; removeIds?: string[] }) {
  const removeSet = new Set(removeIds.filter(Boolean));
  upsertItems.forEach(item => {
    if (item.id) removeSet.add(item.id);
    if (item.questionCode) removeSet.add(item.questionCode);
  });

  updateCachedEntriesByPrefix<any[]>('qb_base_', (key, items) => {
    if (!Array.isArray(items)) return items;
    const filtered = items.filter(q => !removeSet.has(q.id) && !removeSet.has(q.questionCode));
    const toInsert = upsertItems.filter(item => matchesQbCacheKey(key, item));
    return toInsert.length > 0 ? [...toInsert, ...filtered] : filtered;
  });
}


export async function GET(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    
    // Support fetching comma-separated list of question IDs or questionCodes directly
    const idsParam = searchParams.get('ids') || '';
    if (idsParam) {
      const ids = idsParam.split(',').map(s => s.trim()).filter(Boolean);
      if (ids.length > 0) {
        const refs = ids.map(id => adminDb.collection('questions').doc(id));
        const snaps = await adminDb.getAll(...refs).catch(() => []);
        let questions = snaps
          .filter(s => !!s && s.exists)
          .map(s => ({ id: s.id, ...s.data() }));

        // Fallback: If some question codes were passed instead of doc IDs, query by questionCode
        const foundDocIds = new Set(questions.map(q => q.id));
        const missingIds = ids.filter(id => !foundDocIds.has(id));
        if (missingIds.length > 0) {
          const chunks: string[][] = [];
          for (let i = 0; i < missingIds.length; i += 30) {
            chunks.push(missingIds.slice(i, i + 30));
          }
          const chunkSnaps = await Promise.all(
            chunks.map(chunk =>
              adminDb.collection('questions')
                .where('questionCode', 'in', chunk)
                .get()
                .catch(() => null)
            )
          );
          chunkSnaps.forEach(qSnap => {
            if (qSnap && !qSnap.empty) {
              qSnap.docs.forEach(doc => {
                if (!foundDocIds.has(doc.id)) {
                  foundDocIds.add(doc.id);
                  questions.push({ id: doc.id, ...doc.data() });
                }
              });
            }
          });
        }

        return NextResponse.json({ questions });
      }
    }

    const action = searchParams.get('action') || '';

    // Scenario B: Scan for duplicate questions
    if (action === 'fetchDuplicates') {
      const rawFilterBoard = searchParams.get('board') || '';
      const filterBoard = rawFilterBoard ? getCanonicalBoardCode(rawFilterBoard) : '';
      let filterClass = searchParams.get('classNum') || searchParams.get('class') || '';
      if (filterClass.includes('Class')) {
        const match = filterClass.match(/\d+/);
        if (match) filterClass = match[0];
      }
      const filterSubject = searchParams.get('subject') || '';
      const filterChapter = searchParams.get('chapterNumber') || searchParams.get('chapter') || '';
      const filterTopicCode = searchParams.get('topicCode') || '';

      if (!filterTopicCode && !filterChapter) {
        return NextResponse.json(
          { message: 'Please select a chapter or topic before running duplicate detection to avoid full-subject scans.', duplicateGroups: [] },
          { status: 400 }
        );
      }

      const filters = {
        boardCode: filterBoard || undefined,
        classNum: filterClass || undefined,
        subject: filterSubject || undefined,
        chapterNumber: filterChapter ? filterChapter.replace(/\D/g, '') || filterChapter : undefined,
        topicCode: filterTopicCode || undefined,
      };

      const duplicateGroups = await QuestionRepository.getDuplicateGroups(2000, filters);
      return NextResponse.json({ duplicateGroups });
    }

    // Default Scenario: Paginated Questions List with filters
    const rawBoard = searchParams.get('board') || '';
    const board = rawBoard ? getCanonicalBoardCode(rawBoard) : '';
    let classNum = searchParams.get('classNum') || searchParams.get('class') || '';
    if (classNum.includes('Class')) {
      const match = classNum.match(/\d+/);
      if (match) classNum = match[0];
    }
    const subject = searchParams.get('subject') || '';
    
    let rawChapter = searchParams.get('chapterNumber') || searchParams.get('chapter') || '';
    let cleanChapNum = '';
    if (rawChapter) {
      const match = rawChapter.match(/\d+/);
      if (match) cleanChapNum = match[0];
      else cleanChapNum = rawChapter.trim();
    }

    const topicNumber = searchParams.get('topicNumber') || searchParams.get('topic') || '';
    const pool = searchParams.get('pool') || searchParams.get('vault') || '';
    const category = searchParams.get('category') || '';
    const type = searchParams.get('type') || '';
    const limitVal = parseInt(searchParams.get('limit') || '20');
    const lastCode = searchParams.get('lastCode') || '';
    const usageStatus = searchParams.get('usageStatus') || '';

    // Canonicalize board, class, and subject according to SSOT (Rule 2R)
    const canonicalBoard = getCanonicalBoardCode(board);
    const canonicalClass = getCanonicalClass(classNum);
    const canonicalSubjectCode = getCanonicalSubjectCode(canonicalBoard, canonicalClass, subject);
    const canonicalBoardName = getCanonicalBoardName(canonicalBoard);

    // Strict Safety Guard: Require at least one valid scoping filter
    let appliedFilterCount = 0;
    let baseQuery: admin.firestore.Query = adminDb.collection('questions');
    if (canonicalBoard) {
      baseQuery = baseQuery.where('boardCode', '==', canonicalBoard);
      appliedFilterCount++;
    }
    if (canonicalClass) {
      baseQuery = baseQuery.where('class', '==', canonicalClass);
      appliedFilterCount++;
    }
    if (canonicalSubjectCode) {
      baseQuery = baseQuery.where('subjectCode', '==', canonicalSubjectCode);
      appliedFilterCount++;
    } else if (subject) {
      baseQuery = baseQuery.where('subject', '==', subject);
      appliedFilterCount++;
    }

    if (cleanChapNum) {
      const chNumVal = parseInt(cleanChapNum, 10);
      const chPossibleVals = isNaN(chNumVal)
        ? [cleanChapNum]
        : [chNumVal, cleanChapNum, `Chapter ${cleanChapNum}`, `Ch.${cleanChapNum}`];
      baseQuery = baseQuery.where('chapterNumber', 'in', chPossibleVals);
      appliedFilterCount++;
    }

    if (appliedFilterCount === 0) {
      return NextResponse.json({ questions: [], totalCount: 0 });
    }

    // Safety limit:
    // - Single chapter queries: up to 2,000 docs
    // - Broad subject/board queries without a chapter or topic: cap at 200 docs (instead of scanning 10,000)
    const hasTopicOrChapter = Boolean(cleanChapNum || topicNumber.trim());
    const queryLimit = cleanChapNum
      ? 2000
      : (hasTopicOrChapter ? 1000 : Math.min(Math.max(limitVal * 3, 60), 200));
    baseQuery = baseQuery.limit(queryLimit);

    // Fast-path: when a canonical topicNumber (e.g. "3.1") is specified with board/class/subject/chapter,
    // query directly by canonical topicCode (~65 docs) instead of scanning up to 2,000-10,000 docs.
    const normalizedTopicNum = topicNumber.trim();
    const isCanonicalTopicNum = /^\d+(\.\d+)+$/.test(normalizedTopicNum);
    const derivedTopicCode = (canonicalBoard && canonicalClass && canonicalSubjectCode && cleanChapNum && isCanonicalTopicNum)
      ? `${canonicalBoard}-${canonicalClass}-${canonicalSubjectCode}-${cleanChapNum}-${normalizedTopicNum}`
      : '';

    let allQuestions: any[] | null = null;
    if (derivedTopicCode) {
      const topicCacheKey = `qb_base_topic_${derivedTopicCode}`;
      allQuestions = getFromCache<any[]>(topicCacheKey);
      if (!allQuestions) {
        const topicSnap = await adminDb.collection('questions')
          .where('topicCode', '==', derivedTopicCode)
          .limit(500)
          .get();
        if (!topicSnap.empty) {
          allQuestions = topicSnap.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
          setInCache(topicCacheKey, allQuestions, 900000); // 15 min cache (auto-invalidated on write via qb_base_)
        }
      }
    }

    // Fetch base documents matching canonical SSOT boardCode, class, subjectCode, and chapterNumber
    const cacheKey = `qb_base_${canonicalBoard}_${canonicalClass}_${canonicalSubjectCode || subject}_ch${cleanChapNum || 'all'}`;
    if (!allQuestions) {
      allQuestions = getFromCache<any[]>(cacheKey);
    }

    if (!allQuestions) {
      const baseSnap = await baseQuery.get();
      allQuestions = baseSnap.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));
      setInCache(cacheKey, allQuestions, 900000); // 15 min cache (auto-invalidated on write)
    }

    // In-memory filter for chapter, topic, category, type, usageStatus
    allQuestions = allQuestions.filter(q => {
      // Chapter check
      if (cleanChapNum) {
        const qCh = String(q.chapterNumber || q.chapter || '').trim();
        const chMatch = qCh === cleanChapNum || qCh.startsWith(`Chapter ${cleanChapNum}`) || qCh.startsWith(`Ch.${cleanChapNum}`);
        if (!chMatch) return false;
      }

      // Topic check
      if (topicNumber) {
        const qTopNum = String(q.topicNumber || '').trim();
        const qSubNum = String(q.subtopicNumber || '').trim();
        const qTopCode = String(q.topicCode || '').trim();
        const qSubCode = String(q.subtopicCode || '').trim();
        const qTopicName = String(q.topic || q.topicName || '').trim().toLowerCase();
        const qSubtopicName = String(q.subtopic || q.subtopicName || '').trim().toLowerCase();
        const qConceptTag = String(q.conceptTag || '').trim().toLowerCase();
        const qCode = String(q.questionCode || '').trim();
        const searchTop = String(topicNumber).trim();
        const searchLower = searchTop.toLowerCase();
        const cleanSearch = cleanStringForMatch(searchTop);

        // 1. Direct match on topicNumber or subtopicNumber or topicCode
        let matchesTop = qTopNum === searchTop || qSubNum === searchTop ||
          qTopCode === searchTop || qSubCode === searchTop ||
          qTopCode.endsWith(`-${searchTop}`) || qSubCode.endsWith(`-${searchTop}`) ||
          qTopCode.includes(`-${searchTop}-`) || qSubCode.includes(`-${searchTop}-`);

        // 2. Parent-child topic hierarchy (e.g. searching subtopic 2.1.1 under topic 2.1 or vice versa)
        if (!matchesTop && searchTop.includes('.')) {
          if (searchTop.startsWith(`${qTopNum}.`) || qTopNum.startsWith(`${searchTop}.`)) matchesTop = true;
          const parts = searchTop.split('.');
          const parentNum = parts.slice(0, 2).join('.');
          if (qTopNum === parentNum || qTopCode.endsWith(`-${parentNum}`)) matchesTop = true;
        }

        // 3. If searchTop is prefixed with chapter number (e.g. "8.1.1" or "8.1" in Chapter 8)
        if (!matchesTop && cleanChapNum && searchTop.startsWith(`${cleanChapNum}.`)) {
          const stripped = searchTop.substring(cleanChapNum.length + 1); // e.g. "1.1" or "1"
          matchesTop = qTopNum === stripped || qSubNum === stripped ||
            qTopNum.startsWith(`${stripped}.`) ||
            qTopCode.endsWith(`-${stripped}`) || qTopCode.includes(`-${stripped}-`) ||
            qCode.includes(`-${cleanChapNum}-${stripped}-`) ||
            qCode.includes(`-${cleanChapNum}-${stripped}.`);
        }

        // 4. Match against question code pattern
        if (!matchesTop) {
          if (qCode.includes(`-${searchTop}-`) || qCode.includes(`-${cleanChapNum}-${searchTop}-`) || qCode.includes(`-${searchTop}.`)) {
            matchesTop = true;
          }
        }

        // 5. Match against topic, subtopic name, or conceptTag
        if (!matchesTop) {
          if (qTopicName && (qTopicName === searchLower || qTopicName.includes(searchLower) || searchLower.includes(qTopicName))) {
            matchesTop = true;
          }
          if (qSubtopicName && (qSubtopicName === searchLower || qSubtopicName.includes(searchLower) || searchLower.includes(qSubtopicName))) {
            matchesTop = true;
          }
          if (qConceptTag && (qConceptTag === searchLower || qConceptTag.includes(searchLower) || searchLower.includes(qConceptTag))) {
            matchesTop = true;
          }
          if (cleanSearch && (cleanStringForMatch(qTopicName) === cleanSearch || cleanStringForMatch(qSubtopicName) === cleanSearch || cleanStringForMatch(qConceptTag) === cleanSearch)) {
            matchesTop = true;
          }
        }

        if (!matchesTop) return false;
      }

      // Pool / Vault check (SSOT Invariant)
      if (pool) {
        if (!isQuestionInVault(q, pool)) return false;
      }

      // Type check
      const qTypeVal = q.type || q.typeCode || q.qtype;
      if (type) {
        if (toCanonicalQuestionType(qTypeVal) !== toCanonicalQuestionType(type) && qTypeVal !== type) return false;
      } else if (category === 'objective') {
        if (!isObjectiveType(qTypeVal)) return false;
      } else if (category === 'subjective') {
        if (!isSubjectiveType(qTypeVal)) return false;
      } else if (category === 'board_practice') {
        if (q.boardPractice !== true) return false;
      }

      // Usage status check
      if (usageStatus === 'used') {
        if (q.usedInClassroomTest !== true) return false;
      } else if (usageStatus === 'unused') {
        if (q.usedInClassroomTest === true) return false;
      }

      return true;
    });

    const totalCount = allQuestions.length;

    if (limitVal <= 0) {
      return NextResponse.json({ questions: [], totalCount });
    }

    let paginated = allQuestions;
    if (lastCode) {
      const startIndex = allQuestions.findIndex(item => item.id === lastCode);
      if (startIndex !== -1) {
        paginated = allQuestions.slice(startIndex + 1);
      }
    }
    paginated = paginated.slice(0, limitVal);

    const isTruncated = allQuestions.length >= queryLimit;
    return NextResponse.json({
      questions: paginated,
      totalCount,
      hasMore: isTruncated || (lastCode ? paginated.length === limitVal : totalCount > limitVal),
      isTruncated
    });
  } catch (error: any) {
    console.error('API load questions error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}



// 2. POST - Save (Create/Update) question
export async function POST(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const { action } = body;

    if (action === 'bulkSave' || (Array.isArray(body.questions) && body.questions.length > 0)) {
      const { questions } = body;
      const dryRun = Boolean(body.dryRun);
      const allowPartial = dryRun || Boolean(body.allowPartial);
      if (!Array.isArray(questions) || questions.length === 0) {
        return NextResponse.json({ message: 'Invalid or empty questions array.' }, { status: 400 });
      }

      // Anti-Plagiarism / Deduplication Guardrail (Rule 2J)
      if (!allowPartial) {
        const distinctCheck = validateBatchDistinctness(questions);
        if (!distinctCheck.valid) {
          return NextResponse.json({
            message: `Deduplication Guardrail Violation: ${distinctCheck.errors.slice(0, 3).join(' | ')}`,
            errors: distinctCheck.errors
          }, { status: 400 });
        }
      }

      const skippedItems: { index: number; reason: string }[] = [];
      const rejectOrReturn = (origIdx: number, reason: string) => {
        if (!allowPartial) {
          return NextResponse.json({ message: reason }, { status: 400 });
        }
        skippedItems.push({ index: origIdx, reason });
        return null;
      };

      // Pre-fetch boardCodes & subjectCodes config
      const boardCodesSnap = await adminDb.collection('config').doc('boardCodes').get();
      const subjectCodesSnap = await adminDb.collection('config').doc('subjectCodes').get();
      const boardCodes = boardCodesSnap.exists ? boardCodesSnap.data()! : {};
      const subjectCodes = subjectCodesSnap.exists ? subjectCodesSnap.data()! : {};

      const createdByEmail = (adminUser.decodedToken?.email || adminUser.userData?.email) || 'admin@yashcom.com';

      // 1. Normalize & check required fields
      const processedItems: any[] = [];

      for (let idx = 0; idx < questions.length; idx++) {
        const item = questions[idx];
        const qtype = item.qtype || item.type || 'single_mcq';
        const board = item.board;
        const classNum = item.classNum || item.class;
        const subjectName = item.subjectName || item.subject;
        const text = item.text;

        if (!text || !qtype || !board || !classNum || !subjectName) {
          const res = rejectOrReturn(idx, `Question #${idx + 1} is missing required fields.`);
          if (res) return res;
          continue;
        }

        const finalBoard = getCanonicalBoardName(board);
        const boardCode = getCanonicalBoardCode(board);
        const cleanClass = getCanonicalClass(classNum);
        const subjectCode = getCanonicalSubjectCode(boardCode, cleanClass, subjectName);
        const typeCode = toCanonicalQuestionType(qtype);
        const topicPart = String(item.topicNumber || '1.1').trim();
        const chapterPart = extractChapterFromTopic(topicPart, item.chapterNumber);
        const topicCode = item.topicCode ? String(item.topicCode).trim() : getCanonicalTopicCode(boardCode, cleanClass, subjectCode, chapterPart, topicPart);
        const counterId = `${topicCode}-${typeCode}`;

        const isNew = !item.id && !item.questionCode;

        processedItems.push({
          origIdx: idx,
          item,
          isNew,
          qtype,
          finalBoard,
          boardCode,
          cleanClass,
          subjectCode,
          typeCode,
          chapterPart,
          topicPart,
          topicCode,
          counterId
        });
      }

      // 1b. Check incoming batch against existing Firestore questions in the same topicCodes (Rule 2J)
      const incomingTopicCodes = Array.from(new Set(processedItems.map(p => p.topicCode).filter(Boolean)));
      const existingByTopic = new Map<string, any[]>();
      for (let i = 0; i < incomingTopicCodes.length; i += 10) {
        const chunk = incomingTopicCodes.slice(i, i + 10);
        const snap = await adminDb.collection('questions')
          .where('topicCode', 'in', chunk)
          .select('questionCode', 'text', 'assertion', 'reason', 'type', 'options', 'correctAnswer', 'correctAnswers', 'topicCode')
          .get();
        snap.docs.forEach(d => {
          const data = d.data();
          const tc = data.topicCode || '';
          if (!existingByTopic.has(tc)) existingByTopic.set(tc, []);
          existingByTopic.get(tc)!.push({ id: d.id, ...data });
        });
      }

      const dbDuplicateErrors: string[] = [];
      const nonDuplicateItems: any[] = [];
      const acceptedBatchByTopic = new Map<string, any[]>();
      const MAX_LOOP_TEMPLATE_PER_TOPIC = 3;
      const templateCountsByTopic = new Map<string, number>();

      // Seed template counts from existing Firestore questions in the same topicCodes
      existingByTopic.forEach((exList, tc) => {
        for (const ex of exList) {
          const skel = getLoopTemplateSkeleton(ex);
          if (skel && skel.split(' ').filter(Boolean).length >= 5) {
            const key = `${tc}::${skel}`;
            templateCountsByTopic.set(key, (templateCountsByTopic.get(key) || 0) + 1);
          }
        }
      });

      for (let idx = 0; idx < processedItems.length; idx++) {
        const p = processedItems[idx];
        const existingList = existingByTopic.get(p.topicCode) || [];
        const selfId = p.item.id || p.item.questionCode || '';
        const match = existingList.find(ex => {
          if (selfId && (ex.id === selfId || ex.questionCode === selfId)) return false;
          return areQuestionsTooSimilar(p.item, ex);
        });
        if (match) {
          const msg = `Question #${p.origIdx + 1} duplicates or is a loop/template variant of existing question ${match.questionCode || match.id}.`;
          if (!allowPartial) {
            dbDuplicateErrors.push(msg);
            if (dbDuplicateErrors.length >= 5) break;
            continue;
          }
          skippedItems.push({ index: p.origIdx, reason: msg });
          continue;
        }

        const skel = getLoopTemplateSkeleton(p.item);
        const skelKey = (skel && skel.split(' ').filter(Boolean).length >= 5) ? `${p.topicCode}::${skel}` : '';
        if (skelKey) {
          const currentCount = templateCountsByTopic.get(skelKey) || 0;
          if (currentCount >= MAX_LOOP_TEMPLATE_PER_TOPIC) {
            const msg = `Question #${p.origIdx + 1} exceeds the max ${MAX_LOOP_TEMPLATE_PER_TOPIC} same-template questions allowed per topic (loop/template variant).`;
            if (!allowPartial) {
              dbDuplicateErrors.push(msg);
              if (dbDuplicateErrors.length >= 5) break;
              continue;
            }
            skippedItems.push({ index: p.origIdx, reason: msg });
            continue;
          }
        }

        if (allowPartial) {
          const batchList = acceptedBatchByTopic.get(p.topicCode) || [];
          const batchMatch = batchList.find(ex => areQuestionsTooSimilar(p.item, ex));
          if (batchMatch) {
            skippedItems.push({ index: p.origIdx, reason: `Question #${p.origIdx + 1} is a near-duplicate of another question in the same upload.` });
            continue;
          }
          batchList.push(p.item);
          acceptedBatchByTopic.set(p.topicCode, batchList);
        }

        if (skelKey) {
          templateCountsByTopic.set(skelKey, (templateCountsByTopic.get(skelKey) || 0) + 1);
        }

        nonDuplicateItems.push(p);
      }
      if (!allowPartial && dbDuplicateErrors.length > 0) {
        return NextResponse.json({
          message: `Deduplication Guardrail Violation (Database): ${dbDuplicateErrors.slice(0, 3).join(' | ')}`,
          errors: dbDuplicateErrors
        }, { status: 400 });
      }

      // 2. Pre-fetch syllabus topic names and enforce strict hierarchy & existence guards
      const uniqueTopicCodes = Array.from(new Set(nonDuplicateItems.map(p => p.topicCode)));
      const topicNameMap: Record<string, string> = {};
      const invalidTopicReasons: Record<string, string> = {};
      if (uniqueTopicCodes.length > 0) {
        const refs = uniqueTopicCodes.map(tc => adminDb.collection('syllabusTopicIndex').doc(tc));
        const snaps = await adminDb.getAll(...refs);
        for (const snap of snaps) {
          if (!snap.exists) {
            const msg = `[HIERARCHY GUARD] Topic code '${snap.id}' does not exist in syllabusTopicIndex.`;
            if (!allowPartial) return NextResponse.json({ message: msg }, { status: 400 });
            invalidTopicReasons[snap.id] = msg;
            continue;
          }
          const data = snap.data();
          if (data?.hasSubtopics === true) {
            const msg = `[HIERARCHY GUARD] Cannot assign questions to parent container topic '${snap.id}'. This topic has subtopics. Questions must be assigned directly to leaf subtopics.`;
            if (!allowPartial) return NextResponse.json({ message: msg }, { status: 400 });
            invalidTopicReasons[snap.id] = msg;
            continue;
          }
          topicNameMap[snap.id] = data?.topicName || '';
        }
      }

      // 3. Validate each item BEFORE reserving sequence counters
      const marksMap: { [key: string]: number } = {
        single_mcq: 4, multiple_mcq: 4, true_false: 4, assertion_reason: 4, fill_blanks: 4,
        numerical: 4, numerical5: 4, numerical_short: 2, numerical_long: 4,
        subjective_short: 2, subjective_long: 4, subjective_reason: 2, subjective_notes: 2,
        subjective_define: 1, subjective_laws: 1
      };

      let validEntries: { p: any; questionDoc: any }[] = [];

      for (const p of nonDuplicateItems) {
        if (invalidTopicReasons[p.topicCode]) {
          skippedItems.push({ index: p.origIdx, reason: invalidTopicReasons[p.topicCode] });
          continue;
        }

        const { item, qtype, finalBoard, topicPart, chapterPart, topicCode } = p;
        const normalizedQType = qtype === 'numerical5' ? 'numerical' : qtype;

        let finalTopicName = (topicNameMap[topicCode] || item.topic || item.topicName || '').trim();
        if (topicPart && finalTopicName.startsWith(topicPart)) {
          finalTopicName = finalTopicName.substring(topicPart.length).replace(/^[:\s\-]+/g, '').trim();
        }

        const resolvedMarks = QUESTION_TYPE_MAP[p.typeCode]?.defaultMarks ?? QUESTION_TYPE_MAP[normalizedQType]?.defaultMarks ?? marksMap[normalizedQType] ?? (Number(item.marks) > 0 ? Number(item.marks) : 4);
        let cleanOptions = Array.isArray(item.options) ? item.options.map((opt: any) => stripCitations(opt)) : [];
        let resolvedAssertion = stripCitations(item.assertion || '');
        let resolvedReason = stripCitations(item.reason || '');
        if (p.typeCode === 'OAR') {
          cleanOptions = [...DEFAULT_ASSERTION_REASON_OPTIONS];
          if (!resolvedAssertion || !resolvedReason) {
            const extractedOar = extractAssertionAndReason({
              text: stripCitations(item.text),
              assertion: resolvedAssertion,
              reason: resolvedReason,
              type: 'OAR',
            });
            if (!resolvedAssertion) resolvedAssertion = extractedOar.assertion || '';
            if (!resolvedReason) resolvedReason = extractedOar.reason || '';
          }
        }

        // Curriculum Guard (Middle/Secondary School Boundaries & Zero-Invented-Numericals)
        const currValidation = validateQuestionCurriculum({
          ...item,
          type: p.typeCode,
          topicCode,
          chapterName: finalTopicName
        });
        if (!currValidation.valid) {
          const res = rejectOrReturn(p.origIdx, `Curriculum violation on item #${p.origIdx + 1} (${p.typeCode}): ${currValidation.errors.join(' | ')}`);
          if (res) return res;
          continue;
        }

        const { correctAnswer: canonicalAns, correctAnswers: canonicalAnsList } = canonicalizeQuestionAnswers({
          ...item,
          type: p.typeCode,
          options: cleanOptions
        });

        const rawVault = String(item.vault || '').trim().toLowerCase();
        if (rawVault && !['exam', 'practice', 'mock'].includes(rawVault)) {
          const res = rejectOrReturn(p.origIdx, `Question #${p.origIdx + 1} invalid vault "${item.vault}". Must be exam or practice.`);
          if (res) return res;
          continue;
        }
        const resolvedVault = (rawVault === 'exam') ? 'exam' : 'practice';
        const resolvedDiff = ['easy', 'medium', 'hard'].includes(String(item.difficulty || '').trim().toLowerCase()) ? String(item.difficulty).trim().toLowerCase() : 'medium';
        const alignedExamCategory = resolvedVault === 'practice' ? 'practice' : 'standard';

        const questionDoc: any = {
          questionCode: item.id || item.questionCode || `${p.counterId}-000`,
          type: p.typeCode,
          text: stripCitations(item.text),
          options: cleanOptions,
          correctAnswer: stripCitations(canonicalAns),
          correctAnswers: canonicalAnsList.map((ans: any) => stripCitations(ans)),
          assertion: resolvedAssertion,
          reason: resolvedReason,
          solution: stripCitations(item.solution || item.explanation || ''),
          explanation: stripCitations(item.explanation || item.solution || ''),
          difficulty: resolvedDiff,
          bloomLevel: normalizeBloomLevel(item.bloomLevel, item.difficulty, normalizedQType),
          board: finalBoard,
          boardCode: p.boardCode,
          class: String(p.cleanClass),
          subject: item.subjectName || item.subject || p.subjectCode,
          subjectCode: p.subjectCode,
          chapterNumber: chapterPart,
          topicNumber: topicPart,
          topicCode: topicCode,
          topic: finalTopicName,
          topicName: finalTopicName,
          textbookPracticeSet: item.textbookPracticeSet || '',
          textbookProblemSet: item.textbookProblemSet || '',
          isSolvedExample: !!item.isSolvedExample,
          isTheorem: !!item.isTheorem,
          requiresFigure: !!item.requiresFigure,
          imageUrl: item.imageUrl || '',
          keywords: item.keywords || [],
          marks: resolvedMarks,
          examCategory: alignedExamCategory,
          vault: resolvedVault,
          conceptTag: item.conceptTag || finalTopicName,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          createdBy: createdByEmail,
          timesUsed: 0,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        const isObjective = normalizedQType === 'numerical' || (!normalizedQType.startsWith('subjective') && normalizedQType !== 'numerical_short' && normalizedQType !== 'numerical_long');
        if (isObjective && p.typeCode !== 'OAR' && cleanOptions.length < 2) {
          const res = rejectOrReturn(p.origIdx, `Question #${p.origIdx + 1} (${p.typeCode}) has fewer than 2 options. Type-in objective questions are disabled; use OSC/OMC with 4 options.`);
          if (res) return res;
          continue;
        }
        if (!item.ignoreValidation) {
          const validationErrors = validateQuestion(questionDoc, isObjective ? 'objective' : 'subjective');
          if (validationErrors.length > 0) {
            const res = rejectOrReturn(p.origIdx, `Question #${p.origIdx + 1} validation failed: ${validationErrors.join(', ')}`);
            if (res) return res;
            continue;
          }
          const psych = evaluateQuestionPsychometrics(questionDoc);
          if (!psych.passed) {
            const res = rejectOrReturn(p.origIdx, `Question #${p.origIdx + 1} psychometric gate failed: ${psych.errors.join(' ')}`);
            if (res) return res;
            continue;
          }
        }

        // Canonical Ingress Barrier (Rule 2.R & 2.K)
        try {
          assertCanonicalQuestionPayload(questionDoc);
        } catch (canonErr: any) {
          const res = rejectOrReturn(p.origIdx, canonErr?.message || `Question #${p.origIdx + 1} canonical validation failed.`);
          if (res) return res;
          continue;
        }

        validEntries.push({ p, questionDoc });
      }

      const oarBalanceErrors = validateBatchOarBalance(validEntries.map(e => e.questionDoc));
      if (oarBalanceErrors.length > 0) {
        if (!allowPartial) {
          return NextResponse.json({ message: `Batch psychometric gate failed: ${oarBalanceErrors.join(' ')}` }, { status: 400 });
        }
        const oarCountsByTopic: Record<string, { total: number; aCount: number }> = {};
        validEntries.forEach(({ p, questionDoc }) => {
          if (questionDoc.type !== 'OAR') return;
          const tc = p.topicCode;
          if (!oarCountsByTopic[tc]) oarCountsByTopic[tc] = { total: 0, aCount: 0 };
          oarCountsByTopic[tc].total++;
          if (String(questionDoc.correctAnswer || '').trim().toUpperCase() === 'A') oarCountsByTopic[tc].aCount++;
        });
        const keptEntries: typeof validEntries = [];
        for (const entry of validEntries) {
          const { p, questionDoc } = entry;
          const tc = p.topicCode;
          const stats = oarCountsByTopic[tc];
          if (
            questionDoc.type === 'OAR' &&
            stats &&
            stats.total >= 4 &&
            stats.aCount / stats.total > 0.5 &&
            String(questionDoc.correctAnswer || '').trim().toUpperCase() === 'A'
          ) {
            stats.total--;
            stats.aCount--;
            skippedItems.push({
              index: p.origIdx,
              reason: `OAR answer-key skew in ${tc}: exceeded 50% 'A' limit. Rebalance to B, C, or D.`
            });
            continue;
          }
          keptEntries.push(entry);
        }
        validEntries = keptEntries;
      }

      if (dryRun) {
        return NextResponse.json({
          dryRun: true,
          validCount: validEntries.length,
          skippedCount: skippedItems.length,
          skippedItems
        });
      }

      if (validEntries.length === 0) {
        return NextResponse.json({
          message: skippedItems[0]?.reason || 'All questions in batch failed validation.',
          skippedItems
        }, { status: 400 });
      }

      // 4. Transactionally reserve sequence numbers ONLY for surviving valid new questions
      const counterNeeds: Record<string, number> = {};
      validEntries.forEach(({ p }) => {
        const existingCode = p.item.id || p.item.questionCode || '';
        if (p.isNew || !existingCode.startsWith(`${p.counterId}-`)) {
          counterNeeds[p.counterId] = (counterNeeds[p.counterId] || 0) + 1;
        }
      });

      const startSeqMap: Record<string, number> = {};
      const neededCounterIds = Object.keys(counterNeeds);
      if (neededCounterIds.length > 0) {
        await adminDb.runTransaction(async (tx) => {
          const counterRefs = neededCounterIds.map(cid => adminDb.collection('questionCounters').doc(cid));
          const snaps = await tx.getAll(...counterRefs);
          snaps.forEach(snap => {
            const cid = snap.id;
            const needed = counterNeeds[cid];
            const currentSeq = snap.exists && snap.data() ? (snap.data()!.nextSequence || 1) : 1;
            startSeqMap[cid] = currentSeq;
            tx.set(snap.ref, { nextSequence: currentSeq + needed }, { merge: true });
          });
        });
      }

      const currentSeqOffset: Record<string, number> = { ...startSeqMap };
      const batch = new ChunkedBatch(adminDb);
      const savedCacheItems: any[] = [];
      const removedCacheIds: string[] = [];
      const savedTopicCodes = new Set<string>();

      for (const { p, questionDoc } of validEntries) {
        let finalCode = p.item.id || p.item.questionCode || '';
        if (p.isNew || !finalCode.startsWith(`${p.counterId}-`)) {
          const seqNum = currentSeqOffset[p.counterId]++;
          finalCode = `${p.counterId}-${String(seqNum).padStart(3, '0')}`;
        }
        questionDoc.questionCode = finalCode;

        if (p.item.id && p.item.id !== finalCode) {
          batch.delete(adminDb.collection('questions').doc(p.item.id));
          removedCacheIds.push(p.item.id);
        }

        const docRef = adminDb.collection('questions').doc(finalCode);
        const { doc: canonDoc, deletes: canonDeletes } = canonicalizeQuestion(questionDoc);
        const writePayload: Record<string, any> = { ...canonDoc };
        for (const k of canonDeletes) {
          writePayload[k] = admin.firestore.FieldValue.delete();
        }
        batch.set(docRef, writePayload, { merge: true });
        savedCacheItems.push({ ...canonDoc, id: finalCode, updatedAt: new Date().toISOString() });
        savedTopicCodes.add(p.topicCode);
      }

      await batch.commit();
      patchQuestionBankCache({ upsertItems: savedCacheItems, removeIds: removedCacheIds });
      const uniqueSavedTopicCodes = Array.from(savedTopicCodes);
      uniqueSavedTopicCodes.forEach(tc => QuestionRepository.clearTopicCache(tc));

      // Zero-lag SSOT sync for all affected topics in syllabus & syllabusTopicIndex
      await syncTopicCountsToSyllabus(uniqueSavedTopicCodes);

      return NextResponse.json({
        success: true,
        count: validEntries.length,
        savedCount: validEntries.length,
        skippedCount: skippedItems.length,
        skippedItems
      });
    }

    const { id, qtype, text, options, correctAnswer, correctAnswers, assertion, reason, solution, difficulty, bloomLevel, board, classNum, subjectName, chapterNumber, topicNumber, topic, topicName, textbookPracticeSet, textbookProblemSet, isSolvedExample, isTheorem, requiresFigure, imageUrl, keywords, examCategory, vault, conceptTag } = body;

    if (!text || !qtype || !board || !classNum || !subjectName) {
      return NextResponse.json({ message: 'Missing required parameters.' }, { status: 400 });
    }

    const finalBoard = getCanonicalBoardName(board);
    const boardCode = getCanonicalBoardCode(board);
    const cleanClass = getCanonicalClass(classNum);
    const subjectCode = getCanonicalSubjectCode(boardCode, cleanClass, subjectName);
    const typeCode = QUESTION_TYPE_MAP[qtype]?.code || 'SSA';
    const topicPart = String(topicNumber || '1.1').trim();
    const chapterPart = extractChapterFromTopic(topicPart, chapterNumber);
    const topicCode = getCanonicalTopicCode(boardCode, cleanClass, subjectCode, chapterPart, topicPart);

    const counterId = `${topicCode}-${typeCode}`;
    let finalCode = id || '';

    // Check against existing questions in the same topicCode to prevent duplicates / loop variants (Rule 2J)
    const existingTopicSnap = await adminDb.collection('questions')
      .where('topicCode', '==', topicCode)
      .select('questionCode', 'text', 'assertion', 'reason', 'type', 'options', 'correctAnswer', 'correctAnswers')
      .get();
    const candidateIncoming = {
      text: stripCitations(text),
      assertion: stripCitations(assertion || ''),
      reason: stripCitations(reason || ''),
      type: typeCode,
      options: Array.isArray(options) ? options : [],
      correctAnswer: body.correctAnswer,
      correctAnswers: body.correctAnswers
    };
    const dupMatch = existingTopicSnap.docs.find(d => {
      const ex = { id: d.id, ...d.data() as any };
      if (id && (ex.id === id || ex.questionCode === id)) return false;
      if (finalCode && (ex.id === finalCode || ex.questionCode === finalCode)) return false;
      return areQuestionsTooSimilar(candidateIncoming, ex);
    });
    if (dupMatch) {
      const matchData = dupMatch.data();
      return NextResponse.json({
        message: `Deduplication Guardrail Violation: This question duplicates or is a loop/template variant of existing question ${matchData.questionCode || dupMatch.id}.`
      }, { status: 400 });
    }

    // If adding a new question, or if existing question's code doesn't match canonical counterId prefix
    if (!finalCode || !finalCode.startsWith(`${counterId}-`)) {
      const counterRef = adminDb.collection('questionCounters').doc(counterId);

      const nextSeq = await adminDb.runTransaction(async (tx) => {
        const snap = await tx.get(counterRef);
        const seqNow = snap.exists && snap.data() ? (snap.data()!.nextSequence || 1) : 1;
        tx.set(counterRef, { nextSequence: seqNow + 1 }, { merge: true });
        return seqNow;
      });

      const seqStr = String(nextSeq).padStart(3, '0');
      finalCode = `${counterId}-${seqStr}`;
    }

    const normalizedQType = qtype === 'numerical5' ? 'numerical' : qtype;

    const marksMap: { [key: string]: number } = {
      single_mcq: 4,
      multiple_mcq: 4,
      true_false: 4,
      assertion_reason: 4,
      fill_blanks: 4,
      numerical: 4,
      numerical5: 4,
      numerical_short: 2,
      numerical_long: 4,
      subjective_short: 2,
      subjective_long: 4,
      subjective_reason: 2,
      subjective_notes: 2,
      subjective_define: 1,
      subjective_laws: 1
    };

    // Resolve clean topic name using master syllabus index
    let finalTopicName = (topic || topicName || '').trim();

    try {
      const syllabusDoc = await adminDb.collection('syllabusTopicIndex').doc(topicCode).get();
      if (!syllabusDoc.exists) {
        return NextResponse.json({
          message: `[HIERARCHY GUARD] Topic code '${topicCode}' does not exist in syllabusTopicIndex.`
        }, { status: 400 });
      }
      const sylData = syllabusDoc.data();
      if (sylData?.hasSubtopics === true) {
        return NextResponse.json({
          message: `[HIERARCHY GUARD] Cannot assign questions to parent container topic '${topicCode}'. This topic has subtopics. Questions must be assigned directly to leaf subtopics.`
        }, { status: 400 });
      }
      finalTopicName = sylData?.topicName || finalTopicName;
    } catch (e: any) {
      if (e?.message?.includes('[HIERARCHY GUARD]')) throw e;
      console.warn('Failed to fetch topic name for:', topicCode, e);
    }

    // Double check & strip redundant topic number prefix
    if (topicPart && finalTopicName.startsWith(topicPart)) {
      finalTopicName = finalTopicName.substring(topicPart.length).replace(/^[:\s\-]+/g, '').trim();
    }

    const resolvedMarks = marksMap[normalizedQType] ?? (Number(body.marks) > 0 ? Number(body.marks) : 4);
    let cleanOptions = Array.isArray(options) ? options.map((opt: any) => stripCitations(opt)) : [];
    if (typeCode === 'OAR') {
      cleanOptions = [...DEFAULT_ASSERTION_REASON_OPTIONS];
    }

    // Curriculum Guard (Middle/Secondary School Boundaries & Zero-Invented-Numericals)
    const currValidation = validateQuestionCurriculum({
      ...body,
      type: typeCode,
      topicCode,
      chapterName: finalTopicName
    });
    if (!currValidation.valid) {
      return NextResponse.json({ message: currValidation.errors.join(' | ') }, { status: 400 });
    }

    const { correctAnswer: canonicalAns, correctAnswers: canonicalAnsList } = canonicalizeQuestionAnswers({
      ...body,
      // When editing a single question and correctAnswer is explicitly provided for single-choice/OAR,
      // do not let stale correctAnswers from the form override the updated correctAnswer.
      ...(id && body.correctAnswer !== undefined && !isMultipleChoiceType(typeCode) ? { correctAnswers: undefined } : {}),
      type: typeCode,
      options: cleanOptions
    });

    const rawVault = String(vault || '').trim().toLowerCase();
    if (rawVault && !['exam', 'practice', 'mock'].includes(rawVault)) {
      return NextResponse.json({ message: `Invalid vault "${vault}". Must be exam or practice.` }, { status: 400 });
    }
    const resolvedVault = (rawVault === 'exam') ? 'exam' : 'practice';
    const alignedExamCategory = resolvedVault === 'practice' ? 'practice' : 'standard';

    const questionDoc: any = {
      questionCode: finalCode,
      type: typeCode,
      text: stripCitations(text),
      options: cleanOptions,
      correctAnswer: stripCitations(canonicalAns),
      correctAnswers: canonicalAnsList.map((ans: any) => stripCitations(ans)),
      assertion: stripCitations(assertion || ''),
      reason: stripCitations(reason || ''),
      solution: stripCitations(solution || ''),
      difficulty: difficulty || 'medium',
      bloomLevel: normalizeBloomLevel(bloomLevel, difficulty, normalizedQType),
      board: finalBoard,
      boardCode: boardCode,
      class: cleanClass,
      subject: subjectName,
      subjectCode: subjectCode,
      chapterNumber: chapterPart,
      topicNumber: topicPart,
      topicCode: topicCode,
      topic: finalTopicName,
      topicName: finalTopicName,
      textbookPracticeSet: textbookPracticeSet || '',
      textbookProblemSet: textbookProblemSet || '',
      isSolvedExample: !!isSolvedExample,
      isTheorem: !!isTheorem,
      requiresFigure: !!requiresFigure,
      imageUrl: imageUrl || '',
      keywords: keywords || [],
      marks: resolvedMarks,
      examCategory: alignedExamCategory,
      vault: resolvedVault,
      conceptTag: conceptTag || finalTopicName,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    // Run SSOT validation check on backend as final guard
    const isObjective = normalizedQType === 'numerical' || (!normalizedQType.startsWith('subjective') && normalizedQType !== 'numerical_short' && normalizedQType !== 'numerical_long');
    if (isObjective && typeCode !== 'OAR' && cleanOptions.length < 2) {
      return NextResponse.json({
        message: `Objective question (${typeCode}) has fewer than 2 options. Type-in objective questions are disabled; use OSC/OMC with 4 options.`
      }, { status: 400 });
    }
    if (!body.ignoreValidation) {
      const validationErrors = validateQuestion(questionDoc, isObjective ? 'objective' : 'subjective');
      if (validationErrors.length > 0) {
        return NextResponse.json({ message: `Question validation failed: ${validationErrors.join(', ')}` }, { status: 400 });
      }
      const psych = evaluateQuestionPsychometrics(questionDoc);
      if (!psych.passed) {
        return NextResponse.json({ message: `Psychometric gate failed: ${psych.errors.join(' ')}` }, { status: 400 });
      }
    }


    if (!id) {
      questionDoc.createdAt = admin.firestore.FieldValue.serverTimestamp();
      questionDoc.createdBy = (adminUser.decodedToken?.email || adminUser.userData?.email) || 'admin@yashcom.com';
      questionDoc.timesUsed = 0;
    }

    // Canonical Ingress Barrier (Rule 2.R & 2.K)
    assertCanonicalQuestionPayload(questionDoc);

    if (id && id !== finalCode) {
      await adminDb.collection('questions').doc(id).delete();
    }

    // Enforce single canonical schema before write (flat string[] options, single solution, OMC-only correctAnswers)
    const { doc: canonSingleDoc, deletes: canonSingleDeletes } = canonicalizeQuestion(questionDoc);
    const singleWritePayload: Record<string, any> = { ...canonSingleDoc };
    for (const k of canonSingleDeletes) {
      singleWritePayload[k] = admin.firestore.FieldValue.delete();
    }
    await adminDb.collection('questions').doc(finalCode).set(singleWritePayload, { merge: true });
    patchQuestionBankCache({
      upsertItems: [{ ...canonSingleDoc, id: finalCode, updatedAt: new Date().toISOString() }],
      removeIds: id && id !== finalCode ? [id] : []
    });
    QuestionRepository.clearTopicCache(topicCode);

    // Zero-lag SSOT sync for the topic in syllabus & syllabusTopicIndex
    await syncTopicCountsToSyllabus([topicCode]);

    // Automatically re-grade and update any existing reviews / examAttempts containing this question
    let regradeResult = null;
    if (id) {
      regradeResult = await AttemptService.regradeQuestionAcrossSubmissions(questionDoc, id);
    }

    return NextResponse.json({ success: true, questionCode: finalCode, ...(regradeResult ? { regradeResult } : {}) });

  } catch (error: any) {
    console.error('API save question error:', error);
    const status = error.message?.includes('[CANONICAL BARRIER VIOLATION]') ? 400 : 500;
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status });
  }
}

// 3. DELETE - Delete question or list of questions in bulk
export async function DELETE(req: NextRequest) {
  try {
    const adminUser = await verifyRole(req, 'admin');
    if (!adminUser) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id') || '';
    const force = searchParams.get('force') === 'true';

    // Handle single question deletion
    if (id) {
      const qRef = adminDb.collection('questions').doc(id);
      const snap = await qRef.get();
      if (!snap.exists) {
        return NextResponse.json({ message: 'Question not found.' }, { status: 404 });
      }

      const qData = snap.data() || {};
      const isUsed = qData.usedInClassroomTest === true || (Number(qData.timesUsed) > 0);
      if (isUsed && !force) {
        return NextResponse.json({ 
          code: 'QUESTION_IN_USE',
          message: `Cannot delete question '${id}' because it is used in exams. Delete prohibited to preserve student exam review integrity. Quarantine the question or pass ?force=true to override.` 
        }, { status: 400 });
      }

      const topicCode = qData.topicCode || '';
      await qRef.delete();
      patchQuestionBankCache({ removeIds: [id] });
      if (topicCode) {
        QuestionRepository.clearTopicCache(topicCode);
        await syncTopicCountsToSyllabus([topicCode]);
      }

      return NextResponse.json({ success: true });
    }

    // Handle bulk questions deletion
    const body = await req.json().catch(() => ({}));
    const { ids, force: bulkForce } = body;
    const isForce = bulkForce === true || force;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ message: 'Missing parameters (ids).' }, { status: 400 });
    }

    const refs = ids.map(qCode => adminDb.collection('questions').doc(qCode));
    const snaps = await adminDb.getAll(...refs).catch(() => []);
    const validSnaps = snaps.filter(s => s && s.exists);

    if (!isForce) {
      const usedQuestions = validSnaps
        .filter(s => s.data()?.usedInClassroomTest === true || Number(s.data()?.timesUsed) > 0)
        .map(s => s.id || s.data()?.questionCode);

      if (usedQuestions.length > 0) {
        return NextResponse.json({
          code: 'QUESTION_IN_USE',
          message: `Cannot delete ${usedQuestions.length} question(s) because they are referenced in exams: ${usedQuestions.slice(0, 5).join(', ')}${usedQuestions.length > 5 ? '...' : ''}. Pass force: true to override.`
        }, { status: 400 });
      }
    }

    const affectedTopicCodes = Array.from(new Set(
      validSnaps.map(s => s.data()?.topicCode).filter(Boolean) as string[]
    ));

    const batch = new ChunkedBatch(adminDb);
    ids.forEach(qCode => {
      const docRef = adminDb.collection('questions').doc(qCode);
      batch.delete(docRef);
    });
    await batch.commit();
    patchQuestionBankCache({ removeIds: ids });
    affectedTopicCodes.forEach(tc => QuestionRepository.clearTopicCache(tc));

    if (affectedTopicCodes.length > 0) {
      await syncTopicCountsToSyllabus(affectedTopicCodes);
    }

    return NextResponse.json({ success: true, count: ids.length });

  } catch (error: any) {
    console.error('API delete questions error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
