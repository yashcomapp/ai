'use client';
import { QuestionKeywordsInput } from '@/components/admin/questions/QuestionKeywordsInput';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import Script from 'next/script';
import { useMathRender } from '@/hooks/useMathRender';
import { preprocessMathText, toCanonicalQuestionType, isMultipleChoiceType, robustParseAIJson, validateQuestion, normalizeOptionText, cleanOptionPrefix, cleanStringForMatch, isOptionMatch, shuffleArray, normalizeBloomLevel, BLOOM_TAXONOMY_MAP, stripCitations, DEFAULT_ASSERTION_REASON_OPTIONS, extractAssertionAndReason, getCanonicalQuestionVault } from '@/lib/questionTypes';
import QuestionDisplay, { QuestionStemDisplay, QuestionExplanationDisplay, RichMathText } from '@/components/QuestionDisplay';
import { highlightModelAnswerKeywords } from '@/lib/questionTypes';
import { SyllabusSelector } from '@/components/SyllabusSelector';
import { useSyllabusSelector } from '@/hooks/useSyllabusSelector';
import { SyllabusSelectionTopicItem } from '@/types/syllabus.types';
import { 
  buildObjectiveSchema,
  getBoardCurriculumPromptMeta,
  getCanonicalBoardCode,
  getCanonicalBoardName,
  getCanonicalClass,
  getCanonicalSubjectCode,
  getCanonicalTopicCode,
  extractChapterFromTopic
} from '@/lib/syllabusUtils';
import { isTopicPurelyQualitative, validateQuestionCurriculum } from '@/lib/curriculumGuard';
import { evaluateQuestionPsychometrics, validateBatchOarBalance } from '@/lib/psychometricGuard';
import { findBatchLoopAndDuplicateIssues } from '@/lib/questionSimilarity';
import {
  groupValidationErrorsByCategory,
  buildIssueQuestionsExportPayload,
  stripQuestionNumberPrefix
} from '@/lib/validationExport';

import Image from 'next/image';
import dynamic from 'next/dynamic';
import { Template } from '@/types/exam.types';
const BulkSaveProgressModal = dynamic(() => import('@/components/admin/create-qb/BulkSaveProgressModal'), { ssr: false });
const ThemedConfirmModal = dynamic(() => import('@/components/admin/create-qb/ThemedConfirmModal'), { ssr: false });
const ThemedAlertModal = dynamic(() => import('@/components/admin/create-qb/ThemedAlertModal'), { ssr: false });
interface SyllabusEntry {
  docId: string;
  board: string;
  class: string;
  subject: string;
}

interface SelectedSubjectData {
  selected: boolean;
  weightage: number;
}

interface ChapterItem {
  subject: string;
  chapter: any;
  chapterName: string;
  chapterNumber: string;
  objectiveCount?: number;
  subjectiveCount?: number;
}

type TopicItem = SyllabusSelectionTopicItem;

function CreateQBContent() {
  const { firebaseUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramBoard = searchParams.get('board') || '';
  const paramClass = searchParams.get('classNum') || '';
  const paramSubject = searchParams.get('subject') || '';
  const paramChapter = searchParams.get('chapter') || '';
  const paramTopic = searchParams.get('topic') || '';
  const paramRequirements = searchParams.get('requirements') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Syllabus and configuration metadata
  const [syllabusIndex, setSyllabusIndex] = useState<any>(null);
  const [boardCodes, setBoardCodes] = useState<Record<string, string>>({});
  const [subjectCodes, setSubjectCodes] = useState<Record<string, string>>({});
  const [boards, setBoards] = useState<string[]>([]);

  const {
    selectedBoard, setSelectedBoard,
    selectedClass, setSelectedClass,
    availableSubjects, setAvailableSubjects,
    selectedSubjects, setSelectedSubjects,
    availableChapters: currentChapters, setAvailableChapters: setCurrentChapters,
    selectedChapters, setSelectedChapters,
    availableTopics: currentAllTopics, setAvailableTopics: setCurrentAllTopics,
    selectedTopics, setSelectedTopics,
    classes, setClasses,
    handleBoardChange,
    handleClassChange,
    handleToggleSubject,
    handleToggleChapter,
    handleSelectAllChapters,
    handleDeselectAllChapters,
    handleToggleTopic,
    handleSelectAllTopics,
    handleDeselectAllTopics
  } = useSyllabusSelector<TopicItem, Record<string, SelectedSubjectData>>({
    syllabusIndex,
    initialSelectedSubjects: {},
    emptySelectedSubjects: {}
  });


  // Topic Distribution and Custom Counts State
  const [weightageMode, setWeightageMode] = useState<'equal' | 'custom'>('equal');
  const [topicWeightageMode, setTopicWeightageMode] = useState<'custom_counts' | 'equal' | 'percentage'>('custom_counts');
  const [topicWeightageMap, setTopicWeightageMap] = useState<Record<string, number | string>>({});
  const [topicCustomCounts, setTopicCustomCounts] = useState<Record<string, number | string>>({});
  const [defaultPerTopicCount, setDefaultPerTopicCount] = useState<number | string>(65);
  const [totalBatchQuestions, setTotalBatchQuestions] = useState<number | string>(80);







  // Image Upload State & Custom Textbook Guidance
  const [uploadedImageBase64, setUploadedImageBase64] = useState<string | null>(null);
  const [extraPromptGuidance, setExtraPromptGuidance] = useState<string>('');

  // Question Type and Generation settings
  const [questionType, setQuestionType] = useState<'objective' | 'subjective'>('objective');
  const [examCategory, setExamCategory] = useState<'standard' | 'foundation'>('standard');
  const [vault, setVault] = useState<'practice' | 'exam'>('practice');
  const [includeNumericals, setIncludeNumericals] = useState<boolean>(false);
  const [numericalsManuallyToggled, setNumericalsManuallyToggled] = useState<boolean>(false);

  useEffect(() => {
    const qtype = searchParams.get('questionType');
    if (qtype === 'subjective' || qtype === 'objective') {
      setQuestionType(qtype as any);
    }
    const v = searchParams.get('vault');
    if (v === 'exam' || v === 'practice') {
      setVault(v as any);
    } else if (v === 'mock' || v === 'foundation') {
      setVault('practice');
    }
  }, [searchParams]);

  // Manual Paste Workspace
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiPasteText, setAiPasteText] = useState('');
  const [generatedQuestions, setGeneratedQuestions] = useState<any[]>([]);
  const PREVIEW_PAGE_SIZE = 20;
  const [previewFilter, setPreviewFilter] = useState<'all' | 'issues'>('all');
  const [pinnedIssueIndices, setPinnedIssueIndices] = useState<number[] | null>(null);
  const [previewPage, setPreviewPage] = useState(1);
  const [segregateErrorsByType, setSegregateErrorsByType] = useState(false);
  const [selectedErrorCategory, setSelectedErrorCategory] = useState<string>('all');
  const [showExportIssuesMenu, setShowExportIssuesMenu] = useState(false);
  const [dbPreFlightErrors, setDbPreFlightErrors] = useState<Record<number, string[]>>({});
  const [dbPreFlightLoading, setDbPreFlightLoading] = useState(false);
  const [jumpToQInput, setJumpToQInput] = useState('');
  const [promptScope, setPromptScope] = useState<'all' | 'practice_only' | 'exam_only'>('all');
  const [outputFormat, setOutputFormat] = useState<'json_box' | 'json_file'>('json_box');
  useMathRender([generatedQuestions, previewPage, previewFilter]);



  // Bulk save stats
  const [savingProgress, setSavingProgress] = useState(false);
  const [savePercentage, setSavePercentage] = useState(0);
  const [saveStats, setSaveStats] = useState({ current: 0, total: 0 });
  const [skippedQuestionsReport, setSkippedQuestionsReport] = useState<{
    timestamp: string;
    totalAttempted: number;
    savedCount: number;
    skippedCount: number;
    items: { questionNumber: number; type: string; text: string; reason: string; question: any }[];
  } | null>(null);

  // Themed Custom Dialogs
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');
  const [onConfirmCallback, setOnConfirmCallback] = useState<(() => void) | null>(null);
  const [onCancelCallback, setOnCancelCallback] = useState<(() => void) | null>(null);

  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [onAlertCloseCallback, setOnAlertCloseCallback] = useState<(() => void) | null>(null);
  const [alertHasOkButton, setAlertHasOkButton] = useState(true);

  const triggerConfirm = (title: string, msg: string, onConfirm: () => void, onCancel?: () => void) => {
    setConfirmTitle(title);
    setConfirmMessage(msg);
    setOnConfirmCallback(() => onConfirm);
    setOnCancelCallback(() => onCancel || null);
    setShowConfirmModal(true);
  };

  const triggerAlert = (
    title: string, 
    msg: string, 
    onClose?: () => void, 
    showOk = true, 
    autoCloseMs?: number
  ) => {
    setAlertTitle(title);
    setAlertMessage(msg);
    setOnAlertCloseCallback(() => onClose || null);
    setAlertHasOkButton(showOk);
    setShowAlertModal(true);

    if (autoCloseMs) {
      setTimeout(() => {
        setShowAlertModal(prev => {
          if (prev) {
            if (onClose) onClose();
          }
          return false;
        });
      }, autoCloseMs);
    }
  };

  // Load syllabus and templates index on init
  const loadInitialConfig = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/exams/generate', {
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });
      if (!res.ok) throw new Error('Failed to load initial configurations.');
      const data = await res.json();
      setSyllabusIndex(data.syllabusSubjects || { subjects: {} });
      setBoardCodes(data.boardCodes || {});
      setSubjectCodes(data.subjectCodes || {});
      
      const uniqueBoards = data.syllabusSubjects?.subjects ? Object.keys(data.syllabusSubjects.subjects).sort() : [];
      setBoards(uniqueBoards);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error loading configurations.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseUser) {
      loadInitialConfig();
    }
  }, [firebaseUser]);



  // Pre-fill cascade based on query parameters
  useEffect(() => {
    if (!syllabusIndex) return;

    // Resolve Board from code (e.g. "MH" -> "Maharashtra Board")
    let resolvedBoard = paramBoard;
    if (paramBoard) {
      if (syllabusIndex.subjects?.[paramBoard]) {
        resolvedBoard = paramBoard;
      } else if (boardCodes) {
        const match = Object.entries(boardCodes).find(([k, v]) => v.toLowerCase() === paramBoard.toLowerCase() || k.toLowerCase() === paramBoard.toLowerCase());
        if (match && syllabusIndex.subjects?.[match[0]]) {
          resolvedBoard = match[0];
        }
      }
    }

    // Resolve Subject from code (e.g. "SCIT1" -> "Science and Technology Part 1")
    let resolvedSubject = paramSubject;
    if (paramSubject && subjectCodes) {
      const match = Object.entries(subjectCodes).find(([k, v]) => v.toLowerCase() === paramSubject.toLowerCase() || k.toLowerCase() === paramSubject.toLowerCase());
      if (match) {
        resolvedSubject = match[0];
      }
    }

    if (resolvedBoard && syllabusIndex.subjects?.[resolvedBoard]) {
      setSelectedBoard(resolvedBoard);
      const filteredClasses = Object.keys(syllabusIndex.subjects[resolvedBoard]).sort((a, b) => parseInt(a) - parseInt(b));
      setClasses(filteredClasses);

      if (paramClass && syllabusIndex.subjects[resolvedBoard][paramClass]) {
        setSelectedClass(paramClass);
        const filteredSubjects = Object.keys(syllabusIndex.subjects[resolvedBoard][paramClass]).sort();
        setAvailableSubjects(filteredSubjects);

        // Robust matching for subject
        let matchedSubject = '';
        if (resolvedSubject) {
          // 1. Exact match
          if (filteredSubjects.includes(resolvedSubject)) {
            matchedSubject = resolvedSubject;
          }
          // 2. Case-insensitive match
          else if (filteredSubjects.find(s => s.toLowerCase() === resolvedSubject.toLowerCase())) {
            matchedSubject = filteredSubjects.find(s => s.toLowerCase() === resolvedSubject.toLowerCase())!;
          }
          // 3. subjectCodes match
          else if (subjectCodes) {
            const byCode = filteredSubjects.find(s => subjectCodes[s]?.toLowerCase() === paramSubject.toLowerCase());
            if (byCode) matchedSubject = byCode;
          }
          // 4. Prefix / Fuzzy match (e.g. GANI -> Ganit Prakash 1, SCIT1 -> Science and Technology Part 1)
          if (!matchedSubject && paramSubject) {
            const pUpper = paramSubject.toUpperCase();
            const fuzzy = filteredSubjects.find(s => {
              const sUpper = s.toUpperCase();
              return sUpper.includes(pUpper) ||
                pUpper.includes(sUpper.substring(0, 3)) ||
                (pUpper.startsWith('GAN') && sUpper.startsWith('GANIT')) ||
                (pUpper.startsWith('MATH') && sUpper.startsWith('MATH')) ||
                (pUpper.startsWith('MGP') && sUpper.startsWith('GANIT')) ||
                (pUpper.startsWith('SCI') && sUpper.startsWith('SCI'));
            });
            if (fuzzy) matchedSubject = fuzzy;
          }
        }

        // If only 1 subject available in class
        if (!matchedSubject && filteredSubjects.length === 1) {
          matchedSubject = filteredSubjects[0];
        }

        if (matchedSubject) {
          setSelectedSubjects({
            [matchedSubject]: { selected: true, weightage: 100 }
          });
        }
      }
    }
  }, [syllabusIndex, boardCodes, subjectCodes, paramBoard, paramClass, paramSubject]);

  useEffect(() => {
    if (currentChapters.length === 0 || !paramChapter) return;

    const chaptersList = String(paramChapter).split(',');
    const newSelectedChapters = new Set<number>();
    currentChapters.forEach((ch, idx) => {
      if (chaptersList.includes(String(ch.chapterNumber))) {
        newSelectedChapters.add(idx);
      }
    });
    if (newSelectedChapters.size > 0) {
      setSelectedChapters(newSelectedChapters);
    }
  }, [currentChapters, paramChapter]);

  useEffect(() => {
    if (currentAllTopics.length === 0 || !paramTopic) return;

    const topicsList = String(paramTopic).split(',').map(s => s.trim()).filter(Boolean);
    const matchedTopics = currentAllTopics.filter(t => {
      const tNum = String(t.topicNumber || '').trim();
      const tName = String(t.topic || '').trim();
      return topicsList.some(target => target === tNum || tName.startsWith(target) || tName.includes(target));
    });
    if (matchedTopics.length > 0) {
      setSelectedTopics(matchedTopics);
      const newCounts = { ...topicCustomCounts };
      matchedTopics.forEach(t => {
        const k = topicKey(t);
        if (!newCounts[k]) {
          newCounts[k] = t.targetQuestions || (defaultPerTopicCount ? Number(defaultPerTopicCount) : (questionType === 'subjective' ? 10 : 80));
        }
      });
      setTopicCustomCounts(newCounts);
    }
  }, [currentAllTopics, paramTopic]);

  // Auto-detect whether selected subject/topics are mathematical or calculative physics to suggest numericals default
  useEffect(() => {
    if (numericalsManuallyToggled) return;
    const subjs = Object.keys(selectedSubjects);
    if (subjs.length === 0) return;
    const primary = subjs[0] || '';
    const isMath = /math|algebra|geometry|ganit/i.test(primary);
    const isPhysics = /physic|motion|force|gravitat|light|electric|circuit|sound|work|energy|power|heat|kinematics|optics/i.test(primary);
    setIncludeNumericals(isMath || isPhysics);
  }, [selectedSubjects, numericalsManuallyToggled]);



  useEffect(() => {
    if (paramRequirements && selectedTopics.length > 0 && !aiPrompt) {
      const text = compilePrompt(questionType);
      if (text) {
        setAiPrompt(text);
        
        const scrollTarget = () => {
          setTimeout(() => {
            document.getElementById('paste-response-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 300);
        };

        // Auto-copy to clipboard
        try {
          navigator.clipboard.writeText(text)
            .then(() => {
              triggerAlert('Success', '⚡ Prompt generated from student request and copied to clipboard successfully!', undefined, false, 1500);
              scrollTarget();
            })
            .catch(() => {
              const ta = document.createElement('textarea');
              ta.value = text;
              ta.style.position = 'fixed';
              ta.style.opacity = '0';
              document.body.appendChild(ta);
              ta.focus();
              ta.select();
              document.execCommand('copy');
              document.body.removeChild(ta);
              triggerAlert('Success', '⚡ Prompt generated from student request and copied to clipboard successfully!', undefined, false, 1500);
              scrollTarget();
            });
        } catch {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          triggerAlert('Success', '⚡ Prompt generated from student request and copied to clipboard successfully!', undefined, false, 1500);
          scrollTarget();
        }
      }
    }
  }, [paramRequirements, selectedTopics, aiPrompt, questionType]);






  // Synchronize chapter loading when selectedSubjects changes
  useEffect(() => {
    triggerLoadChapters(selectedSubjects);
  }, [selectedSubjects]);

  // Triggers instant local population & background live counts loading of chapters map
  const triggerLoadChapters = async (subMap: Record<string, SelectedSubjectData>) => {
    const subjects = Object.keys(subMap);
    if (!subjects.length) {
      setCurrentChapters([]);
      setSelectedChapters(new Set());
      setCurrentAllTopics([]);
      setSelectedTopics([]);
      return;
    }

    // 1. INSTANT: Synchronously populate chapters from already loaded syllabusIndex (0ms delay)
    const instantChapters: ChapterItem[] = [];
    subjects.forEach((subject) => {
      const entry = syllabusIndex?.subjects?.[selectedBoard]?.[selectedClass]?.[subject];
      if (entry && Array.isArray(entry.chapters)) {
        entry.chapters.forEach((ch: any) => {
          instantChapters.push({
            subject,
            chapter: ch,
            chapterName: ch.name || `Chapter ${ch.number}`,
            chapterNumber: String(ch.number || ''),
            objectiveCount: ch.objectiveCount || 0,
            subjectiveCount: ch.subjectiveCount || 0
          });
        });
      }
    });

    if (instantChapters.length > 0) {
      setCurrentChapters(instantChapters);
    }

    // 2. BACKGROUND: Enrich chapters with live question counts without blocking UI
    try {
      if (!firebaseUser) return;
      const idToken = await firebaseUser.getIdToken();
      const enrichedChapters: ChapterItem[] = [];

      await Promise.all(
        subjects.map(async (subject) => {
          const entry = syllabusIndex?.subjects?.[selectedBoard]?.[selectedClass]?.[subject];
          if (entry && entry.docId) {
            const res = await fetch(`/api/admin/exams/generate?docId=${entry.docId}&vault=combined`, {
              headers: { 'Authorization': `Bearer ${idToken}` }
            });
            if (res.ok) {
              const data = await res.json();
              if (data.chapters) {
                data.chapters.forEach((ch: any) => {
                  enrichedChapters.push({
                    subject,
                    chapter: ch,
                    chapterName: ch.name || `Chapter ${ch.number}`,
                    chapterNumber: String(ch.number || ''),
                    objectiveCount: ch.objectiveCount || 0,
                    subjectiveCount: ch.subjectiveCount || 0
                  });
                });
              }
            }
          }
        })
      );

      if (enrichedChapters.length > 0) {
        setCurrentChapters(enrichedChapters);
      }
    } catch (err) {
      console.error('Error background-loading chapters live counts:', err);
    }
  };

  // Render topics list for checked chapters
  useEffect(() => {
    if (selectedChapters.size === 0) {
      setCurrentAllTopics([]);
      setSelectedTopics([]);
      return;
    }

    const allTopics: TopicItem[] = [];
    selectedChapters.forEach((chIdx) => {
      const item = currentChapters[chIdx];
      if (!item) return;

      const extractTopicsRecursively = (topicsList: any[], prefix = '') => {
        (topicsList || []).forEach(t => {
          const hasSubs = Array.isArray(t.subtopics) && t.subtopics.length > 0;
          const n = (t.number ? t.number + ' ' : '') + (t.name || (typeof t === 'string' ? t : ''));
          const fullName = prefix + n.trim();
          if (n.trim()) {
            if (!allTopics.some(at => at.topic === fullName && at.subject === item.subject)) {
              const subsTargetSum = hasSubs
                ? t.subtopics.reduce((acc: number, s: any) => acc + (Number(typeof s === 'object' ? s.targetQuestions : 0) || 65), 0)
                : 0;

              const tNum = (fullName.match(/^\s*([0-9]+(?:\.[0-9]+)+)/) || [, ''])[1] || String(t.number || '');
              const bCode = getCanonicalBoardCode(selectedBoard);
              const cleanCls = getCanonicalClass(selectedClass);
              const sCode = getCanonicalSubjectCode(bCode, cleanCls, item.subject);
              const chNum = String(item.chapter.number || '');
              const topCode = (t && typeof t === 'object' && (t.topicCode || t.subtopicCode)) 
                ? String(t.topicCode || t.subtopicCode).trim() 
                : getCanonicalTopicCode(bCode, cleanCls, sCode, chNum, tNum);

              allTopics.push({
                chapterIdx: chIdx,
                subject: item.subject,
                chapterName: item.chapter.name || '',
                chapterNumber: chNum,
                topic: fullName,
                topicNumber: tNum,
                topicCode: topCode,
                objectiveCount: t.objectiveCount || 0,
                subjectiveCount: t.subjectiveCount || 0,
                targetQuestions: hasSubs ? subsTargetSum : (t.targetQuestions || 65),
                hasSubtopics: hasSubs
              });
            }
          }
          if (hasSubs) {
            extractTopicsRecursively(t.subtopics, prefix + '  ');
          }
        });
      };

      extractTopicsRecursively(item.chapter.topics || []);
    });

    setCurrentAllTopics(allTopics);
    // Keep only topics that are still valid in currentAllTopics
    setSelectedTopics(prev => prev.filter(p => allTopics.some(a => a.topic === p.topic)));
  }, [selectedChapters, currentChapters]);

  // Topic key compiler (SSOT: Prioritizes canonical topicCode)
  const topicKey = (t: TopicItem) => t.topicCode || `${t.subject}_ch${t.chapterNumber}_${t.topic}`;

  // Topic weightage & custom counts handlers
  const handleTopicWeightChange = (topic: TopicItem, val: number | string) => {
    const key = topicKey(topic);
    setTopicWeightageMap(prev => ({ ...prev, [key]: val }));
  };

  const handleTopicCustomCountChange = (topic: TopicItem, val: number | string) => {
    const key = topicKey(topic);
    setTopicCustomCounts(prev => ({ ...prev, [key]: val }));
  };

  const handleSwitchType = (type: 'objective' | 'subjective') => {
    setQuestionType(type);
    if (type === 'subjective') {
      const currentVal = Number(defaultPerTopicCount) || 80;
      if (currentVal > 20) {
        setDefaultPerTopicCount(10);
        const newCounts = { ...topicCustomCounts };
        selectedTopics.forEach(t => { newCounts[topicKey(t)] = 10; });
        setTopicCustomCounts(newCounts);
      }
    } else {
      const currentVal = Number(defaultPerTopicCount) || 10;
      if (currentVal < 30) {
        setDefaultPerTopicCount(80);
        const newCounts = { ...topicCustomCounts };
        selectedTopics.forEach(t => { newCounts[topicKey(t)] = 80; });
        setTopicCustomCounts(newCounts);
      }
    }
  };

  const getPromptTargetTopics = (): TopicItem[] => {
    const leafTopics: TopicItem[] = [];
    selectedTopics.forEach(st => {
      if (!st.hasSubtopics) {
        leafTopics.push(st);
      } else {
        // Expand parent topic to its child subtopics so the parent sum is NEVER passed as a generation target
        const childSubs = currentAllTopics.filter(
          at => !at.hasSubtopics && at.subject === st.subject && at.chapterNumber === st.chapterNumber && at.topicNumber.startsWith(st.topicNumber + '.')
        );
        if (childSubs.length > 0) {
          childSubs.forEach(cs => {
            if (!leafTopics.some(lt => lt.topic === cs.topic && lt.subject === cs.subject)) {
              leafTopics.push(cs);
            }
          });
        } else {
          leafTopics.push(st);
        }
      }
    });
    return leafTopics.length > 0 ? leafTopics : selectedTopics;
  };

  const getVaultBreakdown = (count: number) => {
    if (count === 65) {
      // SSOT Standard Topic Pack (Rule T & SSOT_VAULT_QUOTAS): 35 Exam + 30 Practice (20 Core Practice + 10 Foundation HOTS)
      return { practice: 30, exam: 35, corePractice: 20, foundation: 10 };
    } else if (count === 80) {
      return { practice: 30, exam: 50, corePractice: 20, foundation: 10 };
    } else if (count === 60) {
      return { practice: 25, exam: 35 };
    } else if (count === 30) {
      return { practice: 18, exam: 12 };
    } else if (count === 50) {
      return { practice: 20, exam: 30 };
    } else if (count === 90) {
      return { practice: 30, exam: 60, corePractice: 20, foundation: 10 };
    } else {
      const practice = Math.min(30, Math.round(count * 0.46));
      const exam = Math.max(0, count - practice);
      return { practice, exam };
    }
  };

  const getTotalTargetQuestions = (): number => {
    const fallbackCount = typeof defaultPerTopicCount === 'number' ? defaultPerTopicCount : (parseInt(String(defaultPerTopicCount), 10) || (questionType === 'subjective' ? 10 : 65));
    if (selectedTopics.length <= 1) {
      return fallbackCount;
    }
    const promptTopics = getPromptTargetTopics();
    if (topicWeightageMode === 'custom_counts') {
      return promptTopics.reduce((sum, top) => {
        const k = topicKey(top);
        const raw = topicCustomCounts[k];
        const val = typeof raw === 'number' ? raw : (raw !== undefined && raw !== '' ? (parseInt(String(raw), 10) || fallbackCount) : fallbackCount);
        return sum + val;
      }, 0);
    }
    return promptTopics.length * fallbackCount;
  };

  const getEffectiveTopicCounts = (scope: 'all' | 'practice_only' | 'exam_only' = promptScope): Record<string, number> => {
    const map: Record<string, number> = {};
    const fallbackCount = typeof defaultPerTopicCount === 'number' ? defaultPerTopicCount : (parseInt(String(defaultPerTopicCount), 10) || (questionType === 'subjective' ? 10 : 65));
    const promptTopics = getPromptTargetTopics();
    promptTopics.forEach(t => {
      const k = topicKey(t);
      const raw = topicWeightageMode === 'custom_counts' ? topicCustomCounts[k] : undefined;
      const baseCount = typeof raw === 'number' ? raw : (raw !== undefined && raw !== '' ? (parseInt(String(raw), 10) || fallbackCount) : fallbackCount);
      if (questionType === 'objective') {
        const { practice, exam } = getVaultBreakdown(baseCount);
        if (scope === 'practice_only') {
          map[k] = practice;
        } else if (scope === 'exam_only') {
          map[k] = exam;
        } else {
          map[k] = baseCount;
        }
      } else {
        map[k] = baseCount;
      }
    });
    return map;
  };

  // Image Upload helper conversion
  const handleImageSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      setUploadedImageBase64(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setUploadedImageBase64(null);
    const fileInp = document.getElementById('questionImageInput') as HTMLInputElement;
    if (fileInp) fileInp.value = '';
  };

  const clearAllSelections = () => {
    setSelectedSubjects({});
    setSelectedChapters(new Set());
    setSelectedTopics([]);
    setTopicWeightageMap({});
    setTopicCustomCounts({});
    setTopicWeightageMode('custom_counts');
    setExtraPromptGuidance('');
    clearImage();
  };

  // Subject counts
  const getSelectedSubjectsList = () => Object.keys(selectedSubjects);
  const getSelectedSubjectsCount = () => getSelectedSubjectsList().length;

  const getWeightageMap = () => {
    const weightMap: Record<string, number> = {};
    let total = 0;
    const list = getSelectedSubjectsList();
    if (weightageMode === 'equal') {
      const eq = Math.floor(100 / (list.length || 1));
      list.forEach(s => {
        weightMap[s] = eq;
        total += eq;
      });
    } else {
      list.forEach(s => {
        const w = selectedSubjects[s]?.weightage || 0;
        weightMap[s] = w;
        total += w;
      });
    }
    return { weightMap, total };
  };

  const getTopicWeightageTotal = () => {
    return selectedTopics.reduce((sum, top) => {
      const raw = topicWeightageMap[topicKey(top)];
      const w = typeof raw === 'number' ? raw : (parseInt(String(raw), 10) || 0);
      return sum + (raw !== undefined && raw !== '' ? w : Math.floor(100 / (selectedTopics.length || 1)));
    }, 0);
  };

  const buildTopicsContextBlock = (countsMap: Record<string, number> | null) => {
    (window as any).questionContextLookup = {};
    const promptTopics = getPromptTargetTopics();
    return promptTopics.map((t, idx) => {
      const cid = 'CTX-' + String(idx + 1).padStart(3, '0');
      (window as any).questionContextLookup[cid] = {
        subject: t.subject || '',
        chapterName: t.chapterName || '',
        chapterNumber: t.chapterNumber || '',
        topic: t.topic || '',
        topicNumber: t.topicNumber || '',
        topicCode: t.topicCode || ''
      };
      const count = countsMap ? countsMap[topicKey(t)] : (t.targetQuestions || defaultPerTopicCount || 65);
      const countLine = (count !== null && count !== undefined) ? `\nMandatory questions to generate for this topic: ${count}` : '';
      const topicCodeLine = t.topicCode ? `\nTopic Code: ${t.topicCode}` : '';
      return `contextId: ${cid}\nSubject: ${t.subject || ''}\nChapter: ${t.chapterName || ''}\nChapter Number: ${t.chapterNumber || ''}\nTopic: ${t.topic || ''}\nTopic Number: ${t.topicNumber || ''}${topicCodeLine}${countLine}`;
    }).join('\n\n');
  };

  const buildCustomGuidanceInstruction = () => {
    if (!extraPromptGuidance.trim()) return '';
    return `
========================================
EXACT TEXTBOOK REFERENCES & CUSTOM CURRICULUM GUIDANCE:
========================================
The educator has provided specific textbook page references and syllabus alignment instructions below:
"${extraPromptGuidance.trim()}"

CRITICAL MANDATE:
- Strictly align all questions, terminology, notations, definitions, and scope with these textbook references.
- Adhere strictly to the specified page numbers, in-text activities, exercises, or topic boundaries mentioned above.
- Do NOT generate questions outside this prescribed textbook scope.
`;
  };

  const buildImageInstruction = () => {
    return `
========================================
OPTIONAL ATTACHED SCREENSHOTS / DIAGRAMS AS ADDED REFERENCE (IMPORTANT BUT NON-EXCLUSIVE):
========================================
Please check if the user has attached or pasted any textbook screenshots, diagrams, or page images alongside this prompt in the chat:
1. IF SCREENSHOTS / IMAGES ARE ATTACHED IN THE CHAT:
   - Treat them as an IMPORTANT ADDED REFERENCE (NOT EXCLUSIVE):
     * The attached image provides authentic textbook context, exact diagrams, electron dot structures, tables, and specific activity nuances that may not be fully captured in generic syllabus lists.
     * Incorporate and align questions with the terminology, diagrams, formulas, and examples shown in the screenshot.
     * Do NOT restrict questions exclusively to only what is visible on that single page or snippet — you MUST still generate the full question quota across the entire designated topic(s), using the attached screenshot to anchor and enhance textbook fidelity.
     * Tag any questions directly drawn from or referencing the attached screenshot with "source": "image_extracted".
2. IF NO SCREENSHOTS OR IMAGES ARE ATTACHED:
   - Simply ignore this image directive and generate all questions with 100% fidelity to the standard curriculum syllabus, chapter topics, and textbook guidelines specified in this prompt.
`;
  };

  // Compile prompt string
  const compilePrompt = (type: 'objective' | 'subjective', scope: 'all' | 'practice_only' | 'exam_only' = promptScope) => {
    if (!selectedBoard || !selectedClass || getSelectedSubjectsCount() === 0 || selectedTopics.length === 0) {
      return '';
    }

    const subj = getSelectedSubjectsList()[0] || '';
    const isMath = /math|algebra|geometry|ganit/i.test(subj);
    const isFoundation = examCategory === 'foundation';
    const topicCounts = getEffectiveTopicCounts(scope);
    const promptTopics = getPromptTargetTopics();
    const effectiveTargetQs = Object.values(topicCounts).reduce((sum, c) => sum + (Number(c) || 0), 0) || 10;
    const ctx = buildTopicsContextBlock(topicCounts);

    let requirementsSection = '';
    if (paramRequirements) {
      requirementsSection = `\n========================================\nCONSOLIDATED STUDENT REQUESTED REQUIREMENTS:\n========================================\nPlease generate questions specifically matching these student requested targets:\n${paramRequirements.split(', ').map(r => `- ${r}`).join('\n')}\n`;
    }

    const isQualitativeSelection = promptTopics.length > 0 && promptTopics.every(t => 
      isTopicPurelyQualitative(t.topicCode, t.chapterName, t.subject)
    );

    const isCalculativeTopic = !isQualitativeSelection && (isMath || promptTopics.some(t => {
      const text = `${t.subject || ''} ${t.chapterName || ''} ${t.topic || ''}`.toLowerCase();
      return /physic|motion|force|gravitat|light|reflection|refraction|electric|current|circuit|sound|work|energy|power|heat|thermodynamic|optics|lens|mirror|wave|mole concept|stoichiometr|density|pressure|floatation|kinematics|fluid|magnetic/i.test(text);
    }));

    const allowNumericals = !isQualitativeSelection && (isMath || includeNumericals);

    const buildBatchInstruction = (total: number) => {
      const scopeTag = scope === 'practice_only' 
        ? ' (ALL tagged "vault": "practice")' 
        : (scope === 'exam_only' ? ' (ALL tagged "vault": "exam")' : '');
      if (outputFormat === 'json_file') {
        return `========================================
OUTPUT FORMAT (DOWNLOADABLE .JSON FILE REQUIRED):
========================================
TOTAL QUESTIONS TO GENERATE: EXACTLY ${total} questions across ${promptTopics.length} topic(s)${scopeTag}.
⚠️ CRITICAL ENFORCEMENT RULES:
1. DO NOT PRINT RAW JSON IN CHAT: Do NOT output the JSON array in your chat text response.
2. PYTHON MULTI-STEP FILE GENERATION: Use Python to build the questions one topic (contextId) per step so nothing is truncated, merge all ${total} questions into a single master JSON array, and export the final result as a single downloadable \`.json\` file (using \`json.dump(..., ensure_ascii=False, indent=2)\`).
3. BUILT-IN PYTHON QUALITY GATE BEFORE EXPORT: Run automated assertions in Python before saving the file:
   - Exact total count == ${total} and exact per-topic & per-vault quotas (Practice vs Exam).
   - Zero duplicate or near-duplicate options in every OSC/OMC/ONE question.
   - Option quality: keep all 4 options plausible and structurally natural (avoid 1–2 word stub distractors vs long correct sentences, and zero cost/silly filler like "cheaper than" or "random guess").
   - OAR answer-key balance: at most 50% of OAR questions per topic may have correctAnswer "A"; balance across B, C, and D.
   - Zero SVG label leakage: never print the exact correct answer inside <svg><text> nodes (use '?' for unknowns).
   - Exact verbatim match of \`correctAnswer\` / \`correctAnswers\` against \`options\` (and valid \`A\`/\`B\`/\`C\`/\`D\` for OAR).
   - Non-empty, clear 2–3 line \`solution\` on every question (at least 2 complete sentences, NO terse one-liners, and NO boilerplate headings).
4. SINGLE COMPLETE FILE: Export all ${total} questions together in ONE downloadable \`.json\` file.`;
      }
      return `========================================
OUTPUT FORMAT (STRICT MARKDOWN JSON CODE BOX REQUIRED):
========================================
TOTAL QUESTIONS TO GENERATE: EXACTLY ${total} questions across ${promptTopics.length} topic(s)${scopeTag}.
Output ALL ${total} questions enclosed within a SINGLE Markdown JSON code block:
\`\`\`json
[
  ...
]
\`\`\`
⚠️ CRITICAL ENFORCEMENT RULES:
1. STRICT MARKDOWN CODE BLOCK: You MUST enclose the entire JSON output inside \`\`\`json and \`\`\` code fences so that the response renders inside a single copyable code box.
2. ZERO CONVERSATIONAL TEXT / ZERO PREAMBLE: Do NOT output any introductory text, conversational pleasantries, markdown titles, or explanations before or after the code block. Start your response immediately with \`\`\`json on line 1 and end with \`\`\` on the final line.
3. SINGLE COMPLETE SUITE: DO NOT split across multiple turns or ask the user to type "NEXT". Generate all ${total} questions completely in this single code box.`;
    };

    const isGeometryTopic = isMath || promptTopics.some(t => {
      const text = `${t.subject || ''} ${t.chapterName || ''} ${t.topic || ''}`.toLowerCase();
      return /geometr|triangle|quadrilateral|circle|congruen|similarity|pythagor|parallel line|transversal|altitude|median|area|trigonometr|mensuration|chord|tangent|rhombus|trapez|parallelogram|sector|segment|incenter|circumcenter|coordinate|graph|angle/i.test(text);
    });

    const buildVectorFigureInstruction = () => {
      if (!isGeometryTopic) return '';
      return `
========================================
MANDATORY VECTOR SVG FIGURE INSTRUCTIONS (GEOMETRY & DIAGRAM TOPICS):
========================================
⚠️ ZERO-TOLERANCE FIGURE-STEM LABEL IDENTITY & DIAGRAM INTEGRITY MANDATE:
AT LEAST 70% TO 80% OF ALL QUESTIONS GENERATED FOR THIS TOPIC MUST CONTAIN AN EMBEDDED <svg> VECTOR DIAGRAM DIRECTLY IN THE "text" FIELD!
Do NOT generate word-only definitions or text-only questions when the textbook standard (e.g. Congruence of Triangles, Tests SSS/SAS/ASA/AAS/Hypotenuse-Side, Corresponding parts c.p.c.t./c.s.c.t., Parallel lines & transversals, Circle chords & radii) uses diagrams to test visual reasoning.

CRITICAL RULES FOR FIGURES & LABELS (NEVER HALLUCINATE OR SWAP LABELS):
1. 100% FIGURE & STEM LABEL IDENTITY (ABSOLUTE RULE):
   - EVERY vertex, line, and angle label in the <svg> MUST 100% IDENTICALLY MATCH the exact names specified in your question stem!
   - If the question stem states "In \\(\\triangle PQR\\) and \\(\\triangle LMN\\)", Triangle 1 in the SVG MUST have vertices P, Q, R, and Triangle 2 MUST have vertices L, M, N.
   - ABSOLUTELY NEVER output generic letters (e.g., A, B, C) when the question text mentions other names (such as PQR, LMN, XYZ, DEF)!
   - ABSOLUTELY NEVER copy labels from few-shot examples without updating them to match your question's exact polygon vertices!
   - If the question mentions "quadrilateral ABCD", the SVG polygon must have vertices A, B, C, D in cyclic order.
2. CORRESPONDENCE OF VERTICES:
   - When \\(\\triangle PQR \\cong \\triangle LMN\\), arrange corresponding vertices in matching relative positions:
     * Triangle 1 apex: P  <-->  Triangle 2 apex: L
     * Triangle 1 bottom-left: Q  <-->  Triangle 2 bottom-left: M
     * Triangle 1 bottom-right: R  <-->  Triangle 2 bottom-right: N
3. ZERO LABEL COLLISION & STRICT SPATIAL CLEARANCE (MINIMUM 35px SPACING):
   - When rendering two side-by-side triangles in viewBox='0 0 320 150':
     * Triangle 1: x coordinates MUST span from 25 to 135 (width ~110px).
     * Triangle 2: x coordinates MUST span from 185 to 295 (width ~110px).
     * NOTICE THE 50px SEPARATION GAP between x=135 and x=185. This guarantees that bottom-right vertex of Triangle 1 and bottom-left vertex of Triangle 2 never collide!
     * Vertex labels MUST be placed outside the polygon boundary:
       - Top apex (e.g. x=80, y=30): place label at x='80' y='18' text-anchor='middle'
       - Bottom-left (e.g. x=25, y=125): place label at x='12' y='138'
       - Bottom-right (e.g. x=135, y=125): place label at x='142' y='138'
       - Triangle 2 apex (e.g. x=240, y=30): place label at x='240' y='18' text-anchor='middle'
       - Triangle 2 bottom-left (e.g. x=185, y=125): place label at x='172' y='138'
       - Triangle 2 bottom-right (e.g. x=295, y=125): place label at x='302' y='138'
     * ABSOLUTELY NEVER place two labels closer than 30px to each other (e.g., placing two labels at x=155 and x=165 is strictly forbidden as they merge into "CQ")!
4. SVG Syntax & Escaping:
   - ALWAYS use single quotes (') for all SVG attributes (e.g., viewBox='0 0 320 150' stroke='#2563eb' fill='none'). This prevents JSON double-quote string termination bugs.
   - Use high-contrast colors: Primary blue stroke='#2563eb', Green stroke='#16a34a', Red stroke='#dc2626', Amber stroke='#f59e0b', and fill='rgba(37,99,235,0.08)'.
   - Vertex Labels: <text x='80' y='18' font-size='13' font-weight='bold' text-anchor='middle' fill='currentColor'>A</text>
   - Equal Sides Tick Marks: Draw small tick lines across sides (<line x1='50' y1='75' x2='60' y2='80' stroke='#dc2626' stroke-width='2.5'/>)
   - Equal Angles: Draw arc paths (<path d='M 120 125 A 15 15 0 0 0 127 113' fill='none' stroke='#f59e0b' stroke-width='2'/>)
   - Right Angles (90°): Draw small square corner (<path d='M 40 115 L 55 115 L 55 130' fill='none' stroke='#dc2626' stroke-width='1.5'/>)

CONCRETE FEW-SHOT SVG EXAMPLES FOR GEOMETRY TOPICS:

Example 1: Single Choice MCQ (OSC) with Congruence Diagram:
{
  "contextId": "CTX-001",
  "type": "OSC",
  "vault": "practice",
  "text": "In the given figure, identical marks indicate congruent parts of \\\\(\\\\triangle ABC\\\\) and \\\\(\\\\triangle DEF\\\\). By which test are the two triangles congruent?\\n<svg viewBox='0 0 320 150' width='100%' style='max-width:320px;height:auto;display:block;margin:10px auto;'><polygon points='25,125 80,30 135,125' fill='rgba(37,99,235,0.08)' stroke='#2563eb' stroke-width='2'/><polygon points='185,125 240,30 295,125' fill='rgba(37,99,235,0.08)' stroke='#2563eb' stroke-width='2'/><line x1='50' y1='75' x2='60' y2='80' stroke='#dc2626' stroke-width='2.5'/><line x1='210' y1='75' x2='220' y2='80' stroke='#dc2626' stroke-width='2.5'/><line x1='75' y1='122' x2='75' y2='128' stroke='#16a34a' stroke-width='2.5'/><line x1='85' y1='122' x2='85' y2='128' stroke='#16a34a' stroke-width='2.5'/><line x1='235' y1='122' x2='235' y2='128' stroke='#16a34a' stroke-width='2.5'/><line x1='245' y1='122' x2='245' y2='128' stroke='#16a34a' stroke-width='2.5'/><path d='M 120 125 A 15 15 0 0 0 127 113' fill='none' stroke='#f59e0b' stroke-width='2'/><path d='M 280 125 A 15 15 0 0 0 287 113' fill='none' stroke='#f59e0b' stroke-width='2'/><text x='80' y='18' font-size='13' font-weight='bold' text-anchor='middle' fill='currentColor'>A</text><text x='12' y='138' font-size='13' font-weight='bold' fill='currentColor'>B</text><text x='142' y='138' font-size='13' font-weight='bold' fill='currentColor'>C</text><text x='240' y='18' font-size='13' font-weight='bold' text-anchor='middle' fill='currentColor'>D</text><text x='172' y='138' font-size='13' font-weight='bold' fill='currentColor'>E</text><text x='302' y='138' font-size='13' font-weight='bold' fill='currentColor'>F</text></svg>",
  "options": ["SAS (Side-Angle-Side) Test", "SSS (Side-Side-Side) Test", "ASA (Angle-Side-Angle) Test", "Hypotenuse-Side Test"],
  "correctAnswer": "SAS (Side-Angle-Side) Test",
  "solution": "From the markings in the figure:\\n1. Side \\\\(AB \\\\cong DE\\\\) (single tick)\\n2. Side \\\\(BC \\\\cong EF\\\\) (double tick)\\n3. Included angle \\\\(\\\\angle B \\\\cong \\\\angle E\\\\) (arc)\\nTherefore, \\\\(\\\\triangle ABC \\\\cong \\\\triangle DEF\\\\) by SAS test.",
  "difficulty": "medium",
  "bloomLevel": "Apply",
  "conceptTag": "SAS Congruence Test"
}

Example 2: Numerical / Measurement MCQ (ONE) with Corresponding Parts Figure:
{
  "contextId": "CTX-001",
  "type": "ONE",
  "vault": "practice",
  "text": "In the given figure, \\\\(\\\\triangle LMN \\\\cong \\\\triangle XYZ\\\\). If \\\\(LM = 7\\\\text{ cm}\\\\), \\\\(MN = 9\\\\text{ cm}\\\\), and \\\\(LN = 12\\\\text{ cm}\\\\), find the length of side \\\\(XZ\\\\):\\n<svg viewBox='0 0 320 140' width='100%' style='max-width:320px;height:auto;display:block;margin:10px auto;'><polygon points='25,120 85,25 135,120' fill='none' stroke='#2563eb' stroke-width='2'/><polygon points='185,120 245,25 295,120' fill='none' stroke='#2563eb' stroke-width='2'/><text x='85' y='18' font-size='13' font-weight='bold' text-anchor='middle' fill='currentColor'>L</text><text x='12' y='132' font-size='13' font-weight='bold' fill='currentColor'>M</text><text x='142' y='132' font-size='13' font-weight='bold' fill='currentColor'>N</text><text x='245' y='18' font-size='13' font-weight='bold' text-anchor='middle' fill='currentColor'>X</text><text x='172' y='132' font-size='13' font-weight='bold' fill='currentColor'>Y</text><text x='302' y='132' font-size='13' font-weight='bold' fill='currentColor'>Z</text></svg>",
  "options": ["7 cm", "9 cm", "12 cm", "19 cm"],
  "correctAnswer": "12 cm",
  "solution": "Since \\\\(\\\\triangle LMN \\\\cong \\\\triangle XYZ\\\\), corresponding sides (c.s.c.t.) are congruent. Side \\\\(XZ\\\\) corresponds to \\\\(LN\\\\), so \\\\(XZ = LN = 12\\\\text{ cm}\\\\).",
  "difficulty": "easy",
  "bloomLevel": "Understand",
  "conceptTag": "Corresponding Sides of Congruent Triangles"
}
`;
    };

    const buildNegativeConstraints = () => {
      return `========================================
CRITICAL NEGATIVE CONSTRAINTS (ZERO-TOLERANCE RULES):
========================================
1. ZERO UNATTACHED PHANTOM FIGURES: If a question references a diagram (e.g. "as shown in the figure", "in the given figure", "observe the diagram"), it MUST embed the complete <svg> vector diagram directly in the "text" field. Never generate text referring to a figure without providing the SVG figure.
2. ZERO TEXT-ONLY EVASION ON GEOMETRY: For topics involving geometric shapes, congruence, similarity, angles, parallel lines, or circles, do NOT evade diagrams by writing abstract word definitions. You MUST embed vector SVG diagrams for at least 70% of the questions.
3. STRICT 100% FIGURE & STEM LABEL IDENTITY (ZERO HALLUCINATION):
   - Every polygon vertex, point, segment, and angle label in the <svg> MUST IDENTICALLY MATCH the exact names specified in the question stem text.
   - If the stem states "In \\(\\triangle PQR\\) and \\(\\triangle LMN\\)", the SVG MUST use vertices P, Q, R and L, M, N. NEVER output generic letters (e.g. A, B, C) when the question text mentions other names!
   - Ensure a 50px gap between side-by-side shapes (e.g. Triangle 1 right at x=135, Triangle 2 left at x=185) so vertex labels NEVER collide or overlap.
4. ZERO DUMMY OR LAZY OPTIONS: Every distractor option must be a plausible, realistic scientific/mathematical choice. NEVER output "None of these", "All of the above", "Both A and B", "Option A", or placeholder text.
5. STRICT MATH ESCAPING: Wrap all math expressions in \\( ... \\) with double-escaped backslashes. Wrap chemical formulas in \\ce{...}.
6. RANDOMIZE CORRECT ANSWER KEYS: Distribute correct answers evenly across index 0, 1, 2, 3 (A, B, C, D). Do NOT always place the correct answer as Option A.
7. ZERO OUT-OF-GRADE / ZERO INVENTED STOICHIOMETRY: Strictly DO NOT invent complex organic molar mass conversions, college-level stoichiometry, or artificial calculations for Class ${selectedClass}. Keep all questions strictly within the prescribed ${selectedBoard} Class ${selectedClass} curriculum.
8. STRICT ZERO DUPLICATE OR NEAR-DUPLICATE OPTIONS (MUTUALLY EXCLUSIVE CHOICES):
   - In EVERY multiple-choice question (OSC, OMC, ONE), all 4 options MUST be strictly unique, mutually exclusive, and distinct in concept, value, and wording.
   - NEVER repeat the same option twice under any circumstances (e.g., repeating Option A as Option C).
   - NEVER generate near-identical variations differing by only 1-2 filler words, minor phrasing, articles ("the", "a"), or trailing punctuation (e.g., "Increases in volume" vs "Increases with volume" or "Photosynthesis" vs "Photosynthesis.").
   - For numerical questions (ONE), all 4 options MUST be distinctly different numerical values (e.g., [12, 18, 24, 30] - NEVER [12, 12.0, 14, 16] or duplicate numbers).
9. PSYCHOMETRIC OPTION-LENGTH PARITY & PARALLELISM (ZERO LONGEST-OPTION CUE):
   - All 4 options in OSC/OMC MUST be balanced in length, specificity, and grammatical structure.
   - Avoid writing a 2–3 line detailed correct option paired with 1–2 word stub distractors; keep distractors plausible and substantive (concise single-letter or numeric options are fine when all options fit that format).
   - NEVER make the correct option an odd-one-out (e.g., 1 text sentence vs 3 single numbers, or 1 long clause vs 3 single words).
10. ZERO NON-ACADEMIC, SILLY, OR COST-CLICHÉ DISTRACTORS:
   - Every distractor MUST represent a plausible, grade-appropriate scientific or mathematical misconception.
   - NEVER write cost/price fillers (e.g. "cheaper than wood", "more expensive than gold", "too expensive") on non-financial questions, or joke/boilerplate text (e.g. "random guess", "dead metal", "growth-irrelevant", "Central biological element in Chapter...").
11. OAR (ASSERTION & REASON) ANSWER-KEY BALANCE:
   - NEVER default OAR questions to 80% "A". Distribute OAR answers across A, B, C, and D (at most 50% "A" per topic).
12. ZERO FIGURE SVG ANSWER LEAKAGE:
   - In diagram/SVG questions, NEVER print the correct answer verbatim inside <svg><text> labels. Replace the asked quantity/label in the SVG with '?' or an unknown marker.`;
    };

    if (type === 'objective') {
      const easyC = Math.round((isFoundation ? 0.10 : 0.30) * effectiveTargetQs);
      const medC = Math.round((isFoundation ? 0.40 : 0.50) * effectiveTargetQs);
      const hardC = Math.max(0, effectiveTargetQs - easyC - medC);

      // Canonical Question Types across all levels:
      const canonicalTypeGuide = allowNumericals ? `
========================================
4 CANONICAL OBJECTIVE QUESTION FORMATS (NO TYPE-IN / NO OPTIONLESS QUESTIONS):
========================================
1. Single Choice MCQ (type: "OSC"): 4 mutually distinct, non-overlapping options (ZERO duplicate or near-identical options), exactly 1 correct answer. Use "OSC" for BOTH conceptual and numerical problems (with 4 distinctly different numerical options).
   Example (Conceptual): { "contextId":"CTX-001", "type":"OSC", "vault":"practice", "text":"Question text...", "options":["Option A","Option B","Option C","Option D"], "correctAnswer":"Option B", "solution":"Step-by-step reasoning...", "difficulty":"easy", "bloomLevel":"Remember", "conceptTag":"..." }
   Example (Numerical): { "contextId":"CTX-001", "type":"OSC", "vault":"practice", "text":"Calculate the value of... in standard units:", "options":["12.5","24.5","36.5","48.5"], "correctAnswer":"24.5", "solution":"Using the standard relation between the quantities, we first express the unknown in terms of the given values. Substituting the values into the formula yields \\\\(\\\\frac{49}{2} = 24.5\\\\) in standard units. Hence, 24.5 is the correct answer.", "difficulty":"medium", "bloomLevel":"Apply", "conceptTag":"..." }

2. Multiple Choice MCQ (type: "OMC"): 4 mutually distinct options (ZERO duplicate or near-identical options), 2 or more correct answers.
   Example: { "contextId":"CTX-001", "type":"OMC", "vault":"exam", "text":"Which of the following are properties of...?", "options":["Option A","Option B","Option C","Option D"], "correctAnswers":["Option A","Option C"], "solution":"Detailed explanation...", "difficulty":"hard", "bloomLevel":"Analyze", "conceptTag":"..." }

3. True / False (type: "OTF"): Evaluates conceptual facts or rules.
   Example: { "contextId":"CTX-001", "type":"OTF", "vault":"practice", "text":"Statement to evaluate...", "options":["True","False"], "correctAnswer":"True", "solution":"Why it is true/false...", "difficulty":"easy", "bloomLevel":"Remember", "conceptTag":"..." }

4. Assertion & Reason (type: "OAR"): Evaluates logical cause-and-effect.
   Example: { "contextId":"CTX-001", "type":"OAR", "vault":"practice", "text":"Assertion (A): ...\\nReason (R): ...", "correctAnswer":"A", "solution":"Explain why both are true and R explains A...", "difficulty":"medium", "bloomLevel":"Analyze", "conceptTag":"..." }
   * Canonical Answer Rules for OAR: "A" = Both true & R explains A | "B" = Both true & R does NOT explain A | "C" = A true & R false | "D" = A false & R true. Do NOT include options array for assertion_reason.

⚠️ STRICTLY FORBIDDEN TYPES: NEVER generate type-in / integer-input / fill-in-the-blank questions ("ONE", "OFB", "numerical", "fill_blanks"). ALL numerical questions MUST use "type": "OSC" with 4 distinct numerical options.
` : `
========================================
4 CANONICAL OBJECTIVE QUESTION FORMATS (THEORY & CONCEPTUAL ONLY):
========================================
1. Single Choice MCQ (type: "OSC"): 4 mutually distinct, non-overlapping options (ZERO duplicate or near-identical options), exactly 1 correct answer.
   Example: { "contextId":"CTX-001", "type":"OSC", "vault":"practice", "text":"Question text...", "options":["Option A","Option B","Option C","Option D"], "correctAnswer":"Option B", "solution":"Step-by-step reasoning...", "difficulty":"easy", "bloomLevel":"Remember", "conceptTag":"..." }

2. Multiple Choice MCQ (type: "OMC"): 4 mutually distinct options (ZERO duplicate or near-identical options), 2 or more correct answers.
   Example: { "contextId":"CTX-001", "type":"OMC", "vault":"exam", "text":"Which of the following are properties of...?", "options":["Option A","Option B","Option C","Option D"], "correctAnswers":["Option A","Option C"], "solution":"Detailed explanation...", "difficulty":"hard", "bloomLevel":"Analyze", "conceptTag":"..." }

3. True / False (type: "OTF"): Evaluates conceptual facts or rules.
   Example: { "contextId":"CTX-001", "type":"OTF", "vault":"practice", "text":"Statement to evaluate...", "options":["True","False"], "correctAnswer":"True", "solution":"Why it is true/false...", "difficulty":"easy", "bloomLevel":"Remember", "conceptTag":"..." }

4. Assertion & Reason (type: "OAR"): Evaluates logical cause-and-effect.
   Example: { "contextId":"CTX-001", "type":"OAR", "vault":"practice", "text":"Assertion (A): ...\\nReason (R): ...", "correctAnswer":"A", "solution":"Explain why both are true and R explains A...", "difficulty":"medium", "bloomLevel":"Analyze", "conceptTag":"..." }
   * Canonical Answer Rules for OAR: "A" = Both true & R explains A | "B" = Both true & R does NOT explain A | "C" = A true & R false | "D" = A false & R true. Do NOT include options array for assertion_reason.
`;

      let vaultPartitionGuide = '';
      if (scope === 'practice_only') {
        vaultPartitionGuide = allowNumericals ? `
========================================
PARTITION REQUIREMENT (PRACTICE VAULT ONLY - FAST BATCH 1):
========================================
For this batch, generate EXACTLY ${effectiveTargetQs} QUESTIONS tagged strictly into the 🟢 PRACTICE VAULT:
1. 🟢 PRACTICE VAULT ("vault": "practice") — EXACTLY ${effectiveTargetQs} QUESTIONS:
   - "vault": "practice" MUST be specified on EVERY question object.
   - Dedicated for student self-paced practice, concept mastery, and spaced repetition (SRS).
   - Distribution: Foundation & Recall (~30%) + Conceptual Reasoning (~40%) + Numerical & Application (~30%).
   - Mix: OSC, OMC, OTF, OAR, ONE.
   - ZERO questions in exam vault for this batch. All ${effectiveTargetQs} questions must be tagged "vault": "practice".
` : `
========================================
PARTITION REQUIREMENT (PRACTICE VAULT ONLY - FAST BATCH 1 - ZERO NUMERICALS):
========================================
For this batch, generate EXACTLY ${effectiveTargetQs} QUESTIONS tagged strictly into the 🟢 PRACTICE VAULT:
1. 🟢 PRACTICE VAULT ("vault": "practice") — EXACTLY ${effectiveTargetQs} QUESTIONS:
   - "vault": "practice" MUST be specified on EVERY question object.
   - Dedicated for student self-paced practice, concept mastery, and spaced repetition (SRS).
   - Distribution: Foundation & Recall (~35%) + Conceptual Reasoning (~40%) + Application & Mechanisms (~25%).
   - Mix: OSC, OMC, OTF, OAR. (NO ONE / NO NUMERICALS).
   - ZERO questions in exam vault for this batch. All ${effectiveTargetQs} questions must be tagged "vault": "practice".
`;
      } else if (scope === 'exam_only') {
        vaultPartitionGuide = allowNumericals ? `
========================================
EXAM VAULT PARTITION REQUIREMENT (FAST BATCH 2):
========================================
For this batch, generate EXACTLY ${effectiveTargetQs} QUESTIONS tagged strictly into the 🔵 EXAM VAULT:
2. 🔵 EXAM VAULT ("vault": "exam") — EXACTLY ${effectiveTargetQs} QUESTIONS:
   - "vault": "exam" MUST be specified on EVERY question object.
   - Reserved exclusively for teacher classroom tests, chapter tests, and scheduled term exams (must be fresh and unseen by students).
   - Distribution: Core Recall (~25%) + Conceptual Reasoning (~40%) + Numerical & Higher Application (~35%).
   - Mix: OSC, OMC, OTF, OAR, ONE.
   - ZERO questions in practice vault for this batch. All ${effectiveTargetQs} questions must be tagged "vault": "exam".
` : `
========================================
EXAM VAULT PARTITION REQUIREMENT (FAST BATCH 2 - ZERO NUMERICALS):
========================================
For this batch, generate EXACTLY ${effectiveTargetQs} QUESTIONS tagged strictly into the 🔵 EXAM VAULT:
2. 🔵 EXAM VAULT ("vault": "exam") — EXACTLY ${effectiveTargetQs} QUESTIONS:
   - "vault": "exam" MUST be specified on EVERY question object.
   - Reserved exclusively for teacher classroom tests, chapter tests, and scheduled term exams (must be fresh and unseen by students).
   - Distribution: Core Recall (~30%) + Conceptual Reasoning (~40%) + Applied Scenarios (~30%).
   - Mix: OSC, OMC, OTF, OAR. (NO ONE / NO NUMERICALS).
   - ZERO questions in practice vault for this batch. All ${effectiveTargetQs} questions must be tagged "vault": "exam".
`;
      } else {
        const totalPractice = promptTopics.reduce((sum, t) => {
          const cnt = topicCounts[topicKey(t)] || (Number(defaultPerTopicCount) || 65);
          return sum + getVaultBreakdown(cnt).practice;
        }, 0);
        const totalExam = effectiveTargetQs - totalPractice;
        const practicePct = Math.round((totalPractice / (effectiveTargetQs || 1)) * 100);
        const examPct = 100 - practicePct;
        const topicHeader = promptTopics.length === 1
          ? `For each topic (EXACTLY ${effectiveTargetQs} Questions Total), generate and tag questions strictly into the 2 Storage Vaults:`
          : `For each topic, generate and tag questions strictly into the 2 Storage Vaults matching the per-topic quotas specified below (EXACTLY ${effectiveTargetQs} Questions Total across ${promptTopics.length} topics):`;

        vaultPartitionGuide = allowNumericals ? `
========================================
UNIVERSAL 2-VAULT PARTITION REQUIREMENT (SINGLE COMPETITIVE QUALITY STANDARD):
========================================
${topicHeader}
1. 🟢 PRACTICE VAULT ("vault": "practice") — EXACTLY ${totalPractice} QUESTIONS TOTAL (~${practicePct}%):
   - Dedicated for student self-paced adaptive practice, concept mastery, and spaced repetition (includes 20 Core Adaptive Practice + 10 High-Difficulty Foundation/HOTS reasoning questions per standard 65Q topic pack).
   - Distribution: Foundation & Recall (~30%) + Conceptual Reasoning (~40%) + Numerical & HOTS Application (~30%).
   - Mix: OSC, OMC, OTF, OAR, ONE.

2. 🔵 EXAM VAULT ("vault": "exam") — EXACTLY ${totalExam} QUESTIONS TOTAL (~${examPct}%):
   - Reserved exclusively for teacher classroom tests, chapter tests, and scheduled term exams (must be fresh and unseen by students).
   - Distribution: Core Recall (~25%) + Conceptual Reasoning (~40%) + Numerical & Higher Application (~35%).
   - Mix: OSC, OMC, OTF, OAR, ONE.
` : `
========================================
UNIVERSAL 2-VAULT PARTITION REQUIREMENT (THEORY ONLY - ZERO NUMERICALS):
========================================
${topicHeader}
1. 🟢 PRACTICE VAULT ("vault": "practice") — EXACTLY ${totalPractice} QUESTIONS TOTAL (~${practicePct}%):
   - Dedicated for student self-paced adaptive practice, concept mastery, and spaced repetition (includes 20 Core Adaptive Practice + 10 High-Difficulty Foundation/HOTS reasoning questions per standard 65Q topic pack).
   - Distribution: Foundation & Recall (~35%) + Conceptual Reasoning (~40%) + Application & Mechanisms (~25%).
   - Mix: OSC, OMC, OTF, OAR. (NO ONE / NO NUMERICALS).

2. 🔵 EXAM VAULT ("vault": "exam") — EXACTLY ${totalExam} QUESTIONS TOTAL (~${examPct}%):
   - Reserved exclusively for teacher classroom tests, chapter tests, and scheduled term exams (must be fresh and unseen by students).
   - Distribution: Core Recall (~30%) + Conceptual Reasoning (~40%) + Applied Scenarios (~30%).
   - Mix: OSC, OMC, OTF, OAR. (NO ONE / NO NUMERICALS).
`;
      }

      (window as any).lastPromptMeta = { mode: 'objective', totalQs: effectiveTargetQs, scope };

      let topicDistributionSummary = '\n\n========================================\nPER-TOPIC QUESTION ALLOCATION QUOTAS:\n========================================';
      promptTopics.forEach(tp => {
        const k = topicKey(tp);
        const cnt = topicCounts[k] || effectiveTargetQs;
        if (scope === 'practice_only') {
          topicDistributionSummary += `\n- ${tp.subject ? '[' + tp.subject + '] ' : ''}${tp.topic}: EXACTLY ${cnt} questions (PRACTICE VAULT ONLY - Batch 1 of 2)`;
        } else if (scope === 'exam_only') {
          topicDistributionSummary += `\n- ${tp.subject ? '[' + tp.subject + '] ' : ''}${tp.topic}: EXACTLY ${cnt} questions (EXAM VAULT ONLY - Batch 2 of 2)`;
        } else {
          const { practice, exam } = getVaultBreakdown(cnt);
          topicDistributionSummary += `\n- ${tp.subject ? '[' + tp.subject + '] ' : ''}${tp.topic}: EXACTLY ${cnt} questions (${practice} Practice/SRS + ${exam} Exam)`;
        }
      });

      const roleBlock = `========================================
ROLE AND PEDAGOGICAL OBJECTIVE
========================================
Act as an expert Master Educator and Curriculum Specialist under the ${selectedBoard} Class ${selectedClass} curriculum.

Generate a complete, scientifically balanced Question Suite of EXACTLY ${effectiveTargetQs} OBJECTIVE questions ${scope === 'practice_only' ? 'strictly for the PRACTICE VAULT (Batch 1 of 2) ' : (scope === 'exam_only' ? 'strictly for the EXAM VAULT (Batch 2 of 2) ' : '')}matching the per-topic quotas specified below.
${requirementsSection}`;

      const totalDetailsLine = scope === 'practice_only'
        ? `EXACTLY ${effectiveTargetQs} (PRACTICE VAULT ONLY - Batch 1 of 2)`
        : (scope === 'exam_only'
          ? `EXACTLY ${effectiveTargetQs} (EXAM VAULT ONLY - Batch 2 of 2)`
          : `EXACTLY ${effectiveTargetQs} (in ONE single complete JSON array)`);

      return `${roleBlock}
========================================
QUESTION BANK DETAILS:
========================================
- Board: ${selectedBoard}
- Class: ${selectedClass}
- Track: ${isFoundation ? 'Foundation / Olympiad (HOTS)' : 'Standard Curriculum'}
- Subject Mode: ${allowNumericals ? 'Numericals & Calculations Enabled' : 'Theory & Conceptual Only (Zero Numericals)'}
- Total Questions: ${totalDetailsLine}

${buildBatchInstruction(effectiveTargetQs)}

${vaultPartitionGuide}

${canonicalTypeGuide}
${topicDistributionSummary}

========================================
QUESTION GENERATION CONTEXT & TOPIC QUOTAS:
========================================
${ctx}

========================================
MANDATORY CONTEXT ID RULE
========================================
Use contextId CTX-001, CTX-002, etc. matching the context block. Do NOT repeat contextId.
${buildCustomGuidanceInstruction()}
${buildImageInstruction()}
${buildVectorFigureInstruction()}

========================================
CRITICAL RULES & LEVEL/SOURCE FIDELITY:
========================================
1. STRICT BOARD & CLASS LEVEL ALIGNMENT (MIDDLE & SECONDARY SCHOOL ONLY):
   - Every question MUST strictly fall within the official prescribed ${selectedBoard} Class ${selectedClass} textbook curriculum (NCERT / Balbharti).
   - PEDAGOGICAL CEILING: The target students are aged 13–15 in middle/secondary school. DO NOT exceed standard school-level curriculum.
   - ABSOLUTELY ZERO university, GATE, JEE-Advanced, MBBS/NEET, or M.Tech engineering concepts.
   - STRICTLY FORBIDDEN ADVANCED TERMS: Differential equations, Navier-Stokes, Hamiltonian/Schrödinger mechanics, relativistic physics, synchrotron radiation, crystal field splitting, Gibbs free energy, phytoremediation, hyperaccumulating plants, fluidized bed incinerators, activated carbon dioxin injection, industrial baghouses, leachate reverse osmosis, GFR podocyte ultrafiltration, potometer transpiration math, nerve impulse velocity math, supercomputing FLOPS conversions.
2. ZERO PLACEHOLDER, ZERO DUPLICATE OPTIONS & ZERO SYNTHETIC LOOPS POLICY:
   - NEVER generate dummy/placeholder options like "Option A", "None of these", or "All of the above". Every option MUST be an authentic, plausible scientific/mathematical choice.
   - STRICT ZERO DUPLICATE OPTIONS: Every option in the "options" array MUST be unique, mutually distinct, and non-overlapping. Under no circumstances should any question contain duplicate, identical, or near-identical options differing by only 1-2 words or minor phrasing.
   - NEVER generate repetitive template clones differing only by 1-2 filler words. Every question must test a distinct sub-concept, scenario, or variation.
3. RANDOMIZE CORRECT ANSWER KEY POSITIONS (ANTI-OPTION-A BIAS):
   - Distribute the correct answer position randomly and evenly across options A, B, C, and D (roughly 25% for each position). NEVER place the correct answer as Option A in majority of questions.
4. "correctAnswer" for single_mcq and true_false MUST be an exact verbatim string matching one of the items in "options".
5. For multiple_mcq: "correctAnswers" MUST be an array of exact matching strings copied from "options".
6. "correctAnswer" for assertion_reason MUST be exactly one of "A", "B", "C", or "D".
7. For numerical: "correctAnswer" MUST be a clean numeric string (e.g. "24.5", "10", "3:1"). Specify required unit in question text.
8. ${allowNumericals ? `STRICT GRADE-LEVEL & SYLLABUS REALISM (Class ${selectedClass}):
   - All numerical questions (ONE) MUST strictly match the formulas, concepts, and mathematical scope taught in prescribed ${selectedBoard} Class ${selectedClass} textbooks (NCERT / State Board).
   - ZERO HIGHER-GRADE OR UNIVERSITY HALLUCINATIONS: Strictly forbid introducing complex organic stoichiometry, multi-step chemical kinetics, or university-level formulas not taught in the Class ${selectedClass} textbook.
   - NEVER invent artificial numerical calculations or fake arithmetic problems on purely qualitative concepts (e.g. cell biology, taxonomy, tissue functions, bacterial fermentation, environmental management, disaster management, first aid). Only generate numericals where authentic, textbook-standard numerical problems exist for this specific topic and grade.` : `NUMERICAL QUESTIONS STRICTLY FORBIDDEN / ZERO FAKE ARITHMETIC (QUALITATIVE/THEORETICAL TOPIC):
   - Numericals (ONE) are COMPLETELY DISABLED for this qualitative topic. Strictly DO NOT generate any "numerical" (ONE) or arithmetic calculation questions.
   - Strictly DO NOT invent or fabricate artificial flow rates, methane extraction volumes, earthworm consumption mass, transpiration rates, lapse rates, stoichiometry, or synthetic physics equations for qualitative/biological concepts (environmental management, solid waste, disaster management, first aid, cell biology, taxonomy, microbes).
   - All questions MUST be purely conceptual, mechanistic, experimental, or factual questions using OSC, OMC, OTF, and OAR only.`}
9. MANDATORY ATTRIBUTES: Each question object MUST include:
   - "vault": "practice" | "exam"
   - "bloomLevel": "Remember" | "Understand" | "Apply" | "Analyze" | "Evaluate" | "Create"
   - "difficulty": "easy" | "medium" | "hard"
   - "examCategory": "${isFoundation ? 'foundation' : 'standard'}"
   - "conceptTag": "concise subtopic or concept name"
10. ZERO WEB CITATIONS & CLEAN TEXT: Strictly NEVER include web research citations, search footnotes, or citation tags (such as [cite: 1], [cite: 1, 2], [cite: ...]) in "text", "options", "solution", or any other field. All content must be clean, direct textbook prose.
11. Strict KaTeX Math Formatting: Use \\( ... \\) for inline math and \\[ ... \\] for display math. Double-escape all backslashes (\\\\frac, \\\\pi, \\\\theta). Wrap chemical formulas in \\ce{...}.
12. COMPETITIVE QUALITY & CLEAR 2–3 LINE SOLUTION STANDARD:
   - Every question across both vaults must meet competitive examination rigor (analytical depth, 4 plausible mutually exclusive options, zero trivial filler).
   - Every "solution" MUST be 2–3 lines long (at least 2–3 complete, informative sentences—NEVER a terse one-liner). Explain the underlying concept or formula, show the key reasoning or calculation steps, and clearly justify the correct answer in natural flowing prose.
   - Do NOT use 3-part labels or boilerplate headings like "(1) Core Principle", "(2) Step-by-Step Reasoning", or "(3) Final Conclusion".

========================================
CRITICAL JSON & MARKDOWN ESCAPING RULES:
========================================
1. STRICT MARKDOWN CODE BOX: Wrap the entire JSON response in a single \`\`\`json ... \`\`\` code block. Strictly NO markdown preamble, greetings, or text outside the code block.
2. Ensure valid JSON escaping for all quotes (\\\") and double backslashes for LaTeX (\\\\frac, \\\\times, \\\\pi, \\\\theta).
3. Do NOT use unescaped raw control characters inside string values.

${buildNegativeConstraints()}`;
    } else {
      let topicDistributionSummary = '\n\n========================================\nPER-TOPIC QUESTION ALLOCATION QUOTAS:\n========================================';
      promptTopics.forEach(tp => {
        const k = topicKey(tp);
        const cnt = topicCounts[k] || 10;
        topicDistributionSummary += `\n- ${tp.subject ? '[' + tp.subject + '] ' : ''}${tp.topic}: EXACTLY ${cnt} questions`;
      });

      const {
        isCBSE,
        isMH,
        boardFullName,
        officialTextbook,
        pyqGuideline,
        exclusionRule,
        samplePyq,
        sampleSource
      } = getBoardCurriculumPromptMeta(selectedBoard, selectedClass);

      const defCount = Math.max(1, Math.round(effectiveTargetQs * 0.25));
      const shortCount = Math.max(2, Math.round(effectiveTargetQs * 0.50));
      const longCount = Math.max(1, effectiveTargetQs - defCount - shortCount);

      const questionBreakdownInstruction = isMath ? `
========================================
MATHEMATICS SUBJECTIVE REQUIREMENTS (${effectiveTargetQs} Questions Total):
========================================
Generate EXACTLY ${effectiveTargetQs} authentic subjective mathematics questions strictly sourced from ${boardFullName}:
- 1-Mark short questions/formulas (type: "subjective_define", marks: 1, ${defCount} questions: direct formulas, statements of theorems, or definitions).
- 2-Mark short specific / reasoned problems (type: "numerical_short" or "subjective_short", marks: 2, ${shortCount} questions: 2-4 step calculations or proofs).
- 4-Mark long analytical / derivation problems (type: "numerical_long" or "subjective_long", marks: 4, ${longCount} questions: multi-step comprehensive problems, geometric proofs, or word problems).
- 100% AUTHENTIC TEXTBOOK PROBLEMS: Every question MUST be drawn directly from official ${officialTextbook} (${isMH ? 'Practice Sets, Problem Sets, and Solved Examples' : 'Exercises, In-text problems, and Solved Examples'}).
- Reference tagging: Specify the exact source in "sourceSection" (e.g., "${isMH ? 'Practice Set 2.1: Q3' : 'Exercise 3.2: Q4'}").
` : `
========================================
SCIENCE & GENERAL SUBJECTIVE REQUIREMENTS (${effectiveTargetQs} Questions Total):
========================================
Generate EXACTLY ${effectiveTargetQs} authentic subjective questions strictly sourced from ${boardFullName}:
- 1-Mark Definition / Laws / Principles (type: "subjective_define" or "subjective_laws", marks: 1, ${defCount} questions).
- 2-Mark Short Answers / Scientific Reasons / Distinguish Between / Short Notes (type: "subjective_short" or "subjective_reason" or "subjective_notes", marks: 2, ${shortCount} questions).
- 4-Mark Long Answers / Detailed Mechanisms / Experimental Setups / Derivations (type: "subjective_long", marks: 4, ${longCount} questions).
${allowNumericals ? `- For calculative physics/chemistry topics, include authentic textbook numericals ("numerical_short" 2M / "numerical_long" 4M) strictly matching ${officialTextbook}.` : '- ZERO INVENTED NUMERICALS: For qualitative/theoretical topics, strictly DO NOT generate any numerical problems. Focus exclusively on authentic conceptual questions.'}
`;

      (window as any).lastPromptMeta = { mode: 'subjective', totalQs: effectiveTargetQs };

      return `========================================
ROLE AND TARGET BOARD SPECIFICATION:
========================================
You are an official Senior Paper Setter and Curriculum Author for the ${boardFullName}.

Your mission is to generate EXACTLY ${effectiveTargetQs} authentic, textbook-verbatim subjective questions exclusively for:
- Target Board: ${selectedBoard} (${boardFullName})
- Target Class: ${selectedClass}
- Subject: ${subj}
- Target Scope: authentic high-yield questions (${effectiveTargetQs} Qs specified)
- Source Authority: ${officialTextbook}
${exclusionRule ? `- ${exclusionRule}` : ''}
${topicDistributionSummary}
${requirementsSection}
${questionBreakdownInstruction}

========================================
QUESTION GENERATION CONTEXT & TOPIC QUOTAS:
========================================
${ctx}

========================================
CRITICAL BOARD FIDELITY & ZERO-INVENTION RULES:
========================================
1. 100% BOARD-SPECIFIC EXCLUSIVITY:
   - All questions, terminology, notations, and expected model answers MUST strictly belong to ${selectedBoard}.
   - ${pyqGuideline}
   - NEVER mix or blend questions from other boards.

2. ABSOLUTELY ZERO INVENTED / SYNTHETIC QUESTIONS:
   - Every single question generated MUST be an authentic, real question sourced directly from official ${officialTextbook} (Chapter-End Exercises, In-Text questions ${isMH ? 'like "Can you tell?", "Use your brain power", "Think about it"' : ''}) or actual past ${selectedBoard} Board Exam papers.
   - Strictly DO NOT make up fictional hypothetical scenarios, imaginary stories, or artificial questions to fill counts.

3. ANSWERS VERBATIM & KEYWORD HIGHLIGHTING:
   - Answers MUST be 100% verbatim from standard prescribed ${officialTextbook}. Absolutely NO paraphrasing.
   - Embed key technical phrases inside HTML <mark>keyword</mark> tags directly within the model answer text string (e.g. "The <mark>acceleration due to gravity</mark> is...").
   - Separate each logical answer point on a new numbered line (1., 2., 3...) inside the "solution" string.

4. ACCURATE METADATA TAGGING:
   - Add "pyqInfo" with authentic board year (e.g., "${samplePyq}").
   - Add "sourceSection" indicating exact location (e.g., "${sampleSource}").

5. FORMULAS & KaTeX FORMATTING:
   - Use \\( ... \\) for inline math expressions with double-escaped backslashes (\\\\frac, \\\\times).
   - Wrap chemical formulas in \\ce{...} or standard notation.

${buildCustomGuidanceInstruction()}
${buildImageInstruction()}
${buildVectorFigureInstruction()}

========================================
CRITICAL JSON & MARKDOWN ESCAPING RULES:
========================================
1. STRICT MARKDOWN CODE BOX: Wrap the entire JSON array inside a single \`\`\`json ... \`\`\` code block. Strictly NO markdown preamble, greetings, or commentary outside the code block.
2. Double-escape backslashes in LaTeX (\\\\frac, \\\\pi, \\\\theta).
3. Do NOT use raw control characters inside string values.

========================================
OUTPUT FORMAT: Return the JSON array inside a Markdown JSON code block with schema:
========================================
\`\`\`json
[
  {
    "contextId": "CTX-001",
    "topicName": "Topic name from the context list",
    "type": "${allowNumericals ? 'subjective_define / subjective_laws / subjective_short / subjective_reason / subjective_notes / subjective_long / numerical_short / numerical_long' : 'subjective_define / subjective_laws / subjective_short / subjective_reason / subjective_notes / subjective_long'}",
    "marks": 1,
    "vault": "${vault}",
    "conceptTag": "Specific concept or subtopic name",
    "sourceSection": "${sampleSource}",
    "text": "Exact authentic question text...",
    "solution": "1. Verbatim point one with <mark>key term</mark>\\n2. Verbatim point two...",
    "keywords": ["key term 1", "key term 2"],
    "pyqInfo": "${samplePyq}"
  }
]
\`\`\`

Strictly output ONLY the \`\`\`json ... \`\`\` code block. Zero text before or after.`;
    }
  };

  // Compile instructions templates for Gemini AI
  const handleGeneratePrompt = (overrideScope?: 'all' | 'practice_only' | 'exam_only') => {
    if (!selectedBoard || !selectedClass || getSelectedSubjectsCount() === 0 || selectedTopics.length === 0) {
      triggerAlert('Configuration Required', 'Please configure Board, Class, Subjects, and Topics first.');
      return;
    }
    if (topicWeightageMode === 'percentage' && selectedTopics.length > 1) {
      if (getTopicWeightageTotal() !== 100) {
        triggerAlert('Configuration Error', '⚠️ Total custom topic weightage must sum up to exactly 100% before generating questions.');
        return;
      }
    }
    const scopeToUse = overrideScope || promptScope;
    const text = compilePrompt(questionType, scopeToUse);
    setAiPrompt(text);

    if (text) {
      const copyMsg = scopeToUse === 'practice_only'
        ? `⚡ Practice Vault prompt (Batch 1) copied to clipboard!`
        : (scopeToUse === 'exam_only'
          ? `⚡ Exam Vault prompt (Batch 2) copied to clipboard!`
          : `⚡ Prompt copied to clipboard!`);

      try {
        navigator.clipboard.writeText(text)
          .then(() => {
            triggerAlert('Success', copyMsg, undefined, false, 1500);
          })
          .catch(() => {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            triggerAlert('Success', copyMsg, undefined, false, 1500);
          });
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        triggerAlert('Success', copyMsg, undefined, false, 1500);
      }
    }

    // Auto scroll to paste response card
    setTimeout(() => {
      document.getElementById('paste-response-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };



  const resolveTopicNumber = (
    topicNameFromAI: string, 
    fallbackNum: string = '1.1',
    targetSubject?: string,
    targetChapter?: string
  ): string => {
    if (!topicNameFromAI) return fallbackNum;
    const aiNameClean = String(topicNameFromAI).trim().toLowerCase();
    
    const candidatePool = currentAllTopics.filter(t => 
      (!targetSubject || t.subject === targetSubject) &&
      (!targetChapter || String(t.chapterNumber) === String(targetChapter))
    );
    const searchPool = candidatePool.length > 0 ? candidatePool : currentAllTopics;

    // 1. Try to extract prefix pattern like "6.1" or "6.2" or "6.1.2"
    const prefixMatch = aiNameClean.match(/^\s*(\d+(?:\.\d+)+)/);
    if (prefixMatch) {
      const extractedNum = prefixMatch[1];
      const matchedByNum = searchPool.find(t => String(t.topicNumber) === extractedNum);
      if (matchedByNum) return matchedByNum.topicNumber;
    }

    // 2. Perform fuzzy string comparisons
    const matched = searchPool.find(t => {
      const name1 = String(t.topic || '').trim().toLowerCase();
      if (name1 === aiNameClean) return true;
      
      const name2 = name1.replace(/^\s*\d+(?:\.\d+)*\s*/, '').trim();
      if (name2 === aiNameClean) return true;
      
      const aiNameNoNum = aiNameClean.replace(/^\s*\d+(?:\.\d+)*\s*/, '').trim();
      if (name2 === aiNameNoNum) return true;
      
      return false;
    });
    
    if (matched) return matched.topicNumber;

    // 3. Fallback: Check if any topic name is a substring of the AI topic name or vice versa
    const substringMatch = searchPool.find(t => {
      const nameClean = String(t.topic || '').trim().toLowerCase().replace(/^\s*\d+(?:\.\d+)*\s*/, '').trim();
      const aiNameNoNum = aiNameClean.replace(/^\s*\d+(?:\.\d+)*\s*/, '').trim();
      if (nameClean.length > 3 && aiNameNoNum.length > 3) {
        if (nameClean.includes(aiNameNoNum) || aiNameNoNum.includes(nameClean)) return true;
      }
      return false;
    });

    return substringMatch ? substringMatch.topicNumber : fallbackNum;
  };

  const transformObjectiveQuestion = (q: any, i: number) => {
    const fallback = selectedTopics[0] || {};
    const cid = q.contextId || 'CTX-001';
    const ctx = (window as any).questionContextLookup?.[cid] || {};
    const targetSubject = ctx.subject || fallback.subject || getSelectedSubjectsList()[0] || '';
    const targetChapterNum = String(ctx.chapterNumber || fallback.chapterNumber || '1');
    const targetChapterName = ctx.chapterName || fallback.chapterName || '';
    const resolvedTopicName = q.topic || q.topicName || q.topicOrigin || ctx.topic || fallback.topic || '';
    const resolvedTopicNumber = q.topicNumber || ctx.topicNumber || resolveTopicNumber(resolvedTopicName, fallback.topicNumber || '1.1', targetSubject, targetChapterNum);
    const matchedTopic = currentAllTopics.find(t => 
      String(t.topicNumber) === String(resolvedTopicNumber) &&
      (!targetSubject || t.subject === targetSubject) &&
      (!targetChapterNum || String(t.chapterNumber) === String(targetChapterNum))
    ) || currentAllTopics.find(t => String(t.topicNumber) === String(resolvedTopicNumber));
    const finalTopicName = matchedTopic ? matchedTopic.topic : resolvedTopicName;
    const finalTopicCode = matchedTopic?.topicCode || ctx.topicCode || '';

    let rawType = q.type || 'OSC';
    if (rawType === 'numerical5') rawType = 'numerical';
    const isMultiple = rawType === 'multiple_mcq' || rawType === 'OMC' || ((rawType === 'single_mcq' || rawType === 'OSC') && Array.isArray(q.correctAnswers) && q.correctAnswers.length > 1);
    let finalType = toCanonicalQuestionType(isMultiple ? 'OMC' : rawType);
    // Convert ONE/OFB with valid options into OSC so students never get type-in inputs
    if ((finalType === 'ONE' || finalType === 'OFB') && Array.isArray(q.options) && q.options.length >= 2) {
      finalType = 'OSC';
    }

    // 1. Clean options array: strip "A. ", "Option A: ", "(A) ", etc.
    let cleanOptions: string[] = [];
    if (Array.isArray(q.options) && q.options.length > 0) {
      cleanOptions = q.options.map((opt: any) => cleanOptionPrefix(String(opt || '')).trim()).filter(Boolean);
    }

    // 2. Resolve correct answer(s)
    let finalCorrectAnswer = '';
    let finalCorrectAnswers: string[] = [];

    let resolvedAssertion = stripCitations(q.assertion || '');
    let resolvedReason = stripCitations(q.reason || '');

    if (finalType === 'OSC' || finalType === 'OTF' || finalType === 'ONE') {
      let rawAns = String(q.correctAnswer ?? (Array.isArray(q.correctAnswers) ? q.correctAnswers[0] : (q.ans ?? q.answer ?? q.correctOption ?? '')) ?? '').trim();
      const letterMatch = rawAns.match(/^[A-D]$/i);
      const digitMatch = rawAns.match(/^[0-4]$/);

      if (letterMatch && cleanOptions.length >= 2) {
        const lIdx = letterMatch[0].toUpperCase().charCodeAt(0) - 65;
        if (cleanOptions[lIdx]) finalCorrectAnswer = cleanOptions[lIdx];
      } else if (digitMatch && cleanOptions.length >= 2 && !cleanOptions.includes(rawAns)) {
        const val = parseInt(digitMatch[0], 10);
        const dIdx = val === 0 ? 0 : (val <= cleanOptions.length ? val - 1 : 0);
        if (cleanOptions[dIdx]) finalCorrectAnswer = cleanOptions[dIdx];
      } else {
        const cleanedAns = cleanOptionPrefix(rawAns);
        const matched = cleanOptions.find(opt => isOptionMatch(opt, cleanedAns) || isOptionMatch(opt, rawAns));
        finalCorrectAnswer = matched || cleanedAns || rawAns;
      }
      finalCorrectAnswers = finalCorrectAnswer ? [finalCorrectAnswer] : [];

      // 3. Shuffle options so Option A is not always correct:
      if (cleanOptions.length >= 2) {
        cleanOptions = shuffleArray(cleanOptions);
      }
    } else if (finalType === 'OMC') {
      const rawAnsList = Array.isArray(q.correctAnswers) ? q.correctAnswers : (q.correctAnswer ? [q.correctAnswer] : []);
      finalCorrectAnswers = rawAnsList.map((rawAns: any) => {
        const str = String(rawAns || '').trim();
        const letterMatch = str.match(/^[A-D]$/i);
        const digitMatch = str.match(/^[1-4]$/);
        if (letterMatch && cleanOptions.length >= 2) {
          const lIdx = letterMatch[0].toUpperCase().charCodeAt(0) - 65;
          return cleanOptions[lIdx] || str;
        } else if (digitMatch && cleanOptions.length >= 2) {
          const dIdx = parseInt(digitMatch[0], 10) - 1;
          return cleanOptions[dIdx] || str;
        }
        const cleaned = cleanOptionPrefix(str);
        const matched = cleanOptions.find(opt => isOptionMatch(opt, cleaned) || isOptionMatch(opt, str));
        return matched || cleaned || str;
      }).filter(Boolean);

      finalCorrectAnswer = finalCorrectAnswers.join(', ');

      if (cleanOptions.length >= 2) {
        cleanOptions = shuffleArray(cleanOptions);
      }
    } else if (finalType === 'OAR') {
      const normLetter = String(q.correctAnswer || '').trim().toUpperCase();
      finalCorrectAnswer = ['A', 'B', 'C', 'D'].includes(normLetter) ? normLetter : (normLetter.match(/[A-D]/i)?.[0]?.toUpperCase() || 'A');
      finalCorrectAnswers = [finalCorrectAnswer];
      cleanOptions = cleanOptions.length === 4 ? cleanOptions : [...DEFAULT_ASSERTION_REASON_OPTIONS];
      if (!resolvedAssertion || !resolvedReason) {
        const extractedOar = extractAssertionAndReason({
          text: stripCitations(q.text || ''),
          assertion: resolvedAssertion,
          reason: resolvedReason,
          type: 'OAR',
        });
        if (!resolvedAssertion) resolvedAssertion = extractedOar.assertion || '';
        if (!resolvedReason) resolvedReason = extractedOar.reason || '';
      }
    } else {
      finalCorrectAnswer = String(q.correctAnswer || '').trim();
    }

    const bCode = getCanonicalBoardCode(selectedBoard);
    const cleanClass = getCanonicalClass(selectedClass);
    const sCode = getCanonicalSubjectCode(bCode, cleanClass, targetSubject);
    const canonicalTCode = (finalTopicCode && String(finalTopicCode).split('-').length >= 5)
      ? finalTopicCode
      : getCanonicalTopicCode(bCode, cleanClass, sCode, extractChapterFromTopic(String(resolvedTopicNumber), targetChapterNum), String(resolvedTopicNumber));

    return {
      board: getCanonicalBoardName(selectedBoard),
      boardCode: bCode,
      class: cleanClass,
      subject: targetSubject,
      subjectCode: sCode,
      chapter: targetChapterName,
      chapterNumber: targetChapterNum,
      topic: finalTopicName,
      topicNumber: String(resolvedTopicNumber),
      topicCode: canonicalTCode,
      type: finalType,
      text: stripCitations(q.text || ''),
      options: cleanOptions,
      correctAnswer: stripCitations(finalCorrectAnswer),
      correctAnswers: finalCorrectAnswers.map(ans => stripCitations(ans)),
      assertion: resolvedAssertion,
      reason: resolvedReason,
      solution: stripCitations(q.solution || ''),
      difficulty: q.difficulty || 'medium',
      bloomLevel: normalizeBloomLevel(q.bloomLevel, q.difficulty, finalType),
      requiresFigure: !!q.requiresFigure || (q.text || '').toLowerCase().includes('figure') || (q.text || '').toLowerCase().includes('diagram') || (q.text || '').toLowerCase().includes('fig.'),
      imageUrl: q.imageUrl || '',
      examCategory: q.examCategory || examCategory,
      vault: getCanonicalQuestionVault({ vault: q.vault || (promptScope === 'practice_only' ? 'practice' : (promptScope === 'exam_only' ? 'exam' : vault)), examCategory: q.examCategory }),
      conceptTag: q.conceptTag || finalTopicName,
      source: 'ai_generated',
      createdAt: new Date().toISOString(),
      createdBy: firebaseUser?.email || 'admin'
    };
  };

  const transformSubjectiveQuestion = (q: any) => {
    const fallback = selectedTopics[0] || {};
    const cid = q.contextId || 'CTX-001';
    const ctx = (window as any).questionContextLookup?.[cid] || {};
    const targetSubject = ctx.subject || q.subject || fallback.subject || getSelectedSubjectsList()[0] || '';
    const targetChapterNum = String(ctx.chapterNumber || q.chapterNumber || fallback.chapterNumber || '1');
    const targetChapterName = ctx.chapterName || q.chapterName || fallback.chapterName || '';
    const marks = Number(q.marks) || (['subjective_define', 'subjective_laws'].includes(q.type) ? 1 : (q.type === 'subjective_long' || q.type === 'numerical_long' ? 4 : 2));
    const defaultType = marks === 1 ? 'subjective_define' : (marks === 4 ? 'subjective_long' : 'subjective_short');
    const rawSol = q.solution || (Array.isArray(q.answerLines) ? q.answerLines.map((l: any) => l.text || l).join('\n') : '');
    const solText = stripCitations(rawSol);
    
    let answerLines = q.answerLines || [];
    if (!answerLines.length && solText) {
      const lines = solText.split('\n').map((l: any) => String(l || '').trim()).filter(Boolean);
      answerLines = lines.map((l: string, idx: number) => {
        const cleanText = l.replace(/^\d+[\.\)]\s*/, '').trim();
        return { lineNo: idx + 1, text: cleanText };
      });
    }

    const resolvedTopicName = q.topicName || q.topic || q.topicOrigin || ctx.topic || fallback.topic || '';
    const resolvedTopicNumber = q.topicNumber || ctx.topicNumber || resolveTopicNumber(resolvedTopicName, fallback.topicNumber || '1.1', targetSubject, targetChapterNum);
    const matchedTopic = currentAllTopics.find(t => 
      String(t.topicNumber) === String(resolvedTopicNumber) &&
      (!targetSubject || t.subject === targetSubject) &&
      (!targetChapterNum || String(t.chapterNumber) === String(targetChapterNum))
    ) || currentAllTopics.find(t => String(t.topicNumber) === String(resolvedTopicNumber));
    const finalTopicName = matchedTopic ? matchedTopic.topic : resolvedTopicName;
    const finalTopicCode = matchedTopic?.topicCode || ctx.topicCode || '';

    const bCode = getCanonicalBoardCode(selectedBoard);
    const cleanClass = getCanonicalClass(selectedClass);
    const sCode = getCanonicalSubjectCode(bCode, cleanClass, targetSubject);
    const canonicalTCode = (finalTopicCode && String(finalTopicCode).split('-').length >= 5)
      ? finalTopicCode
      : getCanonicalTopicCode(bCode, cleanClass, sCode, extractChapterFromTopic(String(resolvedTopicNumber), targetChapterNum), String(resolvedTopicNumber));
    const canonicalSubjType = toCanonicalQuestionType(q.type || defaultType);

    return {
      board: getCanonicalBoardName(selectedBoard),
      boardCode: bCode,
      class: cleanClass,
      subject: targetSubject,
      subjectCode: sCode,
      chapter: targetChapterName,
      chapterNumber: targetChapterNum,
      topic: finalTopicName,
      topicNumber: String(resolvedTopicNumber),
      topicCode: canonicalTCode,
      type: canonicalSubjType,
      text: stripCitations(q.text || ''),
      marks: marks,
      difficulty: q.difficulty || 'medium',
      bloomLevel: normalizeBloomLevel(q.bloomLevel, q.difficulty, canonicalSubjType),
      answerLines: answerLines,
      keywords: q.keywords || [],
      solution: solText,
      pyqInfo: q.pyqInfo || 'PYQ Style Practice',
      requiresFigure: !!q.requiresFigure || (q.text || '').toLowerCase().includes('figure') || (q.text || '').toLowerCase().includes('diagram') || (q.text || '').toLowerCase().includes('fig.'),
      imageUrl: q.imageUrl || '',
      examCategory: q.examCategory || examCategory,
      vault: getCanonicalQuestionVault({ vault: q.vault || vault, examCategory: q.examCategory }),
      conceptTag: q.conceptTag || finalTopicName,
      source: 'ai_generated',
      createdAt: new Date().toISOString(),
      createdBy: firebaseUser?.email || 'admin'
    };
  };

  const buildBulkSavePayload = (questionsList: any[]) => {
    return questionsList.map(q => {
      const bCode = getCanonicalBoardCode(selectedBoard);
      const sName = q.subject || getSelectedSubjectsList()[0] || '';
      const cleanClass = getCanonicalClass(selectedClass);
      const sCode = getCanonicalSubjectCode(bCode, cleanClass, sName);
      const tNum = String(q.topicNumber || '1.1').trim();
      const chNum = extractChapterFromTopic(tNum, q.chapterNumber);
      const canonicalTopicCode = (q.topicCode && String(q.topicCode).split('-').length >= 5)
        ? String(q.topicCode).trim()
        : getCanonicalTopicCode(bCode, cleanClass, sCode, chNum, tNum);

      return {
        qtype: toCanonicalQuestionType(q.type || 'OSC'),
        text: q.text,
        options: q.options || [],
        correctAnswer: (q.correctAnswer !== undefined && q.correctAnswer !== null) ? q.correctAnswer : '',
        correctAnswers: q.correctAnswers || [],
        assertion: q.assertion || '',
        reason: q.reason || '',
        solution: q.solution || '',
        answerLines: q.answerLines || [],
        pyqInfo: q.pyqInfo || '',
        difficulty: q.difficulty || 'medium',
        bloomLevel: q.bloomLevel || 'Remember',
        board: getCanonicalBoardName(selectedBoard),
        boardCode: bCode,
        classNum: cleanClass,
        subjectName: sName,
        subjectCode: sCode,
        chapterNumber: chNum,
        topicNumber: tNum,
        topicCode: canonicalTopicCode,
        topic: q.topic || q.topicName || '',
        topicName: q.topicName || q.topic || '',
        keywords: q.keywords || [],
        textbookPracticeSet: q.textbookPracticeSet || '',
        marks: Number(q.marks) || 0,
        vault: getCanonicalQuestionVault({ vault: q.vault || vault, examCategory: q.examCategory }),
        conceptTag: q.conceptTag || q.topicName || q.topic || '',
        requiresFigure: !!q.requiresFigure,
        imageUrl: q.imageUrl || '',
        isSolvedExample: !!q.isSolvedExample,
        isTheorem: !!q.isTheorem,
        ignoreValidation: !!q.ignoreValidation
      };
    });
  };

  const runDbPreFlightCheck = async (questionsList: any[]) => {
    if (!firebaseUser || !questionsList.length) {
      setDbPreFlightErrors({});
      return;
    }
    setDbPreFlightLoading(true);
    setDbPreFlightErrors({});
    try {
      const idToken = await firebaseUser.getIdToken();
      const formatted = buildBulkSavePayload(questionsList);
      const CHUNK_SIZE = 100;
      const errMap: Record<number, string[]> = {};

      for (let i = 0; i < formatted.length; i += CHUNK_SIZE) {
        const chunk = formatted.slice(i, i + CHUNK_SIZE);
        const res = await fetch('/api/admin/questions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            action: 'bulkSave',
            dryRun: true,
            allowPartial: true,
            questions: chunk
          })
        });
        if (res.ok) {
          const data = await res.json();
          const serverSkipped: { index: number; reason: string }[] = Array.isArray(data.skippedItems) ? data.skippedItems : [];
          serverSkipped.forEach(s => {
            const origIdx = i + s.index;
            if (!errMap[origIdx]) errMap[origIdx] = [];
            if (!errMap[origIdx].includes(s.reason)) {
              errMap[origIdx].push(s.reason);
            }
          });
        }
      }
      setDbPreFlightErrors(errMap);
    } catch (err) {
      console.warn('DB pre-flight dry-run check failed:', err);
    } finally {
      setDbPreFlightLoading(false);
    }
  };

  // Execute sequential bulk save
  const executeBulkSave = async (questionsList: any[]) => {
    setSavingProgress(true);
    setSavePercentage(0);
    setSaveStats({ current: 0, total: questionsList.length });
    setSkippedQuestionsReport(null);

    try {
      const idToken = await firebaseUser!.getIdToken();
      let successfulCount = 0;

      // Build payload array for single atomic bulkSave request
      const formattedQuestions = buildBulkSavePayload(questionsList);


      // Chunked atomic bulkSave (100 questions per request) for fast, resilient saving on large chapter files
      const BULK_CHUNK_SIZE = 100;
      let completedCount = 0;
      let failedCount = 0;
      let lastErrorMessage = '';
      const skippedItems: { questionNumber: number; type: string; text: string; reason: string; question: any }[] = [];

      for (let i = 0; i < formattedQuestions.length; i += BULK_CHUNK_SIZE) {
        const bulkChunk = formattedQuestions.slice(i, i + BULK_CHUNK_SIZE);
        let chunkSaved = false;

        try {
          const bulkRes = await fetch('/api/admin/questions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${idToken}`
            },
            body: JSON.stringify({
              action: 'bulkSave',
              allowPartial: true,
              questions: bulkChunk
            })
          });

          if (bulkRes.ok) {
            const bulkData = await bulkRes.json();
            const savedNow = bulkData.savedCount ?? bulkData.count ?? bulkChunk.length;
            const serverSkipped: { index: number; reason: string }[] = Array.isArray(bulkData.skippedItems) ? bulkData.skippedItems : [];
            successfulCount += savedNow;
            failedCount += serverSkipped.length;
            serverSkipped.forEach(s => {
              const origIdx = i + s.index;
              const qObj = questionsList[origIdx] || bulkChunk[s.index];
              lastErrorMessage = s.reason;
              skippedItems.push({
                questionNumber: origIdx + 1,
                type: String(qObj?.type || bulkChunk[s.index]?.qtype || 'UNKNOWN'),
                text: String(qObj?.text || bulkChunk[s.index]?.text || '').slice(0, 140),
                reason: s.reason,
                question: qObj
              });
            });
            completedCount += bulkChunk.length;
            chunkSaved = true;
          } else {
            const errData = await bulkRes.json().catch(() => ({}));
            lastErrorMessage = errData.message || 'Server rejected questions payload.';
            if (Array.isArray(errData.skippedItems) && errData.skippedItems.length > 0) {
              failedCount += errData.skippedItems.length;
              errData.skippedItems.forEach((s: { index: number; reason: string }) => {
                const origIdx = i + s.index;
                const qObj = questionsList[origIdx] || bulkChunk[s.index];
                skippedItems.push({
                  questionNumber: origIdx + 1,
                  type: String(qObj?.type || bulkChunk[s.index]?.qtype || 'UNKNOWN'),
                  text: String(qObj?.text || bulkChunk[s.index]?.text || '').slice(0, 140),
                  reason: s.reason,
                  question: qObj
                });
              });
              completedCount += bulkChunk.length;
              chunkSaved = true;
            } else {
              console.warn(`bulkSave chunk [${i}-${i + bulkChunk.length}] returned error:`, lastErrorMessage);
            }
          }
        } catch (err: any) {
          lastErrorMessage = err.message || 'Network error on bulkSave';
          console.warn(`bulkSave chunk [${i}-${i + bulkChunk.length}] network error:`, err);
        }

        // Fallback ONLY for this failed 100-item chunk: serialize per (topicNumber + qtype) queue
        // so concurrent requests never contend on the same Firestore questionCounters doc.
        if (!chunkSaved) {
          const queuesByCounter = new Map<string, { payload: any; origIdx: number; origQ: any }[]>();
          bulkChunk.forEach((payload, subIdx) => {
            const origIdx = i + subIdx;
            const key = `${payload.topicNumber || '1.1'}__${payload.qtype || 'OSC'}`;
            if (!queuesByCounter.has(key)) queuesByCounter.set(key, []);
            queuesByCounter.get(key)!.push({ payload, origIdx, origQ: questionsList[origIdx] });
          });

          const allQueues = Array.from(queuesByCounter.values());
          const MAX_PARALLEL_QUEUES = 5;
          let queueCursor = 0;

          const runQueueWorker = async () => {
            while (queueCursor < allQueues.length) {
              const queue = allQueues[queueCursor++];
              for (const { payload, origIdx, origQ } of queue) {
                let ok = false;
                let reason = '';
                try {
                  const res = await fetch('/api/admin/questions', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Authorization': `Bearer ${idToken}`
                    },
                    body: JSON.stringify(payload)
                  });
                  if (res.ok) {
                    ok = true;
                  } else {
                    const errJson = await res.json().catch(() => ({}));
                    reason = errJson.message || `HTTP ${res.status} error`;
                    lastErrorMessage = reason;
                  }
                } catch (e: any) {
                  reason = e?.message || 'Network error';
                }

                if (ok) {
                  successfulCount++;
                } else {
                  failedCount++;
                  const qObj = origQ || payload;
                  skippedItems.push({
                    questionNumber: origIdx + 1,
                    type: String(qObj?.type || payload?.qtype || 'UNKNOWN'),
                    text: String(qObj?.text || payload?.text || '').slice(0, 140),
                    reason,
                    question: qObj
                  });
                }
                completedCount++;
                setSavePercentage(Math.round((completedCount / questionsList.length) * 100));
                setSaveStats({ current: completedCount, total: questionsList.length });
              }
            }
          };

          await Promise.all(
            Array.from({ length: Math.min(MAX_PARALLEL_QUEUES, allQueues.length) }, () => runQueueWorker())
          );
        } else {
          setSavePercentage(Math.round((completedCount / questionsList.length) * 100));
          setSaveStats({ current: completedCount, total: questionsList.length });
        }
      }

      if (skippedItems.length > 0) {
        setSkippedQuestionsReport({
          timestamp: new Date().toISOString(),
          totalAttempted: questionsList.length,
          savedCount: successfulCount,
          skippedCount: failedCount,
          items: skippedItems
        });
      }

      if (successfulCount === 0) {
        throw new Error(lastErrorMessage || 'Failed to save questions to database. Please check question requirements.');
      }

      // Stay here, clear workspace, keep selections
      setGeneratedQuestions([]);
      setAiPasteText('');
      setAiPrompt('');
      if (typeof (window as any).clearImage === 'function') {
        (window as any).clearImage();
      } else {
        clearImage();
      }
      
      const skippedSummary = failedCount > 0
        ? `\n\n⚠️ ${failedCount} question(s) were skipped by server guards (${lastErrorMessage || 'duplicate or validation error'}). A downloadable JSON & item-by-item report of all skipped questions is shown below.`
        : '';

      triggerConfirm(
        'Questions Saved',
        `✅ ${successfulCount} questions successfully saved!${skippedSummary}\n\nDo you want to generate more questions?`,
        () => {
          // Yes: stay on the page with selections intact
        },
        () => {
          // No: redirect to Question Bank
          router.push('/admin/question-bank');
        }
      );
    } catch (err: any) {
      triggerAlert('Error Saving Questions', err.message || 'Error occurred saving questions.');
    } finally {
      setSavingProgress(false);
    }
  };

  // Parse pasted JSON response or uploaded .json file
  const handleParseJSON = (isAppend = false, overrideText?: string) => {
    const text = (overrideText !== undefined ? overrideText : aiPasteText).trim();
    if (!text) {
      triggerAlert('Input Required', 'Please paste the AI JSON response array or upload a .json file first.');
      return;
    }

    try {
      const parsed = robustParseAIJson(text);
      let transformed: any[] = [];
      const offset = isAppend ? generatedQuestions.length : 0;

      const extractQuestionsArray = (raw: any): any[] => {
        if (Array.isArray(raw)) return raw;
        if (Array.isArray(raw?.questions)) return raw.questions;
        if (raw?.segregatedByError && typeof raw.segregatedByError === 'object') {
          const seen = new Set<string>();
          const flat: any[] = [];
          Object.values(raw.segregatedByError).forEach((groupArr: any) => {
            if (!Array.isArray(groupArr)) return;
            groupArr.forEach((item: any) => {
              const dedupKey = item?._questionNumber ? `qnum:${item._questionNumber}` : JSON.stringify(item?.text || item);
              if (!seen.has(dedupKey)) {
                seen.add(dedupKey);
                flat.push(item);
              }
            });
          });
          return flat;
        }
        return [];
      };

      if (questionType === 'objective') {
        const arr = extractQuestionsArray(parsed);
        if (!arr.length) throw new Error('No questions list found in JSON.');
        transformed = arr.map((q: any, i: number) => transformObjectiveQuestion(q, offset + i));
      } else {
        const arr = parsed.questions ? parsed.questions : (Array.isArray(parsed) ? parsed : (parsed?.segregatedByError ? extractQuestionsArray(parsed) : [parsed]));
        if (!arr.length) throw new Error('No questions list found in JSON.');
        transformed = arr.map((q: any) => transformSubjectiveQuestion(q));
      }

      if (isAppend) {
        const combined = [...generatedQuestions, ...transformed];
        setGeneratedQuestions(combined);
        setAiPasteText('');
        const validation = validateQuestionsForSave(combined);
        setPinnedIssueIndices(null);
        setPreviewFilter('all');
        setPreviewPage(1);
        runDbPreFlightCheck(combined);
        const pCount = combined.filter(q => q.vault === 'practice').length;
        const eCount = combined.filter(q => q.vault === 'exam').length;
        if (!validation.valid) {
          triggerAlert('Questions Appended with Warnings', `✅ Appended ${transformed.length} questions (Total: ${combined.length} — 🟢 ${pCount} Practice, 🔵 ${eCount} Exam), but ${validation.errors.length} issue(s) need attention.`);
        } else {
          triggerAlert('Questions Appended', `✅ Successfully appended ${transformed.length} questions! Total preview pool: ${combined.length} questions (🟢 ${pCount} Practice + 🔵 ${eCount} Exam).`);
        }
      } else {
        setGeneratedQuestions(transformed);
        const validation = validateQuestionsForSave(transformed);
        setPinnedIssueIndices(null);
        setPreviewFilter('all');
        setPreviewPage(1);
        runDbPreFlightCheck(transformed);
        const pCount = transformed.filter(q => q.vault === 'practice').length;
        const eCount = transformed.filter(q => q.vault === 'exam').length;
        if (!validation.valid) {
          triggerAlert('Success with Warnings', `✅ Successfully parsed ${transformed.length} questions (🟢 ${pCount} Practice, 🔵 ${eCount} Exam), but ${validation.errors.length} issue(s) need attention. Review or fix/delete them below before saving.`);
        } else {
          triggerAlert('Success', `✅ Successfully parsed ${transformed.length} questions (🟢 ${pCount} Practice, 🔵 ${eCount} Exam)! Preview available below.`);
        }
      }
      
      setTimeout(() => {
        document.getElementById('previewQuestionsSection')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (err: any) {
      triggerAlert('Parsing Failed', `❌ Parsing failed: ${err.message}`);
    }
  };

  // Upload and parse a .json file directly via FileReader
  const handleJsonFileUpload = (e: React.ChangeEvent<HTMLInputElement>, isAppend = false) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      if (!content.trim()) {
        triggerAlert('Empty File', 'The selected .json file is empty.');
        return;
      }
      if (content.length <= 350_000) {
        setAiPasteText(content);
      } else {
        setAiPasteText(`// Loaded from file: ${file.name} (${(content.length / 1024).toFixed(1)} KB)`);
      }
      handleParseJSON(isAppend, content);
    };
    reader.onerror = () => {
      triggerAlert('File Read Error', 'Failed to read the selected .json file.');
    };
    reader.readAsText(file);
  };

  // Validate questions schema before write using SSOT validation function
  const validateQuestionsForSave = (list: any[]) => {
    const errorItems: { index: number; qNum: number; error: string; question: any }[] = [];
    const questionErrorsMap: Record<number, string[]> = {};

    const batchLoopIssues = findBatchLoopAndDuplicateIssues(list, 3);

    list.forEach((q, idx) => {
      const qNum = idx + 1;
      const qErrors = [...validateQuestion(q, questionType)];

      const loopIssue = batchLoopIssues.get(idx);
      if (loopIssue) {
        qErrors.push(loopIssue.reason);
      }

      // Curriculum Guard (Zero-Invented-Numericals on Qualitative & School-Level Ceiling)
      const currResult = validateQuestionCurriculum(q);
      if (!currResult.valid) {
        qErrors.push(...currResult.errors);
      }

      // Psychometric Guard (Length Parity, Odd-One-Out, SVG Leakage, Non-Academic Distractors)
      const psychResult = evaluateQuestionPsychometrics(q);
      if (!psychResult.passed) {
        qErrors.push(...psychResult.errors);
      }

      // SSOT Solution/Explanation Parity Check (matches getQuestionSsotDefects in syllabusStats.ts)
      if (!q.solution && !q.explanation && (!Array.isArray(q.answerLines) || q.answerLines.length === 0)) {
        qErrors.push('Missing step-by-step solution/explanation.');
      }

      // Merge backend dry-run DB/hierarchy issues so frontend & backend show zero gap
      const dbErrs = dbPreFlightErrors[idx];
      if (Array.isArray(dbErrs) && dbErrs.length > 0) {
        dbErrs.forEach((dbErr) => {
          const normDb = dbErr.replace(/^Question #\d+\s*/i, '').trim();
          const alreadyListed = qErrors.some((existing) => existing.includes(normDb) || dbErr.includes(existing));
          if (!alreadyListed) {
            qErrors.push(dbErr);
          }
        });
      }

      if (qErrors.length > 0) {
        questionErrorsMap[idx] = qErrors;
        if (!q.ignoreValidation) {
          qErrors.forEach(err => {
            errorItems.push({ index: idx, qNum, error: `Q${qNum}: ${err}`, question: q });
          });
        }
      }
    });

    const oarErrors = validateBatchOarBalance(list);
    if (oarErrors.length > 0 && list.length > 0) {
      oarErrors.forEach(err => {
        errorItems.push({ index: 0, qNum: 1, error: `Batch OAR Check: ${err}`, question: list[0] });
      });
    }

    return {
      valid: errorItems.length === 0,
      errors: errorItems.map(e => e.error),
      errorItems,
      questionErrorsMap,
      invalidIndices: new Set(errorItems.map(e => e.index))
    };
  };

  const handleToggleIgnoreValidation = (idx: number) => {
    setGeneratedQuestions(prev => {
      const next = [...prev];
      next[idx] = { ...next[idx], ignoreValidation: !next[idx].ignoreValidation };
      return next;
    });
  };

  const handleIgnoreAllValidationWarnings = () => {
    setGeneratedQuestions(prev => {
      return prev.map(q => {
        const errors = validateQuestion(q, questionType);
        if (errors.length > 0) {
          return { ...q, ignoreValidation: true };
        }
        return q;
      });
    });
  };

  // Execute sequential bulk save
  const handleBulkSave = async () => {
    if (savingProgress) return;
    if (generatedQuestions.length === 0) return;
    const validation = validateQuestionsForSave(generatedQuestions);
    if (!validation.valid) {
      triggerConfirm(
        'Validation Issues Detected',
        `⚠️ ${validation.errors.length} issue(s) were found in the parsed questions:\n\n${validation.errors.slice(0, 5).join('\n')}\n\nDo you want to proceed and save them anyway?`,
        () => executeBulkSave(generatedQuestions)
      );
      return;
    }

    // No issues found: save immediately without unnecessary confirmation prompt
    executeBulkSave(generatedQuestions);
  };

  const handleDeletePreviewQuestion = (idx: number) => {
    setGeneratedQuestions(prev => prev.filter((_, i) => i !== idx));
    setDbPreFlightErrors(prev => {
      const next: Record<number, string[]> = {};
      Object.entries(prev).forEach(([k, errs]) => {
        const oldIdx = Number(k);
        if (oldIdx < idx) next[oldIdx] = errs;
        else if (oldIdx > idx) next[oldIdx - 1] = errs;
      });
      return next;
    });
  };

  // Run render math helper


  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner" style={{ margin: '0 auto 12px' }}></div>
          <div style={{ color: 'var(--text-muted)' }}>Loading syllabus metadata...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg)', flex: 1, display: 'flex', flexDirection: 'column' }}>
      {/* CDN Script Injections for KaTeX */}




      {/* Main Workspace */}
      <main style={{ flex: 1, padding: '12px 10px', maxWidth: '1080px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          {paramTopic ? (
            <div style={{
              background: 'rgba(59, 130, 246, 0.1)',
              border: '1px solid rgba(59, 130, 246, 0.3)',
              borderRadius: 'var(--radius-sm)',
              padding: '6px 12px',
              fontSize: '12px',
              color: 'var(--accent)',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span>⚡ <strong>Pre-loaded from Exam Generator:</strong> Topic {paramTopic} selected. Configure quota and compile AI prompt.</span>
            </div>
          ) : <div />}
          <button className="btn btn-secondary" onClick={() => router.push('/admin/question-bank')}>Manage QB</button>
        </div>
        
        {/* Card 1: Syllabus Mapping Cascading Selects */}
        <div className="card" style={{ background: 'var(--surface)', padding: '12px 14px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)' }}>
          <h3 style={{ fontSize: '13px', fontWeight: 800, margin: '0 0 8px', textTransform: 'uppercase', color: 'var(--accent)' }}>Syllabus Mapping</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px', marginBottom: '10px' }}>
            {/* Board */}
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '3px' }}>Board</label>
              <select 
                className="form-input" 
                value={selectedBoard} 
                onChange={(e) => handleBoardChange(e.target.value, () => { setTopicWeightageMap({}); clearImage(); })}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px' }}
              >
                <option value="">— Select Board —</option>
                {boards.map(b => (
                  <option key={b} value={b}>{boardCodes[b] || b.toUpperCase()}</option>
                ))}
              </select>
            </div>

            {/* Class */}
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '3px' }}>Class</label>
              <select 
                className="form-input" 
                value={selectedClass} 
                onChange={(e) => handleClassChange(e.target.value, () => { setTopicWeightageMap({}); clearImage(); })} 
                disabled={!selectedBoard}
                style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px' }}
              >
                <option value="">— Select Class —</option>
                {classes.map(c => (
                  <option key={c} value={c}>Class {c}</option>
                ))}
              </select>
            </div>

          </div>
          
          {/* Subjects checkboxes & Topics Selector */}
          <SyllabusSelector
            availableSubjects={availableSubjects}
            selectedSubjects={selectedSubjects}
            onToggleSubject={handleToggleSubject}
            availableChapters={currentChapters}
            selectedChapters={selectedChapters}
            onToggleChapter={handleToggleChapter}
            onSelectAllChapters={handleSelectAllChapters}
            onDeselectAllChapters={handleDeselectAllChapters}
            availableTopics={currentAllTopics}
            selectedTopics={selectedTopics}
            onToggleTopic={(topic) => {
              handleToggleTopic(topic);
              const k = topicKey(topic);
              if (!topicCustomCounts[k]) {
                const count = topic.targetQuestions || (defaultPerTopicCount ? Number(defaultPerTopicCount) : (questionType === 'subjective' ? 10 : 80));
                setTopicCustomCounts(prev => ({ ...prev, [k]: count }));
              }
            }}
            onSelectAllTopics={() => {
              handleSelectAllTopics(currentAllTopics);
              const newCounts = { ...topicCustomCounts };
              const count = defaultPerTopicCount ? Number(defaultPerTopicCount) : (questionType === 'subjective' ? 10 : 80);
              currentAllTopics.forEach(t => {
                if (!(t as any).hasSubtopics) {
                  const k = topicKey(t);
                  if (!newCounts[k]) newCounts[k] = t.targetQuestions || count;
                }
              });
              setTopicCustomCounts(newCounts);
            }}
            onDeselectAllTopics={() => handleDeselectAllTopics(currentAllTopics)}
            singleTopicSelect={false}
          />

          {/* Topic Target Question Quota (Single & Multiple Topics Support) */}
          {selectedTopics.length === 1 && (
            <div style={{ marginTop: '8px', borderTop: '1px solid var(--border-light)', paddingTop: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                <h3 style={{ fontSize: '11.5px', fontWeight: 800, margin: 0, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>Target Question Quota</h3>
                <span className="badge-pill" style={{ fontSize: '10.5px', padding: '2px 8px' }}>
                  Target: <strong style={{ color: 'var(--text)' }}>{getTotalTargetQuestions()} Questions</strong>
                </span>
              </div>

              {/* Unified Compact Single Topic & Preset Bar */}
              <div style={{ background: 'var(--bg-soft)', padding: '6px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ minWidth: '200px', flex: '1 1 auto' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text)', lineHeight: 1.2 }}>
                    {selectedTopics[0]?.topic}
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {selectedTopics[0]?.chapterName} • {selectedTopics[0]?.subject}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div className="segmented-track" style={{ padding: '2px' }}>
                    {questionType === 'subjective' ? (
                      <>
                        <button
                          type="button"
                          className={`pill-btn ${Number(defaultPerTopicCount) === 5 ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => {
                            setDefaultPerTopicCount(5);
                            if (selectedTopics[0]) setTopicCustomCounts({ [topicKey(selectedTopics[0])]: 5 });
                          }}
                          title="Core in-text & basic definitions: 5 Questions"
                        >
                          Core (5)
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${Number(defaultPerTopicCount) === 8 ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => {
                            setDefaultPerTopicCount(8);
                            if (selectedTopics[0]) setTopicCustomCounts({ [topicKey(selectedTopics[0])]: 8 });
                          }}
                          title="Standard Subjective Suite: 8 Questions"
                        >
                          Standard (8)
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${Number(defaultPerTopicCount) === 10 ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => {
                            setDefaultPerTopicCount(10);
                            if (selectedTopics[0]) setTopicCustomCounts({ [topicKey(selectedTopics[0])]: 10 });
                          }}
                          title="Comprehensive Chapter Exercise & PYQs: 10 Questions"
                        >
                          Comprehensive (10)
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${Number(defaultPerTopicCount) === 15 ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => {
                            setDefaultPerTopicCount(15);
                            if (selectedTopics[0]) setTopicCustomCounts({ [topicKey(selectedTopics[0])]: 15 });
                          }}
                          title="Full Topic Suite with Numericals & PYQs: 15 Questions"
                        >
                          Full Suite (15)
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={`pill-btn ${Number(defaultPerTopicCount) === 50 ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => {
                            setDefaultPerTopicCount(50);
                            if (selectedTopics[0]) setTopicCustomCounts({ [topicKey(selectedTopics[0])]: 50 });
                          }}
                          title="Minor topic: 50 Questions"
                        >
                          Minor (50)
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${Number(defaultPerTopicCount) === 65 ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => {
                            setDefaultPerTopicCount(65);
                            if (selectedTopics[0]) setTopicCustomCounts({ [topicKey(selectedTopics[0])]: 65 });
                          }}
                          title="Standard topic: 65 Questions (35 Exam | 30 Practice)"
                        >
                          Standard (65)
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${Number(defaultPerTopicCount) === 90 ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: '10.5px' }}
                          onClick={() => {
                            setDefaultPerTopicCount(90);
                            if (selectedTopics[0]) setTopicCustomCounts({ [topicKey(selectedTopics[0])]: 90 });
                          }}
                          title="Major topic: 90 Questions"
                        >
                          Major (90)
                        </button>
                      </>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={defaultPerTopicCount}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setDefaultPerTopicCount('');
                        } else {
                          const val = parseInt(raw, 10);
                          const v = isNaN(val) ? '' : Math.max(1, val);
                          setDefaultPerTopicCount(v);
                          if (selectedTopics[0]) {
                            setTopicCustomCounts({ [topicKey(selectedTopics[0])]: v });
                          }
                        }
                      }}
                      onBlur={() => {
                        if (defaultPerTopicCount === '' || Number(defaultPerTopicCount) < 1) {
                          const def = questionType === 'subjective' ? 10 : 80;
                          setDefaultPerTopicCount(def);
                          if (selectedTopics[0]) {
                            setTopicCustomCounts({ [topicKey(selectedTopics[0])]: def });
                          }
                        }
                      }}
                      style={{ width: '48px', padding: '3px 5px', textAlign: 'center', border: '1px solid var(--border-light)', borderRadius: '4px', background: 'var(--surface)', color: 'var(--text)', fontWeight: 700, fontSize: '11.5px' }}
                    />
                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>Qs</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Multi-Topic Target Question Quota Panel */}
          {selectedTopics.length > 1 && (
            <div style={{ marginTop: '10px', borderTop: '1px solid var(--border-light)', paddingTop: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ fontSize: '12px', fontWeight: 800, margin: 0, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    Target Question Quota ({selectedTopics.length} Topics Selected)
                  </h3>
                  <div className="segmented-track" style={{ padding: '2px' }}>
                    <button
                      type="button"
                      className={`pill-btn ${topicWeightageMode === 'equal' ? 'active' : ''}`}
                      style={{ padding: '2px 8px', fontSize: '10px' }}
                      onClick={() => setTopicWeightageMode('equal')}
                    >
                      Equal Per Topic
                    </button>
                    <button
                      type="button"
                      className={`pill-btn ${topicWeightageMode === 'custom_counts' ? 'active' : ''}`}
                      style={{ padding: '2px 8px', fontSize: '10px' }}
                      onClick={() => setTopicWeightageMode('custom_counts')}
                    >
                      Custom Per Topic
                    </button>
                  </div>
                </div>
                <span className="badge-pill" style={{ fontSize: '11px', padding: '3px 10px' }}>
                  Total Target: <strong style={{ color: 'var(--text)' }}>{getTotalTargetQuestions()} Questions</strong>
                </span>
              </div>

              {/* Presets Bar */}
              <div style={{ background: 'var(--bg-soft)', padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {topicWeightageMode === 'equal' ? 'Preset Per Topic:' : 'Apply Preset to All:'}
                  </span>
                  <div className="segmented-track" style={{ padding: '2px' }}>
                    {questionType === 'subjective' ? (
                      <>
                        {[5, 8, 10, 15].map(cnt => (
                          <button
                            key={cnt}
                            type="button"
                            className={`pill-btn ${Number(defaultPerTopicCount) === cnt ? 'active' : ''}`}
                            style={{ padding: '3px 8px', fontSize: '10.5px' }}
                            onClick={() => {
                              setDefaultPerTopicCount(cnt);
                              const newCounts = { ...topicCustomCounts };
                              selectedTopics.forEach(t => { newCounts[topicKey(t)] = cnt; });
                              setTopicCustomCounts(newCounts);
                            }}
                          >
                            {cnt === 5 ? 'Core (5)' : cnt === 8 ? 'Standard (8)' : cnt === 10 ? 'Comp (10)' : 'Full (15)'}
                          </button>
                        ))}
                      </>
                    ) : (
                      <>
                        {[50, 80, 90].map(cnt => (
                          <button
                            key={cnt}
                            type="button"
                            className={`pill-btn ${Number(defaultPerTopicCount) === cnt ? 'active' : ''}`}
                            style={{ padding: '3px 8px', fontSize: '10.5px' }}
                            onClick={() => {
                              setDefaultPerTopicCount(cnt);
                              const newCounts = { ...topicCustomCounts };
                              selectedTopics.forEach(t => { newCounts[topicKey(t)] = cnt; });
                              setTopicCustomCounts(newCounts);
                            }}
                          >
                            {cnt === 50 ? 'Minor (50)' : cnt === 80 ? 'Medium (80)' : 'Major (90)'}
                          </button>
                        ))}
                      </>
                    )}
                  </div>
                </div>

                {topicWeightageMode === 'equal' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Questions per topic:</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={defaultPerTopicCount}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                          setDefaultPerTopicCount('');
                        } else {
                          const val = parseInt(raw, 10);
                          const v = isNaN(val) ? '' : Math.max(1, val);
                          setDefaultPerTopicCount(v);
                          if (v) {
                            const newCounts = { ...topicCustomCounts };
                            selectedTopics.forEach(t => { newCounts[topicKey(t)] = v; });
                            setTopicCustomCounts(newCounts);
                          }
                        }
                      }}
                      onBlur={() => {
                        if (defaultPerTopicCount === '' || Number(defaultPerTopicCount) < 1) {
                          const def = questionType === 'subjective' ? 10 : 80;
                          setDefaultPerTopicCount(def);
                          const newCounts = { ...topicCustomCounts };
                          selectedTopics.forEach(t => { newCounts[topicKey(t)] = def; });
                          setTopicCustomCounts(newCounts);
                        }
                      }}
                      style={{ width: '48px', padding: '3px 5px', textAlign: 'center', border: '1px solid var(--border-light)', borderRadius: '4px', background: 'var(--surface)', color: 'var(--text)', fontWeight: 700, fontSize: '11.5px' }}
                    />
                    <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>
                      ({selectedTopics.length} topics × {defaultPerTopicCount || 0} = <strong style={{ color: 'var(--text)' }}>{selectedTopics.length * (Number(defaultPerTopicCount) || 0)} Total</strong>)
                    </span>
                  </div>
                )}
              </div>

              {/* Custom Count Topic Breakdown Grid (when custom_counts is active) */}
              {topicWeightageMode === 'custom_counts' && (
                <div style={{ marginTop: '8px', maxHeight: '180px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', padding: '6px', background: 'var(--surface)' }}>
                  {selectedTopics.map((top, idx) => {
                    const k = topicKey(top);
                    const currentCount = topicCustomCounts[k] !== undefined && topicCustomCounts[k] !== '' ? topicCustomCounts[k] : defaultPerTopicCount;
                    return (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px', borderRadius: '4px', background: 'var(--bg-soft)', fontSize: '11.5px' }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75%' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text)' }}>{top.topic}</span>
                          <span style={{ color: 'var(--text-muted)', fontSize: '10px', marginLeft: '6px' }}>({top.chapterName})</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={currentCount}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw === '' ? '' : Math.max(1, parseInt(raw, 10) || 1);
                              handleTopicCustomCountChange(top, val);
                            }}
                            onBlur={() => {
                              if (topicCustomCounts[k] === '' || topicCustomCounts[k] === undefined) {
                                handleTopicCustomCountChange(top, Number(defaultPerTopicCount) || (questionType === 'subjective' ? 10 : 80));
                              }
                            }}
                            style={{ width: '48px', padding: '2px 4px', textAlign: 'center', border: '1px solid var(--border-light)', borderRadius: '4px', background: 'var(--surface)', color: 'var(--text)', fontWeight: 700, fontSize: '11px' }}
                          />
                          <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Qs</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Card 2: Compact Workspace Settings & Generator Actions */}
        {selectedTopics.length > 0 && (
          <div className="card" style={{ background: 'var(--surface)', padding: '10px 14px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              
              {/* Left Controls: Mode & Numericals */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Mode:</span>
                  <div className="segmented-track" style={{ padding: '2px' }}>
                    <button 
                      type="button"
                      className={`pill-btn ${questionType === 'objective' ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: '10.5px' }}
                      onClick={() => handleSwitchType('objective')}
                    >
                      🎯 Objective
                    </button>
                    <button 
                      type="button"
                      className={`pill-btn ${questionType === 'subjective' ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: '10.5px' }}
                      onClick={() => handleSwitchType('subjective')}
                    >
                      📝 Subjective
                    </button>
                  </div>
                </div>

                {/* Numericals Toggle */}
                {(() => {
                  const pTopics = getPromptTargetTopics();
                  const isQualitative = pTopics.length > 0 && pTopics.every(t => isTopicPurelyQualitative(t.topicCode, t.chapterName, t.subject));
                  if (isQualitative) {
                    return (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 8px', background: 'rgba(239, 68, 68, 0.08)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
                        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--danger)' }}>
                          🚫 Numericals Prohibited (Qualitative Topic)
                        </span>
                      </div>
                    );
                  }
                  return (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', margin: 0, padding: '3px 8px', background: includeNumericals ? 'var(--accent-soft)' : 'var(--bg-soft)', borderRadius: 'var(--radius-sm)', border: `1px solid ${includeNumericals ? 'var(--accent-ring)' : 'var(--border-light)'}` }}>
                      <input
                        type="checkbox"
                        checked={includeNumericals}
                        onChange={(e) => {
                          setIncludeNumericals(e.target.checked);
                          setNumericalsManuallyToggled(true);
                        }}
                        style={{ width: '13px', height: '13px', cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: '11px', fontWeight: 600, color: includeNumericals ? 'var(--accent)' : 'var(--text)' }}>
                        {includeNumericals ? 'Numericals Included (ONE)' : 'Numericals Off (Theory Only)'}
                      </span>
                    </label>
                  );
                })()}

                {/* Output Format Selector (Chat JSON vs Downloadable .json File) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Output:</span>
                  <div className="segmented-track" style={{ padding: '2px' }}>
                    <button
                      type="button"
                      className={`pill-btn ${outputFormat === 'json_box' ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: '10.5px' }}
                      onClick={() => setOutputFormat('json_box')}
                      title="Single topic / small batch: output JSON directly in chat"
                    >
                      💬 Chat JSON
                    </button>
                    <button
                      type="button"
                      className={`pill-btn ${outputFormat === 'json_file' ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: '10.5px' }}
                      onClick={() => setOutputFormat('json_file')}
                      title="Whole chapters / multi-topic: export downloadable .json file via Python without chat truncation"
                    >
                      📁 .json File
                    </button>
                  </div>
                </div>

                {/* Batch Scope Selector (Fast 2-Batch Partitioning) */}
                {questionType === 'objective' && (() => {
                  const breakdown = getVaultBreakdown(getTotalTargetQuestions() || 65);
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Batch:</span>
                      <div className="segmented-track" style={{ padding: '2px' }}>
                        <button
                          type="button"
                          className={`pill-btn ${promptScope === 'practice_only' ? 'active' : ''}`}
                          style={{
                            padding: '3px 9px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: promptScope === 'practice_only' ? 'var(--success)' : undefined
                          }}
                          onClick={() => {
                            setPromptScope('practice_only');
                            handleGeneratePrompt('practice_only');
                          }}
                          title="Step 1: Generate Practice Vault questions (~1.5 min)"
                        >
                          ⚡ 1️⃣ Practice Vault ({breakdown.practice} Qs)
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${promptScope === 'exam_only' ? 'active' : ''}`}
                          style={{
                            padding: '3px 9px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            color: promptScope === 'exam_only' ? 'var(--primary)' : undefined
                          }}
                          onClick={() => {
                            setPromptScope('exam_only');
                            handleGeneratePrompt('exam_only');
                          }}
                          title="Step 2: Generate Exam Vault questions (~1 min)"
                        >
                          ⚡ 2️⃣ Exam Vault ({breakdown.exam} Qs)
                        </button>
                        <button
                          type="button"
                          className={`pill-btn ${promptScope === 'all' ? 'active' : ''}`}
                          style={{ padding: '3px 9px', fontSize: '10.5px' }}
                          onClick={() => {
                            setPromptScope('all');
                            handleGeneratePrompt('all');
                          }}
                          title="Generate entire suite in a single monolithic prompt"
                        >
                          📦 Full Suite ({getTotalTargetQuestions() || 80} Qs)
                        </button>
                      </div>
                    </div>
                  );
                })()}

              </div>

              {/* Right Action Buttons */}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button className="btn btn-secondary btn-sm" onClick={clearAllSelections} style={{ padding: '6px 12px', fontSize: '11.5px' }}>
                  Clear All
                </button>
                <button className="btn btn-primary btn-sm" onClick={() => handleGeneratePrompt()} style={{ padding: '6px 14px', fontSize: '11.5px', fontWeight: 700 }}>
                  🔧 Generate & Copy AI Prompt
                </button>
              </div>

            </div>

            {/* Custom Textbook Guidance Section */}
            <div style={{
              marginTop: '12px',
              padding: '10px 14px',
              background: 'var(--bg-soft)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
                <span>📖</span>
                <span>Textbook References &amp; Custom Guidance <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(Optional — exact textbook page numbers, activities, subtopics, exclusions)</span></span>
              </label>

              <textarea
                placeholder="e.g. Maharashtra State Board, Class 10, Science and Technology Part 1, Chapter 9 Carbon compounds, Page 110 and 111"
                value={extraPromptGuidance}
                onChange={(e) => setExtraPromptGuidance(e.target.value)}
                rows={2}
                style={{
                  width: '100%',
                  background: 'var(--surface)',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '7px 10px',
                  fontSize: '11.5px',
                  color: 'var(--text)',
                  resize: 'vertical'
                }}
              />
            </div>

            {/* Subjective verbatim notice */}
            {questionType === 'subjective' && (
              <div style={{ marginTop: '8px', padding: '6px 10px', background: 'var(--warning-bg)', color: 'var(--warning)', borderRadius: 'var(--radius-sm)', borderLeft: '3px solid var(--warning)', fontSize: '11px' }}>
                <strong>⚠️ Verbatim Notice:</strong> Answers must exactly match textbook vocabulary. One sentence per numbered line (1., 2., 3...).
              </div>
            )}
          </div>
        )}

        {/* Fast Batch Progress Banner */}
        {selectedTopics.length > 0 && questionType === 'objective' && promptScope !== 'all' && (() => {
          const breakdown = getVaultBreakdown(getTotalTargetQuestions() || 65);
          const pLoaded = generatedQuestions.filter(q => q.vault === 'practice').length;
          const eLoaded = generatedQuestions.filter(q => q.vault === 'exam').length;
          return (
            <div style={{
              padding: '8px 14px',
              background: promptScope === 'practice_only' ? 'rgba(34,197,94,0.08)' : 'rgba(59,130,246,0.08)',
              border: `1px solid ${promptScope === 'practice_only' ? 'rgba(34,197,94,0.25)' : 'rgba(59,130,246,0.25)'}`,
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11.5px',
              flexWrap: 'wrap',
              gap: '8px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '14px' }}>{promptScope === 'practice_only' ? '🟢' : '🔵'}</span>
                <div>
                  <strong>{promptScope === 'practice_only' ? `Step 1 of 2: Practice Vault (${breakdown.practice} Qs)` : `Step 2 of 2: Exam Vault (${breakdown.exam} Qs)`}</strong>
                  {' — '}
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {promptScope === 'practice_only'
                      ? `Fast ~1.5 min generation. Paste Gemini\'s response below & click "Parse & Preview". Loaded: ${pLoaded}/${breakdown.practice}.`
                      : `Fast ~1 min generation. Paste Gemini\'s response below & click "Append to Current". Loaded: ${eLoaded}/${breakdown.exam}.`}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 10px', fontSize: '11px', fontWeight: 600 }}
                  onClick={() => {
                    const next = promptScope === 'practice_only' ? 'exam_only' : 'practice_only';
                    setPromptScope(next);
                    handleGeneratePrompt(next);
                  }}
                >
                  Switch to {promptScope === 'practice_only' ? '2️⃣ Exam Vault' : '1️⃣ Practice Vault'} ➔
                </button>
              </div>
            </div>
          );
        })()}

        {/* Card 3: AI Workspace Prompt and response */}
        <div id="aiWorkspaceSection" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px' }}>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '10px' }}>
            {/* Prompt generated view */}
            <div className="card" style={{ background: 'var(--surface)', padding: '10px 14px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '11.5px', fontWeight: 800, margin: 0, textTransform: 'uppercase', color: 'var(--accent)', letterSpacing: '0.03em' }}>📋 Generated AI Prompt</h3>
                {aiPrompt && (
                  <button 
                    className="btn btn-secondary btn-sm" 
                    onClick={() => {
                      navigator.clipboard.writeText(aiPrompt);
                      triggerAlert('Success', '📋 Prompt copied to clipboard!', undefined, false, 1000);
                    }}
                    style={{ padding: '2px 8px', fontSize: '10px' }}
                  >
                    Copy
                  </button>
                )}
              </div>
              <textarea 
                placeholder="Configure mapping configurations and click generate AI prompt above..."
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                style={{ width: '100%', height: '110px', background: 'var(--bg-soft)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', padding: '6px 8px', fontSize: '11px', fontFamily: 'monospace', color: 'var(--text)' }}
              />
            </div>

            {/* Paste Response block */}
            <div id="paste-response-card" className="card" style={{ background: 'var(--surface)', padding: '10px 14px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <h3 style={{ fontSize: '11.5px', fontWeight: 800, margin: 0, textTransform: 'uppercase', color: 'var(--accent)', letterSpacing: '0.03em' }}>📥 Paste / Upload AI Response</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    id="qbJsonFileInput"
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={(e) => handleJsonFileUpload(e, false)}
                  />
                  <input
                    id="qbJsonAppendFileInput"
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={(e) => handleJsonFileUpload(e, true)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => document.getElementById('qbJsonFileInput')?.click()}
                    style={{ padding: '2px 8px', fontSize: '10px', fontWeight: 700 }}
                    title="Upload a .json file exported by AI to parse & preview"
                  >
                    📁 Upload .json
                  </button>
                  {generatedQuestions.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => document.getElementById('qbJsonAppendFileInput')?.click()}
                      style={{ padding: '2px 8px', fontSize: '10px', fontWeight: 700 }}
                      title="Upload & append another .json file to current preview"
                    >
                      ➕ Append .json
                    </button>
                  )}
                  <button 
                  className="btn btn-secondary btn-sm" 
                  onClick={async () => {
                    try {
                      const text = await navigator.clipboard.readText();
                      setAiPasteText(text);
                    } catch (e) {
                      triggerAlert('Clipboard Access Denied', 'Clipboard access denied. Use Ctrl+V to paste.');
                    }
                  }}
                  style={{ padding: '2px 8px', fontSize: '10px' }}
                >
                  Paste
                </button>
                </div>
              </div>
              <textarea 
                placeholder="Paste JSON output array from Gemini here, or click '📁 Upload .json' above..."
                value={aiPasteText}
                onChange={(e) => setAiPasteText(e.target.value)}
                style={{ width: '100%', height: '110px', background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', padding: '6px 8px', fontSize: '11px', fontFamily: 'monospace', color: 'var(--text)' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            {generatedQuestions.length > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className="badge-pill" style={{ background: 'var(--success-bg)', color: 'var(--success)', fontWeight: 800 }}>
                  📦 {generatedQuestions.length} Questions Loaded
                </span>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text)' }}>
                  (🟢 {generatedQuestions.filter(q => q.vault === 'practice').length} Practice, 🔵 {generatedQuestions.filter(q => q.vault === 'exam').length} Exam)
                </span>
                {generatedQuestions.filter(q => q.vault === 'practice').length > 0 && generatedQuestions.filter(q => q.vault === 'exam').length === 0 && (
                  <span style={{ fontSize: '11px', color: 'var(--accent)', fontWeight: 700 }}>
                    💡 Next: Click &quot;⚡ 2️⃣ Exam Vault&quot; above to copy Exam prompt, paste here &amp; click &quot;➕ Append to Current&quot;!
                  </span>
                )}
                {generatedQuestions.filter(q => q.vault === 'practice').length > 0 && generatedQuestions.filter(q => q.vault === 'exam').length > 0 && (
                  <span style={{ fontSize: '11px', color: 'var(--success)', fontWeight: 700 }}>
                    🎉 Full Suite Assembled! Review below &amp; click &quot;Save all to Question Bank&quot;.
                  </span>
                )}
              </div>
            ) : (
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                💡 Tip: Paste the JSON array generated by AI and click &quot;Parse &amp; Preview Questions&quot;.
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
              {generatedQuestions.length > 0 && (
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => handleParseJSON(true)}
                  style={{ padding: '9px 18px', fontWeight: 800, fontSize: '12px' }}
                  title="Merges newly pasted questions into current preview without deleting existing questions"
                >
                  ➕ Append to Current ({generatedQuestions.length} Loaded)
                </button>
              )}
              <button 
                type="button"
                className="btn btn-primary" 
                onClick={() => handleParseJSON(false)} 
                style={{ padding: '9px 22px', fontWeight: 800, fontSize: '12.5px' }}
              >
                {generatedQuestions.length > 0 ? '🔄 Replace Preview' : '⚙️ Parse & Preview Questions'}
              </button>
            </div>
          </div>
        </div>

        {/* Skipped Questions Recovery Report */}
        {skippedQuestionsReport && skippedQuestionsReport.items.length > 0 && (
          <div id="skippedQuestionsReportCard" className="card" style={{ background: 'rgba(239, 68, 68, 0.06)', padding: '18px 24px', borderRadius: 'var(--radius-lg)', border: '1.5px solid var(--danger)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderBottom: '1px solid rgba(239, 68, 68, 0.25)', paddingBottom: '10px' }}>
              <div>
                <h3 style={{ fontSize: '13px', fontWeight: 800, margin: 0, textTransform: 'uppercase', color: 'var(--danger)' }}>
                  ⚠️ Skipped Questions Report ({skippedQuestionsReport.skippedCount} of {skippedQuestionsReport.totalAttempted} skipped)
                </h3>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px' }}>
                  {skippedQuestionsReport.savedCount} saved successfully. Download or reload the skipped questions below to inspect, fix, and re-upload.
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const exportPayload = skippedQuestionsReport.items.map(it => it.question);
                    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `skipped_questions_${skippedQuestionsReport.skippedCount}_${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  📥 Download Skipped JSON ({skippedQuestionsReport.skippedCount})
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const exportPayload = skippedQuestionsReport.items.map(it => it.question);
                    navigator.clipboard.writeText(JSON.stringify(exportPayload, null, 2));
                    triggerAlert('Copied', `✅ Copied ${exportPayload.length} skipped questions as JSON to clipboard.`);
                  }}
                >
                  📋 Copy Skipped JSON
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setGeneratedQuestions(skippedQuestionsReport.items.map(it => it.question));
                    setPreviewFilter('all');
                    setPreviewPage(1);
                    setSkippedQuestionsReport(null);
                  }}
                >
                  🔄 Load Skipped into Preview
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSkippedQuestionsReport(null)}
                >
                  ✕ Dismiss
                </button>
              </div>
            </div>

            <div style={{ maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', paddingRight: '4px' }}>
              {skippedQuestionsReport.items.map((item, idx) => (
                <div key={idx} style={{ background: 'var(--surface)', border: '1px solid var(--border-light)', borderLeft: '3px solid var(--danger)', borderRadius: '6px', padding: '8px 12px', fontSize: '11.5px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text)' }}>
                      Q{item.questionNumber} <span style={{ color: 'var(--accent)', fontWeight: 600 }}>[{item.type}]</span>
                    </span>
                    <span style={{ color: 'var(--danger)', fontWeight: 600, fontSize: '11px' }}>{item.reason}</span>
                  </div>
                  <div style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.text}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Card 4: Preview Questions & Repair */}
        {generatedQuestions.length > 0 && (() => {
          const validation = validateQuestionsForSave(generatedQuestions);
          const visibleQuestions = generatedQuestions.map((q, idx) => ({ q, idx })).filter(({ idx }) => {
            if (previewFilter === 'issues') {
              if (pinnedIssueIndices && pinnedIssueIndices.length > 0) {
                return pinnedIssueIndices.includes(idx) || validation.invalidIndices.has(idx);
              }
              return validation.invalidIndices.has(idx);
            }
            return true;
          });

          const totalPreviewPages = Math.max(1, Math.ceil(visibleQuestions.length / PREVIEW_PAGE_SIZE));
          const safePreviewPage = Math.min(previewPage, totalPreviewPages);
          const previewStartIdx = (safePreviewPage - 1) * PREVIEW_PAGE_SIZE;
          const paginatedQuestions = visibleQuestions.slice(previewStartIdx, previewStartIdx + PREVIEW_PAGE_SIZE);

          const goToPreviewPage = (page: number) => {
            const clamped = Math.max(1, Math.min(totalPreviewPages, page));
            setPreviewPage(clamped);
            const container = document.getElementById('questionsListPreviewContainer');
            if (container) container.scrollTop = 0;
          };

          return (
            <div id="previewQuestionsSection" className="card" style={{ background: 'var(--surface)', padding: '18px 24px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <h3 style={{ fontSize: '13px', fontWeight: 800, margin: 0, textTransform: 'uppercase', color: 'var(--success)' }}>
                    Parsed Questions Preview ({generatedQuestions.length} items)
                  </h3>

                  {/* Filter View Switcher */}
                  <div className="segmented-track">
                    <button
                      type="button"
                      className={`pill-btn ${previewFilter === 'all' ? 'active' : ''}`}
                      onClick={() => {
                        setPreviewFilter('all');
                        setPinnedIssueIndices(null);
                        setPreviewPage(1);
                      }}
                    >
                      All ({generatedQuestions.length})
                    </button>
                    <button
                      type="button"
                      className={`pill-btn ${previewFilter === 'issues' ? 'active' : ''}`}
                      onClick={() => {
                        setPreviewFilter('issues');
                        setPinnedIssueIndices(Array.from(validation.invalidIndices));
                        setPreviewPage(1);
                      }}
                      style={previewFilter !== 'issues' && validation.invalidIndices.size > 0 ? { color: 'var(--danger)' } : {}}
                    >
                      ⚠️ Issues Only ({validation.invalidIndices.size})
                    </button>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => runDbPreFlightCheck(generatedQuestions)}
                    disabled={dbPreFlightLoading || savingProgress}
                    title="Run dry-run validation against Firestore (checks existing DB duplicates, >3 template cap, and topic hierarchy)"
                  >
                    {dbPreFlightLoading ? '⏳ Checking DB...' : '🔄 Verify vs DB'}
                  </button>
                  <button className="btn btn-secondary" onClick={() => { setGeneratedQuestions([]); setDbPreFlightErrors({}); }}>
                    Cancel
                  </button>
                   <button className="btn btn-primary" onClick={handleBulkSave} disabled={savingProgress || dbPreFlightLoading}>
                    💾 Save all to Question Bank
                  </button>
                </div>
              </div>

              {/* Parsed Suite Breakdown Summary */}
              {(() => {
                const objList = generatedQuestions.filter(q => !q.type?.startsWith('subjective_') && !q.type?.startsWith('numerical_') && (!q.marks || q.marks === 4 || q.options?.length > 0));
                const subList = generatedQuestions.filter(q => q.type?.startsWith('subjective_') || q.type?.startsWith('numerical_') || (q.marks && !q.options?.length && q.type !== 'numerical'));
                const easyC = objList.filter(q => q.difficulty === 'easy').length;
                const medC = objList.filter(q => q.difficulty === 'medium').length;
                const hardC = objList.filter(q => q.difficulty === 'hard').length;
                const m1C = subList.filter(q => q.marks === 1 || q.type === 'subjective_define' || q.type === 'subjective_laws').length;
                const m2C = subList.filter(q => q.marks === 2 || q.type === 'subjective_short' || q.type === 'subjective_reason' || q.type === 'numerical_short').length;
                const m4C = subList.filter(q => q.marks === 4 || q.type === 'subjective_long' || q.type === 'numerical_long').length;

                return (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', background: 'var(--bg-soft)', padding: '10px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', fontSize: '11px', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, color: 'var(--accent)' }}>📊 Suite Composition:</span>
                    {objList.length > 0 && (
                      <span style={{ background: 'var(--info-bg)', color: 'var(--info)', padding: '3px 8px', borderRadius: '12px', fontWeight: 600 }}>
                        🎯 <strong>{objList.length} Objective</strong> ({easyC} Easy, {medC} Med, {hardC} Hard)
                      </span>
                    )}
                    {subList.length > 0 && (
                      <span style={{ background: 'var(--success-bg)', color: 'var(--success)', padding: '3px 8px', borderRadius: '12px', fontWeight: 600 }}>
                        📝 <strong>{subList.length} Subjective</strong> ({m1C} × 1M, {m2C} × 2M, {m4C} × 4M)
                      </span>
                    )}
                  </div>
                );
              })()}

              {/* TOP VALIDATION ISSUES ACTION BANNER */}
              {!validation.valid && (() => {
                const errorGroups = groupValidationErrorsByCategory(validation.errorItems);
                const dateStamp = new Date().toISOString().slice(0, 10);

                const downloadJsonPayload = (filename: string, payload: unknown) => {
                  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = filename;
                  a.click();
                  URL.revokeObjectURL(url);
                };

                const jumpToQuestionIndex = (idx: number) => {
                  setPreviewFilter('all');
                  setPinnedIssueIndices(null);
                  const targetPage = Math.floor(idx / PREVIEW_PAGE_SIZE) + 1;
                  setPreviewPage(targetPage);
                  setTimeout(() => {
                    const el = document.getElementById(`preview-q-${idx}`);
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      el.style.boxShadow = '0 0 15px rgba(239, 68, 68, 0.6)';
                      setTimeout(() => { el.style.boxShadow = ''; }, 2000);
                    }
                  }, 80);
                };

                const activeGroups = selectedErrorCategory === 'all'
                  ? errorGroups
                  : errorGroups.filter((g) => g.key === selectedErrorCategory);

                return (
                <div style={{ padding: '12px 16px', borderRadius: 'var(--radius-sm)', background: 'rgba(239, 68, 68, 0.12)', border: '1.5px solid var(--danger)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span>⚠️ {validation.errors.length} validation issue{validation.errors.length > 1 ? 's' : ''} ({validation.invalidIndices.size} question{validation.invalidIndices.size > 1 ? 's' : ''}) require attention before saving:</span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSegregateErrorsByType((prev) => !prev);
                          setSelectedErrorCategory('all');
                        }}
                        style={{
                          background: segregateErrorsByType ? 'var(--accent)' : 'var(--surface)',
                          color: segregateErrorsByType ? 'var(--text-white)' : 'var(--text-secondary)',
                          border: `1px solid ${segregateErrorsByType ? 'var(--accent)' : 'var(--border-light)'}`,
                          borderRadius: '4px',
                          padding: '3px 8px',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        title="Group and filter validation errors by error type"
                      >
                        📊 {segregateErrorsByType ? 'Segregated by Error' : 'Segregate Errors'} ({errorGroups.length})
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowExportIssuesMenu((prev) => !prev)}
                        style={{
                          background: showExportIssuesMenu ? 'var(--primary)' : 'var(--surface)',
                          color: showExportIssuesMenu ? 'var(--text-white)' : 'var(--text-secondary)',
                          border: `1px solid ${showExportIssuesMenu ? 'var(--primary)' : 'var(--border-light)'}`,
                          borderRadius: '4px',
                          padding: '3px 8px',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                        title="Export issue questions as JSON with _validationComments"
                      >
                        📥 Export Issues JSON {showExportIssuesMenu ? '▴' : '▾'}
                      </button>

                      <button
                        type="button"
                        onClick={handleIgnoreAllValidationWarnings}
                        style={{ background: 'var(--surface)', color: 'var(--text-secondary)', border: '1px solid var(--border-light)', borderRadius: '4px', padding: '3px 8px', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
                        title="Accept all flagged differences (e.g. acceptable formulas/subscripts) across all questions"
                      >
                        👁️ Ignore All Warnings
                      </button>
                      {previewFilter !== 'issues' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewFilter('issues');
                            setPinnedIssueIndices(Array.from(validation.invalidIndices));
                            setPreviewPage(1);
                          }}
                          style={{ background: 'var(--danger)', color: 'var(--text-white)', border: 'none', borderRadius: '4px', padding: '3px 8px', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
                        >
                          🔍 Show only problematic questions
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Export Issues JSON Options Bar */}
                  {showExportIssuesMenu && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', padding: '8px 10px', borderRadius: '4px', background: 'var(--surface)', border: '1px solid var(--border-light)' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        Export Issue Questions (includes <code>_validationComments</code>):
                      </span>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: '11px', padding: '4px 10px' }}
                        onClick={() => {
                          const payload = buildIssueQuestionsExportPayload(generatedQuestions, validation.errorItems);
                          downloadJsonPayload(`issue_questions_all_${validation.invalidIndices.size}_${dateStamp}.json`, payload);
                        }}
                      >
                        📄 All Issues JSON ({validation.invalidIndices.size} Qs)
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '11px', padding: '4px 10px' }}
                        onClick={() => {
                          const payload = buildIssueQuestionsExportPayload(generatedQuestions, validation.errorItems, { segregated: true });
                          downloadJsonPayload(`issue_questions_segregated_${validation.invalidIndices.size}_${dateStamp}.json`, payload);
                        }}
                      >
                        📂 Segregated JSON (Grouped by Error)
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ fontSize: '11px', padding: '4px 10px' }}
                        onClick={() => {
                          errorGroups.forEach((grp, gIdx) => {
                            const payload = buildIssueQuestionsExportPayload(generatedQuestions, validation.errorItems, { categoryKey: grp.key });
                            setTimeout(() => {
                              downloadJsonPayload(`issue_questions_${grp.slug}_${grp.questionIndices.length}_${dateStamp}.json`, payload);
                            }, gIdx * 180);
                          });
                          triggerAlert('Exported Segregated Files', `📥 Exporting ${errorGroups.length} separate JSON file(s) — one for each error type, with _validationComments attached.`);
                        }}
                      >
                        🗂️ Separate JSON per Error ({errorGroups.length} files)
                      </button>
                    </div>
                  )}

                  {/* Segregated Error View vs Flat Pill View */}
                  {segregateErrorsByType ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {/* Error Category Filter Pills */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedErrorCategory('all')}
                          style={{
                            background: selectedErrorCategory === 'all' ? 'var(--danger)' : 'var(--surface)',
                            color: selectedErrorCategory === 'all' ? 'var(--text-white)' : 'var(--text-secondary)',
                            border: `1px solid ${selectedErrorCategory === 'all' ? 'var(--danger)' : 'var(--border-light)'}`,
                            borderRadius: '12px',
                            padding: '3px 10px',
                            fontSize: '11px',
                            fontWeight: 700,
                            cursor: 'pointer'
                          }}
                        >
                          All Categories ({validation.errorItems.length})
                        </button>
                        {errorGroups.map((grp) => (
                          <button
                            key={grp.key}
                            type="button"
                            onClick={() => setSelectedErrorCategory(grp.key)}
                            style={{
                              background: selectedErrorCategory === grp.key ? 'var(--danger)' : 'var(--surface)',
                              color: selectedErrorCategory === grp.key ? 'var(--text-white)' : 'var(--text)',
                              border: `1px solid ${selectedErrorCategory === grp.key ? 'var(--danger)' : 'var(--border-light)'}`,
                              borderRadius: '12px',
                              padding: '3px 10px',
                              fontSize: '11px',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            {grp.label} ({grp.items.length})
                          </button>
                        ))}
                      </div>

                      {/* Grouped Error Sections */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto', paddingRight: '4px' }}>
                        {activeGroups.map((grp) => (
                          <div key={grp.key} style={{ background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: '6px', padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', borderBottom: '1px solid var(--border-light)', paddingBottom: '5px' }}>
                              <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--danger)' }}>
                                {grp.label} — {grp.items.length} issue{grp.items.length > 1 ? 's' : ''} across {grp.questionIndices.length} question{grp.questionIndices.length > 1 ? 's' : ''}
                              </div>
                              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPreviewFilter('issues');
                                    setPinnedIssueIndices(grp.questionIndices);
                                    setPreviewPage(1);
                                  }}
                                  style={{ background: 'var(--bg-soft)', color: 'var(--text)', border: '1px solid var(--border-light)', borderRadius: '4px', padding: '2px 7px', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  🔍 Preview ({grp.questionIndices.length} Qs)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const payload = buildIssueQuestionsExportPayload(generatedQuestions, validation.errorItems, { categoryKey: grp.key });
                                    downloadJsonPayload(`issue_questions_${grp.slug}_${grp.questionIndices.length}_${dateStamp}.json`, payload);
                                  }}
                                  style={{ background: 'var(--primary)', color: 'var(--text-white)', border: 'none', borderRadius: '4px', padding: '2px 8px', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  📥 Export JSON ({grp.questionIndices.length})
                                </button>
                              </div>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                              {grp.items.map((item, errIdx) => (
                                <button
                                  key={errIdx}
                                  type="button"
                                  onClick={() => jumpToQuestionIndex(item.index)}
                                  style={{
                                    background: 'var(--bg-soft)',
                                    border: '1px solid var(--danger)',
                                    color: 'var(--danger)',
                                    padding: '3px 7px',
                                    borderRadius: '4px',
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    textAlign: 'left'
                                  }}
                                  title="Click to jump directly to this question and fix"
                                >
                                  <span>🎯 Fix <strong>Q{item.qNum}</strong>:</span>
                                  <span style={{ fontWeight: 'normal', color: 'var(--text)' }}>{stripQuestionNumberPrefix(item.error)}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    /* Clickable Quick Jump Pills */
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '120px', overflowY: 'auto', paddingTop: '4px' }}>
                      {validation.errorItems.map((item, errIdx) => (
                        <button
                          key={errIdx}
                          type="button"
                          onClick={() => jumpToQuestionIndex(item.index)}
                          style={{
                            background: 'var(--surface)',
                            border: '1px solid var(--danger)',
                            color: 'var(--danger)',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            textAlign: 'left'
                          }}
                          title="Click to jump directly to this question and fix"
                        >
                          <span>🎯 Fix <strong>Q{item.qNum}</strong>:</span>
                          <span style={{ fontWeight: 'normal', color: 'var(--text)' }}>{stripQuestionNumberPrefix(item.error)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                );
              })()}

              {/* ALL RESOLVED BANNER IN ISSUES MODE */}
              {previewFilter === 'issues' && validation.valid && (
                <div style={{ padding: '10px 16px', borderRadius: 'var(--radius-sm)', background: 'rgba(16, 185, 129, 0.12)', border: '1.5px solid var(--success)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span>🎉 All reported issues have been fully resolved! Ready to save to Question Bank.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setPreviewFilter('all'); setPinnedIssueIndices(null); setPreviewPage(1); }}
                    style={{ background: 'var(--success)', color: 'var(--text-white)', border: 'none', borderRadius: '4px', padding: '4px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    👀 View All Questions ({generatedQuestions.length})
                  </button>
                </div>
              )}

              {/* Pagination Controls (Top) */}
              {visibleQuestions.length > PREVIEW_PAGE_SIZE && (
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '8px 12px', background: 'var(--bg-soft)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', fontSize: '12px' }}>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                    Showing <strong style={{ color: 'var(--text)' }}>{previewStartIdx + 1}–{Math.min(previewStartIdx + PREVIEW_PAGE_SIZE, visibleQuestions.length)}</strong> of <strong style={{ color: 'var(--text)' }}>{visibleQuestions.length}</strong> questions
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(1)}
                      disabled={safePreviewPage <= 1}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      « First
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(safePreviewPage - 1)}
                      disabled={safePreviewPage <= 1}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      ‹ Prev
                    </button>
                    <span style={{ padding: '0 6px', fontWeight: 700, fontSize: '11.5px', color: 'var(--text)' }}>
                      Page {safePreviewPage} / {totalPreviewPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(safePreviewPage + 1)}
                      disabled={safePreviewPage >= totalPreviewPages}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      Next ›
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(totalPreviewPages)}
                      disabled={safePreviewPage >= totalPreviewPages}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      Last »
                    </button>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const qNum = parseInt(jumpToQInput, 10);
                        if (isNaN(qNum) || qNum < 1 || qNum > generatedQuestions.length) return;
                        const targetIdx = qNum - 1;
                        setPreviewFilter('all');
                        setPinnedIssueIndices(null);
                        const targetPage = Math.floor(targetIdx / PREVIEW_PAGE_SIZE) + 1;
                        setPreviewPage(targetPage);
                        setTimeout(() => {
                          const el = document.getElementById(`preview-q-${targetIdx}`);
                          if (el) {
                            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            el.style.boxShadow = '0 0 15px rgba(59, 130, 246, 0.6)';
                            setTimeout(() => { el.style.boxShadow = ''; }, 1800);
                          }
                        }, 80);
                      }}
                      style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: '6px' }}
                    >
                      <input
                        type="number"
                        min={1}
                        max={generatedQuestions.length}
                        value={jumpToQInput}
                        onChange={(e) => setJumpToQInput(e.target.value)}
                        placeholder="Q#"
                        style={{ width: '58px', padding: '3px 6px', fontSize: '11px', borderRadius: '4px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)' }}
                        title="Jump to Question Number"
                      />
                      <button type="submit" className="btn btn-secondary btn-sm" style={{ padding: '3px 8px', fontSize: '11px' }}>
                        Go
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* Questions preview grid container */}
              <div id="questionsListPreviewContainer" style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '580px', overflowY: 'auto', paddingRight: '8px' }}>
                {paginatedQuestions.map(({ q, idx }) => {
                  const hasErrors = !!validation.questionErrorsMap[idx];
                  const qErrors = validation.questionErrorsMap[idx] || [];
                  const isFixedInIssueMode = !hasErrors && previewFilter === 'issues';

                  return (
                    <div 
                      key={idx} 
                      id={`preview-q-${idx}`}
                      style={{ 
                        background: hasErrors ? 'rgba(239, 68, 68, 0.04)' : isFixedInIssueMode ? 'rgba(16, 185, 129, 0.04)' : 'var(--bg-soft)', 
                        padding: '12px', 
                        borderRadius: 'var(--radius-sm)', 
                        borderLeft: hasErrors ? '5px solid var(--danger)' : isFixedInIssueMode ? '5px solid var(--success)' : '4px solid var(--accent)',
                        border: hasErrors ? '1.5px solid rgba(239, 68, 68, 0.4)' : isFixedInIssueMode ? '1.5px solid rgba(16, 185, 129, 0.4)' : '1px solid var(--border-light)',
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'start', 
                        gap: '15px',
                        transition: 'box-shadow 0.3s'
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        {/* Inline Error Callout on Question Card */}
                        {hasErrors && !q.ignoreValidation && (
                          <div style={{ padding: '6px 10px', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid var(--danger)', borderRadius: '4px', color: 'var(--danger)', fontSize: '11px', fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>⚠️ Issue:</span>
                            <span>{qErrors.join(' | ')}</span>
                          </div>
                        )}

                        {/* Inline Ignored Warning Callout on Question Card */}
                        {hasErrors && q.ignoreValidation && (
                          <div style={{ padding: '5px 9px', background: 'rgba(100, 116, 139, 0.12)', border: '1px solid var(--border-light)', borderRadius: '4px', color: 'var(--text-muted)', fontSize: '10.5px', fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>👁️ Ignored ({qErrors.length}):</span>
                            <span style={{ textDecoration: 'line-through', opacity: 0.8 }}>{qErrors.join(' | ')}</span>
                          </div>
                        )}

                        {/* Inline Resolved Callout on Question Card */}
                        {isFixedInIssueMode && (
                          <div style={{ padding: '6px 10px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid var(--success)', borderRadius: '4px', color: 'var(--success)', fontSize: '11px', fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span>✅ Issue Resolved:</span>
                            <span>All options and fields validated successfully.</span>
                          </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                          <span>Type: <strong>{q.type}</strong> | Difficulty: <strong>{q.difficulty}</strong> | Bloom: <strong>{q.bloomLevel || 'Remember'}</strong></span>
                          <span>Ch {q.chapterNumber || '1'} • Topic {q.topicNumber || '1.1'}</span>
                        </div>
                        
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '8px' }}>
                          <label style={{ fontSize: '10px', fontWeight: 700, color: hasErrors ? 'var(--danger)' : 'var(--text-muted)', textTransform: 'uppercase' }}>
                            Question {idx + 1}:
                          </label>
                          <textarea
                            value={q.text}
                            onChange={(e) => {
                              const val = e.target.value;
                              setGeneratedQuestions(prev => {
                                const next = [...prev];
                                next[idx] = { ...next[idx], text: val };
                                return next;
                              });
                            }}
                            style={{
                              width: '100%',
                              minHeight: '44px',
                              background: 'var(--surface)',
                              border: hasErrors ? '1.5px solid var(--danger)' : '1px solid var(--border-light)',
                              borderRadius: '4px',
                              padding: '6px 8px',
                              fontSize: '12px',
                              fontWeight: 600,
                              color: 'var(--text)',
                              resize: 'vertical',
                              outline: 'none'
                            }}
                          />
                          {/* Live Math & Diagram Render Preview */}
                          <div style={{ marginTop: '4px' }}>
                            <QuestionStemDisplay
                              text={q.text}
                              type={q.type}
                              style={{ fontSize: '11.5px', color: 'var(--text-muted)', padding: '4px 8px', background: 'rgba(255, 255, 255, 0.03)', border: '1px dashed var(--border-light)', borderRadius: '4px', minHeight: '18px' }}
                            />
                          </div>
                        </div>

                        {/* Proctoring Settings */}
                        <div style={{ marginTop: '4px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', cursor: 'pointer', userSelect: 'none', color: 'var(--text)' }}>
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
                              style={{ cursor: 'pointer', width: '13px', height: '13px' }}
                            />
                            <span>Relax Camera Proctoring (Numerical / Mathematical question requiring calculations)</span>
                          </label>
                        </div>

                        {/* Subjective preview formatting */}
                        {(questionType === 'subjective' || q.type?.startsWith('subjective_') || (q.marks && !q.options?.length && q.type !== 'numerical')) ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: 'var(--surface)', padding: '10px', borderRadius: '6px', fontSize: '11px', border: '1px solid var(--border-light)' }}>
                            <span style={{ fontWeight: 'bold', color: 'var(--text)' }}>Verbatim textbook lines:</span>
                            {q.answerLines?.map((line: any, li: number) => (
                              <div key={li}>{line.lineNo}. {line.text}</div>
                            ))}

                            {/* Editable Keywords Field */}
                            <div style={{ marginTop: '6px', paddingTop: '8px', borderTop: '1px dashed var(--border-light)' }}>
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

                            {/* Live Keyword Highlight Preview */}
                            {q.solution && (
                              <div style={{ marginTop: '4px', fontSize: '11px', lineHeight: 1.6, padding: '8px 10px', background: 'var(--bg-soft)', borderRadius: '4px', border: '1px solid var(--border-light)' }}>
                                <strong style={{ display: 'block', fontSize: '10px', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '4px' }}>
                                  💡 Live Model Answer Highlight Preview:
                                </strong>
                                <RichMathText content={highlightModelAnswerKeywords(q.solution, q.keywords)} />
                              </div>
                            )}
                          </div>
                        ) : (
                          /* Objective preview formatting */
                          <>
                            {q.options && q.options.length > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                  <span>Options &amp; Correct Answer:</span>
                                  <span style={{ fontWeight: 'normal', textTransform: 'none', fontSize: '10.5px' }}>Click indicator to set correct answer, or edit text directly</span>
                                </div>
                                {q.options.map((opt: string, oi: number) => {
                                  const isCorrect = isOptionMatch(opt, q.correctAnswer) || 
                                    (q.correctAnswers && q.correctAnswers.some((ans: string) => isOptionMatch(opt, ans)));
                                  const optLetter = String.fromCharCode(65 + oi);

                                  return (
                                    <div 
                                      key={oi} 
                                      style={{ 
                                        display: 'flex', 
                                        flexDirection: 'column', 
                                        gap: '4px',
                                        background: isCorrect ? 'rgba(16, 185, 129, 0.08)' : 'var(--surface)',
                                        border: isCorrect ? '1.5px solid var(--success)' : '1px solid var(--border-light)',
                                        borderRadius: '6px',
                                        padding: '6px 10px',
                                        transition: 'all 0.2s'
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%' }}>
                                        {/* Select Indicator Button */}
                                        <button 
                                          type="button"
                                          onClick={() => {
                                            setGeneratedQuestions(prev => {
                                              const next = [...prev];
                                              const currentQ = { ...next[idx] };
                                              const isMulti = currentQ.type === 'OMC' || currentQ.type === 'multiple_mcq' || isMultipleChoiceType(currentQ.type);
                                              if (isMulti) {
                                                const cAnswers = Array.isArray(currentQ.correctAnswers) ? [...currentQ.correctAnswers] : [];
                                                const exists = cAnswers.some((ans: string) => isOptionMatch(ans, opt));
                                                if (exists) {
                                                  currentQ.correctAnswers = cAnswers.filter((ans: string) => !isOptionMatch(ans, opt));
                                                } else {
                                                  currentQ.correctAnswers = [...cAnswers, opt];
                                                }
                                                currentQ.correctAnswer = currentQ.correctAnswers[0] || '';
                                              } else {
                                                currentQ.correctAnswer = opt;
                                                currentQ.correctAnswers = [opt];
                                              }
                                              next[idx] = currentQ;
                                              return next;
                                            });
                                          }}
                                          style={{
                                            width: '22px',
                                            height: '22px',
                                            borderRadius: (q.type === 'OMC' || q.type === 'multiple_mcq' || isMultipleChoiceType(q.type)) ? '4px' : '50%',
                                            border: isCorrect ? '2px solid var(--success)' : '2px solid var(--text-muted)',
                                            background: isCorrect ? 'var(--success)' : 'transparent',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            cursor: 'pointer',
                                            color: 'var(--text-white)',
                                            fontSize: '11px',
                                            fontWeight: 'bold',
                                            flexShrink: 0,
                                            padding: 0
                                          }}
                                          title={(q.type === 'OMC' || q.type === 'multiple_mcq' || isMultipleChoiceType(q.type)) ? 'Toggle correct option' : 'Set as correct option'}
                                        >
                                          {isCorrect && '✓'}
                                        </button>

                                        {/* Option Letter Label */}
                                        <span style={{ 
                                          fontSize: '11px', 
                                          fontWeight: 800, 
                                          color: isCorrect ? 'var(--success)' : 'var(--text-muted)',
                                          minWidth: '18px',
                                          flexShrink: 0
                                        }}>
                                          {optLetter}.
                                        </span>

                                        {/* Explicitly Editable Option Input */}
                                        <input 
                                          type="text"
                                          value={opt}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setGeneratedQuestions(prev => {
                                              const next = [...prev];
                                              const currentQ = { ...next[idx] };
                                              const opts = [...(currentQ.options || [])];
                                              const oldVal = opts[oi];
                                              opts[oi] = val;
                                              currentQ.options = opts;
                                              
                                              // Sync correctness mapping
                                              if (isOptionMatch(currentQ.correctAnswer, oldVal) || currentQ.correctAnswer === oldVal) {
                                                currentQ.correctAnswer = val;
                                              }
                                              if (Array.isArray(currentQ.correctAnswers)) {
                                                currentQ.correctAnswers = currentQ.correctAnswers.map((a: string) => (isOptionMatch(a, oldVal) || a === oldVal) ? val : a);
                                              }
                                              next[idx] = currentQ;
                                              return next;
                                            });
                                          }}
                                          style={{
                                            flex: 1,
                                            border: '1px solid var(--border-light)',
                                            background: 'var(--bg-soft)',
                                            fontSize: '12px',
                                            fontWeight: 600,
                                            color: 'var(--text)',
                                            padding: '6px 10px',
                                            borderRadius: '4px',
                                            outline: 'none'
                                          }}
                                          placeholder={`Option ${optLetter} text...`}
                                        />

                                        {/* Delete Option Button (allowed if > 2 options) */}
                                        {q.options.length > 2 && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setGeneratedQuestions(prev => {
                                                const next = [...prev];
                                                const currentQ = { ...next[idx] };
                                                const oldVal = currentQ.options[oi];
                                                const nextOpts = currentQ.options.filter((_: any, i: number) => i !== oi);
                                                currentQ.options = nextOpts;
                                                if (isOptionMatch(currentQ.correctAnswer, oldVal)) {
                                                  currentQ.correctAnswer = nextOpts[0] || '';
                                                }
                                                if (Array.isArray(currentQ.correctAnswers)) {
                                                  currentQ.correctAnswers = currentQ.correctAnswers.filter((a: string) => !isOptionMatch(a, oldVal));
                                                  if (currentQ.correctAnswers.length === 0 && nextOpts.length > 0) {
                                                    currentQ.correctAnswers = [nextOpts[0]];
                                                    currentQ.correctAnswer = nextOpts[0];
                                                  }
                                                }
                                                next[idx] = currentQ;
                                                return next;
                                              });
                                            }}
                                            style={{
                                              background: 'transparent',
                                              border: 'none',
                                              color: 'var(--text-muted)',
                                              cursor: 'pointer',
                                              fontSize: '14px',
                                              padding: '4px 6px',
                                              borderRadius: '4px',
                                              lineHeight: 1
                                            }}
                                            title="Remove this option"
                                            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
                                            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
                                          >
                                            ✕
                                          </button>
                                        )}
                                      </div>

                                      {/* Live Math Render Preview (Only shown when opt contains math formatting to avoid duplicates) */}
                                      {/\\\(|\\\)|\\\[|\\\]|\$\$|\$|\\ce/.test(opt) && (
                                        <div style={{ fontSize: '13.5px', color: 'var(--text-normal)', paddingLeft: '50px', borderTop: '1px dashed var(--border-light)', paddingTop: '4px', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                          <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Preview:</span>
                                          <RichMathText content={opt} inline />
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}

                                {/* Add Option Button */}
                                {q.options.length < 6 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setGeneratedQuestions(prev => {
                                        const next = [...prev];
                                        const currentQ = { ...next[idx] };
                                        const opts = [...(currentQ.options || [])];
                                        opts.push(`Option ${String.fromCharCode(65 + opts.length)}`);
                                        currentQ.options = opts;
                                        next[idx] = currentQ;
                                        return next;
                                      });
                                    }}
                                    style={{
                                      alignSelf: 'flex-start',
                                      background: 'var(--surface)',
                                      border: '1px dashed var(--border-light)',
                                      color: 'var(--primary)',
                                      padding: '4px 10px',
                                      borderRadius: '4px',
                                      fontSize: '11px',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px'
                                    }}
                                  >
                                    ➕ Add Option {String.fromCharCode(65 + q.options.length)}
                                  </button>
                                )}
                              </div>
                            )}
                            {q.correctAnswer && !q.options && (
                              <div style={{ fontSize: '11px', marginTop: '6px', color: 'var(--success)' }}>
                                <strong>Correct:</strong> <RichMathText content={q.correctAnswer} inline />
                              </div>
                            )}
                            <div style={{ marginTop: '8px' }}>
                              <label style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                                Solution / Explanation:
                              </label>
                              <textarea
                                value={q.solution || ''}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setGeneratedQuestions(prev => {
                                    const next = [...prev];
                                    next[idx] = { ...next[idx], solution: val };
                                    return next;
                                  });
                                }}
                                style={{
                                  width: '100%',
                                  minHeight: '35px',
                                  background: 'var(--surface)',
                                  border: '1px solid var(--border-light)',
                                  borderRadius: '4px',
                                  padding: '4px 6px',
                                  fontSize: '11px',
                                  color: 'var(--text)',
                                  resize: 'vertical',
                                  outline: 'none',
                                  fontStyle: 'italic'
                                }}
                              />
                              {/* Live Math & Diagram Render Preview */}
                              <QuestionExplanationDisplay
                                explanation={q.solution || ''}
                                style={{ marginTop: '4px', padding: '4px 8px', background: 'rgba(255, 255, 255, 0.03)', border: '1px dashed var(--border-light)', borderRadius: '4px', minHeight: '18px' }}
                              />
                            </div>
                          </>
                        )}
                        <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontWeight: 600, color: 'var(--text)' }}>
                            <input 
                              type="checkbox" 
                              checked={!!q.requiresFigure} 
                              onChange={(e) => {
                                setGeneratedQuestions(prev => {
                                  const next = [...prev];
                                  next[idx] = { ...next[idx], requiresFigure: e.target.checked };
                                  return next;
                                });
                              }}
                            />
                            📸 Requires Figure / Diagram
                          </label>
                        </div>

                        {q.requiresFigure && (
                          <div style={{ marginTop: '8px', padding: '8px 12px', background: 'rgba(230, 126, 34, 0.1)', border: '1px dashed var(--warning)', borderRadius: '6px' }}>
                            <label style={{ display: 'block', fontSize: '11px', fontWeight: 'bold', color: 'var(--warning)', marginBottom: '4px' }}>
                              ⚠️ Figure/Diagram Required: Please upload:
                            </label>
                            <input 
                              type="file" 
                              accept="image/*" 
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = (event) => {
                                  setGeneratedQuestions(prev => {
                                    const next = [...prev];
                                    next[idx] = { ...next[idx], imageUrl: event.target?.result as string };
                                    return next;
                                  });
                                };
                                reader.readAsDataURL(file);
                              }}
                              style={{ fontSize: '10px' }}
                            />
                            {q.imageUrl && (
                              <div style={{ marginTop: '6px' }}>
                                 <Image src={q.imageUrl} alt="Uploaded figure" width={120} height={90} style={{ objectFit: 'contain', borderRadius: '4px', border: '1px solid var(--border-light)' }} />
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end', flexShrink: 0 }}>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeletePreviewQuestion(idx)} style={{ padding: '4px 8px', fontSize: '10px' }}>
                          🗑️ Delete
                        </button>
                        {hasErrors && (
                          <button
                            type="button"
                            onClick={() => handleToggleIgnoreValidation(idx)}
                            style={{
                              padding: '3px 8px',
                              fontSize: '9.5px',
                              fontWeight: 700,
                              borderRadius: '4px',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              border: q.ignoreValidation ? '1px solid var(--border-light)' : '1px solid var(--warning)',
                              background: q.ignoreValidation ? 'var(--surface)' : 'rgba(245, 158, 11, 0.15)',
                              color: q.ignoreValidation ? 'var(--text-muted)' : 'var(--warning)'
                            }}
                            title={q.ignoreValidation ? "Un-ignore: Restore issue warning" : "Ignore this error (e.g. acceptable subscript or formula difference)"}
                          >
                            {q.ignoreValidation ? '↩️ Un-ignore' : '👁️ Ignore Error'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pagination Controls (Bottom) */}
              {visibleQuestions.length > PREVIEW_PAGE_SIZE && (
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '8px 12px', background: 'var(--bg-soft)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', fontSize: '12px' }}>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                    Showing <strong style={{ color: 'var(--text)' }}>{previewStartIdx + 1}–{Math.min(previewStartIdx + PREVIEW_PAGE_SIZE, visibleQuestions.length)}</strong> of <strong style={{ color: 'var(--text)' }}>{visibleQuestions.length}</strong> questions
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(1)}
                      disabled={safePreviewPage <= 1}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      « First
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(safePreviewPage - 1)}
                      disabled={safePreviewPage <= 1}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      ‹ Prev
                    </button>
                    <span style={{ padding: '0 6px', fontWeight: 700, fontSize: '11.5px', color: 'var(--text)' }}>
                      Page {safePreviewPage} / {totalPreviewPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(safePreviewPage + 1)}
                      disabled={safePreviewPage >= totalPreviewPages}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      Next ›
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToPreviewPage(totalPreviewPages)}
                      disabled={safePreviewPage >= totalPreviewPages}
                      style={{ padding: '4px 8px', fontSize: '11px' }}
                    >
                      Last »
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

      </main>



      <BulkSaveProgressModal 
        savingProgress={savingProgress}
        savePercentage={savePercentage}
        saveStats={saveStats}
      />

      <ThemedConfirmModal 
        showConfirmModal={showConfirmModal}
        setShowConfirmModal={setShowConfirmModal}
        confirmTitle={confirmTitle}
        confirmMessage={confirmMessage}
        onConfirmCallback={onConfirmCallback}
        onCancelCallback={onCancelCallback}
        setOnConfirmCallback={setOnConfirmCallback}
        setOnCancelCallback={setOnCancelCallback}
      />

      <ThemedAlertModal 
        showAlertModal={showAlertModal}
        setShowAlertModal={setShowAlertModal}
        alertTitle={alertTitle}
        alertMessage={alertMessage}
        alertHasOkButton={alertHasOkButton}
        onAlertCloseCallback={onAlertCloseCallback}
        setOnAlertCloseCallback={setOnAlertCloseCallback}
      />

    </div>
  );
}

export default function CreateQBPage() {
  return (
    <React.Suspense fallback={<div style={{ padding: '40px', color: 'var(--text-muted)' }}>Loading Question Bank generator...</div>}>
      <CreateQBContent />
    </React.Suspense>
  );
}
