'use client';
import { QuestionKeywordsInput } from '@/components/admin/questions/QuestionKeywordsInput';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import { useMathRender } from '@/hooks/useMathRender';
import { smartJsonParse, robustParseAIJson, cleanStringForMatch, toCanonicalQuestionType, isNumericalType, CanonicalQuestionType, highlightModelAnswerKeywords, CANONICAL_OBJECTIVE_TYPES, shuffleArray } from '@/lib/questionTypes';
import { SyllabusSelector } from '@/components/SyllabusSelector';
import { useSyllabusSelector } from '@/hooks/useSyllabusSelector';
import { QuestionDisplay, RichMathText } from '@/components/QuestionDisplay';
import { distributeCountsByWeight, buildObjectiveSchema, isSameTopic, getCanonicalBoardCode, getCanonicalSubjectCode, getCanonicalClass, getCanonicalTopicCode } from '@/lib/syllabusUtils';
import { areQuestionsTooSimilar } from '@/lib/questionSimilarity';
import { Template } from '@/types/exam.types';
import { Question } from '@/types/question.types';

// The Question Bank is the Single Source of Truth (SSOT).
// Questions are maintained in Firestore with high-quality authored options and natural answer distributions.
// No runtime option scrambling or placeholder insertion is performed during exam generation.
function balanceExamQuestionOptions(questions: Question[]): Question[] {
  return questions || [];
}

function isQuestionNumerical(q: Question | any): boolean {
  if (!q) return false;
  const t = String(q.type || '');
  if (isNumericalType(t)) return true;
  const code = String(q.questionCode || q.id || '').toUpperCase();
  if (code.includes('-ONE-') || code.includes('-SSN-') || code.includes('-SLN-')) return true;
  const tLow = t.toLowerCase();
  if (tLow.includes('numerical') || tLow.includes('calculation')) return true;
  return false;
}

function calculateDynamicExamDuration(questions: Question[]): {
  duration: number;
  textualCount: number;
  numericalCount: number;
} {
  if (!questions || questions.length === 0) {
    return { duration: 30, textualCount: 0, numericalCount: 0 };
  }
  let textualCount = 0;
  let numericalCount = 0;
  questions.forEach(q => {
    if (isQuestionNumerical(q)) {
      numericalCount++;
    } else {
      textualCount++;
    }
  });
  // 1 minute for purely objective textual questions, 2 minutes for numerical / calculation based
  const duration = Math.max(1, (textualCount * 1) + (numericalCount * 2));
  return { duration, textualCount, numericalCount };
}

function sortQuestionsByCompetencyDepth(pool: Question[], currentSelected: Question[], maxOtfPerExam = 2): Question[] {
  const currentOtfCount = currentSelected.filter(q => toCanonicalQuestionType(q.type) === 'OTF').length;

  const scored = pool.map(q => {
    const canonicalType = toCanonicalQuestionType(q.type);
    const isOtf = canonicalType === 'OTF';
    const text = String(q.text || q.assertion || '');
    const isMath = text.includes('\\frac') || text.includes('\\sqrt') || text.includes('\\int') || text.includes('=') || /[0-9]+\s*[\+\-\*\/]\s*[0-9]+/.test(text);
    const isNum = canonicalType === 'ONE' || isQuestionNumerical(q);
    const isAr = canonicalType === 'OAR';
    const isMulti = canonicalType === 'OMC';

    let weight = 10;
    if (isNum || (isMath && !isOtf)) weight = 40;
    else if (isAr || isMulti || text.length > 140) weight = 35;
    else if (text.length > 80) weight = 25;
    else if (isOtf) weight = 2;

    const jitter = Math.random() * 10;
    return { q, score: weight + jitter, isOtf };
  });

  const nonOtf = scored.filter(s => !s.isOtf);
  const otf = scored.filter(s => s.isOtf);

  let allowed: typeof scored;
  if (currentOtfCount >= maxOtfPerExam && nonOtf.length > 0) {
    allowed = nonOtf;
  } else {
    allowed = [...nonOtf, ...otf];
  }

  allowed.sort((a, b) => b.score - a.score);
  return allowed.map(s => s.q);
}

const CANONICAL_EXAM_PRESETS: Template[] = [
  {
    id: 'regular_test_30',
    name: 'Regular Test (30 Questions • Dynamic Time • +4/-1 Marks)',
    totalQuestions: 30,
    duration: 30,
    positiveMarks: 4,
    negativeMarks: 1,
    difficulty: { easy: 15, medium: 55, hard: 30 },
    examCategory: 'standard'
  },
  {
    id: 'foundation_olympiad_50',
    name: 'Foundation Test (50 Questions • Dynamic Time • +4/-1 Marks)',
    totalQuestions: 50,
    duration: 50,
    positiveMarks: 4,
    negativeMarks: 1,
    difficulty: { easy: 10, medium: 40, hard: 50 },
    examCategory: 'foundation'
  },
  {
    id: 'maths_test_20',
    name: 'Maths Test (20 Questions • 40 Mins • +4/-1 Marks)',
    totalQuestions: 20,
    duration: 40,
    positiveMarks: 4,
    negativeMarks: 1,
    difficulty: { easy: 15, medium: 55, hard: 30 },
    examCategory: 'standard',
    isFixedDuration: true
  },
  {
    id: 'board_practice_q1',
    name: 'Board Practice (Q1) — Configure Qs & Time (+1/0 Marks)',
    totalQuestions: 20,
    duration: 20,
    positiveMarks: 1,
    negativeMarks: 0,
    difficulty: { easy: 30, medium: 50, hard: 20 },
    examCategory: 'board_practice'
  },
  {
    id: 'custom_blueprint',
    name: 'Custom Blueprint (Configure Qs, Types & Time)',
    totalQuestions: 30,
    duration: 30,
    positiveMarks: 4,
    negativeMarks: 1
  }
];

const CANONICAL_SUBJECTIVE_PRESETS: Template[] = [
  {
    id: 'daily_subjective_3',
    name: 'Daily Subjective Practice (3 Questions • Dynamic Time • 8 Marks)',
    totalQuestions: 3,
    duration: 10,
    positiveMarks: 2,
    negativeMarks: 0,
    subjectiveDistribution: { subjective_short: 2, subjective_long: 1 }
  },
  {
    id: 'saturday_classroom_6',
    name: 'Saturday Classroom Test (6 Questions • Dynamic Time • 20 Marks)',
    totalQuestions: 6,
    duration: 45,
    positiveMarks: 4,
    negativeMarks: 0,
    subjectiveDistribution: { subjective_short: 4, subjective_long: 2 }
  },
  {
    id: 'custom_subjective',
    name: 'Custom Subjective Blueprint (Configure Qs & Time)',
    totalQuestions: 6,
    duration: 30,
    positiveMarks: 2,
    negativeMarks: 0
  }
];

interface SelectedTopic {
  subject: string;
  chapterName: string;
  chapterNumber: string;
  topic: string;
  topicNumber: string;
}

const CLIENT_CHAPTERS_CACHE = new Map<string, { chapters: any[]; topics: any[]; timestamp: number }>();

export default function AdminExamGeneratorPage() {
  const { firebaseUser, logout } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Index metadata
  const [templates, setTemplates] = useState<Template[]>([]);
  const [syllabusIndex, setSyllabusIndex] = useState<any>(null);
  const [boardCodes, setBoardCodes] = useState<any>({});
  const [subjectCodes, setSubjectCodes] = useState<any>({});
  const metadataLoadedRef = useRef(false);
  const prevSubsKeyRef = useRef<string>('');

  // Input states
  const {
    selectedBoard, setSelectedBoard,
    selectedClass, setSelectedClass,
    availableSubjects, setAvailableSubjects,
    selectedSubjects, setSelectedSubjects,
    availableChapters, setAvailableChapters,
    selectedChapters, setSelectedChapters,
    availableTopics, setAvailableTopics,
    selectedTopics, setSelectedTopics,
    classes,
    boards,
    filteredTopics,
    resetChaptersTopics: resetSyllabusChaptersTopics,
    getTopicKey,
    handleBoardChange,
    handleClassChange,
    handleToggleSubject,
    handleSelectAllSubjects,
    handleDeselectAllSubjects,
    handleToggleChapter,
    handleSelectAllChapters,
    handleDeselectAllChapters,
    handleToggleTopic,
    handleSelectAllTopics,
    handleDeselectAllTopics
  } = useSyllabusSelector<any, Set<string>>({
    syllabusIndex,
    initialSelectedSubjects: new Set<string>(),
    emptySelectedSubjects: new Set<string>()
  });

  const [selectedTemplateId, setSelectedTemplateId] = useState('regular_test_30');
  const [currentTemplate, setCurrentTemplate] = useState<Template | null>(CANONICAL_EXAM_PRESETS[0]);
  const [questionType, setQuestionType] = useState<'objective' | 'subjective'>('objective');

  // Custom Blueprint Configuration States
  const [customTotalQs, setCustomTotalQs] = useState<number>(30);
  const [customDurationMode, setCustomDurationMode] = useState<'dynamic' | 'manual'>('dynamic');
  const [customDuration, setCustomDuration] = useState<number>(30);
  const [customPositiveMarks, setCustomPositiveMarks] = useState<number>(4);
  const [boardTotalQs, setBoardTotalQs] = useState<number>(20);
  const [boardDuration, setBoardDuration] = useState<number>(20);
  const [boardDurationMode, setBoardDurationMode] = useState<'dynamic' | 'manual'>('manual');
  const [customNegativeMarks, setCustomNegativeMarks] = useState<number>(1);
  const [customPoolMode, setCustomPoolMode] = useState<'flexible' | 'filter' | 'custom_types'>('flexible');
  const [customAllowedTypes, setCustomAllowedTypes] = useState<Set<CanonicalQuestionType>>(
    new Set(['OSC', 'OMC', 'OAR', 'ONE', 'OTF', 'OFB'])
  );
  const [customTypeCounts, setCustomTypeCounts] = useState<{ [key: string]: number }>({
    single_mcq: 18,
    assertion_reason: 4,
    multiple_mcq: 4,
    numerical: 4,
    true_false: 0,
    fill_blanks: 0
  });
  const [customDifficulty, setCustomDifficulty] = useState<{ easy: number; medium: number; hard: number }>({
    easy: 30,
    medium: 50,
    hard: 20
  });

  // Custom Subjective Configuration States
  const [customSubjTotalQs, setCustomSubjTotalQs] = useState<number>(6);
  const [customSubjDurationMode, setCustomSubjDurationMode] = useState<'dynamic' | 'manual'>('dynamic');
  const [customSubjDuration, setCustomSubjDuration] = useState<number>(45);
  const [customSubjPositiveMarks, setCustomSubjPositiveMarks] = useState<number>(2);
  const [customSubjPoolMode, setCustomSubjPoolMode] = useState<'flexible' | 'custom_types'>('flexible');
  const [customSubjTypeCounts, setCustomSubjTypeCounts] = useState<{ [key: string]: number }>({
    subjective_short: 4,
    subjective_long: 2
  });

  // Question selection pools
  const [availablePool, setAvailablePool] = useState<Question[]>([]);
  const [generatedQuestions, setGeneratedQuestions] = useState<Question[]>([]);
  const [shortfalls, setShortfalls] = useState<any[]>([]);
  const [fetchingPool, setFetchingPool] = useState(false);

  // Replace Question Modal States
  const [replaceTargetIdx, setReplaceTargetIdx] = useState<number | null>(null);
  const [replaceFilterType, setReplaceFilterType] = useState<string>('all');
  const [replaceFilterDiff, setReplaceFilterDiff] = useState<string>('all');
  const [replaceSearchQuery, setReplaceSearchQuery] = useState<string>('');

  const dynamicTiming = useMemo(() => calculateDynamicExamDuration(generatedQuestions), [generatedQuestions]);

  const currentEffectiveDuration = useMemo(() => {
    if (currentTemplate?.isFixedDuration) {
      return currentTemplate.duration;
    }
    if (selectedTemplateId === 'board_practice_q1') {
      if (boardDurationMode === 'manual') return Math.max(1, boardDuration);
      if (generatedQuestions.length > 0) return dynamicTiming.duration;
      return Math.max(1, boardTotalQs);
    }
    if (selectedTemplateId === 'custom_blueprint') {
      if (customDurationMode === 'manual') return customDuration;
      if (generatedQuestions.length > 0) return dynamicTiming.duration;
      return Math.max(1, customTotalQs);
    }
    if (selectedTemplateId === 'custom_subjective') {
      if (customSubjDurationMode === 'manual') return customSubjDuration;
      if (generatedQuestions.length > 0) return dynamicTiming.duration;
      return customSubjTotalQs * 5;
    }
    if (generatedQuestions.length > 0) {
      return dynamicTiming.duration;
    }
    return currentTemplate?.duration || 30;
  }, [currentTemplate?.isFixedDuration, currentTemplate?.duration, selectedTemplateId, boardDurationMode, boardDuration, boardTotalQs, customDurationMode, customDuration, customSubjDurationMode, customSubjDuration, generatedQuestions.length, dynamicTiming.duration, customTotalQs, customSubjTotalQs]);

  const handleSwitchType = (type: 'objective' | 'subjective') => {
    setQuestionType(type);
    if (type === 'objective') {
      setSelectedTemplateId('regular_test_30');
      setCurrentTemplate(CANONICAL_EXAM_PRESETS[0]);
    } else {
      setSelectedTemplateId('daily_subjective_3');
      setCurrentTemplate(CANONICAL_SUBJECTIVE_PRESETS[0]);
    }
    setAvailablePool([]);
    setGeneratedQuestions([]);
    setShortfalls([]);
  };

  const isSubjectiveTemplate = (template: Template) => {
    const subjectiveKeys = [
      'numerical_short', 'numerical_long', 'subjective_short', 
      'subjective_long', 'subjective_reason', 'subjective_notes', 'subjective_define',
      'subjective_laws'
    ];
    if (template.typeCounts) {
      return Object.entries(template.typeCounts).some(([key, val]) => 
        subjectiveKeys.includes(key) && Number(val || 0) > 0
      );
    }
    if (template.subjectiveDistribution) {
      return Object.values(template.subjectiveDistribution).some(val => Number(val || 0) > 0);
    }
    return false;
  };

  // Subject selection states
  const [weightageMode, setWeightageMode] = useState<'equal' | 'custom'>('equal');
  const [subjectWeights, setSubjectWeights] = useState<{ [key: string]: number }>({});
  const [topicWeights, setTopicWeights] = useState<{ [key: string]: number | string }>({});
  const [topicWeightMode, setTopicWeightMode] = useState<'equal' | 'custom'>('equal');

  // In-Place Shortfall AI Generation Modal State
  const [showShortfallModal, setShowShortfallModal] = useState(false);
  const [shortfallAiPrompt, setShortfallAiPrompt] = useState('');
  const [shortfallAiPasteText, setShortfallAiPasteText] = useState('');
  const [shortfallSaving, setShortfallSaving] = useState(false);
  const [shortfallError, setShortfallError] = useState('');

  // AI Generation overlay
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiStatusSub, setAiStatusSub] = useState('');
  const [aiStatusCount, setAiStatusCount] = useState('');
  useMathRender([generatedQuestions, selectedBoard, selectedClass, selectedTemplateId]);
  const [savingExam, setSavingExam] = useState(false);

  // Load initial settings metadata
  const loadInitialMetadata = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/exams/generate', {
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });
      if (!res.ok) {
        throw new Error('Failed to load initial configuration metadata.');
      }
      const data = await res.json();
      const examTemplates = (data.templates || []).filter((t: any) => 
        t.type === 'exam' || t.templateType === 'exam' || t.type === 'both' || t.templateType === 'both'
      );
      setTemplates(examTemplates);
      setSyllabusIndex(data.syllabusSubjects);
      setBoardCodes(data.boardCodes);
      setSubjectCodes(data.subjectCodes);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error occurred loading metadata.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseUser && !metadataLoadedRef.current) {
      metadataLoadedRef.current = true;
      loadInitialMetadata();
    }
  }, [firebaseUser]);

  useEffect(() => {
    triggerLoadChapters(selectedSubjects);
  }, [selectedSubjects, syllabusIndex]);

  const resetChaptersTopics = () => {
    resetSyllabusChaptersTopics();
    setGeneratedQuestions([]);
    setShortfalls([]);
    setAvailablePool([]);
  };

  const triggerLoadChapters = async (subs: Set<string>, forceRefresh = false) => {
    if (subs.size === 0) {
      prevSubsKeyRef.current = '';
      resetChaptersTopics();
      return;
    }

    const newSubsKey = Array.from(subs).sort().join(',');
    const subjectsChanged = prevSubsKeyRef.current !== newSubsKey;
    prevSubsKeyRef.current = newSubsKey;

    const activeVault = (currentTemplate?.examCategory === 'foundation' || currentTemplate?.examCategory === 'mock') ? 'combined' : 'exam';
    const clientCacheKey = `${selectedBoard}_${selectedClass}_${newSubsKey}_${activeVault}`;
    const cachedEntry = CLIENT_CHAPTERS_CACHE.get(clientCacheKey);

    if (!forceRefresh && cachedEntry && (Date.now() - cachedEntry.timestamp < 300000)) {
      setAvailableChapters(cachedEntry.chapters);
      setAvailableTopics(cachedEntry.topics);
      if (subjectsChanged) {
        setGeneratedQuestions([]);
        setShortfalls([]);
        setAvailablePool([]);
      }
      return;
    } else if (subjectsChanged) {
      resetChaptersTopics();
    }

    const resolveSyllabusEntry = (sub: string) => {
      const bCode = getCanonicalBoardCode(selectedBoard);
      return syllabusIndex?.subjects?.[bCode]?.[selectedClass]?.[sub] || null;
    };

    // 1. INSTANT: Synchronously populate chapters and topics from loaded syllabusIndex (0ms delay)
    const instantChaptersList: any[] = [];
    Array.from(subs).forEach((subject) => {
      const entry = resolveSyllabusEntry(subject);
      if (entry && Array.isArray(entry.chapters)) {
        entry.chapters.forEach((ch: any, idx: number) => {
          const chNum = String(ch.number || idx + 1);
          const existingCh = availableChapters.find(
            ac => String(ac.chapterNumber) === chNum && ac.subject === subject
          );
          const condTopics = existingCh?.conductedTopicsCount ?? ch.conductedTopicsCount;
          const totTopics = existingCh?.totalTopicsCount ?? ch.totalTopicsCount ?? (Array.isArray(ch.topics) ? ch.topics.length : 0);
          const exStatus = existingCh?.examStatus ?? ch.examStatus ?? (condTopics !== undefined && condTopics > 0 ? (condTopics >= totTopics ? 'all_conducted' : 'partial_conducted') : undefined);

          const chVaultCounts = existingCh?.vaultCounts ?? ch.vaultCounts;
          const objCount = chVaultCounts 
            ? ((chVaultCounts.exam?.objective ?? 0) + (chVaultCounts.practice?.objective ?? 0))
            : (existingCh?.objectiveCount ?? ch.objectiveCount ?? 0);
          const subjCount = chVaultCounts 
            ? ((chVaultCounts.exam?.subjective ?? 0) + (chVaultCounts.practice?.subjective ?? 0))
            : (existingCh?.subjectiveCount ?? ch.subjectiveCount ?? 0);

          instantChaptersList.push({
            subject,
            chapter: ch,
            chapterName: ch.name || `Chapter ${ch.number || idx + 1}`,
            chapterNumber: chNum,
            objectiveCount: objCount,
            subjectiveCount: subjCount,
            vaultCounts: chVaultCounts,
            testsCount: existingCh?.testsCount ?? ch.testsCount ?? 0,
            conductedTopicsCount: condTopics,
            totalTopicsCount: totTopics,
            examStatus: exStatus
          });
        });
      }
    });

    if (instantChaptersList.length > 0) {
      const instantTopicsList: any[] = [];
      instantChaptersList.forEach((chItem) => {
        const rawTopics = chItem.chapter.topics || [];
        const walk = (tList: any[], parentNum?: string, parentCode?: string) => {
          tList.forEach((t, sIdx) => {
            const isObj = t && typeof t === 'object';
            const subNum = !isObj && parentNum ? `${parentNum}.${sIdx + 1}` : '';
            const rawNum = isObj ? (t.number || t.topicNumber || '') : subNum;
            const name = isObj ? (t.name || t.title || '') : String(t);
            const label = rawNum ? `${rawNum} ${name}` : name;
            const num = rawNum || label;
            const topCode = isObj ? (t.topicCode || t.subtopicCode || '') : (parentCode ? `${parentCode}.${sIdx + 1}` : '');

            const existingTop = availableTopics.find(
              at => (topCode && at.topicCode === topCode) || (at.topic === label && String(at.chapterNumber) === String(chItem.chapterNumber))
            );

            const topVaultCounts = existingTop?.vaultCounts ?? (isObj ? t.vaultCounts : undefined);
            const topObjCount = topVaultCounts 
              ? ((topVaultCounts.exam?.objective ?? 0) + (topVaultCounts.practice?.objective ?? 0))
              : (existingTop?.objectiveCount ?? (isObj ? (t.objectiveCount || 0) : 0));
            const topSubjCount = topVaultCounts 
              ? ((topVaultCounts.exam?.subjective ?? 0) + (topVaultCounts.practice?.subjective ?? 0))
              : (existingTop?.subjectiveCount ?? (isObj ? (t.subjectiveCount || 0) : 0));

            instantTopicsList.push({
              subject: chItem.subject,
              subjectCode: chItem.chapter?.subjectCode || getCanonicalSubjectCode(selectedBoard, selectedClass, chItem.subject),
              chapterName: chItem.chapterName,
              chapterNumber: chItem.chapterNumber,
              topic: label,
              topicName: name || label,
              topicNumber: num,
              topicCode: topCode,
              objectiveCount: topObjCount,
              subjectiveCount: topSubjCount,
              vaultCounts: topVaultCounts,
              testsCount: existingTop?.testsCount ?? (isObj ? (t.testsCount || 0) : 0),
              hasSubtopics: isObj && Array.isArray(t.subtopics) && t.subtopics.length > 0
            });
            if (isObj && t.subtopics && t.subtopics.length > 0) walk(t.subtopics, num, topCode);
          });
        };
        walk(rawTopics);
      });

      setAvailableChapters(instantChaptersList);
      setAvailableTopics(instantTopicsList);
    }

    if (!firebaseUser) return;
    
    try {
      const idToken = await firebaseUser.getIdToken();
      const allChaptersList: any[] = [];
      const activeVault = (currentTemplate?.examCategory === 'foundation' || currentTemplate?.examCategory === 'mock') ? 'combined' : 'exam';
      
      await Promise.all(
        Array.from(subs).map(async (subject) => {
          const entry = resolveSyllabusEntry(subject);
          const refreshParam = forceRefresh ? '&refresh=true' : '';
          const queryUrl = entry && entry.docId
            ? `/api/admin/exams/generate?docId=${entry.docId}&vault=${activeVault}${refreshParam}`
            : `/api/admin/exams/generate?board=${encodeURIComponent(selectedBoard)}&classNum=${encodeURIComponent(selectedClass)}&subject=${encodeURIComponent(subject)}&vault=${activeVault}${refreshParam}`;
          const res = await fetch(queryUrl, {
            headers: { 'Authorization': `Bearer ${idToken}` }
          });
            if (res.ok) {
              const syllabusDoc = await res.json();
              const list = syllabusDoc.chapters || [];
              list.forEach((ch: any, idx: number) => {
                const chObjCount = ch.vaultCounts 
                  ? ((ch.vaultCounts.exam?.objective ?? 0) + (ch.vaultCounts.practice?.objective ?? 0))
                  : (ch.objectiveCount || 0);
                const chSubjCount = ch.vaultCounts 
                  ? ((ch.vaultCounts.exam?.subjective ?? 0) + (ch.vaultCounts.practice?.subjective ?? 0))
                  : (ch.subjectiveCount || 0);
                allChaptersList.push({
                  subject,
                  chapter: ch,
                  chapterName: ch.name || `Chapter ${ch.number || idx + 1}`,
                  chapterNumber: String(ch.number || idx + 1),
                  objectiveCount: chObjCount,
                  subjectiveCount: chSubjCount,
                  vaultCounts: ch.vaultCounts,
                  testsCount: ch.testsCount || 0,
                  conductedTopicsCount: ch.conductedTopicsCount || 0,
                  totalTopicsCount: ch.totalTopicsCount || (Array.isArray(ch.topics) ? ch.topics.length : 0),
                  examStatus: ch.examStatus || ((ch.conductedTopicsCount || 0) > 0 ? ((ch.conductedTopicsCount || 0) >= (ch.totalTopicsCount || (Array.isArray(ch.topics) ? ch.topics.length : 0)) ? 'all_conducted' : 'partial_conducted') : 'unconducted')
                });
              });
            }
        })
      );

      if (allChaptersList.length > 0) {
        // Compile flat list of all topics with enriched live counts
        const allTopicsList: any[] = [];
        allChaptersList.forEach((chItem) => {
          const rawTopics = chItem.chapter.topics || [];
          const walk = (tList: any[], parentNum?: string, parentCode?: string) => {
            tList.forEach((t, sIdx) => {
              const isObj = t && typeof t === 'object';
              const subNum = !isObj && parentNum ? `${parentNum}.${sIdx + 1}` : '';
              const rawNum = isObj ? (t.number || t.topicNumber || '') : subNum;
              const name = isObj ? (t.name || t.title || '') : String(t);
              const label = rawNum ? `${rawNum} ${name}` : name;
              const num = rawNum || label;
              const chSubjCode = chItem.chapter?.subjectCode || getCanonicalSubjectCode(selectedBoard, selectedClass, chItem.subject);
              const fallbackTopCode = getCanonicalTopicCode(selectedBoard, selectedClass, chSubjCode, chItem.chapterNumber, num);
              const topCode = isObj ? (t.topicCode || t.subtopicCode || fallbackTopCode) : (parentCode ? `${parentCode}.${sIdx + 1}` : fallbackTopCode);
              const topVaultCounts = isObj ? t.vaultCounts : undefined;
              const topObjCount = topVaultCounts 
                ? ((topVaultCounts.exam?.objective ?? 0) + (topVaultCounts.practice?.objective ?? 0))
                : (isObj ? (t.objectiveCount || 0) : 0);
              const topSubjCount = topVaultCounts 
                ? ((topVaultCounts.exam?.subjective ?? 0) + (topVaultCounts.practice?.subjective ?? 0))
                : (isObj ? (t.subjectiveCount || 0) : 0);
              allTopicsList.push({
                subject: chItem.subject,
                subjectCode: chItem.chapter?.subjectCode || getCanonicalSubjectCode(selectedBoard, selectedClass, chItem.subject),
                chapterName: chItem.chapterName,
                chapterNumber: chItem.chapterNumber,
                topic: label,
                topicName: name || label,
                topicNumber: num,
                topicCode: topCode,
                objectiveCount: topObjCount,
                subjectiveCount: topSubjCount,
                vaultCounts: topVaultCounts,
                testsCount: isObj ? (t.testsCount || 0) : 0,
                hasSubtopics: isObj && Array.isArray(t.subtopics) && t.subtopics.length > 0
              });
              if (isObj && t.subtopics && t.subtopics.length > 0) walk(t.subtopics, num, topCode);
            });
          };
          walk(rawTopics);
        });

        setAvailableChapters(allChaptersList);
        setAvailableTopics(allTopicsList);
        CLIENT_CHAPTERS_CACHE.set(clientCacheKey, { chapters: allChaptersList, topics: allTopicsList, timestamp: Date.now() });

        // Reconcile and deduplicate selectedTopics against live allTopicsList
        setSelectedTopics(prev => {
          const reconciled: any[] = [];
          prev.forEach(p => {
            const match = allTopicsList.find(t => isSameTopic(t, p));
            const itemToKeep = match || p;
            if (!reconciled.some(r => isSameTopic(r, itemToKeep))) {
              reconciled.push(itemToKeep);
            }
          });
          return reconciled;
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const [isRefreshingCounts, setIsRefreshingCounts] = useState(false);

  const handleRefreshSyllabusCounts = async () => {
    if (selectedSubjects.size === 0) return;
    CLIENT_CHAPTERS_CACHE.clear();
    setIsRefreshingCounts(true);
    try {
      await triggerLoadChapters(selectedSubjects, true);
    } finally {
      setIsRefreshingCounts(false);
    }
  };



  const handleOpenCreateQBForTopic = (topic: any) => {
    const board = boardCodes[selectedBoard] || selectedBoard;
    const classNum = selectedClass;
    const subject = topic.subject || Array.from(selectedSubjects)[0] || '';
    const chapter = String(topic.chapterNumber || '').replace(/^Ch\.?\s*/i, '');
    const topicNum = String(topic.topicNumber || '').trim();
    const qType = questionType || 'objective';

    const params = new URLSearchParams();
    if (board) params.set('board', board);
    if (classNum) params.set('classNum', classNum);
    if (subject) params.set('subject', subject);
    if (chapter) params.set('chapter', chapter);
    if (topicNum) params.set('topic', topicNum);
    if (qType) params.set('questionType', qType);

    const targetVault = currentTemplate?.examCategory === 'foundation' ? 'foundation' : 'exam';
    params.set('vault', targetVault);



    const url = `/admin/create-qb?${params.toString()}`;
    window.open(url, '_blank');
  };

  const handleOpenCreateQBForChapter = (chapter: any) => {
    const board = boardCodes[selectedBoard] || selectedBoard;
    const classNum = selectedClass;
    const subject = chapter.subject || Array.from(selectedSubjects)[0] || '';
    const chapterNum = String(chapter.chapterNumber || '').replace(/^Ch\.?\s*/i, '');
    const qType = questionType || 'objective';

    const params = new URLSearchParams();
    if (board) params.set('board', board);
    if (classNum) params.set('classNum', classNum);
    if (subject) params.set('subject', subject);
    if (chapterNum) params.set('chapter', chapterNum);
    if (qType) params.set('questionType', qType);

    const targetVault = currentTemplate?.examCategory === 'foundation' ? 'foundation' : 'exam';
    params.set('vault', targetVault);



    const url = `/admin/create-qb?${params.toString()}`;
    window.open(url, '_blank');
  };

  const handleOpenCreateQBForSelectedTopics = () => {
    const zeroTopics = selectedTopics.filter(t => (questionType === 'objective' ? (t.objectiveCount ?? 0) : (t.subjectiveCount ?? 0)) === 0);
    const targetTopics = zeroTopics.length > 0 ? zeroTopics : selectedTopics;
    if (targetTopics.length === 0) return;

    const firstTopic = targetTopics[0];
    const board = boardCodes[selectedBoard] || selectedBoard;
    const classNum = selectedClass;
    const subject = firstTopic.subject || Array.from(selectedSubjects)[0] || '';
    const chapter = String(firstTopic.chapterNumber || '').replace(/^Ch\.?\s*/i, '');
    const topicNums = targetTopics.map(t => String(t.topicNumber || '').trim()).filter(Boolean).join(',');
    const qType = questionType || 'objective';

    const params = new URLSearchParams();
    if (board) params.set('board', board);
    if (classNum) params.set('classNum', classNum);
    if (subject) params.set('subject', subject);
    if (chapter) params.set('chapter', chapter);
    if (topicNums) params.set('topic', topicNums);
    if (qType) params.set('questionType', qType);
    const targetVault = currentTemplate?.examCategory === 'foundation' ? 'foundation' : 'exam';
    params.set('vault', targetVault);

    const url = `/admin/create-qb?${params.toString()}`;
    window.open(url, '_blank');
  };

  // Helper: check if a question matches a selected topic or subtopic
  const isQuestionMatchingTopic = (q: Question, t: any): boolean => {
    if (!q || !t) return false;

    // Strict Chapter Guardrail: Question and Topic MUST belong to the same chapter!
    const qChNum = String(q.chapterNumber || q.chapter || '').replace(/^Ch\.?\s*/i, '').trim();
    const tChNum = String(t.chapterNumber || t.chapter || '').replace(/^Ch\.?\s*/i, '').trim();
    if (qChNum && tChNum && qChNum !== tChNum) {
      return false;
    }
    const qCodeParts = String(q.questionCode || '').split('-');
    const qCodeCh = qCodeParts.length >= 4 ? qCodeParts[3].trim() : '';
    if (qCodeCh && tChNum && qCodeCh !== tChNum) {
      return false;
    }

    // Strict Subject Guardrail: Question and Topic MUST belong to the same subject!
    const qBoard = getCanonicalBoardCode(q.boardCode || q.board || selectedBoard);
    const qCls = getCanonicalClass(q.class || selectedClass);
    const qSubjCode = getCanonicalSubjectCode(qBoard, qCls, q.subjectCode || (q.questionCode ? q.questionCode.split('-')[2] : '') || q.subject);
    const tSubjCode = getCanonicalSubjectCode(selectedBoard, selectedClass, t.subjectCode || (t.topicCode ? t.topicCode.split('-')[2] : '') || t.subject);
    if (qSubjCode && tSubjCode && qSubjCode !== tSubjCode) {
      return false;
    }

    const qTopNum = String(q.topicNumber || '').trim();
    const qTopCode = String(q.topicCode || '').trim();
    const qTopicName = String(q.topic || q.topicName || '').trim().toLowerCase();
    const qSubtopicName = String(q.subtopic || q.subtopicName || '').trim().toLowerCase();
    const qConceptTag = String(q.conceptTag || '').trim().toLowerCase();
    const qCode = String(q.questionCode || q.id || '').trim();

    const tTopNum = String(t.topicNumber || '').trim();
    const tTopCode = String(t.topicCode || '').trim();
    const tTopicName = String(t.topicName || t.topic || '').trim().toLowerCase();
    const tTopicTitle = String(t.name || t.title || '').trim().toLowerCase();

    const normalizeCode = (c: string) => String(c || '').trim().replace('-MATH-', '-MTH-');
    const normQTopCode = normalizeCode(qTopCode);
    const normTTopCode = normalizeCode(tTopCode);
    const normQCode = normalizeCode(qCode);

    // Exact topic code match or hierarchical prefix match
    if (tTopCode && (normQTopCode === normTTopCode || normQTopCode.endsWith(`-${normTTopCode}`) || normQTopCode.startsWith(`${normTTopCode}.`) || normTTopCode.startsWith(`${normQTopCode}.`) || normQCode.includes(`-${normTTopCode}-`))) return true;

    // Exact topic number match or parent/child hierarchy (e.g. 4.3 matches 4.3.1, or 4.3.1 matches 4.3)
    if (tTopNum && (qTopNum === tTopNum || qTopNum.startsWith(`${tTopNum}.`) || tTopNum.startsWith(`${qTopNum}.`))) return true;

    // Question code contains -topicNumber-
    if (tTopNum && (normQCode.includes(`-${tTopNum}-`) || normQCode.includes(`-${tTopNum}.`))) return true;

    // Name / Title match within the same chapter
    const targetNames = [tTopicName, tTopicTitle].filter(Boolean);
    const questionNames = [qTopicName, qSubtopicName, qConceptTag].filter(Boolean);

    for (const tName of targetNames) {
      const tClean = cleanStringForMatch(tName);
      for (const qName of questionNames) {
        if (qName === tName) return true;
        if (tClean && cleanStringForMatch(qName) === tClean) return true;
      }
    }

    return false;
  };

  // Handle template selection change
  const handleTemplateChange = (id: string) => {
    setSelectedTemplateId(id);
    const pool = questionType === 'subjective' ? CANONICAL_SUBJECTIVE_PRESETS : CANONICAL_EXAM_PRESETS;
    const tmpl = pool.find(t => t.id === id) || null;
    if (id === 'custom_blueprint') {
      setCurrentTemplate({
        id: 'custom_blueprint',
        name: 'Custom Blueprint (Configure Qs, Types & Time)',
        totalQuestions: customTotalQs,
        duration: customDurationMode === 'manual' ? customDuration : customTotalQs,
        positiveMarks: customPositiveMarks,
        negativeMarks: customNegativeMarks,
        difficulty: customDifficulty,
        typeCounts: customPoolMode === 'custom_types' ? customTypeCounts : undefined
      });
    } else if (id === 'custom_subjective') {
      setCurrentTemplate({
        id: 'custom_subjective',
        name: 'Custom Subjective Blueprint (Configure Qs & Time)',
        totalQuestions: customSubjTotalQs,
        duration: customSubjDurationMode === 'manual' ? customSubjDuration : customSubjTotalQs * 5,
        positiveMarks: customSubjPositiveMarks,
        negativeMarks: 0,
        typeCounts: customSubjPoolMode === 'custom_types' ? customSubjTypeCounts : undefined
      });
    } else {
      setCurrentTemplate(tmpl);
        }
        setAvailableChapters(prev => prev.map(ch => {
          if (!ch.vaultCounts) return ch;
          const totObj = (ch.vaultCounts.exam?.objective ?? 0) + (ch.vaultCounts.practice?.objective ?? 0);
          const totSubj = (ch.vaultCounts.exam?.subjective ?? 0) + (ch.vaultCounts.practice?.subjective ?? 0);
          return {
            ...ch,
            objectiveCount: totObj,
            subjectiveCount: totSubj
          };
        }));
        setAvailableTopics(prev => prev.map(top => {
          if (!top.vaultCounts) return top;
          const totObj = (top.vaultCounts.exam?.objective ?? 0) + (top.vaultCounts.practice?.objective ?? 0);
          const totSubj = (top.vaultCounts.exam?.subjective ?? 0) + (top.vaultCounts.practice?.subjective ?? 0);
          return {
            ...top,
            objectiveCount: totObj,
            subjectiveCount: totSubj
          };
        }));
  };

  const getNormalizedTypeCounts = (tmpl: Template | null, qType: 'objective' | 'subjective') => {
    if (!tmpl) return null;
    if (tmpl.id === 'custom_blueprint') {
      if (customPoolMode !== 'custom_types') return null;
      return customTypeCounts;
    }
    if (tmpl.id === 'custom_subjective') {
      if (customSubjPoolMode !== 'custom_types') return null;
      return customSubjTypeCounts;
    }
    if (tmpl.typeCounts && Object.keys(tmpl.typeCounts).length > 0) {
      return tmpl.typeCounts;
    }
    if (qType === 'subjective') {
      if (tmpl.subjectiveDistribution && Object.keys(tmpl.subjectiveDistribution).length > 0) {
        return tmpl.subjectiveDistribution;
      }
      return { subjective_short: Math.max(1, Math.floor((tmpl.totalQuestions || 3) * 0.7)), subjective_long: Math.max(1, Math.ceil((tmpl.totalQuestions || 3) * 0.3)) };
    }
    if (tmpl.objectiveDistribution && Object.keys(tmpl.objectiveDistribution).length > 0) {
      const counts: Record<string, number> = {};
      Object.entries(tmpl.objectiveDistribution).forEach(([k, v]) => {
        const num = Number(v) || 0;
        if (num <= 0) return;
        if (k === 'single_choice' || k === 'single_mcq') counts['single_mcq'] = num;
        else if (k === 'multiple_choice' || k === 'multiple_mcq') counts['multiple_mcq'] = num;
        else if (k === 'assertion_reason') counts['assertion_reason'] = num;
        else if (k === 'numerical' || k === 'numerical_obj') counts['numerical'] = num;
        else if (k === 'true_false') counts['true_false'] = num;
        else counts[k] = num;
      });
      if (Object.keys(counts).length > 0) return counts;
    }
    return { single_mcq: tmpl.totalQuestions || 30 };
  };

  // (boards, filteredTopics, getTopicKey sourced from useSyllabusSelector SSOT)

  // Fetch Pool Candidate Questions
  const handleFetchPool = async () => {
    if (!currentTemplate) {
      alert('Select a template first.');
      return;
    }
    if (!selectedBoard || !selectedClass) {
      alert('Select board and class configurations.');
      return;
    }
    if (selectedTopics.length === 0) {
      alert('Please select at least one topic checkbox.');
      return;
    }
    if (topicWeightMode === 'custom') {
      const sum = selectedTopics.reduce((acc, t) => {
        const raw = topicWeights[getTopicKey(t)];
        const val = typeof raw === 'number' ? raw : (parseInt(String(raw), 10) || 0);
        return acc + (raw !== undefined && raw !== '' ? val : Math.floor(100 / selectedTopics.length));
      }, 0);
      if (sum !== 100) {
        alert('⚠️ Total custom topic weightage must sum up to exactly 100% before fetching questions.');
        return;
      }
    }
    if (!firebaseUser) return;

    setFetchingPool(true);
    try {
      const allSubjects = Array.from(selectedSubjects).join(',');
      const allSubjectCodes = Array.from(new Set(
        Array.from(selectedSubjects).map(s => getCanonicalSubjectCode(selectedBoard, selectedClass, s)).filter(Boolean)
      )).join(',');
      const selectedChapterNumbers = Array.from(new Set(selectedTopics.map(t => String(t.chapterNumber || '').replace(/^Ch\.?\s*/i, '')).filter(Boolean))).join(',');
      const selectedTopicCodes = Array.from(new Set(
        selectedTopics.map(t => t.topicCode).filter(Boolean)
      )).join(',');
      const topicNumbers = Array.from(new Set(
        selectedTopics.flatMap(t => [t.topicCode, t.topicNumber].filter(Boolean))
      )).join(',');
      const examCategory = currentTemplate?.examCategory || 'standard';

      const idToken = await firebaseUser.getIdToken();
      const res = await fetch(`/api/admin/exams/generate?action=fetchPool&board=${selectedBoard}&classNum=${selectedClass}&subject=${encodeURIComponent(allSubjects)}&subjectCode=${encodeURIComponent(allSubjectCodes)}&chapterNumbers=${encodeURIComponent(selectedChapterNumbers)}&topicNumbers=${encodeURIComponent(topicNumbers)}&topicCodes=${encodeURIComponent(selectedTopicCodes)}&questionType=${questionType}&examCategory=${examCategory}`, {
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to load candidate questions from bank.');
      }
      const data = await res.json();
      const pool: Question[] = data.questions || data.pool || [];
      const candidatePool: Question[] = (selectedTemplateId === 'custom_blueprint' && customPoolMode === 'filter')
        ? pool.filter(q => customAllowedTypes.has(toCanonicalQuestionType(q.type)))
        : pool;
      setAvailablePool(candidatePool);

      const isCustom = selectedTemplateId === 'custom_blueprint' || selectedTemplateId === 'custom_subjective';
      const effectiveTotalQs = isCustom 
        ? (questionType === 'subjective' ? customSubjTotalQs : customTotalQs)
        : (currentTemplate.totalQuestions || 10);
      const effectiveDifficulty = isCustom && questionType === 'objective'
        ? customDifficulty
        : (currentTemplate.difficulty || { easy: 30, medium: 50, hard: 20 });

      const normalizedTypeCounts = getNormalizedTypeCounts(currentTemplate, questionType);

      const selected: Question[] = [];
      const usedCodes = new Set<string>();
      const shortfallReqs: any[] = [];

      // Pick up to `limit` questions one-by-one, enforcing mutual distinctness inside `selected`
      // so duplicates within `prioritized` itself can never be batched together.
      const pickDistinctIntoSelected = (prioritized: Question[], limit: number): Question[] => {
        const picked: Question[] = [];
        for (const q of prioritized) {
          if (picked.length >= limit) break;
          const code = q.questionCode || q.id || '';
          if (code && usedCodes.has(code)) continue;
          if (selected.some(sel => areQuestionsTooSimilar(q, sel))) continue;
          if (code) usedCodes.add(code);
          selected.push(q);
          picked.push(q);
        }
        return picked;
      };

      // Calculate total topic question targets based on topic weightages
      const topicQuestionTargets = distributeCountsByWeight(effectiveTotalQs, selectedTopics, topicWeights, topicWeightMode, getTopicKey);

      // Board Practice (Q1) Mode: pull up to the configured question count from selected chapter(s) (exam vault only)
      if (examCategory === 'board_practice') {
        pickDistinctIntoSelected(candidatePool, Math.max(1, boardTotalQs));
      } else if (!normalizedTypeCounts) {
        // Flexible Pool Mode: Fill up each topic's target quota from available questions in that topic
        selectedTopics.forEach(t => {
          const tKey = getTopicKey(t);
          const targetForTopic = topicQuestionTargets[tKey] || 0;
          if (targetForTopic <= 0) return;

          const easyTarget = Math.round((effectiveDifficulty.easy / 100) * targetForTopic);
          const medTarget = Math.round((effectiveDifficulty.medium / 100) * targetForTopic);
          const hardTarget = targetForTopic - easyTarget - medTarget;

          const diffReqs = [
            { diff: 'easy', count: easyTarget },
            { diff: 'medium', count: medTarget },
            { diff: 'hard', count: hardTarget }
          ].filter(r => r.count > 0);

          let pickedForTopic = 0;

          // 1. Pick preferred difficulty distributions (Prioritizing Competency & Word Problems)
          diffReqs.forEach(req => {
            const candidates = candidatePool.filter(q =>
              q.difficulty === req.diff &&
              isQuestionMatchingTopic(q, t) &&
              !usedCodes.has(q.questionCode || q.id || '') &&
              !selected.some(sel => areQuestionsTooSimilar(q, sel))
            );
            const prioritized = sortQuestionsByCompetencyDepth(candidates, selected, 2);
            const picked = pickDistinctIntoSelected(prioritized, req.count);
            pickedForTopic += picked.length;
          });

          // 2. If topic target not fully reached, pick any remaining valid questions for this topic
          if (pickedForTopic < targetForTopic) {
            const remaining = candidatePool.filter(q =>
              isQuestionMatchingTopic(q, t) &&
              !usedCodes.has(q.questionCode || q.id || '') &&
              !selected.some(sel => areQuestionsTooSimilar(q, sel))
            );
            const prioritizedRemaining = sortQuestionsByCompetencyDepth(remaining, selected, 2);
            const picked = pickDistinctIntoSelected(prioritizedRemaining, targetForTopic - pickedForTopic);
            pickedForTopic += picked.length;
          }

          // 3. If still short of topic target, record shortfall
          if (pickedForTopic < targetForTopic) {
            const shortfallCount = targetForTopic - pickedForTopic;
            const matchIdx = selectedTopics.findIndex(tp => getTopicKey(tp) === tKey);
            shortfallReqs.push({
              type: questionType === 'subjective' ? 'SSA' : (selectedTemplateId === 'custom_blueprint' && customPoolMode === 'filter' ? Array.from(customAllowedTypes)[0] || 'OSC' : 'OSC'),
              difficulty: 'medium',
              count: shortfallCount,
              contextId: 'CTX-' + String(matchIdx + 1).padStart(3, '0'),
              topicName: t.topic || t.topicName || t.topicNumber
            });
          }
        });

        // Global Exam Guarantee for Flexible Pool Mode (strictly distinct, never bypasses areQuestionsTooSimilar)
        if (selected.length < effectiveTotalQs) {
          const remainingPool = candidatePool.filter(q =>
            selectedTopics.some(t => isQuestionMatchingTopic(q, t)) &&
            !usedCodes.has(q.questionCode || q.id || '') &&
            !selected.some(sel => areQuestionsTooSimilar(q, sel))
          );
          const prioritizedRemaining = sortQuestionsByCompetencyDepth(remainingPool, selected, 2);
          pickDistinctIntoSelected(prioritizedRemaining, effectiveTotalQs - selected.length);
        }
        if (selected.length >= effectiveTotalQs) {
          shortfallReqs.length = 0;
        }
      } else {
        // Structured Blueprint / Preset Mode
        const needed: any[] = [];
        Object.entries(normalizedTypeCounts).forEach(([type, count]) => {
          if (!count) return;
          const easyC = Math.round((effectiveDifficulty.easy / 100) * count);
          const medC = Math.round((effectiveDifficulty.medium / 100) * count);
          const hardC = count - easyC - medC;
          if (easyC > 0) needed.push({ type, difficulty: 'easy', count: easyC });
          if (medC > 0) needed.push({ type, difficulty: 'medium', count: medC });
          if (hardC > 0) needed.push({ type, difficulty: 'hard', count: hardC });
        });

        // Track how many questions each topic has received
        const topicPickedCounts: Record<string, number> = {};
        selectedTopics.forEach(t => { topicPickedCounts[getTopicKey(t)] = 0; });

        needed.forEach(req => {
          const topicCounts = distributeCountsByWeight(req.count, selectedTopics, topicWeights, topicWeightMode, getTopicKey);

          selectedTopics.forEach(t => {
            const tKey = getTopicKey(t);
            const targetForTopicAndType = topicCounts[tKey] || topicCounts[t.topicNumber] || topicCounts[t.topicCode] || 0;
            if (targetForTopicAndType <= 0) return;

            // 1. Exact match (type + difficulty + topic)
            const candidates = candidatePool.filter(q =>
              toCanonicalQuestionType(q.type) === toCanonicalQuestionType(req.type) &&
              q.difficulty === req.difficulty &&
              isQuestionMatchingTopic(q, t) &&
              !usedCodes.has(q.questionCode || q.id || '') &&
              !selected.some(sel => areQuestionsTooSimilar(q, sel))
            );

            const prioritized = sortQuestionsByCompetencyDepth(candidates, selected, 2);
            const picked = pickDistinctIntoSelected(prioritized, targetForTopicAndType);
            topicPickedCounts[tKey] = (topicPickedCounts[tKey] || 0) + picked.length;

            let stillNeeded = targetForTopicAndType - picked.length;
            
            // 2. Relax difficulty for same type in topic
            if (stillNeeded > 0) {
              const relaxed = candidatePool.filter(q =>
                toCanonicalQuestionType(q.type) === toCanonicalQuestionType(req.type) &&
                isQuestionMatchingTopic(q, t) &&
                !usedCodes.has(q.questionCode || q.id || '') &&
                !selected.some(sel => areQuestionsTooSimilar(q, sel))
              );
              const prioritizedRelaxed = sortQuestionsByCompetencyDepth(relaxed, selected, 2);
              const pickedRelaxed = pickDistinctIntoSelected(prioritizedRelaxed, stillNeeded);
              topicPickedCounts[tKey] = (topicPickedCounts[tKey] || 0) + pickedRelaxed.length;
              stillNeeded -= pickedRelaxed.length;
            }

            // 3. Graceful Backfill: If the bank doesn't have enough questions of this exact type in this topic, backfill from other valid question types in this topic so the exam is filled
            if (stillNeeded > 0) {
              const otherTypes = candidatePool.filter(q =>
                isQuestionMatchingTopic(q, t) &&
                !usedCodes.has(q.questionCode || q.id || '') &&
                !selected.some(sel => areQuestionsTooSimilar(q, sel))
              );
              const prioritizedOther = sortQuestionsByCompetencyDepth(otherTypes, selected, 2);
              const pickedOther = pickDistinctIntoSelected(prioritizedOther, stillNeeded);
              topicPickedCounts[tKey] = (topicPickedCounts[tKey] || 0) + pickedOther.length;
              stillNeeded -= pickedOther.length;
            }

            // 4. True shortfall if the topic itself has run out of candidate questions
            if (stillNeeded > 0) {
              const matchIdx = selectedTopics.findIndex(tp => getTopicKey(tp) === tKey);
              shortfallReqs.push({
                type: req.type,
                difficulty: req.difficulty,
                count: stillNeeded,
                contextId: 'CTX-' + String(matchIdx + 1).padStart(3, '0'),
                topicName: t.topic || t.topicName || t.topicNumber
              });
            }
          });
        });

        // 5. Global Topic Guarantee: If any topic is below its proportional target from topicQuestionTargets, fill it
        selectedTopics.forEach(t => {
          const tKey = getTopicKey(t);
          const targetForTopic = topicQuestionTargets[tKey] || 0;
          const currentPicked = topicPickedCounts[tKey] || 0;
          if (currentPicked < targetForTopic && selected.length < effectiveTotalQs) {
            const neededForTopic = Math.min(targetForTopic - currentPicked, effectiveTotalQs - selected.length);
            const remaining = candidatePool.filter(q =>
              isQuestionMatchingTopic(q, t) &&
              !usedCodes.has(q.questionCode || q.id || '') &&
              !selected.some(sel => areQuestionsTooSimilar(q, sel))
            );
            const prioritizedRemaining = sortQuestionsByCompetencyDepth(remaining, selected, 2);
            const picked = pickDistinctIntoSelected(prioritizedRemaining, neededForTopic);
            topicPickedCounts[tKey] = (topicPickedCounts[tKey] || 0) + picked.length;
          }
        });

        // 6. Global Exam Guarantee: If total selected questions < effectiveTotalQs, fill remaining slots from ANY matching distinct candidate questions in the pool
        if (selected.length < effectiveTotalQs) {
          const remainingPool = candidatePool.filter(q =>
            selectedTopics.some(t => isQuestionMatchingTopic(q, t)) &&
            !usedCodes.has(q.questionCode || q.id || '') &&
            !selected.some(sel => areQuestionsTooSimilar(q, sel))
          );
          const prioritizedRemaining = sortQuestionsByCompetencyDepth(remainingPool, selected, 2);
          pickDistinctIntoSelected(prioritizedRemaining, effectiveTotalQs - selected.length);
        }
      }

      // If all required questions are selected, clear shortfalls
      if (selected.length >= effectiveTotalQs) {
        shortfallReqs.length = 0;
      }

      const finalSelected = balanceExamQuestionOptions(selected.slice(0, effectiveTotalQs));
      setGeneratedQuestions(finalSelected);
      setShortfalls(shortfallReqs);

      if (candidatePool.length === 0) {
        alert('⚠️ No candidate questions found in the Question Bank matching the selected topics. You can generate them with AI below.');
      }

    } catch (err: any) {
      alert(err.message || 'Error pulling matching questions.');
    } finally {
      setFetchingPool(false);
    }
  };

  // In-Place Shortfall AI Generation
  const handleOpenShortfallModal = () => {
    if (shortfalls.length === 0 || selectedTopics.length === 0) return;

    const primaryTopic = selectedTopics[0];
    const subjectCode = primaryTopic.subject;
    const isMath = /math|algebra|geometry|ganit/i.test(subjectCode);
    const examCategory = currentTemplate?.examCategory === 'foundation' ? 'foundation' : 'standard';

    let totalMissing = 0;
    shortfalls.forEach(s => { totalMissing += Number(s.count) || 0; });

    let shortfallDetailsBlock = '';
    shortfalls.forEach((s, idx) => {
      shortfallDetailsBlock += `\n${idx + 1}. [${s.contextId || 'CTX-001'}] ${s.topicName}: EXACTLY ${s.count} questions of type "${s.type}" with difficulty "${s.difficulty}"`;
    });

    const ctxBlock = selectedTopics.map((t, idx) => {
      const cid = 'CTX-' + String(idx + 1).padStart(3, '0');
      return `contextId: ${cid}\nSubject: ${t.subject || ''}\nChapter: ${t.chapterName || ''}\nChapter Number: ${t.chapterNumber || ''}\nTopic: ${t.topic || ''}\nTopic Number: ${t.topicNumber || ''}`;
    }).join('\n\n');

    const promptText = `========================================
ROLE & EXACT SHORTFALL FULFILLMENT GOAL
========================================
Act as an expert curriculum architect and senior exam paper setter for ${selectedBoard} Class ${selectedClass}.

An assessment blueprint requires EXACTLY ${totalMissing} missing questions that are currently not in the Question Bank.
Generate EXACTLY the required question counts matching each topic context and specification listed below:
${shortfallDetailsBlock}

========================================
TOPIC CONTEXT LIST:
========================================
${ctxBlock}

========================================
CRITICAL PEDAGOGICAL & CONTENT RULES:
========================================
1. STRICT BOARD & CLASS LEVEL: Strictly align difficulty, calculations, and vocabulary with ${selectedBoard} Class ${selectedClass} curriculum.
2. ZERO PLACEHOLDERS, ZERO DUPLICATE OPTIONS & ZERO SYNTHETIC LOOPS: Every question and option must be authentic, context-rich, and non-repetitive. In every multiple-choice question, all 4 options MUST be strictly unique, mutually distinct, and non-overlapping.
3. MATH / CHEMICAL EXPRESSIONS: Format with LaTeX double-escaped backslashes \\\\( ... \\\\) and \\\\ce{...}.
4. Tag each question object with "examCategory": "${examCategory}".
5. Ensure "contextId" matches the topic context (e.g. "CTX-001", "CTX-002").
${isMath ? '6. MATHEMATICS: 80% textbook verbatim exercises / practice sets, 20% pattern variants. Specify "textbookPracticeSet" key.' : '6. ZERO INVENTED NUMERICALS / ZERO FAKE STOICHIOMETRY: For non-mathematical or qualitative topics (biology, general science concepts), strictly DO NOT generate fake arithmetic or advanced stoichiometry (e.g. molar mass calculations of organic sugars like lactose/lactic acid, college mole conversions). Focus on authentic textbook-level concepts, mechanisms, and reasoning.'}
7. ZERO OUT-OF-GRADE HALLUCINATIONS: Absolutely forbid college or higher secondary (Class 11/12/NEET/JEE) level stoichiometry or formulas for Class ${selectedClass}. Keep all questions strictly within the prescribed ${selectedBoard} Class ${selectedClass} textbook standard.
8. STRICT ZERO DUPLICATE OPTIONS: Under no circumstances should any question contain duplicate, identical, or near-identical options differing by only 1-2 words or minor phrasing. All options must be mutually exclusive choices.
9. ZERO WEB CITATIONS: Strictly DO NOT include citation tags or web footnotes (e.g. [cite: 1], [cite: ...]) in "text", "options", or "solution". All content must be clean textbook text.

========================================
OUTPUT SCHEMA SPECIFICATION:
========================================
Return ONLY a valid raw JSON array containing exactly ${totalMissing} question objects:

[
  {
    "contextId": "CTX-001",
    "type": "OSC", // Canonical 3-letter codes: OSC (Single MCQ), OMC (Multiple MCQ), OTF (True/False), OAR (Assertion/Reason), ONE (Numerical MCQ), SDF (Define), SSA (Short Answer), SLA (Long Answer), etc.
    "text": "Question statement...",
    "options": ["Option A", "Option B", "Option C", "Option D"], // (omit for numerical, assertion_reason, and subjective)
    "correctAnswer": "Option B", // (exact string from options; for assertion_reason exactly "A", "B", "C", or "D"; for numerical clean number)
    "solution": "Step-by-step reasoning...",
    "difficulty": "easy/medium/hard",
    "bloomLevel": "Understand/Apply/Analyze",
    "examCategory": "${examCategory}"
  }
]

Return ONLY valid JSON. No markdown wrappers or extra commentary.`;

    setShortfallAiPrompt(promptText);
    setShortfallAiPasteText('');
    setShortfallError('');
    setShowShortfallModal(true);
  };

  const handleParseAndSaveShortfall = async () => {
    const text = shortfallAiPasteText.trim();
    if (!text) {
      setShortfallError('Please paste the AI JSON response first.');
      return;
    }

    try {
      const parsed = robustParseAIJson(text);
      const arr = Array.isArray(parsed) ? parsed : (parsed.questions || [parsed]);
      if (!arr.length) throw new Error('No question array found in pasted JSON.');

      setShortfallSaving(true);
      setShortfallError('');

      const idToken = await firebaseUser!.getIdToken();

      const formattedQuestions = arr.map((q: any) => {
        const topicMatch = selectedTopics.find((t, idx) => {
          const cid = 'CTX-' + String(idx + 1).padStart(3, '0');
          return q.contextId === cid || String(q.topicNumber) === String(t.topicNumber) || q.topic === t.topic;
        }) || selectedTopics[0];

        let opts = q.options || [];
        let cAns = q.correctAnswer || '';
        const canType = toCanonicalQuestionType(q.type || q.qtype || 'OSC');

        return {
          qtype: canType,
          text: q.text || '',
          options: opts,
          correctAnswer: cAns,
          correctAnswers: q.correctAnswers || [],
          assertion: q.assertion || '',
          reason: q.reason || '',
          solution: q.solution || '',
          answerLines: q.answerLines || [],
          pyqInfo: q.pyqInfo || '',
          difficulty: q.difficulty || 'medium',
          bloomLevel: q.bloomLevel || 'Understand',
          board: selectedBoard,
          classNum: selectedClass,
          subjectName: topicMatch?.subject || Array.from(selectedSubjects)[0] || '',
          chapterNumber: topicMatch?.chapterNumber || '1',
          topicNumber: topicMatch?.topicNumber || '1.1',
          topic: topicMatch?.topic || '',
          topicName: topicMatch?.topic || '',
          keywords: q.keywords || [],
          textbookPracticeSet: q.textbookPracticeSet || '',
          marks: Number(q.marks) || (q.type?.startsWith('subjective_') ? 2 : 4)
        };
      });

      const res = await fetch('/api/admin/questions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          action: 'bulkSave',
          questions: formattedQuestions
        })
      });

      if (!res.ok) {
        throw new Error('Failed to save shortfall questions to database.');
      }

      setShowShortfallModal(false);
      alert(`✅ Successfully saved ${formattedQuestions.length} missing questions to Question Bank! Replenishing exam pool...`);
      
      // Auto-replenish pool
      await handleFetchPool();
    } catch (err: any) {
      setShortfallError(err.message || 'Parsing / saving failed.');
    } finally {
      setShortfallSaving(false);
    }
  };

  const handleRemoveQuestion = (idx: number) => {
    setGeneratedQuestions(prev => prev.filter((_, i) => i !== idx));
  };

  // Compile and save the complete exam
  const handleSaveExam = async () => {
    if (generatedQuestions.length === 0 || !firebaseUser || !currentTemplate) return;
    setSavingExam(true);

    try {
      const primarySubject = Array.from(selectedSubjects)[0] || 'General';
      const topicCodes = selectedTopics.map(t => t.topicCode || t.topicNumber);
      const isMixed = topicCodes.length > 1;

      const chapterNames = Array.from(new Set(selectedTopics.map(t => t.chapterName))).join(', ');
      const chapterNumbers = Array.from(new Set(selectedTopics.map(t => t.chapterNumber))).join(', ');
      const questionCodes = generatedQuestions.map(q => q.questionCode || q.id || '');

      const idToken = await firebaseUser.getIdToken();
      const isCustom = selectedTemplateId === 'custom_blueprint' || selectedTemplateId === 'custom_subjective';
      const effectiveDuration = currentEffectiveDuration;
      const effectivePositiveMarks = isCustom
        ? (questionType === 'subjective' ? customSubjPositiveMarks : customPositiveMarks)
        : (currentTemplate.positiveMarks || 4);
      const effectiveNegativeMarks = isCustom
        ? (questionType === 'subjective' ? 0 : customNegativeMarks)
        : (currentTemplate.negativeMarks ?? 0);

      const templateDetailsPayload = {
        ...currentTemplate,
        totalQuestions: generatedQuestions.length,
        duration: effectiveDuration,
        positiveMarks: effectivePositiveMarks,
        negativeMarks: effectiveNegativeMarks
      };

      const res = await fetch('/api/admin/exams/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          action: 'saveExam',
          name: '', // Auto-generate name in backend
          board: selectedBoard,
          classNum: selectedClass,
          subjectName: primarySubject,
          subjects: Array.from(selectedSubjects),
          subjectWeightage: {},
          weightageMode,
          chapter: chapterNames,
          chapterNumber: chapterNumbers,
          topicCodes,
          isMixed,
          totalMarks: generatedQuestions.reduce((s, q) => {
            const isObj = !q.type || CANONICAL_OBJECTIVE_TYPES.includes(toCanonicalQuestionType(q.type));
            const qMark = (isObj && effectivePositiveMarks > 0) ? effectivePositiveMarks : (q.marks || effectivePositiveMarks || 4);
            return s + qMark;
          }, 0),
          questionCodes,
          templateId: selectedTemplateId,
          templateDetails: templateDetailsPayload,
          duration: effectiveDuration,
          positiveMarks: effectivePositiveMarks,
          negativeMarks: effectiveNegativeMarks,
          examCategory: currentTemplate.examCategory || 'standard',
          isMasteryExempt: currentTemplate.examCategory === 'mock' || currentTemplate.examCategory === 'foundation',
          examType: currentTemplate.examCategory === 'foundation' ? 'entrance' : (questionType === 'subjective' ? 'subjective' : 'obj')
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to save exam.');
      }
      const data = await res.json();
      CLIENT_CHAPTERS_CACHE.clear();
      router.push(`/admin/exams?assign=${data.examId}`);
    } catch (err: any) {
      alert(err.message || 'Error occurred compiling exam.');
    } finally {
      setSavingExam(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
        <div className="loading" style={{ display: 'block' }}>
          <div className="spinner"></div> Initializing exam compiler...
        </div>
      </div>
    );
  }

  const templateRequiredTypes = currentTemplate?.typeCounts ? Object.keys(currentTemplate.typeCounts) : [];
  const matchingPoolCount = templateRequiredTypes.length > 0
    ? availablePool.filter(q => templateRequiredTypes.some(reqType => toCanonicalQuestionType(reqType) === toCanonicalQuestionType(q.type))).length
    : availablePool.length;

  return (
    <div style={{ background: 'var(--bg)', flex: 1, display: 'flex', flexDirection: 'column' }}>
      {/* Main Form container */}
      <main style={{ flex: 1, padding: '12px', maxWidth: '1240px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
          <button className="btn btn-secondary" onClick={() => router.push('/admin/exams')}>← Back to Exams</button>
        </div>
        {error && (
          <div className="alert-box alert-box-danger" style={{ display: 'block', margin: 0, padding: '8px 12px', fontSize: '12px' }}>
            {error}
          </div>
        )}
        <div className="card" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px', margin: 0 }}>
            <h3 style={{ fontSize: '13px', fontWeight: 800, margin: 0, textTransform: 'uppercase', letterSpacing: '0.4px', color: 'var(--text)' }}>
              Exam Configuration
            </h3>
            {currentTemplate && (
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>
                {currentTemplate.totalQuestions} Qs • {currentTemplate.duration} mins • +{currentTemplate.positiveMarks}/-{currentTemplate.negativeMarks} Marks
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px 14px', alignItems: 'end' }}>
            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '3px' }}>Question Type</label>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center', height: '32px' }}>
                <button 
                  type="button"
                  className={`btn btn-sm ${questionType === 'objective' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => handleSwitchType('objective')}
                  style={{ borderRadius: '16px', flex: 1, padding: '4px 8px', fontSize: '11px', fontWeight: 700 }}
                >
                  Objective
                </button>
                <button 
                  type="button"
                  className={`btn btn-sm ${questionType === 'subjective' ? 'btn-success' : 'btn-secondary'}`}
                  onClick={() => handleSwitchType('subjective')}
                  style={{ borderRadius: '16px', flex: 1, padding: '4px 8px', fontSize: '11px', fontWeight: 700 }}
                >
                  Subjective
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '3px' }}>Exam Blueprint / Preset</label>
              <select 
                value={selectedTemplateId} 
                onChange={(e) => handleTemplateChange(e.target.value)}
                style={{ width: '100%', padding: '5px 8px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '32px', fontWeight: 600 }}
              >
                {(questionType === 'subjective' ? CANONICAL_SUBJECTIVE_PRESETS : CANONICAL_EXAM_PRESETS).map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '3px' }}>Select Board</label>
              <select 
                value={selectedBoard} 
                onChange={(e) => handleBoardChange(e.target.value, () => { setGeneratedQuestions([]); setShortfalls([]); })}
                style={{ width: '100%', padding: '5px 8px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '32px' }}
              >
                <option value="">-- Choose Board --</option>
                {boards.map(b => (
                  <option key={b} value={b}>{boardCodes[b] || b.toUpperCase()}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '10px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '3px' }}>Select Class</label>
              <select 
                value={selectedClass} 
                disabled={!selectedBoard}
                onChange={(e) => handleClassChange(e.target.value, () => { setGeneratedQuestions([]); setShortfalls([]); })}
                style={{ width: '100%', padding: '5px 8px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '32px' }}
              >
                <option value="">-- Choose Class --</option>
                {classes.map(c => (
                  <option key={c} value={c}>Class {c}</option>
                ))}
              </select>
            </div>
          </div>
          
          {/* Subjects, Chapters, and Topics selectors */}
          <SyllabusSelector
            availableSubjects={availableSubjects}
            selectedSubjects={selectedSubjects}
            onToggleSubject={handleToggleSubject}
            availableChapters={availableChapters}
            selectedChapters={selectedChapters}
            onToggleChapter={handleToggleChapter}
            onSelectAllChapters={handleSelectAllChapters}
            onDeselectAllChapters={handleDeselectAllChapters}
            availableTopics={filteredTopics}
            selectedTopics={selectedTopics}
            enforcePracticeVaultCheck={true}
            onToggleTopic={handleToggleTopic}
            onSelectAllTopics={() => {
              const validTopics = filteredTopics.filter(t => {
                if ((t as any).hasSubtopics) return true;
                const vc = (t as any).vaultCounts;
                const pCount = vc?.practice ? ((vc.practice.objective || 0) + (vc.practice.subjective || 0)) : (typeof (t as any).practiceCount === 'number' ? (t as any).practiceCount : 0);
                return pCount > 0;
              });
              handleSelectAllTopics(validTopics);
            }}
            onDeselectAllTopics={() => handleDeselectAllTopics(filteredTopics)}
            onCreateQBTopic={handleOpenCreateQBForTopic}
            onCreateQBChapter={handleOpenCreateQBForChapter}
          />

          {/* Zero-Question Shortfall Quick-Action Helper Banner */}
          {selectedTopics.some(t => (questionType === 'objective' ? (t.objectiveCount ?? 0) : (t.subjectiveCount ?? 0)) === 0) && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              borderRadius: 'var(--radius-sm)',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              marginTop: '2px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '15px' }}>⚠️</span>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#f87171' }}>
                  <strong>No questions in Question Bank:</strong>{' '}
                  {selectedTopics.filter(t => (questionType === 'objective' ? (t.objectiveCount ?? 0) : (t.subjectiveCount ?? 0)) === 0).map(t => t.topicNumber || t.topic).join(', ')} currently has 0 {questionType} questions.
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleOpenCreateQBForSelectedTopics}
                  style={{
                    background: 'linear-gradient(135deg, #e07070 0%, #cf6666 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '4px 10px',
                    borderRadius: '6px',
                    fontWeight: 700,
                    fontSize: '11px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    boxShadow: '0 2px 6px rgba(239, 68, 68, 0.3)'
                  }}
                  title="Open Create Question Bank in a new tab with board, class, subject, chapter, and topic pre-selected"
                >
                  <span>⚡ Generate in Create QB (AI)</span>
                  <span>↗</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleRefreshSyllabusCounts}
                  disabled={isRefreshingCounts}
                  style={{ fontSize: '11px', padding: '4px 8px' }}
                  title="Refresh question counts after saving in Create Question Bank"
                >
                  {isRefreshingCounts ? '🔄 Refreshing...' : '🔄 Refresh Counts'}
                </button>
              </div>
            </div>
          )}

          {currentTemplate && (
            <div style={{ background: 'var(--bg-soft)', padding: '8px 12px', borderRadius: 'var(--radius-sm)', fontSize: '11px', borderLeft: '3px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span>
                📋 <strong>Template parameters:</strong> {selectedTemplateId === 'custom_blueprint' ? customTotalQs : selectedTemplateId === 'custom_subjective' ? customSubjTotalQs : selectedTemplateId === 'board_practice_q1' ? boardTotalQs : currentTemplate.totalQuestions} Questions • 
                <span style={{ color: 'var(--accent)', fontWeight: 700, margin: '0 4px' }}>
                  ⏱️ {currentEffectiveDuration} mins
                </span>
                {currentTemplate.isFixedDuration ? (
                  <span style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>
                    (Fixed {currentTemplate.duration} Mins)
                  </span>
                ) : generatedQuestions.length > 0 ? (
                  <span style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>
                    ({dynamicTiming.textualCount} Textual × 1m + {dynamicTiming.numericalCount} Numerical × 2m)
                  </span>
                ) : (
                  <span style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>
                    (Dynamic: 1m Textual / 2m Numerical)
                  </span>
                )}
                {' '}• +{selectedTemplateId === 'custom_blueprint' ? customPositiveMarks : selectedTemplateId === 'custom_subjective' ? customSubjPositiveMarks : currentTemplate.positiveMarks} / -{selectedTemplateId === 'custom_blueprint' ? customNegativeMarks : selectedTemplateId === 'custom_subjective' ? 0 : currentTemplate.negativeMarks} Marks
                {currentTemplate.negativeMarks === 0 && selectedTemplateId !== 'custom_blueprint' && (
                  <span style={{ color: 'var(--success)', fontWeight: 700, marginLeft: '4px' }}>(No negative marking)</span>
                )}
              </span>
              {selectedTemplateId === 'custom_blueprint' && (
                <span className="badge" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', border: '1px solid var(--accent-ring)', padding: '2px 8px', borderRadius: '12px', fontSize: '10px', fontWeight: 700 }}>
                  ⚙️ Custom: {customPoolMode === 'flexible' ? 'All Types' : customPoolMode === 'filter' ? 'Filtered Formats' : 'Exact Target Counts'} | {customDurationMode === 'dynamic' ? 'Dynamic Time' : `${customDuration}m Fixed`}
                </span>
              )}
            </div>
          )}

          {/* Board Practice (Q1) Configuration Bar */}
          {selectedTemplateId === 'board_practice_q1' && (
            <div style={{ background: 'var(--surface-light)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', padding: '10px 14px', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>📝 Board Practice (Q1)</span>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                <span>Questions:</span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={boardTotalQs}
                  onChange={e => setBoardTotalQs(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="form-control"
                  style={{ width: '68px', padding: '4px 8px', fontSize: '12px' }}
                />
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-secondary)' }}>
                <span>Time:</span>
                <button
                  type="button"
                  className={`btn btn-sm ${boardDurationMode === 'manual' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setBoardDurationMode('manual')}
                  style={{ fontSize: '10px', padding: '3px 8px', borderRadius: '10px' }}
                >
                  Manual
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${boardDurationMode === 'dynamic' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setBoardDurationMode('dynamic')}
                  style={{ fontSize: '10px', padding: '3px 8px', borderRadius: '10px' }}
                >
                  Dynamic
                </button>
                {boardDurationMode === 'manual' && (
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={boardDuration}
                    onChange={e => setBoardDuration(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="form-control"
                    style={{ width: '68px', padding: '4px 8px', fontSize: '12px' }}
                  />
                )}
                {boardDurationMode === 'manual' && <span style={{ fontSize: '11px' }}>mins</span>}
              </div>
              <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                Exam Vault only • +1 / 0 marks • Excluded from Practice queue
              </span>
            </div>
          )}

          {/* Custom Blueprint Configuration Panel (Objective) */}
          {selectedTemplateId === 'custom_blueprint' && (
            <div style={{ background: 'var(--surface-light)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', padding: '12px 14px', marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>⚙️ Custom Blueprint Configuration</span>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${customPoolMode === 'flexible' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setCustomPoolMode('flexible')}
                    style={{ fontSize: '10px', padding: '3px 8px', borderRadius: '12px' }}
                  >
                    🎯 All Available Types
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${customPoolMode === 'filter' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setCustomPoolMode('filter')}
                    style={{ fontSize: '10px', padding: '3px 8px', borderRadius: '12px' }}
                  >
                    🔍 Choose Specific Formats
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${customPoolMode === 'custom_types' ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setCustomPoolMode('custom_types')}
                    style={{ fontSize: '10px', padding: '3px 8px', borderRadius: '12px' }}
                  >
                    📑 Exact Target Counts
                  </button>
                </div>
              </div>

              {/* Format Filtering Checkboxes (when 'filter' mode active) */}
              {customPoolMode === 'filter' && (
                <div style={{ background: 'var(--surface)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    Select Allowed Question Formats to Include:
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                    {[
                      { type: 'OSC', label: 'Single Choice MCQ (OSC)', time: '1 min/Q' },
                      { type: 'OMC', label: 'Multi Choice MCQ (OMC)', time: '1 min/Q' },
                      { type: 'OAR', label: 'Assertion & Reason (OAR)', time: '1 min/Q' },
                      { type: 'ONE', label: 'Numerical Objective (ONE)', time: '2 mins/Q' },
                      { type: 'OTF', label: 'True / False (OTF)', time: '1 min/Q' },
                      { type: 'OFB', label: 'Fill in the Blanks (OFB)', time: '1 min/Q' }
                    ].map(item => {
                      const isChecked = customAllowedTypes.has(item.type as CanonicalQuestionType);
                      return (
                        <label 
                          key={item.type}
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '6px', 
                            padding: '6px 8px', 
                            borderRadius: 'var(--radius-sm)', 
                            border: isChecked ? '1px solid var(--accent)' : '1px solid var(--border-light)', 
                            background: isChecked ? 'var(--accent-soft)' : 'var(--bg-soft)', 
                            cursor: 'pointer',
                            fontSize: '11px',
                            fontWeight: isChecked ? 700 : 500
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setCustomAllowedTypes(prev => {
                                const next = new Set(prev);
                                if (checked) next.add(item.type as CanonicalQuestionType);
                                else {
                                  if (next.size > 1) next.delete(item.type as CanonicalQuestionType);
                                }
                                return next;
                              });
                            }}
                            style={{ cursor: 'pointer' }}
                          />
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span>{item.label}</span>
                            <span style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>⏱️ {item.time}</span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Exact Type Breakdown Controls (when 'custom_types' active) */}
              {customPoolMode === 'custom_types' && (
                <div style={{ background: 'var(--surface)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)' }}>
                  <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--accent)', marginBottom: '6px', textTransform: 'uppercase' }}>Specify Target Counts Per Format:</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: '6px' }}>
                    {[
                      { key: 'single_mcq', label: 'Single MCQ (OSC)' },
                      { key: 'multiple_mcq', label: 'Multi MCQ (OMC)' },
                      { key: 'assertion_reason', label: 'Assert-Reason (OAR)' },
                      { key: 'numerical', label: 'Numerical (ONE)' },
                      { key: 'true_false', label: 'True / False (OTF)' },
                      { key: 'fill_blanks', label: 'Fill Blanks (OFB)' }
                    ].map(t => (
                      <div key={t.key}>
                        <span style={{ display: 'block', fontSize: '9px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '2px' }}>{t.label}</span>
                        <input
                          type="number"
                          min={0}
                          value={customTypeCounts[t.key] || 0}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setCustomTypeCounts(prev => ({ ...prev, [t.key]: val }));
                          }}
                          style={{ width: '100%', padding: '3px 5px', border: '1px solid var(--border-light)', borderRadius: '4px', background: 'var(--surface-light)', color: 'var(--text)', fontSize: '11px', height: '26px' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Row 1: Total Qs, Duration Mode & Settings, Marks */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px', alignItems: 'end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '3px' }}>Total Questions</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={customTotalQs}
                    onChange={(e) => setCustomTotalQs(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    style={{ width: '100%', padding: '4px 6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '28px', fontWeight: 700 }}
                  />
                  <div style={{ display: 'flex', gap: '3px', marginTop: '3px', flexWrap: 'wrap' }}>
                    {[10, 15, 20, 30, 50, 100].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setCustomTotalQs(cnt)}
                        style={{ fontSize: '9px', padding: '1px 5px', borderRadius: '4px', border: '1px solid var(--border-light)', background: customTotalQs === cnt ? 'var(--accent)' : 'var(--surface)', color: customTotalQs === cnt ? 'var(--text-on-accent)' : 'var(--text-muted)', cursor: 'pointer' }}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '3px' }}>
                    Duration: {customDurationMode === 'dynamic' ? '⏱️ Dynamic (Auto)' : `⏳ Fixed (${customDuration}m)`}
                  </label>
                  <div style={{ display: 'flex', gap: '4px', height: '28px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${customDurationMode === 'dynamic' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setCustomDurationMode('dynamic')}
                      style={{ fontSize: '10px', flex: 1, padding: '2px 4px', height: '100%' }}
                    >
                      ⏱️ Dynamic
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${customDurationMode === 'manual' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setCustomDurationMode('manual')}
                      style={{ fontSize: '10px', flex: 1, padding: '2px 4px', height: '100%' }}
                    >
                      ⏳ Manual
                    </button>
                  </div>
                  {customDurationMode === 'manual' ? (
                    <div style={{ marginTop: '3px' }}>
                      <input
                        type="number"
                        min={5}
                        max={300}
                        value={customDuration}
                        onChange={(e) => setCustomDuration(Math.max(5, parseInt(e.target.value, 10) || 5))}
                        style={{ width: '100%', padding: '2px 6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '11px', height: '24px' }}
                      />
                    </div>
                  ) : (
                    <div style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '3px' }}>
                      Auto: 1m textual + 2m numerical
                    </div>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '3px' }}>Positive Marks (+)</label>
                  <select
                    value={customPositiveMarks}
                    onChange={(e) => setCustomPositiveMarks(Number(e.target.value))}
                    style={{ width: '100%', padding: '4px 6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '28px' }}
                  >
                    <option value={1}>+1 Mark</option>
                    <option value={2}>+2 Marks</option>
                    <option value={4}>+4 Marks (Standard)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '3px' }}>Negative Marks (-)</label>
                  <select
                    value={customNegativeMarks}
                    onChange={(e) => setCustomNegativeMarks(Number(e.target.value))}
                    style={{ width: '100%', padding: '4px 6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '28px' }}
                  >
                    <option value={0}>0 (No Penalty / Foundation)</option>
                    <option value={0.25}>-0.25 Marks</option>
                    <option value={0.5}>-0.5 Marks</option>
                    <option value={1}>-1 Mark (Standard)</option>
                  </select>
                </div>
              </div>

              {/* Difficulty breakdown */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '10px', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700 }}>Difficulty Distribution:</span>
                <span>🟢 Easy: <strong>{customDifficulty.easy}%</strong></span>
                <span>🟡 Medium: <strong>{customDifficulty.medium}%</strong></span>
                <span>🔴 Hard: <strong>{customDifficulty.hard}%</strong></span>
                <div style={{ display: 'flex', gap: '4px', marginLeft: 'auto' }}>
                  <button
                    type="button"
                    onClick={() => setCustomDifficulty({ easy: 30, medium: 50, hard: 20 })}
                    style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)', cursor: 'pointer' }}
                  >
                    Balanced (30/50/20)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomDifficulty({ easy: 50, medium: 40, hard: 10 })}
                    style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)', cursor: 'pointer' }}
                  >
                    Foundation (50/40/10)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomDifficulty({ easy: 10, medium: 40, hard: 50 })}
                    style={{ fontSize: '9px', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)', cursor: 'pointer' }}
                  >
                    Challenger (10/40/50)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Custom Subjective Configuration Panel */}
          {selectedTemplateId === 'custom_subjective' && (
            <div style={{ background: 'var(--surface-light)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', padding: '12px 14px', marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px' }}>
                <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>⚙️ Custom Subjective Configuration</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', alignItems: 'end' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '3px' }}>Total Questions</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={customSubjTotalQs}
                    onChange={(e) => setCustomSubjTotalQs(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    style={{ width: '100%', padding: '4px 6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '28px', fontWeight: 700 }}
                  />
                  <div style={{ display: 'flex', gap: '3px', marginTop: '3px' }}>
                    {[3, 5, 6, 8, 10].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setCustomSubjTotalQs(cnt)}
                        style={{ fontSize: '9px', padding: '1px 5px', borderRadius: '4px', border: '1px solid var(--border-light)', background: customSubjTotalQs === cnt ? 'var(--accent)' : 'var(--surface)', color: customSubjTotalQs === cnt ? 'var(--text-on-accent)' : 'var(--text-muted)', cursor: 'pointer' }}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '3px' }}>Duration (Mins)</label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={customSubjDuration}
                    onChange={(e) => setCustomSubjDuration(Math.max(5, parseInt(e.target.value, 10) || 5))}
                    style={{ width: '100%', padding: '4px 6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '28px', fontWeight: 700 }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '3px' }}>Marks Per Question (Avg)</label>
                  <select
                    value={customSubjPositiveMarks}
                    onChange={(e) => setCustomSubjPositiveMarks(Number(e.target.value))}
                    style={{ width: '100%', padding: '4px 6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', height: '28px' }}
                  >
                    <option value={1}>1 Mark (Define / Laws)</option>
                    <option value={2}>2 Marks (Short / Reasoning)</option>
                    <option value={4}>4 Marks (Long / Complex)</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Topic Weightage Section */}
        {selectedTopics.length > 0 && (
          <div className="card" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', padding: '20px' }}>
            <h3 style={{ fontSize: '13px', fontWeight: 800, margin: '0 0 12px', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px', color: 'var(--accent)' }}>📊 Topic Weightage Distribution</h3>
            
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', marginBottom: '15px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>Weightage Mode:</span>
              <button 
                type="button"
                className={`btn btn-sm ${topicWeightMode === 'equal' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTopicWeightMode('equal')}
                style={{ borderRadius: '20px', padding: '4px 12px', fontSize: '11px' }}
              >
                ⚖️ Equal Weightage
              </button>
              <button 
                type="button"
                className={`btn btn-sm ${topicWeightMode === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTopicWeightMode('custom')}
                style={{ borderRadius: '20px', padding: '4px 12px', fontSize: '11px' }}
              >
                ⚙️ Custom Weightage
              </button>
            </div>

            {topicWeightMode === 'custom' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: '10px', fontWeight: 'bold', fontSize: '11px', borderBottom: '1px dashed var(--border-light)', paddingBottom: '6px' }}>
                  <span>Topic Name</span>
                  <span style={{ textAlign: 'right' }}>Weight (%)</span>
                </div>
                {selectedTopics.map((top, idx) => {
                  const key = getTopicKey(top);
                  const currentWeight = topicWeights[key] !== undefined ? topicWeights[key] : Math.floor(100 / selectedTopics.length);
                  return (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: '10px', alignItems: 'center', fontSize: '12px' }}>
                      <span>{top.topic}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <input 
                          type="number"
                          min={0}
                          max={100}
                          value={currentWeight === undefined || currentWeight === null ? '' : currentWeight}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              setTopicWeights(prev => ({ ...prev, [key]: '' }));
                            } else {
                              const val = parseInt(raw, 10);
                              setTopicWeights(prev => ({ ...prev, [key]: isNaN(val) ? '' : Math.max(0, Math.min(100, val)) }));
                            }
                          }}
                          onBlur={() => {
                            if (currentWeight === '' || currentWeight === undefined) {
                              setTopicWeights(prev => ({ ...prev, [key]: 0 }));
                            }
                          }}
                          style={{ width: '60px', padding: '4px', textAlign: 'right', border: '1px solid var(--border-light)', borderRadius: '4px', background: 'var(--bg-soft)', color: 'var(--text)' }}
                        />
                        <span>%</span>
                      </div>
                    </div>
                  );
                })}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: '10px', fontWeight: 'bold', fontSize: '12px', borderTop: '1px dashed var(--border-light)', paddingTop: '8px', marginTop: '5px' }}>
                  <span>Total Weightage</span>
                  <span style={{ textAlign: 'right', color: selectedTopics.reduce((acc, t) => {
                    const raw = topicWeights[getTopicKey(t)];
                    const val = typeof raw === 'number' ? raw : (parseInt(String(raw), 10) || 0);
                    return acc + (raw !== undefined && raw !== '' ? val : Math.floor(100 / selectedTopics.length));
                  }, 0) === 100 ? 'var(--success)' : 'var(--danger)' }}>
                    {selectedTopics.reduce((acc, t) => {
                      const raw = topicWeights[getTopicKey(t)];
                      const val = typeof raw === 'number' ? raw : (parseInt(String(raw), 10) || 0);
                      return acc + (raw !== undefined && raw !== '' ? val : Math.floor(100 / selectedTopics.length));
                    }, 0)}%
                  </span>
                </div>
                {selectedTopics.reduce((acc, t) => {
                  const raw = topicWeights[getTopicKey(t)];
                  const val = typeof raw === 'number' ? raw : (parseInt(String(raw), 10) || 0);
                  return acc + (raw !== undefined && raw !== '' ? val : Math.floor(100 / selectedTopics.length));
                }, 0) !== 100 && (
                  <p style={{ margin: '5px 0 0', fontSize: '11px', color: 'var(--danger)' }}>
                    ⚠️ Total custom weightage must sum up to exactly 100%.
                  </p>
                )}
              </div>
            ) : (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'var(--bg-soft)', padding: '10px', borderRadius: '4px' }}>
                ℹ️ Question counts will be distributed equally among the {selectedTopics.length} selected topics.
              </div>
            )}
          </div>
        )}

        {/* Scan / Generate Pool trigger */}
        {selectedTopics.length > 0 && currentTemplate && (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button className="btn btn-primary" onClick={handleFetchPool} disabled={fetchingPool} style={{ padding: '12px 30px' }}>
              {fetchingPool ? '🔍 Scanning Question Bank Pool...' : '🔎 Fetch Available Questions'}
            </button>
          </div>
        )}

        {/* Candidate Questions summary checklist */}
        {(availablePool.length > 0 || shortfalls.length > 0) && (
          <div className="card" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', padding: '20px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '15px' }}>📬 Candidate Check & shortfalls</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: 'var(--bg-soft)', padding: '15px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', marginBottom: '15px' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', borderBottom: '1px solid var(--border-light)', paddingBottom: '5px' }}>Pool Scan results:</div>
              <div style={{ fontSize: '12px' }}>Total Unused Candidate Questions Found: <strong>{matchingPoolCount}</strong></div>
              <div style={{ fontSize: '12px' }}>Questions Chosen for Exam: <strong>{generatedQuestions.length}</strong></div>
            </div>

            {shortfalls.length > 0 ? (
              <div style={{ background: 'rgba(255,152,0,0.06)', borderLeft: '3px solid var(--warning)', padding: '12px', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '12px' }}>
                  ⚠️ Missing <strong>{shortfalls.reduce((s, r) => s + r.count, 0)}</strong> questions of specific format/difficulty combinations from bank.
                </div>
                <button className="btn btn-primary" onClick={handleOpenShortfallModal} style={{ background: 'var(--success)', borderColor: 'var(--success)', fontSize: '11px', padding: '6px 12px' }}>
                  ✨ Auto-Generate Missing with AI
                </button>
              </div>
            ) : (
              <div style={{ background: 'rgba(76,175,80,0.06)', borderLeft: '3px solid var(--success)', padding: '10px', borderRadius: 'var(--radius-sm)', fontSize: '12px', color: 'var(--success)', fontWeight: 600 }}>
                ✅ Found all {generatedQuestions.length} questions needed for this template in the bank!
              </div>
            )}
          </div>
        )}

        {/* Selected Questions List */}
        {generatedQuestions.length > 0 && (
          <div className="card" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px' }}>
              <h3 style={{ fontSize: '13px', fontWeight: 700, margin: 0 }}>📝 Selected Exam Questions</h3>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({generatedQuestions.length} selected)</span>
            </div>

            {/* Dynamic Timing & Marks Summary Banner */}
            <div style={{ background: 'var(--bg-soft)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                <span>⏱️ <strong>Calculated Exam Duration:</strong> <span style={{ color: 'var(--accent)', fontWeight: 800 }}>{currentEffectiveDuration} Minutes</span></span>
                {currentTemplate?.isFixedDuration ? (
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    (Fixed 90 Mins • {dynamicTiming.textualCount} Textual + {dynamicTiming.numericalCount} Numerical)
                  </span>
                ) : (
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    ({dynamicTiming.textualCount} Textual @ 1 min/Q + {dynamicTiming.numericalCount} Numerical @ 2 min/Q)
                  </span>
                )}
              </div>
              <div style={{ fontSize: '12px', fontWeight: 700 }}>
                📊 Total Marks: <span style={{ color: 'var(--success)' }}>{generatedQuestions.reduce((s, q) => {
                  const isObj = !q.type || CANONICAL_OBJECTIVE_TYPES.includes(toCanonicalQuestionType(q.type));
                  const posM = selectedTemplateId === 'custom_blueprint' ? customPositiveMarks : currentTemplate?.positiveMarks || 4;
                  const qMark = (isObj && posM > 0) ? posM : (q.marks || posM || 4);
                  return s + qMark;
                }, 0)} Marks</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {generatedQuestions.map((q, idx) => (
                <div key={idx} style={{ background: 'var(--review-card-bg)', border: '1.5px solid var(--review-card-border)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '4px', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, fontSize: '12px', color: 'var(--accent)' }}>Q{idx + 1}</span>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: 'var(--surface)', border: '1px solid var(--border-light)', color: 'var(--text)' }}>
                        {q.questionCode || 'AI_GENERATED'}
                      </span>
                      <span style={{ fontSize: '9.5px', textTransform: 'uppercase', padding: '1px 6px', borderRadius: '4px', background: 'var(--info-bg)', color: 'var(--info)', fontWeight: 700, border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                        {q.type}
                      </span>
                      <span style={{ fontSize: '9.5px', textTransform: 'capitalize', padding: '1px 6px', borderRadius: '4px', background: 'var(--success-bg)', color: 'var(--success)', fontWeight: 700, border: '1px solid rgba(52, 211, 153, 0.3)' }}>
                        {q.difficulty}
                      </span>
                      <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)' }}>
                        {q.marks || 4} Marks
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button 
                        type="button"
                        className="btn btn-secondary btn-sm" 
                        style={{ color: 'var(--accent)', borderColor: 'rgba(56, 189, 248, 0.4)', padding: '2px 8px', fontSize: '10.5px' }} 
                        onClick={() => {
                          setReplaceTargetIdx(idx);
                          setReplaceFilterType('all');
                          setReplaceFilterDiff('all');
                          setReplaceSearchQuery('');
                        }}
                      >
                        🔄 Replace
                      </button>
                      <button className="btn btn-secondary btn-sm" style={{ color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.3)', padding: '2px 8px', fontSize: '10.5px' }} onClick={() => handleRemoveQuestion(idx)}>
                        🗑️ Remove
                      </button>
                    </div>
                  </div>

                  {/* Question Stem & Options Display via SSOT QuestionDisplay */}
                  <div style={{ fontSize: '12.5px', lineHeight: '1.45', color: 'var(--text)', width: '100%', wordBreak: 'break-word', margin: '2px 0 4px 0' }}>
                    <QuestionDisplay question={q} mode="bank" />
                  </div>

                  {/* Proctoring Settings */}
                  <div style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10.5px', cursor: 'pointer', userSelect: 'none', color: 'var(--text-muted)' }}>
                      <input 
                        type="checkbox"
                        checked={!!(q as any).relaxProctoring}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setGeneratedQuestions(prev => {
                            const next = [...prev];
                            next[idx] = { ...next[idx], relaxProctoring: checked } as any;
                            return next;
                          });
                        }}
                        style={{ cursor: 'pointer', width: '12px', height: '12px' }}
                      />
                      <span>Relax Camera Proctoring (Calculations required)</span>
                    </label>
                  </div>

                  {/* Editable Keywords & Solution Preview (Subjective questions only) */}
                  {(questionType === 'subjective' || ['subjective', 'subjective_short', 'subjective_long', 'SDF', 'SLP', 'SSA', 'SSR', 'SSN', 'SLA', 'SLN'].includes(q.type || '')) && (
                    <div style={{ marginTop: '6px', padding: '12px 14px', background: 'var(--surface)', borderRadius: '6px', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px', width: '100%' }}>
                      <div>
                        <QuestionKeywordsInput
                          keywords={q.keywords}
                          onChange={(kwList) => {
                            setGeneratedQuestions(prev => {
                              const next = [...prev];
                              next[idx] = { ...next[idx], keywords: kwList };
                              return next;
                            });
                          }}
                        />
                      </div>

                      {q.solution && (
                        <div style={{ marginTop: '4px', fontSize: '12px', lineHeight: 1.6, padding: '10px 12px', background: 'var(--bg-soft)', borderRadius: '6px', border: '1px solid var(--border-light)', width: '100%' }}>
                          <strong style={{ display: 'block', fontSize: '11px', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: '4px', letterSpacing: '0.4px' }}>
                            💡 Model Answer & Solution Explanation:
                          </strong>
                          <div style={{ wordBreak: 'break-word' }}>
                            <RichMathText content={highlightModelAnswerKeywords(q.solution, q.keywords)} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Exam compilation trigger */}
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20px', borderTop: '1px solid var(--border-light)', paddingTop: '15px' }}>
              <button className="btn btn-primary" onClick={handleSaveExam} disabled={savingExam} style={{ padding: '12px 40px' }}>
                {savingExam ? '💾 Saving Exam...' : '💾 Create & Save Exam'}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* In-Place Shortfall AI Generation Modal */}
      {showShortfallModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.55)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', zIndex: 30000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: 'var(--surface-popover)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-popover)', maxWidth: '800px', width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: 'var(--shadow-xl)' }}>
            
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>⚡ In-Place AI Question Generator</span>
                  <span style={{ fontSize: '11px', background: 'var(--warning-bg)', color: 'var(--warning)', padding: '2px 8px', borderRadius: '12px' }}>
                    {shortfalls.reduce((s, r) => s + r.count, 0)} Questions Missing
                  </span>
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                  Generate and save missing questions directly without losing your exam configuration.
                </p>
              </div>
              <button 
                onClick={() => setShowShortfallModal(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '1.2rem', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
              {/* Prompt box */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent)' }}>
                    1. Copy Tailored AI Prompt (for Gemini / ChatGPT)
                  </label>
                  <button 
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      navigator.clipboard.writeText(shortfallAiPrompt);
                      alert('📋 AI Prompt copied to clipboard!');
                    }}
                    style={{ fontSize: '11px', padding: '3px 10px' }}
                  >
                    📋 Copy Prompt
                  </button>
                </div>
                <textarea 
                  value={shortfallAiPrompt}
                  readOnly
                  style={{ width: '100%', height: '150px', background: 'var(--bg-soft)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', padding: '10px', fontSize: '11px', fontFamily: 'monospace', color: 'var(--text-muted)' }}
                />
              </div>

              {/* Paste response box */}
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--success)', marginBottom: '6px' }}>
                  2. Paste AI JSON Response Array
                </label>
                <textarea 
                  value={shortfallAiPasteText}
                  onChange={(e) => setShortfallAiPasteText(e.target.value)}
                  placeholder="Paste JSON output array from Gemini here..."
                  style={{ width: '100%', height: '140px', background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', padding: '10px', fontSize: '11px', fontFamily: 'monospace', color: 'var(--text)' }}
                />
              </div>

              {shortfallError && (
                <div style={{ padding: '8px 12px', borderRadius: '4px', background: 'rgba(231, 76, 60, 0.1)', color: 'var(--danger)', fontSize: '11px', border: '1px solid var(--danger)' }}>
                  ⚠️ {shortfallError}
                </div>
              )}
            </div>

            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: 'var(--bg-soft)' }}>
              <button 
                className="btn btn-secondary" 
                onClick={() => setShowShortfallModal(false)}
                disabled={shortfallSaving}
              >
                Cancel
              </button>
              <button 
                className="btn btn-primary"
                onClick={handleParseAndSaveShortfall}
                disabled={shortfallSaving || !shortfallAiPasteText.trim()}
                style={{ padding: '8px 20px' }}
              >
                {shortfallSaving ? '⏳ Saving & Replenishing...' : '⚙️ Parse & Save to Question Bank'}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Replace Question Modal */}
      {replaceTargetIdx !== null && generatedQuestions[replaceTargetIdx] && (() => {
        const targetQ = generatedQuestions[replaceTargetIdx];
        const selectedCodes = new Set(
          generatedQuestions.map((g, i) => i !== replaceTargetIdx ? (g.questionCode || g.id) : null).filter(Boolean)
        );

        // Filter candidates from availablePool:
        // 1. Exclude questions already in generatedQuestions
        // 2. Exclude the target question itself
        // 3. Exclude questions too similar to other currently selected questions
        let candidates = availablePool.filter(c => {
          const cCode = c.questionCode || c.id;
          const tCode = targetQ.questionCode || targetQ.id;
          if (cCode && tCode && cCode === tCode) return false;
          if (cCode && selectedCodes.has(cCode)) return false;
          // Check type filter
          if (replaceFilterType !== 'all' && c.type !== replaceFilterType) return false;
          // Check difficulty filter
          if (replaceFilterDiff !== 'all' && c.difficulty !== replaceFilterDiff) return false;
          // Check search query
          if (replaceSearchQuery.trim()) {
            const query = replaceSearchQuery.toLowerCase().trim();
            const textMatch = (c.text || '').toLowerCase().includes(query);
            const codeMatch = (c.questionCode || '').toLowerCase().includes(query);
            if (!textMatch && !codeMatch) return false;
          }
          return true;
        });

        // Deduplicate against remaining generated questions
        const remainingGenerated = generatedQuestions.filter((_, i) => i !== replaceTargetIdx);
        candidates = candidates.filter(cand => !remainingGenerated.some(other => areQuestionsTooSimilar(cand, other)));

        const availableTypes = Array.from(new Set(availablePool.map(c => c.type).filter(Boolean)));
        const availableDiffs = Array.from(new Set(availablePool.map(c => c.difficulty).filter(Boolean)));

        return (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.65)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', zIndex: 30000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
            <div style={{ background: 'var(--surface-popover)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-popover)', maxWidth: '900px', width: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: 'var(--shadow-xl)' }}>
              
              {/* Header */}
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ fontSize: '15px', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🔄 Replace Question Q{replaceTargetIdx + 1}</span>
                    <span style={{ fontSize: '11px', background: 'var(--accent-soft, rgba(56, 189, 248, 0.15))', color: 'var(--accent)', padding: '2px 8px', borderRadius: '12px' }}>
                      {targetQ.questionCode || 'Current'}
                    </span>
                  </h3>
                  <p style={{ margin: '3px 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    Select an alternative question from the Question Bank pool to replace this question.
                  </p>
                </div>
                <button 
                  onClick={() => setReplaceTargetIdx(null)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: '1.2rem', color: 'var(--text-muted)' }}
                >
                  ✕
                </button>
              </div>

              {/* Filter Controls Bar */}
              <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-light)', background: 'var(--bg-soft)', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                {/* Search */}
                <input
                  type="text"
                  placeholder="🔍 Search questions in pool..."
                  value={replaceSearchQuery}
                  onChange={(e) => setReplaceSearchQuery(e.target.value)}
                  style={{ flex: '1 1 200px', minWidth: '180px', padding: '6px 12px', fontSize: '12px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)' }}
                />

                {/* Filter by Type */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Type:</span>
                  <select
                    value={replaceFilterType}
                    onChange={(e) => setReplaceFilterType(e.target.value)}
                    style={{ padding: '5px 8px', fontSize: '11.5px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)' }}
                  >
                    <option value="all">All Types ({availablePool.length})</option>
                    {availableTypes.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                {/* Filter by Difficulty */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Diff:</span>
                  <select
                    value={replaceFilterDiff}
                    onChange={(e) => setReplaceFilterDiff(e.target.value)}
                    style={{ padding: '5px 8px', fontSize: '11.5px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)' }}
                  >
                    <option value="all">All Difficulties</option>
                    {availableDiffs.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                {/* Quick Match Same Type Shortcut */}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '4px 10px', borderColor: replaceFilterType === targetQ.type ? 'var(--accent)' : 'var(--border-light)' }}
                  onClick={() => setReplaceFilterType(prev => prev === targetQ.type ? 'all' : (targetQ.type || 'all'))}
                >
                  {replaceFilterType === targetQ.type ? '✓ Same Type Filter On' : `Filter Same Type (${targetQ.type})`}
                </button>
              </div>

              {/* Questions List */}
              <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
                {candidates.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)', fontSize: '13px' }}>
                    <div style={{ fontSize: '28px', marginBottom: '8px' }}>🔍</div>
                    <p style={{ margin: 0, fontWeight: 600 }}>No matching replacement questions found.</p>
                    <p style={{ margin: '4px 0 0', fontSize: '11.5px' }}>
                      Try clearing search filters or changing the type/difficulty selector.
                    </p>
                  </div>
                ) : (
                  candidates.map((cand, ci) => (
                    <div
                      key={cand.questionCode || cand.id || ci}
                      style={{
                        background: 'var(--surface)',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-light)',
                        padding: '12px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        transition: 'border-color 0.15s, box-shadow 0.15s'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: 'var(--bg-soft)', border: '1px solid var(--border-light)', color: 'var(--text)' }}>
                            {cand.questionCode || 'CODE_PENDING'}
                          </span>
                          <span style={{ fontSize: '9.5px', textTransform: 'uppercase', padding: '1px 6px', borderRadius: '4px', background: 'var(--info-bg)', color: 'var(--info)', fontWeight: 700, border: '1px solid rgba(56, 189, 248, 0.3)' }}>
                            {cand.type}
                          </span>
                          <span style={{ fontSize: '9.5px', textTransform: 'capitalize', padding: '1px 6px', borderRadius: '4px', background: 'var(--success-bg)', color: 'var(--success)', fontWeight: 700, border: '1px solid rgba(52, 211, 153, 0.3)' }}>
                            {cand.difficulty}
                          </span>
                          {cand.topic && (
                            <span style={{ fontSize: '10px', color: 'var(--text-muted)', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              📍 {cand.topic}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ padding: '4px 14px', fontSize: '11px', fontWeight: 700 }}
                          onClick={() => {
                            setGeneratedQuestions(prev => {
                              const next = [...prev];
                              next[replaceTargetIdx] = cand;
                              return next;
                            });
                            setReplaceTargetIdx(null);
                          }}
                        >
                          ✓ Select & Replace
                        </button>
                      </div>

                      {/* Question Stem Display via QuestionDisplay */}
                      <div style={{ fontSize: '12px', lineHeight: '1.4', color: 'var(--text)' }}>
                        <QuestionDisplay question={cand} mode="bank" />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Modal Footer */}
              <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-soft)' }}>
                <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                  Showing <strong>{candidates.length}</strong> available replacement questions
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setReplaceTargetIdx(null)}
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
}
