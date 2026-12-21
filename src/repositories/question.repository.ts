import { adminDb } from '@/lib/firebase/admin';
import { QuestionItem } from '@/types/question.types';
import { deriveTopicCodeFromQuestionCode, isQuestionQuarantined, normalizeTopicCode } from '@/lib/questionTypes';
import { getCachedSyllabusTopicsMap } from '@/lib/syllabusServerUtils';
import { getCanonicalBoardCode, getCanonicalSubjectCode } from '@/lib/syllabusUtils';

export class QuestionRepository {
  private static collection = adminDb.collection('questions');
  private static topicCache = new Map<string, { data: QuestionItem[]; expiry: number }>();

  /**
   * Clears memory cache for a specific topic code or all topics
   */
  static clearTopicCache(topicCode?: string): void {
    if (topicCode) {
      this.topicCache.delete(topicCode);
    } else {
      this.topicCache.clear();
    }
  }

  /**
   * Retrieves a question by ID
   */
  static async getById(id: string): Promise<QuestionItem | null> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() } as QuestionItem;
  }

  /**
   * Scan for duplicate questions by text mapping (select text only for low footprint)
   */
  static async getDuplicateGroups(
    limitVal = 2000,
    filters?: { board?: string; classNum?: string; subject?: string; boardCode?: string; subjectCode?: string; chapterNumber?: string; topicCode?: string }
  ): Promise<{ text: string; questions: { questionCode: string; text: string; difficulty?: string; timesUsed?: number }[] }[]> {
    let query: FirebaseFirestore.Query = this.collection;

    if (filters?.topicCode) {
      query = query.where('topicCode', '==', filters.topicCode.trim());
    } else {
      const bCode = filters?.boardCode || (filters?.board ? getCanonicalBoardCode(filters.board) : '');
      const sCode = filters?.subjectCode || (filters?.subject ? getCanonicalSubjectCode(bCode, filters?.classNum, filters.subject) : '');

      if (bCode) {
        query = query.where('boardCode', '==', bCode);
      } else if (filters?.board) {
        query = query.where('board', '==', filters.board);
      }

      if (filters?.classNum) {
        query = query.where('class', '==', String(filters.classNum));
      }

      if (sCode) {
        query = query.where('subjectCode', '==', sCode);
      } else if (filters?.subject) {
        query = query.where('subject', '==', filters.subject);
      }

      if (filters?.chapterNumber) {
        const chNum = parseInt(filters.chapterNumber, 10);
        const chVals = isNaN(chNum) ? [filters.chapterNumber] : [chNum, filters.chapterNumber];
        query = query.where('chapterNumber', 'in', chVals);
      }
    }

    const snap = await query
      .select('questionCode', 'text', 'difficulty', 'timesUsed', 'usedInClassroomTest')
      .limit(limitVal)
      .get();

    const allQs = snap.docs.map(doc => ({ id: doc.id, ...doc.data() as any }));

    const normalizeForDeduplication = (str: string): string => {
      if (!str) return '';
      return String(str)
        // 1. Strip trailing question codes in parentheses, e.g. (MH-9-SCIT-16-16.1-OAR-003)
        .replace(/\s*\([A-Z0-9_\-\.]+\)\s*$/i, '')
        // 2. Normalize smart quotes and typographic dashes
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-')
        // 3. Remove LaTeX display wrappers \( \) \[ \] $$ but keep the math content inside untouched
        .replace(/\\\(\s*/g, '')
        .replace(/\s*\\\)/g, '')
        .replace(/\\\[\s*/g, '')
        .replace(/\s*\\\]/g, '')
        .replace(/\$\$/g, '')
        .replace(/\$/g, '')
        // 4. Normalize spaces and trailing sentence punctuation
        .replace(/\s+/g, ' ')
        .replace(/[\s\.\?\!]+$/, '')
        .trim()
        .toLowerCase();
    };

    const groups: { [key: string]: any[] } = {};
    allQs.forEach(q => {
      if (!q.text) return;
      const normText = normalizeForDeduplication(q.text);
      if (!normText) return;
      if (!groups[normText]) {
        groups[normText] = [];
      }
      groups[normText].push({
        id: q.id,
        questionCode: q.questionCode || q.id,
        text: q.text,
        difficulty: q.difficulty,
        timesUsed: q.timesUsed || 0,
        usedInClassroomTest: q.usedInClassroomTest === true
      });
    });

    const duplicateGroups = Object.keys(groups)
      .filter(textKey => groups[textKey].length > 1)
      .map(textKey => {
        const questions = groups[textKey];
        // Prioritize keeping questions that have been used in classroom tests / exams
        questions.sort((a, b) => {
          const aUsed = a.usedInClassroomTest || (a.timesUsed > 0);
          const bUsed = b.usedInClassroomTest || (b.timesUsed > 0);
          if (aUsed && !bUsed) return -1;
          if (!aUsed && bUsed) return 1;
          return (b.timesUsed || 0) - (a.timesUsed || 0);
        });

        return {
          text: questions[0].text,
          questions
        };
      });

    return duplicateGroups;
  }

  /**
   * Normalizes known legacy topic code aliases into canonical SSOT codes
   */
  static normalizeTopicCode(code: string): string {
    return normalizeTopicCode(code);
  }

  /**
   * Queries questions by topic Code (cascaded fallback) with memory cache
   */
  static async getQuestionsByTopic(topicCode: string): Promise<QuestionItem[]> {
    if (!topicCode) return [];
    const normalized = this.normalizeTopicCode(topicCode);

    const cached = this.topicCache.get(normalized);
    if (cached && Date.now() < cached.expiry) {
      return cached.data;
    }

    const rawResult = await this.resolveQuestionsByTopic(normalized);
    const result = rawResult.filter(q => !isQuestionQuarantined(q));
    // Cache for 5 minutes
    this.topicCache.set(normalized, { data: result, expiry: Date.now() + 5 * 60 * 1000 });
    return result;
  }

  private static async resolveQuestionsByTopic(topicCode: string): Promise<QuestionItem[]> {
    // Load cached syllabus metadata (0 Firestore reads) so grouped parent Mastery Units
    // combine direct + grouped-child questions while EXCLUDING standalone child subtopics.
    let standaloneChildCodes = new Set<string>();
    let isStandaloneUnit = false;
    try {
      const sylMap = await getCachedSyllabusTopicsMap();
      const selfMeta = sylMap.get(topicCode);
      isStandaloneUnit = selfMeta?.isStandaloneMastery === true;
      if (!isStandaloneUnit && selfMeta && Array.isArray(selfMeta.subtopics)) {
        for (const st of selfMeta.subtopics) {
          if (st && typeof st === 'object' && st.isStandaloneMastery === true) {
            const stCode = st.subtopicCode || st.topicCode || (
              selfMeta.boardCode && selfMeta.class && selfMeta.subjectCode && selfMeta.chapterNumber && (st.number || st.topicNumber)
                ? `${selfMeta.boardCode}-${selfMeta.class}-${selfMeta.subjectCode}-${selfMeta.chapterNumber}-${st.number || st.topicNumber}`
                : ''
            );
            if (stCode) standaloneChildCodes.add(String(stCode).trim());
          }
        }
      }
    } catch {
      // Non-fatal fallback: keep default hierarchy matching
    }

    const combinedMap = new Map<string, QuestionItem>();

    // Path 1: canonical — questions saved directly on topicCode
    try {
      const exact = await this.collection
        .where('topicCode', '==', topicCode)
        .limit(500)
        .get();
      if (!exact.empty) {
        exact.docs.forEach(d => combinedMap.set(d.id, { id: d.id, ...d.data() } as QuestionItem));
      }
    } catch (e) {
      console.warn('getQuestionsByTopic: topicCode query failed', e);
    }

    // Path 1.2: grouped child subtopics (skip when querying a standalone subtopic unit)
    if (!isStandaloneUnit) {
      try {
        const subtopicRange = await this.collection
          .where('topicCode', '>=', topicCode + '.')
          .where('topicCode', '<=', topicCode + '.\uf8ff')
          .limit(500)
          .get();
        if (!subtopicRange.empty) {
          subtopicRange.docs.forEach(d => {
            const data = d.data();
            const qTc = String(data.topicCode || '').trim();
            if (standaloneChildCodes.has(qTc)) return; // Strictly keep standalone subtopics in their own pool
            combinedMap.set(d.id, { id: d.id, ...data } as QuestionItem);
          });
        }
      } catch (e) {
        console.warn('getQuestionsByTopic: topicCode subtopic range query failed', e);
      }
    }

    if (combinedMap.size > 0) {
      return Array.from(combinedMap.values());
    }

    // Path 1.5: query by prefix scan (for questions stored with topic code as prefix)
    const prefixScanResult = await this.queryByQuestionCodePrefix(topicCode);
    if (prefixScanResult.length > 0) return prefixScanResult;

    // Path 2: legacy docs that stored topic instead of topicCode
    try {
      const byTopic = await this.collection
        .where('topic', '==', topicCode)
        .limit(500)
        .get();
      if (!byTopic.empty) return byTopic.docs.map(d => ({ id: d.id, ...d.data() } as QuestionItem));
    } catch (e) {
      console.warn('getQuestionsByTopic: topic query failed', e);
    }

    // Helper parser to extract topic from questionCode in memory
    const parseCode = (qCode: string) => {
      return deriveTopicCodeFromQuestionCode(qCode);
    };

    // Path 3: robust chapter/subject prefix scan + in-memory matching (exact code + subtopic hierarchy)
    try {
      const parts = topicCode.split('-');
      if (parts.length >= 3) {
        // Prefer chapter prefix if available (prevents 1,000 document limit truncation in large subjects like MH-9-SCIT)
        const scanPrefix = parts.length >= 4 
          ? `${parts[0]}-${parts[1]}-${parts[2]}-${parts[3]}-` 
          : `${parts[0]}-${parts[1]}-${parts[2]}-`;

        const listSnap = await this.collection
          .where('questionCode', '>=', scanPrefix)
          .where('questionCode', '<=', scanPrefix + '\uffff')
          .limit(1000)
          .get();
          
        if (!listSnap.empty) {
          const matched: QuestionItem[] = [];
          listSnap.docs.forEach(doc => {
            const data = doc.data();
            const qCode = data.questionCode || '';
            const derived = parseCode(qCode);
            if (
              derived === topicCode ||
              derived.startsWith(topicCode + '.') ||
              topicCode.startsWith(derived + '.') ||
              (data.topicCode && (data.topicCode === topicCode || data.topicCode.startsWith(topicCode + '.') || topicCode.startsWith(data.topicCode + '.')))
            ) {
              matched.push({ id: doc.id, ...data } as QuestionItem);
            }
          });
          if (matched.length > 0) return matched;
        }
      }
    } catch (e) {
      console.warn('getQuestionsByTopic: chapter/subject prefix query and in-memory filter failed', e);
    }

    // Path 4: Subtopic fallback — if topicCode is e.g. CBSE-8-CURI-5-5.1.1, fallback to parent CBSE-8-CURI-5-5.1
    const lastDotIdx = topicCode.lastIndexOf('.');
    if (lastDotIdx !== -1) {
      const parentCode = topicCode.substring(0, lastDotIdx);
      if (parentCode.includes('-')) {
        const parentResults = await this.resolveQuestionsByTopic(parentCode);
        if (parentResults.length > 0) return parentResults;
      }
    }

    // Path 5: legacy range scan fallback
    try {
      const prefix = topicCode.replace(/-/g, '_').replace(/\./g, 'D') + '_';
      const charCode = prefix.charCodeAt(prefix.length - 1);
      const nextStr = prefix.slice(0, -1) + String.fromCharCode(charCode + 1);
      const byCode = await this.collection
        .where('questionCode', '>=', prefix)
        .where('questionCode', '<', nextStr)
        .limit(500)
        .get();
      if (!byCode.empty) return byCode.docs.map(d => ({ id: d.id, ...d.data() } as QuestionItem));
    } catch (e) {
      console.warn('getQuestionsByTopic: questionCode prefix scan failed', e);
    }

    return [];
  }

  private static async queryByQuestionCodePrefix(topicCode: string): Promise<QuestionItem[]> {
    try {
      const prefix = topicCode;
      const byNewCode = await this.collection
        .where('questionCode', '>=', prefix)
        .where('questionCode', '<=', prefix + '\uffff')
        .limit(500)
        .get();
      if (!byNewCode.empty) return byNewCode.docs.map(d => ({ id: d.id, ...d.data() } as QuestionItem));
    } catch (e) {
      console.warn('getQuestionsByTopic: questionCode prefix scan failed', e);
    }
    return [];
  }
}
