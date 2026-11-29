/**
 * Canonical topic equality comparison that prevents duplicate topics / subtopic key mismatches.
 */
export function isSameTopic(a: any, b: any): boolean {
  if (!a || !b) return false;
  if (a.board && b.board && getCanonicalBoardCode(a.board) !== getCanonicalBoardCode(b.board)) return false;
  if (a.class && b.class && getCanonicalClass(a.class) !== getCanonicalClass(b.class)) return false;
  if (a.subject && b.subject && a.subject !== b.subject) return false;
  if (a.chapterNumber && b.chapterNumber && String(a.chapterNumber) !== String(b.chapterNumber)) return false;

  // 1. Topic code exact match - authoritatively determine equality if both have topicCode
  if (a.topicCode && b.topicCode) {
    return a.topicCode === b.topicCode;
  }

  // 2. Topic number exact match
  if (a.topicNumber && b.topicNumber) {
    return String(a.topicNumber).trim() === String(b.topicNumber).trim();
  }

  // 3. Topic label exact match
  if (a.topic && b.topic) {
    return String(a.topic).trim() === String(b.topic).trim();
  }

  // 4. Normalized topic name match (ignoring leading digits like "8.1.1 Reactivity..." vs "Reactivity...")
  const normA = (a.topicName || a.topic || '').replace(/^[\d.]+\s*/, '').trim().toLowerCase();
  const normB = (b.topicName || b.topic || '').replace(/^[\d.]+\s*/, '').trim().toLowerCase();
  if (normA && normB && normA === normB) return true;

  return false;
}

export function distributeCountsByWeight(
  totalQs: number,
  selectedTopics: any[],
  topicWeights: Record<string, number | string> = {},
  topicWeightMode: 'equal' | 'custom' | 'percentage' = 'equal',
  getTopicKey: (topic: any) => string = (t: any) => t?.topicCode || t?.topicNumber || t?.topic || ''
): Record<string, number> {
  const n = selectedTopics.length;
  if (n === 0 || totalQs <= 0) return {};
  const isCustom = topicWeightMode === 'custom' || topicWeightMode === 'percentage';
  const eq = Math.floor(100 / n);
  const weights = selectedTopics.map(t => {
    if (!isCustom) return eq;
    const key = getTopicKey(t);
    const raw = topicWeights[key];
    const num = typeof raw === 'number' ? raw : (parseInt(String(raw), 10) || 0);
    return raw !== undefined ? num : eq;
  });
  const totalW = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map(w => (w / totalW) * totalQs);
  const counts = raw.map(Math.floor);
  let remainder = totalQs - counts.reduce((a, b) => a + b, 0);

  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) }));
  order.sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i++) {
    const idx = order[i % n].i;
    counts[idx]++;
  }

  const result: Record<string, number> = {};
  selectedTopics.forEach((t, idx) => {
    result[getTopicKey(t)] = counts[idx];
  });
  return result;
}

export function buildObjectiveSchema(Schema: any, typeIds: string[]) {
  const DIFFICULTY_ENUM = ['easy', 'medium', 'hard'];
  const BLOOM_ENUM = ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'];

  return Schema.array({
    items: Schema.object({
      properties: {
        contextId: Schema.string(),
        type: Schema.enumString({ enum: typeIds.length ? typeIds : ['single_mcq'] }),
        text: Schema.string(),
        options: Schema.array({ items: Schema.string() }),
        correctAnswer: Schema.string({ description: 'Verbatim correct answer string matching options exactly' }),
        correctAnswers: Schema.array({ items: Schema.string({ description: 'Verbatim correct answer strings matching options' }) }),
        assertion: Schema.string(),
        reason: Schema.string(),
        solution: Schema.string(),
        difficulty: Schema.enumString({ enum: DIFFICULTY_ENUM }),
        bloomLevel: Schema.enumString({ enum: BLOOM_ENUM }),
        topicOrigin: Schema.string(),
      },
      optionalProperties: ['options', 'correctAnswer', 'correctAnswers', 'assertion', 'reason', 'topicOrigin'],
    }),
  });
}

/**
 * SSOT Helper to determine whether an exam's topicCodes match a given syllabus topic or subtopic code.
 */
export function matchTopicCode(examTopicCodes: any, cleanCode: string, number: string, chapNum: string): boolean {
  if (!Array.isArray(examTopicCodes)) return false;
  const cleanCodeLower = String(cleanCode || '').toLowerCase().trim();
  const numStr = String(number || '').trim();
  const chapNumStr = String(chapNum || '').trim();
  
  const compareNum = numStr.replace(/[-_]/g, '.');
  const compareChapNum = compareNum.startsWith(`${chapNumStr}.`)
    ? compareNum
    : `${chapNumStr}.${compareNum}`.replace(/[-_]/g, '.');

  return examTopicCodes.some((code: any) => {
    if (!code) return false;
    const c = String(code).toLowerCase().trim();
    if (c === cleanCodeLower) return true;
    if (c === numStr) return true;

    // Cross-board, cross-class, cross-subject & cross-chapter conflict prevention
    const cParts = c.split(/[-_]/);
    const targetParts = cleanCodeLower.split(/[-_]/);
    if (cParts.length >= 2 && targetParts.length >= 2) {
      if (cParts[0] !== targetParts[0]) return false; // Board mismatch
      if (cParts[1] !== targetParts[1]) return false; // Class mismatch
    }
    if (cParts.length >= 3 && targetParts.length >= 3) {
      const cSubj = cParts[2];
      const targetSubj = targetParts[2];
      const isSubjCompatible = cSubj === targetSubj ||
        (cSubj === 'math' && targetSubj === 'mth') || (cSubj === 'mth' && targetSubj === 'math') ||
        (cSubj === 'sci' && targetSubj === 'scit') || (cSubj === 'scit' && targetSubj === 'sci');
      if (!isSubjCompatible) {
        return false;
      }
    }
    if (cParts.length >= 4 && targetParts.length >= 4) {
      if (cParts[3] !== targetParts[3]) return false; // Chapter mismatch
    }
    
    const compareC = c.replace(/[-_]/g, '.');
    if (compareC === compareNum) return true;
    if (compareC === compareChapNum) return true;
    
    // Boundary-aware suffix match for full topic code
    if (cleanCodeLower.endsWith('-' + c) || cleanCodeLower.endsWith('_' + c)) return true;
    
    // Boundary-aware suffix match for exam code ending in topic number
    if (c.endsWith('-' + compareNum) || c.endsWith('_' + compareNum)) return true;
    if (c.endsWith('-' + compareChapNum) || c.endsWith('_' + compareChapNum)) return true;

    // Exam code is a subtopic of the target syllabus topic (e.g., target is MH-8-SCI-3-3.3 and exam is MH-8-SCI-3-3.3.1)
    if (c.startsWith(cleanCodeLower + '.') || c.startsWith(cleanCodeLower + '-') || c.startsWith(cleanCodeLower + '_')) return true;
    if (compareC.startsWith(compareChapNum + '.')) return true;

    // Target syllabus topic is a subtopic of the exam code (e.g., exam tested 3.3 or MH-8-SCI-3-3.3, target is MH-8-SCI-3-3.3.1)
    if (cleanCodeLower.startsWith(c + '.') || cleanCodeLower.startsWith(c + '-') || cleanCodeLower.startsWith(c + '_')) return true;
    if (compareChapNum.startsWith(compareC + '.')) return true;

    // Subtopic prefix/containment match: e.g. cleanCode is MH-9-SCIT-11-11.1.1 and exam topic is 11.1
    if (cleanCodeLower.includes(`-${compareC}.`) || cleanCodeLower.includes(`_${compareC}.`)) return true;

    return false;
  });
}

export interface CurriculumRegistryEntry {
  boardCode: 'CBSE' | 'MH';
  boardName: 'CBSE' | 'Maharashtra Board';
  classNum: '8' | '9' | '10';
  subjectCode: string;
  subjectName: string;
  docId: string;
}

/**
 * Master SSOT Registry of all 16 supported board/class/subject curriculum entities.
 * Eliminates all naming ambiguity between display strings and internal database codes.
 */
export const CURRICULUM_REGISTRY: readonly CurriculumRegistryEntry[] = [
  { boardCode: 'CBSE', boardName: 'CBSE', classNum: '8', subjectCode: 'CURI', subjectName: 'Curiosity Science', docId: 'cbse_8_curi' },
  { boardCode: 'CBSE', boardName: 'CBSE', classNum: '8', subjectCode: 'MGP1', subjectName: 'Ganit Prakash Part 1', docId: 'cbse_8_mgp1' },
  { boardCode: 'CBSE', boardName: 'CBSE', classNum: '8', subjectCode: 'MGP2', subjectName: 'Ganit Prakash Part 2', docId: 'cbse_8_mgp2' },
  { boardCode: 'CBSE', boardName: 'CBSE', classNum: '9', subjectCode: 'MGM', subjectName: 'Mathematics (Ganita Manjari)', docId: 'cbse_9_mgm' },
  { boardCode: 'CBSE', boardName: 'CBSE', classNum: '9', subjectCode: 'SCIE', subjectName: 'Science (Exploration)', docId: 'cbse_9_scie' },
  { boardCode: 'CBSE', boardName: 'CBSE', classNum: '10', subjectCode: 'MATH', subjectName: 'Mathematics', docId: 'cbse_10_math' },
  { boardCode: 'CBSE', boardName: 'CBSE', classNum: '10', subjectCode: 'SCI', subjectName: 'Science', docId: 'cbse_10_sci' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '8', subjectCode: 'MTH', subjectName: 'Mathematics', docId: 'mh_8_mth' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '8', subjectCode: 'SCI', subjectName: 'General Science', docId: 'mh_8_sci' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '9', subjectCode: 'MTH1', subjectName: 'Mathematics Part - 1 (Algebra)', docId: 'mh_9_mth1' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '9', subjectCode: 'MTH2', subjectName: 'Mathematics Part - 2 (Geometry)', docId: 'mh_9_mth2' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '9', subjectCode: 'SCIT', subjectName: 'Science and Technology', docId: 'mh_9_scit' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '10', subjectCode: 'MTH1', subjectName: 'Mathematics Part - 1 (Algebra)', docId: 'mh_10_mth1' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '10', subjectCode: 'MTH2', subjectName: 'Mathematics Part - 2 (Geometry)', docId: 'mh_10_mth2' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '10', subjectCode: 'SCIT1', subjectName: 'Science and Technology Part - 1', docId: 'mh_10_scit1' },
  { boardCode: 'MH', boardName: 'Maharashtra Board', classNum: '10', subjectCode: 'SCIT2', subjectName: 'Science and Technology Part - 2', docId: 'mh_10_scit2' },
] as const;

/**
 * SSOT Canonical Board Code Standard (Rule 2L & 2R)
 */
export function getCanonicalBoardCode(board: any): 'CBSE' | 'MH' {
  const b = String(board || '').toUpperCase();
  if (b.includes('CBSE')) return 'CBSE';
  return 'MH';
}

/**
 * SSOT Canonical Board Full Name Standard
 */
export function getCanonicalBoardName(board: any): 'CBSE' | 'Maharashtra Board' {
  const code = getCanonicalBoardCode(board);
  return code === 'CBSE' ? 'CBSE' : 'Maharashtra Board';
}

/**
 * SSOT Canonical Class String Standard ('8', '9', '10')
 */
export function getCanonicalClass(classNum: any): string {
  const clean = String(classNum || '8').replace(/\D/g, '');
  return clean || '8';
}

/**
 * SSOT Canonical Subject Code Standard (Rule 2L & 2R)
 */
export function getCanonicalSubjectCode(board: any, classNum: any, subjectNameOrCode: any): string {
  const bCode = getCanonicalBoardCode(board);
  const cls = getCanonicalClass(classNum);
  const upper = String(subjectNameOrCode || '').trim().toUpperCase();

  // 1. Direct match on known canonical subject codes
  if (bCode === 'CBSE') {
    if (cls === '8' && (upper === 'MGP1' || upper === 'MGP2' || upper === 'CURI')) return upper;
    if (cls === '9' && (upper === 'MGM' || upper === 'SCIE')) return upper;
    if (cls === '10' && (upper === 'MATH' || upper === 'SCI')) return upper;
  } else if (bCode === 'MH') {
    if (cls === '8' && (upper === 'MTH' || upper === 'SCI')) return upper;
    if (cls === '9' && (upper === 'MTH1' || upper === 'MTH2' || upper === 'SCIT')) return upper;
    if (cls === '10' && (upper === 'MTH1' || upper === 'MTH2' || upper === 'SCIT1' || upper === 'SCIT2')) return upper;
  }

  // 2. Normalized lowercase alphanumeric matching
  const s = String(subjectNameOrCode || '').toLowerCase().replace(/[\s\-_():]+/g, '');

  if (bCode === 'CBSE') {
    if (cls === '8') {
      if (s.includes('mgp2') || s.includes('part2') || s.includes('p2') || /\b(part\s*2|p2|2nd)\b/i.test(String(subjectNameOrCode))) return 'MGP2';
      if (s.includes('curi') || s.includes('sci')) return 'CURI';
      return 'MGP1';
    }
    if (cls === '9') {
      if (s.includes('sci') || s.includes('scie') || s.includes('exploration')) return 'SCIE';
      return 'MGM';
    }
    if (cls === '10') {
      if (s.includes('sci')) return 'SCI';
      return 'MATH';
    }
  }

  // MH (Maharashtra Board)
  if (cls === '8') {
    if (s.includes('sci')) return 'SCI';
    return 'MTH';
  }
  if (cls === '9') {
    if (s.includes('sci') || s.includes('scit')) return 'SCIT';
    if (s.includes('geometry') || s.includes('mth2') || s.includes('part2') || /\b(part\s*2|mth2|geometry)\b/i.test(String(subjectNameOrCode))) return 'MTH2';
    return 'MTH1';
  }
  if (cls === '10') {
    if (s.includes('sci') || s.includes('technology') || s.includes('scit')) {
      if (s.includes('scit2') || s.includes('part2') || /\b(part\s*2|scit2|part\s*ii|2nd)\b/i.test(String(subjectNameOrCode))) return 'SCIT2';
      return 'SCIT1';
    }
    if (s.includes('geometry') || s.includes('mth2') || s.includes('part2') || /\b(part\s*2|mth2|geometry)\b/i.test(String(subjectNameOrCode))) return 'MTH2';
    return 'MTH1';
  }

  return 'MTH';
}

/**
 * SSOT Canonical Subject Official Title Standard
 */
export function getCanonicalSubjectName(board: any, classNum: any, subjectNameOrCode: any): string {
  const bCode = getCanonicalBoardCode(board);
  const cls = getCanonicalClass(classNum);
  const sCode = getCanonicalSubjectCode(board, classNum, subjectNameOrCode);
  const entry = CURRICULUM_REGISTRY.find(e => e.boardCode === bCode && e.classNum === cls && e.subjectCode === sCode);
  return entry?.subjectName || String(subjectNameOrCode || 'Mathematics');
}

/**
 * SSOT Canonical Syllabus Document ID Standard (e.g. 'mh_10_scit1')
 */
export function getCanonicalSyllabusDocId(board: any, classNum: any, subjectNameOrCode: any): string {
  const bCode = getCanonicalBoardCode(board);
  const cls = getCanonicalClass(classNum);
  const sCode = getCanonicalSubjectCode(board, classNum, subjectNameOrCode);
  const entry = CURRICULUM_REGISTRY.find(e => e.boardCode === bCode && e.classNum === cls && e.subjectCode === sCode);
  return entry?.docId || `${bCode.toLowerCase()}_${cls}_${sCode.toLowerCase()}`;
}


/**
 * Extracts true chapter number from topicNumber prefix if present (e.g. "4.1.1" -> "4", "13.2" -> "13")
 */
export function extractChapterFromTopic(topicNumber: any, fallbackChapter?: any): string {
  const tStr = String(topicNumber || '').trim();
  const match = tStr.match(/^(\d+)\./);
  if (match && match[1]) {
    return match[1];
  }
  const cleanFb = String(fallbackChapter || '1').replace(/\D/g, '');
  return cleanFb || '1';
}

/**
 * SSOT Canonical Topic Code Standard: `${boardCode}-${class}-${subjectCode}-${chapterNumber}-${topicNumber}`
 */
export function getCanonicalTopicCode(
  board: any,
  classNum: any,
  subjectNameOrCode: any,
  chapterNumber: any,
  topicNumber: any
): string {
  const bCode = getCanonicalBoardCode(board);
  const cls = getCanonicalClass(classNum);
  const sCode = getCanonicalSubjectCode(board, classNum, subjectNameOrCode);
  let tNum = String(topicNumber || '1.1').trim();
  const chNum = extractChapterFromTopic(tNum, chapterNumber);
  if (!tNum.includes('.')) {
    tNum = `${chNum}.${tNum}`;
  }
  return `${bCode}-${cls}-${sCode}-${chNum}-${tNum}`;
}

/**
 * SSOT Canonical Question Code Standard: `${topicCode}-${typeCode}-${sequence}`
 */
export function getCanonicalQuestionCode(
  topicCode: string,
  typeCode: string,
  sequence: number | string
): string {
  const seqStr = String(sequence || '1').padStart(3, '0').slice(-3);
  return `${topicCode}-${typeCode}-${seqStr}`;
}

export interface BoardCurriculumPromptMeta {
  isCBSE: boolean;
  isMH: boolean;
  boardFullName: string;
  officialTextbook: string;
  pyqGuideline: string;
  exclusionRule: string;
  samplePyq: string;
  sampleSource: string;
}

/**
 * Returns curriculum metadata, board titles, and textbook prompt guidelines for question generation.
 */
export function getBoardCurriculumPromptMeta(selectedBoard: string, selectedClass: string | number): BoardCurriculumPromptMeta {
  const isCBSE = /^cbse/i.test(selectedBoard);
  const isMH = /^(mh|maharashtra)/i.test(selectedBoard);

  const boardFullName = isCBSE 
    ? 'Central Board of Secondary Education (CBSE / NCERT)' 
    : (isMH ? 'Maharashtra State Board of Secondary and Higher Secondary Education (MSBSHSE / Balbharti)' : `${selectedBoard} Board`);

  const officialTextbook = isCBSE
    ? `Prescribed NCERT Textbook & NCERT Exemplar for CBSE Class ${selectedClass}`
    : (isMH ? `Official Balbharti State Board Textbook & State Question Bank for Class ${selectedClass}` : `Official ${selectedBoard} Class ${selectedClass} Textbook`);

  const pyqGuideline = isCBSE
    ? `Strictly past CBSE Board Exams (e.g., "CBSE Board 2023", "CBSE All India 2020", "CBSE Compartment 2019", "CBSE Sample Paper 2024"). DO NOT include State Board or Maharashtra Board questions.`
    : (isMH ? `Strictly past Maharashtra State Board Exams (e.g., "MSBSHSE March 2022", "MSBSHSE July 2020", "MSBSHSE March 2019", "State Board Question Bank"). DO NOT include CBSE or NCERT questions.` : `Past Board Examination Questions for ${selectedBoard}.`);

  const exclusionRule = isCBSE
    ? `STRICT EXCLUSION: Do NOT generate questions from Maharashtra State Board (Balbharti), ICSE, or other state boards.`
    : (isMH ? `STRICT EXCLUSION: Do NOT generate questions from CBSE (NCERT), ICSE, or other national boards.` : '');

  const samplePyq = isCBSE ? 'CBSE Board 2022' : (isMH ? 'MSBSHSE March 2020' : `${selectedBoard} Board 2021`);
  const sampleSource = isCBSE ? 'NCERT Exercise Q3' : (isMH ? 'Balbharti Exercise Q2(a)' : 'Textbook Exercise Q1');

  return {
    isCBSE,
    isMH,
    boardFullName,
    officialTextbook,
    pyqGuideline,
    exclusionRule,
    samplePyq,
    sampleSource
  };
}

/**
 * Builds canonical hierarchical maps (board -> class -> subject) and code mappings from syllabus documents.
 */
export function buildSyllabusHierarchyFromDocs(docs: any[], includeChapters = false) {
  const subjectsMap: Record<string, Record<string, Record<string, any>>> = {};
  const boardCodes: Record<string, string> = {};
  const subjectCodes: Record<string, string> = {};

  docs.forEach((doc: any) => {
    const data = typeof doc.data === 'function' ? doc.data() : doc;
    const board = getCanonicalBoardName(data.board);
    const cls = getCanonicalClass(data.class);
    const subject = data.subject;
    const bCode = getCanonicalBoardCode(data.boardCode || board);
    const subjectCode = data.subjectCode || getCanonicalSubjectCode(bCode, cls, subject);

    if (bCode && subject) {
      boardCodes[bCode] = bCode;
      if (subjectCode) {
        subjectCodes[subject] = subjectCode;
      }
      // Strict SSOT (Rule 2.R): Index strictly by canonical boardCode ('CBSE' or 'MH')
      if (!subjectsMap[bCode]) subjectsMap[bCode] = {};
      if (!subjectsMap[bCode][cls]) subjectsMap[bCode][cls] = {};
      const subjectPayload = {
        docId: doc.id || data.id,
        subjectCode,
        subjectName: subject,
        ...(includeChapters ? { chapters: data.chapters || [] } : {})
      };
      // Single canonical entry indexed strictly by official Subject Name (Rule 2.R)
      subjectsMap[bCode][cls][subject] = subjectPayload;
      if (subjectCode) {
        subjectCodes[subject] = subjectCode;
      }
    }
  });

  return { subjectsMap, boardCodes, subjectCodes };
}



/**
 * Cached SSOT helper to group syllabus documents by canonical class (or fetch for a single class).
 * Uses getCachedSyllabus to guarantee zero Firestore read overhead.
 */
