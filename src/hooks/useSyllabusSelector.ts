import { useState, useMemo } from 'react';
import { isSameTopic, getCanonicalBoardCode, getCanonicalBoardName } from '@/lib/syllabusUtils';

export function useSyllabusSelector<T extends { topic: string; subject?: string; chapterNumber?: string | number }, S = any>({
  syllabusIndex,
  initialSelectedSubjects,
  emptySelectedSubjects
}: {
  syllabusIndex: any;
  initialSelectedSubjects: S;
  emptySelectedSubjects: S;
}) {
  const [selectedBoard, setSelectedBoard] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [selectedSubjects, setSelectedSubjects] = useState<S>(initialSelectedSubjects);
  
  const [availableChapters, setAvailableChapters] = useState<any[]>([]);
  const [selectedChapters, setSelectedChapters] = useState<Set<number>>(new Set());
  
  const [availableTopics, setAvailableTopics] = useState<T[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<T[]>([]);

  const handleToggleChapter = (idx: number) => {
    const chItem = availableChapters[idx];
    if (!chItem) return;
    
    setSelectedChapters(prev => {
      const next = new Set(prev);
      const isChecking = !next.has(idx);
      if (isChecking) {
        next.add(idx);
      } else {
        next.delete(idx);
        // Remove downstream topics
        const chNum = String(chItem.chapterNumber);
        setSelectedTopics(prevTopics => prevTopics.filter(t => String(t.chapterNumber) !== chNum));
      }
      return next;
    });
  };

  const handleSelectAllChapters = () => {
    const allIdx = availableChapters.map((_, i) => i);
    setSelectedChapters(new Set(allIdx));
  };

  const handleDeselectAllChapters = () => {
    setSelectedChapters(new Set());
    setSelectedTopics([]);
  };

  const handleToggleTopic = (topicItem: T) => {
    if ((topicItem as any).hasSubtopics) {
      const topNum = String((topicItem as any).topicNumber || '').trim();
      const chNum = String((topicItem as any).chapterNumber || '').trim();
      const subj = (topicItem as any).subject;
      const childSubtopics = availableTopics.filter(t => {
        const tSubj = (t as any).subject;
        const tCh = String((t as any).chapterNumber || '').trim();
        const tNum = String((t as any).topicNumber || '').trim();
        return (!subj || !tSubj || tSubj === subj) && tCh === chNum && tNum.startsWith(`${topNum}.`);
      });

      if (childSubtopics.length > 0) {
        setSelectedTopics(prev => {
          const allSelected = childSubtopics.every(cs => prev.some(p => isSameTopic(p, cs)));
          if (allSelected) {
            return prev.filter(p => !childSubtopics.some(cs => isSameTopic(cs, p)));
          } else {
            const next = [...prev];
            childSubtopics.forEach(cs => {
              if (!next.some(p => isSameTopic(p, cs))) next.push(cs);
            });
            return next;
          }
        });
      }
      return;
    }
    setSelectedTopics(prev => {
      const exists = prev.some(t => isSameTopic(t, topicItem));
      if (exists) {
        return prev.filter(t => !isSameTopic(t, topicItem));
      } else {
        return [...prev, topicItem];
      }
    });
  };

  const handleSelectAllTopics = (filteredTopics: T[]) => {
    setSelectedTopics(prev => {
      const copy = [...prev];
      filteredTopics.forEach(ft => {
        if ((ft as any).hasSubtopics) return;
        if (!copy.some(t => isSameTopic(t, ft))) {
          copy.push(ft);
        }
      });
      return copy;
    });
  };

  const handleDeselectAllTopics = (filteredTopics: T[]) => {
    setSelectedTopics(prev =>
      prev.filter(p => !filteredTopics.some(v => isSameTopic(v, p)))
    );
  };

  const handleToggleSubject = (subject: string) => {
    setSelectedSubjects(prev => {
      if (prev instanceof Set) {
        const next = new Set(prev);
        if (next.has(subject)) {
          next.delete(subject);
        } else {
          next.add(subject);
        }
        return next as unknown as S;
      } else {
        const next = { ...(prev as any) };
        if (next[subject]) {
          delete next[subject];
        } else {
          next[subject] = { selected: true, weightage: 100 };
        }
        return next as unknown as S;
      }
    });
  };

  const handleSelectAllSubjects = (subjects: string[]) => {
    setSelectedSubjects(prev => {
      if (prev instanceof Set) {
        return new Set(subjects) as unknown as S;
      } else {
        const next: any = {};
        subjects.forEach(s => {
          next[s] = { selected: true, weightage: 100 };
        });
        return next as unknown as S;
      }
    });
  };

  const handleDeselectAllSubjects = () => {
    setSelectedSubjects(prev => {
      if (prev instanceof Set) {
        return new Set() as unknown as S;
      } else {
        return {} as unknown as S;
      }
    });
  };

  const [classes, setClasses] = useState<string[]>([]);

  const resolveBoardSubjects = (b: string) => {
    if (!b || !syllabusIndex || !syllabusIndex.subjects) return null;
    if (syllabusIndex.subjects[b]) return syllabusIndex.subjects[b];
    const code = getCanonicalBoardCode(b);
    if (syllabusIndex.subjects[code]) return syllabusIndex.subjects[code];
    const name = getCanonicalBoardName(b);
    if (syllabusIndex.subjects[name]) return syllabusIndex.subjects[name];
    return null;
  };

  const handleBoardChange = (
    board: string,
    onBoardChange?: () => void
  ) => {
    setSelectedBoard(board);
    setSelectedClass('');
    setSelectedSubjects(emptySelectedSubjects);
    setAvailableChapters([]);
    setSelectedChapters(new Set());
    setAvailableTopics([]);
    setSelectedTopics([]);
    
    if (onBoardChange) onBoardChange();

    const boardData = resolveBoardSubjects(board);
    if (!board || !boardData) {
      setClasses([]);
      return;
    }
    const filteredClasses = Object.keys(boardData).sort((a, b) => parseInt(a) - parseInt(b));
    setClasses(filteredClasses);
  };

  const handleClassChange = (
    cls: string,
    onClassChange?: () => void
  ) => {
    setSelectedClass(cls);
    setSelectedSubjects(emptySelectedSubjects);
    setAvailableChapters([]);
    setSelectedChapters(new Set());
    setAvailableTopics([]);
    setSelectedTopics([]);

    if (onClassChange) onClassChange();

    const boardData = resolveBoardSubjects(selectedBoard);
    if (!selectedBoard || !cls || !boardData?.[cls]) {
      setAvailableSubjects([]);
      return;
    }
    const filteredSubjects = Object.keys(boardData[cls]).sort();
    setAvailableSubjects(filteredSubjects);
  };

  const boards = useMemo(() => {
    if (!syllabusIndex || !syllabusIndex.subjects) return [];
    const raw = Object.keys(syllabusIndex.subjects);
    const seen = new Set<string>();
    const result: string[] = [];
    raw.forEach(b => {
      const code = getCanonicalBoardCode(b);
      if (!seen.has(code)) {
        seen.add(code);
        result.push(code);
      }
    });
    return result.sort();
  }, [syllabusIndex]);

  const filteredTopics = useMemo(() => {
    const selectedChs = Array.from(selectedChapters).map(idx => availableChapters[idx]).filter(Boolean);
    return availableTopics.filter(top =>
      selectedChs.some(ch => ch.chapterNumber === top.chapterNumber && (top.subject ? ch.subject === top.subject : true))
    );
  }, [selectedChapters, availableChapters, availableTopics]);

  const resetChaptersTopics = () => {
    setAvailableChapters([]);
    setSelectedChapters(new Set());
    setAvailableTopics([]);
    setSelectedTopics([]);
  };

  const getTopicKey = (t: any) => t?.topicCode || t?.topicNumber || t?.topic || '';

  return {
    selectedBoard, setSelectedBoard,
    selectedClass, setSelectedClass,
    availableSubjects, setAvailableSubjects,
    selectedSubjects, setSelectedSubjects,
    availableChapters, setAvailableChapters,
    selectedChapters, setSelectedChapters,
    availableTopics, setAvailableTopics,
    selectedTopics, setSelectedTopics,
    classes, setClasses,
    boards,
    filteredTopics,
    resetChaptersTopics,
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
  };
}
