'use client';

import DateInputDMY from '@/components/DateInputDMY';
import dynamic from 'next/dynamic';
import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { formatDateDMY, formatTimeIST, getDateKeyIST, getISTTimeComponents } from '@/lib/dateUtils';
import { loadHtml2Canvas, formatReportStudentName, getScoreChip, getReportStudentModeBadge } from '@/lib/lqCardExport';
import { playNotificationSound } from '@/lib/audioUtils';
import { getStudentMode } from '@/types/user.types';
import { sortBatchesAscending } from '@/lib/batchUtils';
import WhatsAppFieldSelectModal, { WhatsAppFieldOption } from '@/components/common/WhatsAppFieldSelectModal';
import { useScorecard } from '@/hooks/useScorecard';

const ScorecardModal = dynamic(() => import('@/components/ScorecardModal'), { ssr: false });
const LockedTopicsModal = dynamic(() => import('@/components/admin/LockedTopicsModal'), { ssr: false });

interface PracticeSessionDetail {
  id: string;
  type: 'practice' | 'practice_voided';
  topicCode: string;
  topicTitle: string;
  subjectName: string;
  chapterName: string;
  setNumber: number | null;
  createdAt: string | null;
  startedAt: string | null;
  durationSpent: number;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  masteryBefore: number | null;
  masteryAfter: number | null;
  integrityScore: number;
  sincerityPacingScore: number;
  effectiveHonestyScore: number;
  voidReason: string | null;
}

const DAILY_PRACTICE_WA_FIELDS: WhatsAppFieldOption[] = [
  { key: 'kpiSummary', label: 'KPI Summary Cards', description: 'Students Active, All Topics Done, Sessions Done, Avg Accuracy, Avg Efforts' },
  { key: 'coveredSection', label: 'All Assigned Topics Practiced Section', description: 'Students who have 0 pending topics' },
  { key: 'pendingSection', label: 'Absent / Did Not Practice Card', description: 'Students who have unattempted assigned topics' },
  { key: 'pendingTopicsCount', label: 'Pending Topics Count in Absent Card', description: 'Show (X pending) next to each student in Absent / Did Not Practice card' },
  { key: 'rank', label: 'Rank / #', description: 'Student rank or row number' },
  { key: 'topicCoverage', label: 'Topic Coverage', description: 'Practiced, mastered, and pending topic counts' },
  { key: 'sessions', label: 'Sessions', description: 'Practice sessions count' },
  { key: 'questions', label: 'Questions', description: 'Total questions attempted' },
  { key: 'accuracy', label: 'Accuracy %', description: 'Average accuracy chip' },
  { key: 'honesty', label: 'Honesty %', description: 'Combined proctoring & pacing honesty score' },
  { key: 'efforts', label: 'Efforts %', description: 'Efforts percentage chip' },
  { key: 'mastery', label: 'Mastery %', description: 'Average mastery chip' },
  { key: 'time', label: 'Time Spent', description: 'Total practice time' },
  { key: 'remark', label: 'Remark', description: 'Practice track remark badge' },
];

// Streamlined parent-friendly preset used by 1-click WhatsApp Quick Copy buttons
const DAILY_PRACTICE_QUICK_COPY_FIELDS: string[] = [
  'topicCoverage',
  'accuracy',
  'efforts',
  'time',
  'remark',
];

interface StudentSummary {
  studentCode: string;
  name: string;
  batchIds: string[];
  className: string;
  isAutonomous: boolean;
  studentMode?: string;
  activeLocks: string[];
  sessionsCount: number;
  avgAccuracy: number;
  avgHonesty: number;
  avgMastery: number;
  totalQuestions: number;
  totalTimeSpent: number;
  totalAssignedTopics?: number;
  topicsAttemptedCount?: number;
  unattemptedTopicsCount?: number;
  masteredTopicsCount?: number;
  coveragePercent?: number;
  effortsPercent?: number;
  hasPracticedAllAssigned?: boolean;
  allTopicsMastered?: boolean;
}

type DurationPreset = 'today' | 'yesterday' | '7d' | '14d' | 'thisMonth' | 'tillDate' | 'custom';

interface StudentRemarkEvaluation {
  text: string;
  badgeType: 'all_done' | 'outstanding' | 'strong' | 'sincere' | 'selective' | 'backlog' | 'irregular' | 'negligent' | 'careless' | 'needs_practice';
  bg: string;
  color: string;
  border?: string;
}

interface BatchPracticeMeans {
  meanSessions: number;
  meanTimeSpent: number;
}

function computeBatchPracticeMeans(activeStudents: StudentSummary[]): BatchPracticeMeans {
  const count = activeStudents.length;
  if (count === 0) return { meanSessions: 0, meanTimeSpent: 0 };
  const totalSessions = activeStudents.reduce((sum, s) => sum + s.sessionsCount, 0);
  const totalTime = activeStudents.reduce((sum, s) => sum + s.totalTimeSpent, 0);
  return {
    meanSessions: totalSessions / count,
    meanTimeSpent: totalTime / count
  };
}

function resolveClassLeaderStudentCode(
  activeStudents: StudentSummary[],
  durationDays: number
): string | null {
  if (durationDays < 2 || activeStudents.length === 0) return null;
  const eligible = activeStudents.filter((s) => {
    const totalTopics = s.totalAssignedTopics || 0;
    const attemptedTopics = s.topicsAttemptedCount || 0;
    const pendingTopics = Math.max(0, totalTopics - attemptedTopics);
    const isFullyCovered = totalTopics > 0 && attemptedTopics >= totalTopics;
    const coveragePercent = totalTopics > 0
      ? Math.round((attemptedTopics / totalTopics) * 100)
      : 100;
    const honestyScore = Math.round(s.avgHonesty ?? 100);
    if (s.sessionsCount > 0 && honestyScore < 75) return false;
    if (isFullyCovered) return false;
    if (s.sessionsCount < durationDays) return false;
    if (coveragePercent >= 85 || pendingTopics <= 8) return false;
    return coveragePercent >= 60 && s.avgAccuracy >= 85;
  });
  if (eligible.length === 0) return null;
  eligible.sort((a, b) => {
    const covDiff = (b.topicsAttemptedCount || 0) - (a.topicsAttemptedCount || 0);
    if (covDiff !== 0) return covDiff;
    const mastDiff = (b.masteredTopicsCount || 0) - (a.masteredTopicsCount || 0);
    if (mastDiff !== 0) return mastDiff;
    const accDiff = (b.avgAccuracy || 0) - (a.avgAccuracy || 0);
    if (accDiff !== 0) return accDiff;
    const qDiff = (b.totalQuestions || 0) - (a.totalQuestions || 0);
    if (qDiff !== 0) return qDiff;
    const tDiff = (b.totalTimeSpent || 0) - (a.totalTimeSpent || 0);
    if (tDiff !== 0) return tDiff;
    return (a.studentCode || '').localeCompare(b.studentCode || '');
  });
  return eligible[0].studentCode || null;
}

function evaluateStudentPracticeRemark(
  s: StudentSummary,
  durationDays: number,
  batchMeans?: BatchPracticeMeans,
  isClassLeader: boolean = false
): StudentRemarkEvaluation {
  const totalTopics = s.totalAssignedTopics || 0;
  const attemptedTopics = s.topicsAttemptedCount || 0;
  const pendingTopics = Math.max(0, totalTopics - attemptedTopics);
  const isFullyCovered = totalTopics > 0 && attemptedTopics >= totalTopics;
  const coveragePercent = totalTopics > 0 
    ? Math.round((attemptedTopics / totalTopics) * 100) 
    : 100;
  const honestyScore = Math.round(s.avgHonesty ?? 100);
  const isClass10 = /\b10\b/.test(String(s.className || ''));
  const showHonestyFeedback = !isClass10;

  // Strict Integrity & Pacing Gate: Never praise or mask low-honesty sessions
  if (showHonestyFeedback && s.sessionsCount > 0 && honestyScore < 75) {
    return {
      text: `🚨 Honesty कम (${honestyScore}%) — जांच आवश्यक`,
      badgeType: 'negligent',
      bg: '#fee2e2',
      color: '#991b1b',
      border: '1.5px solid #fca5a5'
    };
  }

  // Case 1: Student has 100% completed practice on all assigned curriculum topics
  if (isFullyCovered) {
    if (durationDays > 1 && s.sessionsCount >= durationDays && s.avgAccuracy >= 85) {
      return {
        text: '👑 100% सिलेबस पूरा • अव्वल तैयारी',
        badgeType: 'all_done',
        bg: '#dcfce7',
        color: '#14532d',
        border: '1.5px solid #86efac'
      };
    }
    return {
      text: '👑 पूरा सिलेबस कंप्लीट • बधाई!',
      badgeType: 'all_done',
      bg: '#dcfce7',
      color: '#14532d',
      border: '1.5px solid #86efac'
    };
  }

  // Case 2: Multi-day duration (e.g. 7d, 10d, 14d, 30d, custom span)
  if (durationDays >= 2) {
    // Severe low volume: Student barely practiced across the duration (<= 40% of days)
    const severeLowThreshold = Math.max(1, Math.floor(durationDays * 0.4));
    if (s.sessionsCount <= severeLowThreshold) {
      return {
        text: '⏰ अभ्यास लगभग बंद, तुरंत ध्यान दें',
        badgeType: 'needs_practice',
        bg: '#fee2e2',
        color: '#991b1b',
        border: '1.5px solid #fca5a5'
      };
    }

    // Irregular pace: Student did fewer sessions than days
    if (s.sessionsCount < durationDays) {
      return {
        text: '🌱 कभी-कभार अभ्यास, नियमित होना जरूरी',
        badgeType: 'irregular',
        bg: '#ffedd5',
        color: '#c2410c',
        border: '1.5px solid #fdba74'
      };
    }

    // High volume (s.sessionsCount >= durationDays)
    // Tier 1: Near-Full Syllabus Coverage (>= 85% coverage or <= 8 topics pending)
    if (coveragePercent >= 85 || pendingTopics <= 8) {
      if (s.avgAccuracy >= 88 && (s.avgHonesty ?? 100) >= 85) {
        return {
          text: '🏆 शानदार तैयारी, पूरा सिलेबस होने वाला है',
          badgeType: 'outstanding',
          bg: '#dcfce7',
          color: '#14532d',
          border: '1.5px solid #86efac'
        };
      }
      if (s.avgAccuracy >= 75) {
        return {
          text: '✅ अच्छा सिलेबस कवर किया, अभ्यास जारी रखें',
          badgeType: 'strong',
          bg: '#e0f2fe',
          color: '#0369a1',
          border: '1.5px solid #7dd3fc'
        };
      }
      return {
        text: '💡 सिलेबस अच्छा कवर किया, Accuracy बढ़ाएं',
        badgeType: 'sincere',
        bg: '#fef9c3',
        color: '#854d0e',
        border: '1.5px solid #fde047'
      };
    }

    // Tier 2: Class Leader in Volume & Coverage (>= 60% coverage AND high accuracy >= 85%)
    // Strictly ONE student receives the "क्लास में सबसे आगे" remark.
    if (coveragePercent >= 60 && s.avgAccuracy >= 85) {
      if (isClassLeader) {
        return {
          text: '🌟 क्लास में सबसे आगे, पूरा सिलेबस लक्ष्य',
          badgeType: 'outstanding',
          bg: '#dcfce7',
          color: '#14532d',
          border: '1.5px solid #86efac'
        };
      }
      return {
        text: '✅ अच्छी रफ्तार व Accuracy, सिलेबस पूरा करें',
        badgeType: 'strong',
        bg: '#e0f2fe',
        color: '#0369a1',
        border: '1.5px solid #7dd3fc'
      };
    }

    // Tier 3: Good Effort & Volume, but Moderate Accuracy (60% to 79% accuracy)
    // Anushka (79 topics, 78%), Shravani (76 topics, 72%)
    if (coveragePercent >= 50 && s.avgAccuracy < 80 && s.avgAccuracy >= 65) {
      return {
        text: '🌱 मेहनत अच्छी, अब Accuracy बढ़ानी है',
        badgeType: 'sincere',
        bg: '#fef9c3',
        color: '#854d0e',
        border: '1.5px solid #fde047'
      };
    }

    // Tier 4: Crossed 50% Coverage with High Accuracy (50% to 59% coverage, >= 85% accuracy)
    // Radhika (68 topics / 53%, 91% accuracy)
    if (coveragePercent >= 50 && s.avgAccuracy >= 85) {
      return {
        text: '🚀 Accuracy अच्छी, पर सिलेबस में पीछे',
        badgeType: 'strong',
        bg: '#e0f2fe',
        color: '#0369a1',
        border: '1.5px solid #7dd3fc'
      };
    }

    // Tier 5: Extraordinary Accuracy on limited topics (>= 95% accuracy, < 50% coverage)
    // Adhira (61 topics / 48%, 99% accuracy)
    if (coveragePercent < 50 && s.avgAccuracy >= 95) {
      return {
        text: '🎯 पकड़ मजबूत, पर आधा सिलेबस अभी बाकी',
        badgeType: 'selective',
        bg: '#fef3c7',
        color: '#b45309',
        border: '1.5px solid #c98d28'
      };
    }

    // Tier 6: Selective / Cherry-picked Topics (< 50% coverage, 80% to 94% accuracy)
    // Shreya (87%), Aarya (83%), Mahi (83%), Swaraj (90%)
    if (coveragePercent < 50 && s.avgAccuracy >= 80) {
      return {
        text: '⚠️ सीमित चैप्टर्स किए, बाकी सिलेबस भी करें',
        badgeType: 'selective',
        bg: '#ffedd5',
        color: '#c2410c',
        border: '1.5px solid #fdba74'
      };
    }

    // Tier 7: Lagging on both fronts (< 50% coverage, < 75% accuracy)
    // Kartavya (48% coverage, 64% accuracy), Shreyash (32% coverage, 71% accuracy)
    if (coveragePercent < 50 && s.avgAccuracy < 75) {
      return {
        text: '⚠️ काफी पीछे, नियमित अभ्यास की सख्त जरूरत',
        badgeType: 'backlog',
        bg: '#fee2e2',
        color: '#991b1b',
        border: '1.5px solid #fca5a5'
      };
    }

    // Default multi-day fallback
    if (s.avgAccuracy >= 75) {
      return {
        text: '🌱 अभ्यास जारी रखें, सिलेबस पूरा करें',
        badgeType: 'strong',
        bg: '#e0f2fe',
        color: '#0369a1',
        border: '1.5px solid #7dd3fc'
      };
    }
    return {
      text: '⚠️ अभ्यास बढ़ाएं, Accuracy में सुधार चाहिए',
      badgeType: 'needs_practice',
      bg: '#fee2e2',
      color: '#991b1b',
      border: '1.5px solid #fca5a5'
    };
  }

  // Case 3: Single Day duration (durationDays <= 1)
  // Strict Mean & Minimum Effort Gate when assigned topics are still pending:
  // Never praise students who did <= 2 sets, < 10 minutes, or below batch mean on both sessions & time.
  const isBelowBatchMean = Boolean(
    batchMeans &&
    batchMeans.meanSessions > 0 &&
    batchMeans.meanTimeSpent > 0 &&
    s.sessionsCount < batchMeans.meanSessions &&
    s.totalTimeSpent < batchMeans.meanTimeSpent
  );
  if (s.sessionsCount <= 2 || s.totalTimeSpent < 600 || isBelowBatchMean) {
    return {
      text: s.avgAccuracy < 50
        ? '⚠️ मेहनत की सख्त कमी, ध्यानपूर्वक अभ्यास करें'
        : '⚠️ मेहनत की सख्त कमी, अभ्यास व समय बढ़ाएं',
      badgeType: 'needs_practice',
      bg: '#fee2e2',
      color: '#991b1b',
      border: '1.5px solid #fca5a5'
    };
  }

  // Step 3C: Solid / High Practice Volume (>= 3 sets, >= 10 mins, and not below batch mean)
  if (s.sessionsCount >= 3 && s.totalQuestions >= 18 && s.avgAccuracy >= 85 && (!showHonestyFeedback || honestyScore >= 88)) {
    return {
      text: '🌟 आज भरपूर अभ्यास, शानदार प्रदर्शन',
      badgeType: 'outstanding',
      bg: '#dcfce7',
      color: '#14532d',
      border: '1.5px solid #86efac'
    };
  }
  if (showHonestyFeedback && s.avgAccuracy >= 80 && honestyScore < 88) {
    return {
      text: `⚠️ स्कोर अच्छा, पर Honesty (${honestyScore}%) सुधारें`,
      badgeType: 'selective',
      bg: '#fef3c7',
      color: '#b45309',
      border: '1.5px solid #c98d28'
    };
  }
  if (s.avgAccuracy >= 75) {
    return {
      text: '✅ आज अच्छा समय दिया, अभ्यास जारी रखें',
      badgeType: 'strong',
      bg: '#e0f2fe',
      color: '#0369a1',
      border: '1.5px solid #7dd3fc'
    };
  }
  if (s.avgAccuracy >= 50) {
    return {
      text: '🌱 आज मेहनत अच्छी, Accuracy पर ध्यान दें',
      badgeType: 'sincere',
      bg: '#fef9c3',
      color: '#854d0e',
      border: '1.5px solid #fde047'
    };
  }
  return {
    text: '💡 आज अभ्यास किया, पर गलतियां ज्यादा हुईं',
    badgeType: 'needs_practice',
    bg: '#fee2e2',
    color: '#991b1b',
    border: '1.5px solid #fca5a5'
  };
}

export default function DailyPracticeSummaryPage() {
  const { firebaseUser, user } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Fallback verified earliest exam date in the system (Exam 001)
  const DEFAULT_EARLIEST_EXAM_DATE = '2026-09-12';

  // Date range and duration presets
  const getTodayISTStr = () => getDateKeyIST(new Date());

  const [earliestExamDate, setEarliestExamDate] = useState<string>(DEFAULT_EARLIEST_EXAM_DATE);
  const [durationPreset, setDurationPreset] = useState<DurationPreset>('today');
  const [startDate, setStartDate] = useState<string>(getTodayISTStr());
  const [endDate, setEndDate] = useState<string>(getTodayISTStr());

  // Sorting state
  const [sortField, setSortField] = useState<keyof StudentSummary>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [exportingImage, setExportingImage] = useState(false);
  const [copiedRecently, setCopiedRecently] = useState(false);

  // Phase 13: 8 AM / 11 PM Snapshot Slot & 1-Click Per-Class WhatsApp Quick Copy
  const [slot, setSlot] = useState<'8am' | '11pm'>(() => (getISTTimeComponents().hours < 16 ? '8am' : '11pm'));
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [byClass, setByClass] = useState<Record<string, StudentSummary[]>>({});
  const [availableClasses, setAvailableClasses] = useState<string[]>([]);
  const [copyingClass, setCopyingClass] = useState<string | null>(null);
  const [copiedClass, setCopiedClass] = useState<string | null>(null);

  // Per-student Practice Details Drill-Down Modal & Scorecard integration
  const [selectedDetailStudent, setSelectedDetailStudent] = useState<StudentSummary | null>(null);
  const [practiceDetails, setPracticeDetails] = useState<PracticeSessionDetail[]>([]);
  const [practiceDetailsLoading, setPracticeDetailsLoading] = useState(false);
  const [practiceDetailsError, setPracticeDetailsError] = useState<string | null>(null);
  const {
    scorecard: scorecardData,
    loading: scorecardLoading,
    loadScorecard,
    clearScorecard
  } = useScorecard();

  const openStudentPracticeDetails = async (student: StudentSummary) => {
    if (!firebaseUser) return;
    setSelectedDetailStudent(student);
    setPracticeDetails([]);
    setPracticeDetailsError(null);
    setPracticeDetailsLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch(
        `/api/admin/reports/daily-practice-details?studentCode=${encodeURIComponent(student.studentCode)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
        {
          cache: 'no-store',
          headers: { 'Authorization': `Bearer ${idToken}` }
        }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.message || `Failed to load practice details (HTTP ${res.status})`);
      }
      const data = await res.json();
      setPracticeDetails(Array.isArray(data.sessions) ? data.sessions : []);
    } catch (err: any) {
      console.error('Error loading student practice details:', err);
      setPracticeDetailsError(err?.message || 'Could not load practice session details.');
    } finally {
      setPracticeDetailsLoading(false);
    }
  };

  const closeStudentPracticeDetails = () => {
    setSelectedDetailStudent(null);
    setPracticeDetails([]);
    setPracticeDetailsError(null);
  };

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Client-side authentication check
  useEffect(() => {
    if (user && (user as any).role !== 'admin') {
      router.replace('/student');
    }
  }, [user, router]);

  const loadData = async (
    startVal: string,
    endVal: string,
    forceRefresh: boolean = false,
    slotOverride?: '8am' | '11pm'
  ) => {
    if (!firebaseUser) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const reqId = ++requestIdRef.current;
    const activeSlot = slotOverride || slot;

    setLoading(true);
    setLoadError(null);
    try {
      const idToken = await firebaseUser.getIdToken();
      const refreshParam = forceRefresh ? '&refresh=true' : '';
      const dateParam = startVal === endVal ? `&date=${encodeURIComponent(startVal)}` : '';
      const res = await fetch(
        `/api/admin/reports/daily-practice?startDate=${encodeURIComponent(startVal)}&endDate=${encodeURIComponent(endVal)}${dateParam}&slot=${encodeURIComponent(activeSlot)}${refreshParam}`,
        {
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            'Authorization': `Bearer ${idToken}`
          }
        }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.message || errBody?.error || `Failed to load report (HTTP ${res.status})`);
      }
      const data = await res.json();
      if (reqId !== requestIdRef.current) return;
      setStudents(data.students || []);
      setBatches(sortBatchesAscending(data.batches || []));
      setByClass(data.byClass || {});
      setAvailableClasses(Array.isArray(data.classes) ? data.classes : Object.keys(data.byClass || {}));
      setCachedAt(data.cachedAt || null);
      if (data.slot === '8am' || data.slot === '11pm') {
        setSlot(data.slot);
      }
      if (data.earliestExamDate) {
        setEarliestExamDate(data.earliestExamDate);
      }
    } catch (e: any) {
      if (e?.name === 'AbortError' || reqId !== requestIdRef.current) return;
      console.error('Error loading practice summary:', e);
      setStudents([]);
      setByClass({});
      setAvailableClasses([]);
      setCachedAt(null);
      setLoadError(e?.message || 'Failed to load practice summary. Please try again.');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const handleRefresh = () => {
    if (durationPreset === 'today') {
      const todayStr = getTodayISTStr();
      const s = todayStr < earliestExamDate ? earliestExamDate : todayStr;
      setStartDate(s);
      setEndDate(todayStr);
      loadData(s, todayStr, true);
      return;
    }
    if (durationPreset === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = getDateKeyIST(y);
      const s = yStr < earliestExamDate ? earliestExamDate : yStr;
      setStartDate(s);
      setEndDate(s);
      loadData(s, s, true);
      return;
    }
    loadData(startDate, endDate, true);
  };

  // Preset switcher helper with earliest exam bound protection
  const handlePresetChange = (preset: DurationPreset) => {
    setDurationPreset(preset);
    const today = new Date();
    const todayStr = getDateKeyIST(today);

    const clampStart = (candidate: string) => (candidate < earliestExamDate ? earliestExamDate : candidate);

    if (preset === 'today') {
      const s = clampStart(todayStr);
      setStartDate(s);
      setEndDate(todayStr);
      loadData(s, todayStr);
    } else if (preset === 'yesterday') {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const s = clampStart(getDateKeyIST(y));
      setStartDate(s);
      setEndDate(s);
      loadData(s, s);
    } else if (preset === '7d') {
      const d = new Date(today);
      d.setDate(d.getDate() - 6);
      const s = clampStart(getDateKeyIST(d));
      setStartDate(s);
      setEndDate(todayStr);
      loadData(s, todayStr);
    } else if (preset === '14d') {
      const d = new Date(today);
      d.setDate(d.getDate() - 13);
      const s = clampStart(getDateKeyIST(d));
      setStartDate(s);
      setEndDate(todayStr);
      loadData(s, todayStr);
    } else if (preset === 'thisMonth') {
      const first = new Date(today.getFullYear(), today.getMonth(), 1);
      const s = clampStart(getDateKeyIST(first));
      setStartDate(s);
      setEndDate(todayStr);
      loadData(s, todayStr);
    } else if (preset === 'tillDate') {
      setStartDate(earliestExamDate);
      setEndDate(todayStr);
      loadData(earliestExamDate, todayStr);
    } else if (preset === 'custom') {
      // Clamping custom range bounds: cannot be prior to earliest exam date
      if (startDate < earliestExamDate) {
        setStartDate(earliestExamDate);
      }
      if (endDate > todayStr) {
        setEndDate(todayStr);
      }
    }
    // 'custom' does not auto-fetch until user applies or picks date
  };

  const handleApplyCustomRange = () => {
    if (!startDate || !endDate) {
      alert('Please select both from and to dates.');
      return;
    }
    const todayStr = getTodayISTStr();
    if (startDate < earliestExamDate) {
      alert(`Start date cannot be prior to the first exam record (${formatDateDMY(earliestExamDate)}). Adjusting start date to ${formatDateDMY(earliestExamDate)}.`);
      setStartDate(earliestExamDate);
      loadData(earliestExamDate, endDate > todayStr ? todayStr : endDate);
      return;
    }
    if (startDate > endDate) {
      alert('Start date must be before or equal to end date.');
      return;
    }
    if (endDate > todayStr) {
      alert('End date cannot be in the future.');
      setEndDate(todayStr);
      loadData(startDate, todayStr);
      return;
    }
    loadData(startDate, endDate);
  };

  useEffect(() => {
    if (firebaseUser) {
      loadData(startDate, endDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser]);

  // Auto-rollover if the tab was left open past midnight IST while "Today" is selected
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && firebaseUser && durationPreset === 'today') {
        const todayStr = getTodayISTStr();
        if (todayStr !== startDate || todayStr !== endDate) {
          const s = todayStr < earliestExamDate ? earliestExamDate : todayStr;
          setStartDate(s);
          setEndDate(todayStr);
          loadData(s, todayStr, true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, durationPreset, startDate, endDate, earliestExamDate]);

  const handleSort = (field: keyof StudentSummary) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'name' ? 'asc' : 'desc');
    }
  };

  const formatTimeSpent = (totalSeconds: number) => {
    if (!totalSeconds || totalSeconds <= 0) return '0s';
    if (totalSeconds < 60) return `${totalSeconds}s`;
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    if (mins < 60) {
      return `${mins}m ${secs}s`;
    }
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m`;
  };

  // Format date range nicely for display
  const formatDurationLabel = () => {
    if (startDate === endDate) {
      return formatDateDMY(startDate);
    }
    return `${formatDateDMY(startDate)} – ${formatDateDMY(endDate)}`;
  };

  // Calculate duration in days (strictly clamped to earliest exam record to avoid false penalty days)
  const durationDays = useMemo(() => {
    try {
      const effStart = startDate < earliestExamDate ? earliestExamDate : startDate;
      const d1 = new Date(effStart);
      const d2 = new Date(endDate);
      const diffTime = Math.abs(d2.getTime() - d1.getTime());
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
      return Math.max(1, diffDays);
    } catch (_) {
      return 1;
    }
  }, [startDate, endDate, earliestExamDate]);

  // Highlighted report classification based on selected duration
  const durationMeta = useMemo(() => {
    const todayStr = getTodayISTStr();
    const yDate = new Date();
    yDate.setDate(yDate.getDate() - 1);
    const yesterdayStr = getDateKeyIST(yDate);

    if (durationPreset === 'today' || (durationPreset === 'custom' && startDate === endDate && startDate === todayStr)) {
      return {
        label: "Today's Performance",
        badgeText: "TODAY'S PERFORMANCE",
        subLabel: 'Daily Snapshot',
        icon: '📅',
        bg: '#ecfdf5',
        color: '#065f46',
        border: '#6ee7b7',
        gradient: 'linear-gradient(135deg, #258c5b 0%, #2aa66a 100%)',
      };
    }
    if (durationPreset === 'yesterday' || (durationPreset === 'custom' && startDate === endDate && startDate === yesterdayStr)) {
      return {
        label: "Yesterday's Performance",
        badgeText: "YESTERDAY'S PERFORMANCE",
        subLabel: 'Previous Day Snapshot',
        icon: '⏮️',
        bg: '#eff6ff',
        color: '#1e40af',
        border: '#93c5fd',
        gradient: 'linear-gradient(135deg, #3b6699 0%, #5a87ba 100%)',
      };
    }
    if (durationPreset === '7d' || (durationPreset === 'custom' && durationDays === 7)) {
      return {
        label: 'Weekly Performance',
        badgeText: 'WEEKLY PERFORMANCE • 7 DAYS',
        subLabel: '7-Day Track',
        icon: '📊',
        bg: '#eef2ff',
        color: '#3730a3',
        border: '#a5b4fc',
        gradient: 'linear-gradient(135deg, #4f46e5 0%, #6b7ab0 100%)',
      };
    }
    if (durationPreset === '14d' || (durationPreset === 'custom' && durationDays === 14)) {
      return {
        label: 'Bi-Weekly Performance',
        badgeText: 'BI-WEEKLY PERFORMANCE • 14 DAYS',
        subLabel: '14-Day Track',
        icon: '📈',
        bg: '#f5f3ff',
        color: '#5b21b6',
        border: '#c4b5fd',
        gradient: 'linear-gradient(135deg, #7c3aed 0%, #8a76b8 100%)',
      };
    }
    if (durationPreset === 'tillDate') {
      return {
        label: 'Till Date',
        badgeText: `TILL DATE • ${durationDays} DAYS`,
        subLabel: 'Cumulative Track',
        icon: '📈',
        bg: '#eef2ff',
        color: '#3730a3',
        border: '#a5b4fc',
        gradient: 'linear-gradient(135deg, #4338ca 0%, #6b7ab0 100%)',
      };
    }
    if (durationPreset === 'thisMonth' || (durationPreset === 'custom' && durationDays >= 28 && durationDays <= 31)) {
      const tag = durationPreset === 'thisMonth' ? 'THIS MONTH' : `${durationDays} DAYS`;
      return {
        label: 'Monthly Performance',
        badgeText: `MONTHLY PERFORMANCE • ${tag}`,
        subLabel: durationPreset === 'thisMonth' ? 'Current Month Track' : 'Monthly Track',
        icon: '🗓️',
        bg: '#fdf4ff',
        color: '#86198f',
        border: '#f0abfc',
        gradient: 'linear-gradient(135deg, #a21caf 0%, #c026d3 100%)',
      };
    }
    if (startDate === endDate) {
      return {
        label: 'Daily Performance',
        badgeText: 'DAILY PERFORMANCE',
        subLabel: 'Single Day Snapshot',
        icon: '📅',
        bg: '#f0f9ff',
        color: '#0369a1',
        border: '#7dd3fc',
        gradient: 'linear-gradient(135deg, #3f84a8 0%, #4b9dc8 100%)',
      };
    }
    return {
      label: `${durationDays}-Day Performance`,
      badgeText: `${durationDays}-DAY PERFORMANCE`,
      subLabel: 'Custom Period Track',
      icon: '📆',
      bg: '#fffbeb',
      color: '#92400e',
      border: '#fcd34d',
      gradient: 'linear-gradient(135deg, #bd8224 0%, #c98d28 100%)',
    };
  }, [durationPreset, startDate, endDate, durationDays]);

  const selectedBatchName = selectedBatchId === 'all' 
    ? 'All Batches' 
    : batches.find(b => b.id === selectedBatchId)?.name || 'Selected Batch';

  // Filtered students by batch and search (strictly excluding Limited Mode students)
  const filteredStudents = useMemo(() => {
    return students.filter(student => {
      if (getStudentMode(student) === 'limited') return false;
      if (selectedBatchId !== 'all') {
        const isInBatch = student.batchIds && student.batchIds.includes(selectedBatchId);
        if (!isInBatch) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = student.name.toLowerCase().includes(q);
        const matchesCode = (student.studentCode || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCode) return false;
      }
      return true;
    });
  }, [students, selectedBatchId, searchQuery]);

  // Active in this selected duration (sessions > 0)
  const activeList = useMemo(() => {
    return filteredStudents.filter(s => s.sessionsCount > 0);
  }, [filteredStudents]);

  // Inactive in this selected duration (sessions === 0)
  const inactiveList = useMemo(() => {
    return filteredStudents.filter(s => s.sessionsCount === 0);
  }, [filteredStudents]);

  // Students who did not practice in this duration BUT HAVE ALREADY PRACTICED ON ALL ASSIGNED TOPICS!
  // "check if students have practiced on every topic assigned .. then they should be marked differently as they do not have anything to practice in that duration"
  const fullyCoveredInactiveList = useMemo(() => {
    return inactiveList.filter(s => {
      const total = s.totalAssignedTopics || 0;
      const attempted = s.topicsAttemptedCount || 0;
      return total > 0 && attempted >= total;
    });
  }, [inactiveList]);

  // Students who did not practice in this duration AND STILL HAVE UNATTEMPTED/PENDING TOPICS TO PRACTICE!
  const pendingPracticeInactiveList = useMemo(() => {
    const fullyCoveredSet = new Set(fullyCoveredInactiveList.map(s => s.studentCode));
    return inactiveList.filter(s => !fullyCoveredSet.has(s.studentCode));
  }, [inactiveList, fullyCoveredInactiveList]);

  // Sorted active students
  const sortedActiveStudents = useMemo(() => {
    return [...activeList].sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      // SSOT effortsPercent sorting
      if (sortField === 'coveragePercent' || sortField === 'effortsPercent') {
        const effA = a.effortsPercent ?? (a.totalAssignedTopics ? Math.round(((a.topicsAttemptedCount || 0) / a.totalAssignedTopics) * 100) : 0);
        const effB = b.effortsPercent ?? (b.totalAssignedTopics ? Math.round(((b.topicsAttemptedCount || 0) / b.totalAssignedTopics) * 100) : 0);
        return sortDirection === 'asc' ? effA - effB : effB - effA;
      }

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc' 
          ? aVal.localeCompare(bVal) 
          : bVal.localeCompare(aVal);
      }

      const numA = Number(aVal || 0);
      const numB = Number(bVal || 0);
      return sortDirection === 'asc' ? numA - numB : numB - numA;
    });
  }, [activeList, sortField, sortDirection]);

  // Aggregate stats of current filtered selection
  const totalEnrolledCount = filteredStudents.length;
  const totalPracticedCount = activeList.length;
  const totalSessionsCount = activeList.reduce((sum, s) => sum + s.sessionsCount, 0);
  const totalQuestionsCount = activeList.reduce((sum, s) => sum + s.totalQuestions, 0);

  const sumAccuracy = activeList.reduce((sum, s) => sum + s.avgAccuracy, 0);
  const avgBatchAccuracy = totalPracticedCount > 0 ? parseFloat((sumAccuracy / totalPracticedCount).toFixed(1)) : 0;

  const sumEfforts = activeList.reduce((sum, s) => {
    const eff = s.effortsPercent ?? (s.totalAssignedTopics && s.totalAssignedTopics > 0
      ? Math.round(((s.topicsAttemptedCount || 0) / s.totalAssignedTopics) * 100)
      : 0);
    return sum + eff;
  }, 0);
  const avgBatchEfforts = totalPracticedCount > 0 ? parseFloat((sumEfforts / totalPracticedCount).toFixed(1)) : 0;

  const sumHonesty = activeList.reduce((sum, s) => sum + s.avgHonesty, 0);
  const avgBatchIntegrity = totalPracticedCount > 0 ? parseFloat((sumHonesty / totalPracticedCount).toFixed(1)) : 100;

  const getLockTag = (student: StudentSummary) => {
    const hasLocks = student.activeLocks && student.activeLocks.length > 0;
    const lockCount = student.activeLocks ? student.activeLocks.length : 0;
    const autoBadge = student.isAutonomous ? (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: '16px',
          height: '16px',
          padding: '0 3px',
          borderRadius: '4px',
          background: 'rgba(245, 158, 11, 0.18)',
          color: 'var(--warning, #c98d28)',
          border: '1px solid rgba(245, 158, 11, 0.35)',
          fontSize: '10.5px',
          fontWeight: 800,
          lineHeight: 1
        }}
        title="Autonomous"
      >
        A
      </span>
    ) : null;

    if (hasLocks) {
      const firstLock = student.activeLocks[0];
      const parts = firstLock.split(':');
      const code = parts[0] || 'Topic';
      const type = firstLock.includes('Quota') ? 'Quota' : (firstLock.includes('Daily') ? 'Daily' : 'Cooldown');
      const label = lockCount > 1 ? `🔒 ${lockCount} Locked` : `🔒 ${type} (${code})`;
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLockedTopicsTarget({ studentCode: student.studentCode, name: student.name });
            }}
            style={{
              color: '#e07070',
              fontSize: '11px',
              fontWeight: 800,
              background: 'rgba(239, 68, 68, 0.10)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              borderRadius: '6px',
              padding: '1px 6px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
            }}
            title={`${student.activeLocks.join(', ')} — Click to inspect & unlock`}
          >
            {label}
          </button>
          {autoBadge}
        </span>
      );
    }
    if (student.isAutonomous) {
      return autoBadge;
    }
    return null;
  };

  const [showDpWaFieldModal, setShowDpWaFieldModal] = useState(false);
  const [lockedTopicsTarget, setLockedTopicsTarget] = useState<{ studentCode: string; name: string } | null>(null);

  // Shared WhatsApp Image Renderer (used by both manual field export & 1-click per-class Quick Copy)
  const renderWhatsAppCardBlob = async (
    targetStudents: StudentSummary[],
    headerBatchLabel: string,
    selectedFields?: string[]
  ): Promise<{ blob: Blob; imageUri: string }> => {
    const html2canvas = await loadHtml2Canvas();
    if (!html2canvas) throw new Error('Could not initialize image export library.');

    const hasField = (key: string) => !selectedFields || selectedFields.includes(key);
    const showActiveTable = ['rank', 'topicCoverage', 'sessions', 'questions', 'accuracy', 'honesty', 'efforts', 'mastery', 'time', 'remark'].some(k => hasField(k));

    const targetActive = targetStudents.filter(s => s.sessionsCount > 0);
    const targetInactive = targetStudents.filter(s => s.sessionsCount === 0);
    const targetFullyCovered = targetInactive.filter(s => {
      const total = s.totalAssignedTopics || 0;
      const attempted = s.topicsAttemptedCount || 0;
      return total > 0 && attempted >= total;
    });
    const fullyCoveredSet = new Set(targetFullyCovered.map(s => s.studentCode));
    const targetPendingPractice = targetInactive.filter(s => !fullyCoveredSet.has(s.studentCode));

    const targetSortedActive = [...targetActive].sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (sortField === 'coveragePercent' || sortField === 'effortsPercent') {
        const effA = a.effortsPercent ?? (a.totalAssignedTopics ? Math.round(((a.topicsAttemptedCount || 0) / a.totalAssignedTopics) * 100) : 0);
        const effB = b.effortsPercent ?? (b.totalAssignedTopics ? Math.round(((b.topicsAttemptedCount || 0) / b.totalAssignedTopics) * 100) : 0);
        return sortDirection === 'asc' ? effA - effB : effB - effA;
      }
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      const numA = Number(aVal || 0);
      const numB = Number(bVal || 0);
      return sortDirection === 'asc' ? numA - numB : numB - numA;
    });

    const dateLabel = formatDurationLabel();
    const totalEnrolled = targetStudents.length;
    const totalActive = targetActive.length;
    const totalSessions = targetActive.reduce((sum, s) => sum + s.sessionsCount, 0);
    const activeRate = totalEnrolled > 0 ? Math.round((totalActive / totalEnrolled) * 100) : 0;

    const targetAvgAccuracy = totalActive > 0
      ? parseFloat((targetActive.reduce((sum, s) => sum + s.avgAccuracy, 0) / totalActive).toFixed(1))
      : 0;
    const targetAvgEfforts = totalActive > 0
      ? parseFloat((targetActive.reduce((sum, s) => {
          const eff = s.effortsPercent ?? (s.totalAssignedTopics && s.totalAssignedTopics > 0
            ? Math.round(((s.topicsAttemptedCount || 0) / s.totalAssignedTopics) * 100)
            : 0);
          return sum + eff;
        }, 0) / totalActive).toFixed(1))
      : 0;
    const targetAvgMastery = totalActive > 0
      ? parseFloat((targetActive.reduce((sum, s) => sum + (s.avgMastery || 0), 0) / totalActive).toFixed(1))
      : 0;

    // Include outer container padding (24px*2), card body padding (18px*2), and borders (~6px)
    const horizontalChromePadding = 96;
    const tableColWidth = showActiveTable
      ? horizontalChromePadding
        + 235
        + (hasField('rank') ? 54 : 0)
        + (hasField('topicCoverage') ? 215 : 0)
        + (hasField('sessions') ? 80 : 0)
        + (hasField('questions') ? 90 : 0)
        + (hasField('accuracy') ? 92 : 0)
        + (hasField('honesty') ? 92 : 0)
        + (hasField('efforts') ? 92 : 0)
        + (hasField('mastery') ? 92 : 0)
        + (hasField('time') ? 96 : 0)
        + (hasField('remark') ? 248 : 0)
      : 0;
    const minLayoutWidth = hasField('kpiSummary') ? 760 : 640;
    const dynamicWidth = Math.min(1640, Math.max(minLayoutWidth, tableColWidth));

    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '0';
    container.style.top = '0';
    container.style.width = `${dynamicWidth}px`;
    container.style.backgroundColor = '#f8fafc';
    container.style.color = '#0f172a';
    container.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Inter', 'Noto Sans Devanagari', sans-serif";
    (container.style as any).webkitFontSmoothing = 'antialiased';
    (container.style as any).mozOsxFontSmoothing = 'grayscale';
    (container.style as any).textRendering = 'optimizeLegibility';
    container.style.padding = '22px 24px';
    container.style.boxSizing = 'border-box';
    container.style.zIndex = '-9999';
    container.style.pointerEvents = 'none';
    container.style.opacity = '1';

    const isPerformanceRanked = sortField !== 'name' && sortDirection === 'desc';
    const exportBatchMeans = computeBatchPracticeMeans(targetActive);
    const exportClassLeaderCode = resolveClassLeaderStudentCode(targetActive, durationDays);

    // Proportional red-shade badge for metrics below batch average
    const renderBelowAvgRedChip = (label: string, value: number, avg: number): string | null => {
      if (totalActive < 2 || avg <= 0 || value >= avg) return null;
      const ratio = value / avg;
      const palette =
        ratio < 0.7
          ? { bg: '#fecaca', border: '#e07070', color: '#7f1d1d' }
          : ratio < 0.85
            ? { bg: '#fee2e2', border: '#f87171', color: '#991b1b' }
            : { bg: '#fff1f2', border: '#fda4af', color: '#be123c' };
      return `<span style="display:inline-block; padding:3px 9px; border-radius:6px; font-weight:800; font-size:12px; background:${palette.bg}; color:${palette.color}; border:1px solid ${palette.border}; white-space:nowrap; font-variant-numeric:tabular-nums;">${label}</span>`;
    };

    const activeRowsHtml = targetSortedActive.map((s, idx) => {
      const rank = idx + 1;
      const displayName = formatReportStudentName(s.name);
      const evalResult = evaluateStudentPracticeRemark(
        s,
        durationDays,
        exportBatchMeans,
        exportClassLeaderCode !== null && s.studentCode === exportClassLeaderCode
      );
      const isRedRemark = evalResult.badgeType === 'negligent' || evalResult.badgeType === 'careless' || evalResult.badgeType === 'backlog' || evalResult.badgeType === 'needs_practice' || evalResult.color === '#991b1b' || evalResult.bg === '#fee2e2';

      const practicedTopics = s.topicsAttemptedCount || 0;
      const masteredTopics = s.masteredTopicsCount || 0;
      const totalAssigned = s.totalAssignedTopics || 0;
      const pendingTopics = totalAssigned ? Math.max(0, totalAssigned - practicedTopics) : 0;
      const coveragePct = totalAssigned > 0 ? Math.min(100, Math.round((practicedTopics / totalAssigned) * 100)) : 0;
      const barColor = pendingTopics === 0 && totalAssigned > 0 ? '#2aa66a' : coveragePct >= 75 ? '#5a87ba' : coveragePct >= 45 ? '#c98d28' : '#e07070';
      const effortPercent = s.effortsPercent ?? (totalAssigned
        ? Math.round((practicedTopics / totalAssigned) * 100)
        : 0);

      // Highlight full row in red if any 2 of {Accuracy, Efforts, Mastery} are below batch average (or remark is red)
      const isAccBelowAvg = totalActive >= 2 && targetAvgAccuracy > 0 && s.avgAccuracy < targetAvgAccuracy;
      const isEffBelowAvg = totalActive >= 2 && targetAvgEfforts > 0 && effortPercent < targetAvgEfforts;
      const isMasteryBelowAvg = totalActive >= 2 && targetAvgMastery > 0 && (s.avgMastery || 0) < targetAvgMastery;
      const hasTwoRedMetrics = [isAccBelowAvg, isEffBelowAvg, isMasteryBelowAvg].filter(Boolean).length >= 2;
      const highlightRedRow = isRedRemark || hasTwoRedMetrics;

      const rankBadge = isPerformanceRanked
        ? (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `<span style="display:inline-block; min-width: 22px; padding: 2px 5px; border-radius: 6px; background: ${highlightRedRow ? '#fee2e2' : '#f1f5f9'}; color: ${highlightRedRow ? '#991b1b' : '#475569'}; font-weight: 800; font-size: 11.5px;">${rank}</span>`)
        : `<span style="display:inline-block; min-width: 22px; padding: 2px 5px; border-radius: 6px; background: ${highlightRedRow ? '#fee2e2' : '#f1f5f9'}; color: ${highlightRedRow ? '#991b1b' : '#64748b'}; font-weight: 800; font-size: 11.5px;">${rank}</span>`;

      const rowBg = highlightRedRow
        ? '#fef2f2'
        : (idx % 2 === 0 ? '#ffffff' : '#f8fafc');
      const rowBorder = highlightRedRow ? '1px solid #fecaca' : '1px solid #eef2f6';
      const borderLeft = highlightRedRow ? 'border-left: 4px solid #e07070;' : 'border-left: 4px solid transparent;';

      const remarkHtml = `<span style="display:inline-flex; align-items:center; padding: 5px 11px; border-radius: 999px; font-size: 11.2px; font-weight: 800; background: ${evalResult.bg}; color: ${evalResult.color}; border: ${evalResult.border || '1px solid rgba(15,23,42,0.06)'}; white-space: nowrap; line-height: 1.2;">${evalResult.text}</span>`;

      const topicCoverageChip = totalAssigned
        ? `<div style="display:inline-flex; flex-direction:column; gap:4px; min-width: 170px; text-align:left;">
            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
              <span style="font-size: 11.5px; font-weight: 800; color: ${highlightRedRow ? '#991b1b' : '#0f172a'}; white-space: nowrap;">${practicedTopics}<span style="color:#64748b; font-weight:700;">/${totalAssigned}</span> <span style="font-size:10.5px; font-weight:700; color:#258c5b;">• ${masteredTopics} mastered</span></span>
            </div>
            <div style="width:100%; height:5px; border-radius:999px; background:#e2e8f0; overflow:hidden;">
              <div style="width:${coveragePct}%; height:100%; border-radius:999px; background:${barColor};"></div>
            </div>
            <div style="font-size: 10px; font-weight: 700; color: ${pendingTopics > 0 ? '#cf6666' : '#258c5b'}; white-space: nowrap;">
              ${pendingTopics > 0 ? `${pendingTopics} topic${pendingTopics === 1 ? '' : 's'} pending` : '✓ All topics covered'}
            </div>
          </div>`
        : '—';

      return `
        <tr style="background-color: ${rowBg}; border-bottom: ${rowBorder}; ${borderLeft}">
          ${hasField('rank') ? `<td style="padding: 11px 8px; font-weight: 800; text-align: center; vertical-align: middle;">${rankBadge}</td>` : ''}
          <td style="padding: 11px 14px; font-weight: 800; font-size: 13.5px; color: ${highlightRedRow ? '#991b1b' : '#0f172a'}; white-space: nowrap; vertical-align: middle;">${displayName}${getReportStudentModeBadge(s)}</td>
          ${hasField('topicCoverage') ? `<td style="padding: 10px 12px; text-align: center; vertical-align: middle;">${topicCoverageChip}</td>` : ''}
          ${hasField('sessions') ? `<td style="padding: 11px 8px; font-weight: 800; text-align: center; color: #3b6699; vertical-align: middle; font-variant-numeric: tabular-nums;">${s.sessionsCount}</td>` : ''}
          ${hasField('questions') ? `<td style="padding: 11px 8px; font-weight: 800; text-align: center; color: #4f46e5; vertical-align: middle; font-variant-numeric: tabular-nums;">${s.totalQuestions}</td>` : ''}
          ${hasField('accuracy') ? `<td style="padding: 11px 8px; text-align: center; vertical-align: middle;">${renderBelowAvgRedChip(`${Math.round(s.avgAccuracy)}%`, s.avgAccuracy, targetAvgAccuracy) ?? getScoreChip(s.avgAccuracy)}</td>` : ''}
          ${hasField('honesty') ? `<td style="padding: 11px 8px; text-align: center; vertical-align: middle;">${getScoreChip(Math.round(s.avgHonesty ?? 100))}</td>` : ''}
          ${hasField('efforts') ? `<td style="padding: 11px 8px; text-align: center; vertical-align: middle;">${renderBelowAvgRedChip(`${effortPercent}%`, effortPercent, targetAvgEfforts) ?? getScoreChip(effortPercent)}</td>` : ''}
          ${hasField('mastery') ? `<td style="padding: 11px 8px; text-align: center; vertical-align: middle;">${renderBelowAvgRedChip(`${Math.round(s.avgMastery || 0)}%`, s.avgMastery || 0, targetAvgMastery) ?? getScoreChip(s.avgMastery)}</td>` : ''}
          ${hasField('time') ? `<td style="padding: 11px 10px; font-weight: 800; text-align: center; color: #334155; font-size: 12px; white-space: nowrap; vertical-align: middle; font-variant-numeric: tabular-nums;">${renderBelowAvgRedChip(formatTimeSpent(s.totalTimeSpent), s.totalTimeSpent, exportBatchMeans.meanTimeSpent) ?? `<span style="display:inline-block; padding:3px 9px; border-radius:6px; background:#f1f5f9; border:1px solid #e2e8f0;">${formatTimeSpent(s.totalTimeSpent)}</span>`}</td>` : ''}
          ${hasField('remark') ? `<td style="padding: 11px 14px; text-align: left; white-space: nowrap; vertical-align: middle;">${remarkHtml}</td>` : ''}
        </tr>
      `;
    }).join('');

    const fullyCoveredSectionHtml = targetFullyCovered.length > 0 ? `
      <div style="margin-top: 16px; margin-bottom: 14px; padding: 14px 18px; border-radius: 10px; background: #ecfdf5; border: 1.5px solid #6ee7b7;">
        <div style="font-weight: 900; font-size: 13px; color: #065f46; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between;">
          <span>🎉 All Assigned Topics Practiced (${targetFullyCovered.length} Students)</span>
          <span style="font-size: 11px; font-weight: 800; color: #047857; background: #d1fae5; padding: 2px 8px; border-radius: 6px;">0 Pending Topics • Fully Caught Up</span>
        </div>
        <div style="font-size: 11.5px; color: #047857; margin-bottom: 8px;">These students have practiced on every topic currently assigned in this curriculum. They had no pending topics to practice in this duration.</div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 6px 12px; font-size: 12px; font-weight: 700; color: #065f46;">
          ${[...targetFullyCovered].sort((a, b) => a.name.localeCompare(b.name)).map(s => `<div>🟢 ${formatReportStudentName(s.name)}${getReportStudentModeBadge(s)}</div>`).join('')}
        </div>
      </div>
    ` : '';

    const pendingSectionHtml = targetPendingPractice.length > 0 ? `
      <div style="margin-top: 14px; margin-bottom: 18px; padding: 14px 18px; border-radius: 10px; background: #fef2f2; border: 1.5px solid #fca5a5;">
        <div style="font-weight: 900; font-size: 13px; color: #991b1b; margin-bottom: 6px; display: flex; align-items: center; justify-content: space-between;">
          <span>🔴 Did Not Practice / Pending Practice (${targetPendingPractice.length} Students)</span>
          <span style="font-size: 11px; font-weight: 700; color: #b91c1c;">Follow-up required</span>
        </div>
        <div style="font-size: 11.5px; color: #991b1b; margin-bottom: 8px;">These students have unattempted assigned topics remaining and require encouragement to complete daily practice workouts.</div>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 6px 12px; font-size: 12px; font-weight: 700; color: #7f1d1d;">
          ${[...targetPendingPractice].sort((a, b) => a.name.localeCompare(b.name)).map(s => `<div>• ${formatReportStudentName(s.name)}${getReportStudentModeBadge(s)}${hasField('pendingTopicsCount') && s.unattemptedTopicsCount ? ` <span style="font-size: 10px; font-weight: 600; color: #b91c1c;">(${s.unattemptedTopicsCount} pending)</span>` : ''}</div>`).join('')}
        </div>
      </div>
    ` : '';

    container.innerHTML = `
      <div style="background: #ffffff; border-radius: 16px; border: 1.5px solid #e2e8f0; overflow: hidden; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);">
        <!-- Executive Dark Header (Centered) -->
        <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: #ffffff; padding: 18px 22px; text-align: center;">
          <div style="display: flex; justify-content: center; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span style="font-size: 19px; font-weight: 900; letter-spacing: -0.4px;">🏆 YASHCOM Learning OS</span>
            <span style="font-size: 10.5px; font-weight: 900; padding: 3px 10px; border-radius: 999px; background: ${durationMeta.gradient}; color: #ffffff; letter-spacing: 0.4px;">${durationMeta.icon} ${durationMeta.badgeText}</span>
          </div>
          <div style="font-size: 12.5px; font-weight: 600; color: #cbd5e1; margin-top: 6px; display: flex; justify-content: center; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span><strong style="color: #ffffff;">${headerBatchLabel}</strong></span>
            <span style="color: #475569;">•</span>
            <span style="color: #e2e8f0; font-weight: 700;">${dateLabel}${durationDays > 1 ? ` (${durationDays} Days)` : ''}</span>
          </div>
          <div style="margin-top: 8px; display: flex; justify-content: center; align-items: center; gap: 10px; flex-wrap: wrap;">
            <div style="display: inline-block; padding: 4px 12px; border-radius: 999px; background: rgba(16, 185, 129, 0.2); border: 1px solid rgba(52, 211, 153, 0.45); color: #6ee7b7; font-size: 12.5px; font-weight: 900;">
              ${totalActive}/${totalEnrolled} Active (${activeRate}%)
            </div>
            <div style="font-size: 10.5px; font-weight: 600; color: #94a3b8;">
              Updated ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        <div style="padding: 16px 18px;">
          ${hasField('kpiSummary') ? `<!-- KPI Strip -->
          <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin-bottom: 14px;">
            <div style="padding: 10px 12px; border-radius: 10px; background: #f8fafc; border: 1.5px solid #e2e8f0; text-align: center;">
              <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Students Active</div>
              <div style="font-size: 19px; font-weight: 900; color: #0f172a; margin-top: 2px;">${totalActive} <span style="font-size: 11px; font-weight: 700; color: #94a3b8;">/ ${totalEnrolled}</span></div>
            </div>
            <div style="padding: 10px 12px; border-radius: 10px; background: #f8fafc; border: 1.5px solid #e2e8f0; text-align: center;">
              <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">All Topics Done</div>
              <div style="font-size: 19px; font-weight: 900; color: #2aa66a; margin-top: 2px;">${targetFullyCovered.length}</div>
            </div>
            <div style="padding: 10px 12px; border-radius: 10px; background: #f8fafc; border: 1.5px solid #e2e8f0; text-align: center;">
              <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Sessions Done</div>
              <div style="font-size: 19px; font-weight: 900; color: #5a87ba; margin-top: 2px;">${totalSessions}</div>
            </div>
            <div style="padding: 10px 12px; border-radius: 10px; background: #f8fafc; border: 1.5px solid #e2e8f0; text-align: center;">
              <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Avg Accuracy</div>
              <div style="font-size: 19px; font-weight: 900; color: #2aa66a; margin-top: 2px;">${targetAvgAccuracy}%</div>
            </div>
            <div style="padding: 10px 12px; border-radius: 10px; background: #f8fafc; border: 1.5px solid #e2e8f0; text-align: center;">
              <div style="font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase;">Avg Efforts</div>
              <div style="font-size: 19px; font-weight: 900; color: #8a76b8; margin-top: 2px;">${targetAvgEfforts}%</div>
            </div>
          </div>` : ''}

          ${hasField('coveredSection') ? fullyCoveredSectionHtml : ''}
          ${hasField('pendingSection') ? pendingSectionHtml : ''}

          <!-- Active Students Table -->
          ${showActiveTable ? (targetSortedActive.length > 0 ? `
            <div style="border-radius: 12px; border: 1.5px solid #e2e8f0; overflow: hidden; background: #ffffff;">
              <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                <thead>
                  <tr style="background: #f1f5f9; border-bottom: 1.5px solid #cbd5e1;">
                    ${hasField('rank') ? `<th style="padding: 9px 8px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569; width: 44px;">${isPerformanceRanked ? 'Rank' : '#'}</th>` : ''}
                    <th style="padding: 9px 14px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; color: #475569;">Student</th>
                    ${hasField('topicCoverage') ? '<th style="padding: 9px 12px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; color: #475569;">Topic Coverage</th>' : ''}
                    ${hasField('sessions') ? '<th style="padding: 9px 8px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569;">Sessions</th>' : ''}
                    ${hasField('questions') ? '<th style="padding: 9px 8px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569;">Questions</th>' : ''}
                    ${hasField('accuracy') ? '<th style="padding: 9px 8px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569;">Accuracy</th>' : ''}
                    ${hasField('honesty') ? '<th style="padding: 9px 8px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569;">Honesty</th>' : ''}
                    ${hasField('efforts') ? '<th style="padding: 9px 8px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569;">Efforts</th>' : ''}
                    ${hasField('mastery') ? '<th style="padding: 9px 8px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569;">Mastery</th>' : ''}
                    ${hasField('time') ? '<th style="padding: 9px 10px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: center; color: #475569;">Time</th>' : ''}
                    ${hasField('remark') ? '<th style="padding: 9px 14px; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; color: #475569; min-width: 235px;">Remark</th>' : ''}
                  </tr>
                </thead>
                <tbody>
                  ${activeRowsHtml}
                </tbody>
              </table>
            </div>
          ` : `
            <div style="padding: 24px; text-align: center; background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 10px; font-weight: 700; color: #64748b;">
              No active practice sessions recorded during this duration.
            </div>
          `) : ''}

          <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 12px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 10.5px; font-weight: 700; color: #64748b;">
            <span>Yashcom Learning OS • Practice Progress Snapshot</span>
            <span>${totalActive >= 2 ? `Class Avg — Accuracy: ${targetAvgAccuracy}% • Efforts: ${targetAvgEfforts}% • Time: ${formatTimeSpent(Math.round(exportBatchMeans.meanTimeSpent))} <span style="color:#be123c;">(Red shades = below avg)</span>` : 'Green bar: all assigned topics covered'}</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(container);
    try {
      // Auto-expand container width if the rendered table overflows its wrapper so nothing is clipped
      let renderWidth = dynamicWidth;
      const renderedTable = container.querySelector('table');
      if (renderedTable && renderedTable.parentElement) {
        const overflowPx = Math.ceil(renderedTable.scrollWidth - renderedTable.parentElement.clientWidth);
        if (overflowPx > 0) {
          renderWidth = dynamicWidth + overflowPx + 8;
          container.style.width = `${renderWidth}px`;
        }
      }

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: renderWidth,
        windowWidth: renderWidth
      });

      const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob((b: Blob | null) => {
          if (b) resolve(b);
          else reject(new Error('Failed to generate image blob from canvas.'));
        }, 'image/png');
      });

      return { blob, imageUri: canvas.toDataURL('image/png') };
    } finally {
      try {
        document.body.removeChild(container);
      } catch (_) {}
    }
  };

  // 1-Click Per-Class WhatsApp Image Copy (uses already-loaded byClass data, 0 extra Firestore reads)
  const handleQuickCopyClass = async (className: string) => {
    if (typeof window === 'undefined') return;
    const classStudents = (byClass[className] || []).filter(s => getStudentMode(s) !== 'limited');
    if (classStudents.length === 0) return;

    setCopyingClass(className);
    try {
      const slotLabel = slot === '8am' ? '8 AM' : '11 PM';
      const { blob, imageUri } = await renderWhatsAppCardBlob(
        classStudents,
        `${className} (${slotLabel} Snapshot)`,
        DAILY_PRACTICE_QUICK_COPY_FIELDS
      );

      let copiedToClipboard = false;
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
          ]);
          copiedToClipboard = true;
        } catch (clipErr) {
          console.warn('Quick copy clipboard attempt 1 failed, trying fallback:', clipErr);
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': Promise.resolve(blob) })
            ]);
            copiedToClipboard = true;
          } catch (clipErr2) {
            console.warn('Quick copy clipboard fallback failed:', clipErr2);
          }
        }
      }

      if (!copiedToClipboard) {
        const cleanClass = className.replace(/[^a-zA-Z0-9_-]/g, '_');
        const fileName = `Practice_Track_${cleanClass}_${startDate}_${slot}.png`;
        const downloadLink = document.createElement('a');
        downloadLink.download = fileName;
        downloadLink.href = imageUri;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        setTimeout(() => {
          try { document.body.removeChild(downloadLink); } catch (_) {}
        }, 100);
      }

      playNotificationSound();
      setCopiedClass(className);
      setTimeout(() => {
        setCopiedClass(prev => (prev === className ? null : prev));
      }, 3500);
    } catch (err: any) {
      console.error(`Error quick-copying ${className}:`, err);
      alert(`Failed to copy ${className} card: ` + (err?.message || 'Unknown error'));
    } finally {
      setCopyingClass(null);
    }
  };

  // WhatsApp Image Export with clean separation of All Topics Covered vs Follow-up Required
  const handleExportWhatsAppImage = async (selectedFields?: string[]) => {
    if (typeof window === 'undefined') return;
    if (filteredStudents.length === 0) {
      alert('No student data to export for this selection.');
      return;
    }

    setExportingImage(true);

    try {
      const { blob, imageUri } = await renderWhatsAppCardBlob(
        filteredStudents,
        selectedBatchName,
        selectedFields
      );

      const cleanBatch = selectedBatchName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileName = `Practice_Track_${cleanBatch}_${startDate}_to_${endDate}.png`;

      // 1. Copy lossless PNG to clipboard for instant Ctrl+V
      let copiedToClipboard = false;
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
          ]);
          copiedToClipboard = true;
        } catch (clipErr) {
          console.warn('Clipboard write attempt 1 failed, trying fallback:', clipErr);
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': Promise.resolve(blob) })
            ]);
            copiedToClipboard = true;
          } catch (clipErr2) {
            console.warn('Clipboard write fallback failed:', clipErr2);
          }
        }
      }

      // 2. Trigger lossless PNG download
      const downloadLink = document.createElement('a');
      downloadLink.download = fileName;
      downloadLink.href = imageUri;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      setTimeout(() => {
        try { document.body.removeChild(downloadLink); } catch (_) {}
      }, 100);

      playNotificationSound();

      if (copiedToClipboard) {
        setCopiedRecently(true);
        setTimeout(() => setCopiedRecently(false), 4000);
        alert(`✅ WhatsApp Report Card Copied & Downloaded!\n\n1. Copied to Clipboard! You can directly press Ctrl + V in WhatsApp.\n2. Also downloaded as ${fileName}`);
      } else {
        alert(`✅ WhatsApp Report Card downloaded as ${fileName}!\n(Image downloaded to your computer for WhatsApp sharing).`);
      }
    } catch (err: any) {
      console.error('Error generating WhatsApp export:', err);
      alert('Failed to generate export card: ' + (err.message || 'Unknown error'));
    } finally {
      setExportingImage(false);
    }
  };

  const getPresetBtnStyle = (isActive: boolean) => ({
    padding: '5px 11px',
    fontSize: '11.5px',
    fontWeight: 700,
    borderRadius: '6px',
    border: '1px solid ' + (isActive ? 'var(--primary)' : 'var(--border-light)'),
    cursor: 'pointer',
    background: isActive ? 'var(--primary)' : 'var(--bg-soft)',
    color: isActive ? '#ffffff' : 'var(--text-muted)',
    transition: 'all 0.15s ease',
    whiteSpace: 'nowrap' as const
  });

  return (
    <div style={{ background: 'var(--bg)', flex: 1, display: 'flex', flexDirection: 'column' }}>
      
      {/* Printable CSS Override Block */}
      <style jsx global>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
            font-size: 11px !important;
          }
          .no-print, nav, header, select, button, .page-header, .sidebar, .card:not(.print-table-card) {
            display: none !important;
          }
          .print-header-info {
            display: block !important;
            margin-bottom: 20px !important;
          }
          .print-table-card {
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          table {
            width: 100% !important;
            border-collapse: collapse !important;
            margin-top: 15px !important;
          }
          th, td {
            border: 1px solid var(--border) !important;
            padding: 6px 8px !important;
            text-align: left !important;
          }
          th {
            background-color: var(--surface-2) !important;
            color: var(--text) !important;
            font-weight: 700 !important;
          }
        }
        .print-header-info {
          display: none;
        }
        .sortable-th {
          cursor: pointer;
          user-select: none;
          transition: background-color 0.2s ease;
        }
        .sortable-th:hover {
          background-color: var(--bg-hover) !important;
        }
      `}</style>

      {/* Reports Sub-Navigation Bar (Hidden on Print) */}
      <div className="no-print" style={{ maxWidth: '1400px', width: '100%', margin: '0 auto', padding: '10px 16px 0 16px' }}>
        <nav style={{ display: 'flex', gap: '14px', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px', overflowX: 'auto' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports')}>
            ⚡ Classroom Remediation Hub
          </span>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent)', borderBottom: '2px solid var(--accent)', paddingBottom: '4px', whiteSpace: 'nowrap' }}>
            📝 Practice Track Report
          </span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/remediation')}>
            🎯 Topic Remediation Tracker
          </span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/learning-quotient')}>
            📊 Student Learning Profiles (LQ)
          </span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/usage')}>
            🛡️ System Health & Audit
          </span>
        </nav>
      </div>

      {/* Header Info Block (Only visible on Print) */}
      <div className="print-header-info">
        <h2 style={{ margin: '0 0 5px 0', color: 'var(--text)' }}>Yashcom Foundation - {durationMeta.label} (Practice Track)</h2>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)', borderBottom: '2px solid var(--text)', paddingBottom: '10px' }}>
          <strong>Batch:</strong> {selectedBatchName} | <strong>Duration:</strong> {formatDurationLabel()}{durationDays > 1 ? ` (${durationDays} Days)` : ''} | <strong>Exported:</strong> {new Date().toLocaleTimeString('en-IN')}
        </div>
        <div style={{ display: 'flex', gap: '20px', marginTop: '10px', fontSize: '11px' }}>
          <span><strong>Total Students Practiced:</strong> {totalPracticedCount}</span>
          <span><strong>Total Practice Sessions:</strong> {totalSessionsCount}</span>
          <span><strong>Avg Accuracy:</strong> {avgBatchAccuracy}%</span>
          <span><strong>Avg Integrity:</strong> {avgBatchIntegrity}%</span>
        </div>
      </div>

      <main style={{ flex: 1, padding: '16px', maxWidth: '1400px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        
        {/* Page Title & Subtitle */}
        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '19px', fontWeight: 800, color: 'var(--text)', margin: 0 }}>
                📝 Practice Track &amp; Performance Report
              </h2>
              <span style={{
                fontSize: '11.5px',
                fontWeight: 800,
                padding: '3px 11px',
                borderRadius: '999px',
                background: durationMeta.gradient,
                color: '#ffffff',
                letterSpacing: '0.3px',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.14)'
              }}>
                {durationMeta.icon} {durationMeta.badgeText}
              </span>
            </div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
              Track student self-practice sessions, problem accuracy, and topic completion across any duration or single date.
            </p>
          </div>

          <div>
            <button 
              className="btn"
              onClick={() => {
                if (filteredStudents.length === 0) {
                  alert('No student data to export for this selection.');
                  return;
                }
                setShowDpWaFieldModal(true);
              }}
              disabled={exportingImage || loading}
              style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '6px', 
                fontSize: '12.5px', 
                fontWeight: 700, 
                padding: '7px 16px',
                background: copiedRecently 
                  ? 'linear-gradient(135deg, #258c5b 0%, #047857 100%)' 
                  : 'linear-gradient(135deg, #2aa66a 0%, #258c5b 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 'var(--radius-sm, 6px)',
                cursor: (exportingImage || loading) ? 'wait' : 'pointer',
                boxShadow: copiedRecently 
                  ? '0 2px 10px rgba(5, 150, 105, 0.5)' 
                  : '0 2px 8px rgba(16, 185, 129, 0.3)',
                transition: 'all 0.2s ease'
              }}
              title="Copy lossless card to clipboard and download for WhatsApp sharing"
            >
              {exportingImage ? '⏳ Generating Card...' : copiedRecently ? '📋 Copied to Clipboard!' : '📸 WhatsApp Report Card'}
            </button>
          </div>
        </div>

        {/* WhatsApp Quick Copy Bar (1-Click Per-Class Copy + 8 AM / 11 PM Snapshot Toggle) */}
        <div
          className="card glass no-print"
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.06) 0%, rgba(59, 130, 246, 0.04) 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12px', fontWeight: 800, color: '#258c5b', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              ⚡ WhatsApp Quick Copy
            </span>
            <div style={{ display: 'inline-flex', borderRadius: '6px', border: '1px solid var(--border-light)', overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => {
                  if (slot !== '8am') {
                    setSlot('8am');
                    loadData(startDate, endDate, false, '8am');
                  }
                }}
                disabled={loading}
                style={{
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  border: 'none',
                  cursor: loading ? 'wait' : 'pointer',
                  background: slot === '8am' ? 'var(--primary, #5a87ba)' : 'transparent',
                  color: slot === '8am' ? '#ffffff' : 'var(--text-muted)'
                }}
              >
                8 AM
              </button>
              <button
                type="button"
                onClick={() => {
                  if (slot !== '11pm') {
                    setSlot('11pm');
                    loadData(startDate, endDate, false, '11pm');
                  }
                }}
                disabled={loading}
                style={{
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  border: 'none',
                  borderLeft: '1px solid var(--border-light)',
                  cursor: loading ? 'wait' : 'pointer',
                  background: slot === '11pm' ? 'var(--primary, #5a87ba)' : 'transparent',
                  color: slot === '11pm' ? '#ffffff' : 'var(--text-muted)'
                }}
              >
                11 PM
              </button>
            </div>
            <button
              type="button"
              onClick={() => loadData(startDate, endDate, true, slot)}
              disabled={loading}
              style={{
                padding: '4px 10px',
                fontSize: '11.5px',
                fontWeight: 700,
                borderRadius: '6px',
                border: '1px solid var(--border-light)',
                background: 'var(--bg-card, transparent)',
                color: 'var(--text)',
                cursor: loading ? 'wait' : 'pointer'
              }}
              title="Recompute and refresh this snapshot slot"
            >
              {loading ? '⏳ Loading...' : '↻ Refresh'}
            </button>
            {cachedAt && (
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>
                Snapshot: {formatTimeIST(cachedAt)}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            {availableClasses.length > 0 ? (
              availableClasses.map(cls => {
                const isCopying = copyingClass === cls;
                const isCopied = copiedClass === cls;
                const count = (byClass[cls] || []).length;
                return (
                  <button
                    key={cls}
                    type="button"
                    disabled={loading || isCopying || count === 0}
                    onClick={() => handleQuickCopyClass(cls)}
                    style={{
                      padding: '5px 12px',
                      fontSize: '12px',
                      fontWeight: 700,
                      borderRadius: '6px',
                      border: isCopied ? '1px solid #2aa66a' : '1px solid rgba(16, 185, 129, 0.4)',
                      background: isCopied
                        ? '#2aa66a'
                        : isCopying
                          ? 'rgba(16, 185, 129, 0.2)'
                          : 'rgba(16, 185, 129, 0.12)',
                      color: isCopied ? '#ffffff' : '#258c5b',
                      cursor: (loading || isCopying) ? 'wait' : 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                    title={`Copy clean parent WhatsApp card for ${cls} (${count} students): Topic Coverage, Accuracy, Efforts, Time & Remarks`}
                  >
                    {isCopying ? `⏳ ${cls}...` : isCopied ? `Copied ${cls} ✓` : `📋 Copy ${cls}`}
                  </button>
                );
              })
            ) : (
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
                {loading ? 'Loading classes...' : 'No classes available'}
              </span>
            )}
          </div>
        </div>

        {/* Toolbar Controls (Hidden on Print) */}
        <div className="card glass no-print" style={{ padding: '14px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          
          {/* Row 1: Duration Presets & Range */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginRight: '4px' }}>
                Duration:
              </span>
              <button type="button" onClick={() => handlePresetChange('today')} style={getPresetBtnStyle(durationPreset === 'today')}>
                Today
              </button>
              <button type="button" onClick={() => handlePresetChange('yesterday')} style={getPresetBtnStyle(durationPreset === 'yesterday')}>
                Yesterday
              </button>
              <button type="button" onClick={() => handlePresetChange('7d')} style={getPresetBtnStyle(durationPreset === '7d')}>
                Last 7 Days
              </button>
              <button type="button" onClick={() => handlePresetChange('14d')} style={getPresetBtnStyle(durationPreset === '14d')}>
                Last 14 Days
              </button>
              <button type="button" onClick={() => handlePresetChange('thisMonth')} style={getPresetBtnStyle(durationPreset === 'thisMonth')}>
                This Month
              </button>
              <button type="button" onClick={() => handlePresetChange('tillDate')} style={getPresetBtnStyle(durationPreset === 'tillDate')}>
                Till Date
              </button>
              <button type="button" onClick={() => handlePresetChange('custom')} style={getPresetBtnStyle(durationPreset === 'custom')}>
                Custom Range
              </button>
            </div>

            {/* Active Duration Display Badge & Live Refresh */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{
                fontSize: '11.5px',
                fontWeight: 800,
                padding: '4px 10px',
                borderRadius: '6px',
                background: durationMeta.bg,
                color: durationMeta.color,
                border: `1px solid ${durationMeta.border}`
              }}>
                {durationMeta.icon} {durationMeta.label}: {formatDurationLabel()}
              </span>
              <button
                type="button"
                onClick={handleRefresh}
                disabled={loading}
                title="Force refresh live database records"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  borderRadius: '6px',
                  background: 'var(--surface, #fff)',
                  border: '1px solid var(--border, #e2e8f0)',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  color: 'var(--text)'
                }}
              >
                {loading ? '⏳' : '🔄 Refresh'}
              </button>
            </div>
          </div>

          {/* Row 2: Custom Date Inputs (when 'custom' preset is selected) */}
          {durationPreset === 'custom' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px 12px', background: 'var(--bg-soft)', borderRadius: '6px', border: '1px solid var(--border-light)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>From:</span>
                  <DateInputDMY 
                    value={startDate} 
                    min={earliestExamDate} 
                    max={endDate || getTodayISTStr()} 
                    onChange={(val) => {
                      if (val && val < earliestExamDate) {
                        setStartDate(earliestExamDate);
                      } else {
                        setStartDate(val);
                      }
                    }} 
                    style={{ width: '135px' }} 
                    inputStyle={{ padding: '6px 24px 6px 8px', background: 'var(--surface)', fontWeight: 700, fontSize: '12px' }} 
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>To:</span>
                  <DateInputDMY 
                    value={endDate} 
                    min={startDate || earliestExamDate} 
                    max={getTodayISTStr()} 
                    onChange={(val) => {
                      if (val && val > getTodayISTStr()) {
                        setEndDate(getTodayISTStr());
                      } else if (val && val < earliestExamDate) {
                        setEndDate(earliestExamDate);
                      } else {
                        setEndDate(val);
                      }
                    }} 
                    style={{ width: '135px' }} 
                    inputStyle={{ padding: '6px 24px 6px 8px', background: 'var(--surface)', fontWeight: 700, fontSize: '12px' }} 
                  />
                </div>
                <button 
                  type="button" 
                  onClick={handleApplyCustomRange}
                  disabled={loading}
                  style={{
                    padding: '6px 14px',
                    fontSize: '12px',
                    fontWeight: 700,
                    borderRadius: '6px',
                    background: 'var(--primary)',
                    color: '#ffffff',
                    border: 'none',
                    cursor: loading ? 'wait' : 'pointer'
                  }}
                >
                  Apply Range ➔
                </button>
              </div>

              {/* Informative helper badge showing first exam bound */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)' }}>
                <span>ℹ️</span>
                <span>First exam conducted on <strong>{formatDateDMY(earliestExamDate)}</strong>. Custom range is constrained between <strong>{formatDateDMY(earliestExamDate)}</strong> and today.</span>
              </div>
            </div>
          )}

          {/* Row 3: Batch Selector and Search */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', borderTop: '1px solid var(--border-light)', paddingTop: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>Batch:</span>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-light)',
                    background: 'var(--bg-soft)',
                    color: 'var(--text)',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">🌐 All Batches</option>
                  {batches.map(b => (
                    <option key={b.id} value={b.id}>📦 {b.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>Search:</span>
                <input
                  type="text"
                  placeholder="Student name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-light)',
                    background: 'var(--bg-soft)',
                    color: 'var(--text)',
                    fontSize: '12px',
                    width: '180px'
                  }}
                />
              </div>
            </div>

            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>
              Showing {filteredStudents.length} Students ({totalPracticedCount} Practiced)
            </div>
          </div>
        </div>

        {/* Stats Cards Row (Hidden on Print) */}
        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div className="card glass" style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Active Students</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--accent)', marginTop: '2px' }}>
              {totalPracticedCount} <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>/ {totalEnrolledCount}</span>
            </div>
          </div>
          <div className="card glass" style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>All Topics Done</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--success, #2aa66a)', marginTop: '2px' }}>
              {fullyCoveredInactiveList.length} <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>caught up</span>
            </div>
          </div>
          <div className="card glass" style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Sessions Done</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary, #5a87ba)', marginTop: '2px' }}>{totalSessionsCount}</div>
          </div>
          <div className="card glass" style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Questions Solved</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#6b7ab0', marginTop: '2px' }}>{totalQuestionsCount}</div>
          </div>
          <div className="card glass" style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Avg Accuracy</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--success)', marginTop: '2px' }}>{avgBatchAccuracy}%</div>
          </div>
          <div className="card glass" style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Avg Efforts</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: avgBatchEfforts < 50 ? 'var(--error)' : (avgBatchEfforts < 70 ? 'var(--warning)' : 'var(--accent)'), marginTop: '2px' }}>{avgBatchEfforts}%</div>
          </div>
        </div>

        {loadError && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.35)',
            color: 'var(--danger, #e07070)',
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px'
          }}>
            <span>⚠️ {loadError}</span>
            <button
              type="button"
              onClick={handleRefresh}
              style={{
                padding: '5px 12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                background: 'rgba(239, 68, 68, 0.15)',
                color: 'var(--danger, #e07070)',
                fontWeight: 700,
                fontSize: '12px',
                cursor: 'pointer'
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Data Table */}
        <div className="card glass print-table-card" style={{ borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', overflow: 'hidden' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '60px 0' }}>
              <div className="spinner"></div>
              <span style={{ marginLeft: '10px', fontWeight: 600, color: 'var(--text-muted)' }}>Loading practice track data...</span>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
              📭 No student practice data found for {selectedBatchName} during {formatDurationLabel()}.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-soft)', borderBottom: '1px solid var(--border-light)' }}>
                    <th 
                      onClick={() => handleSort('name')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Student Name {sortField === 'name' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Topic Coverage
                    </th>
                    <th 
                      onClick={() => handleSort('sessionsCount')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Sessions {sortField === 'sessionsCount' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      onClick={() => handleSort('totalQuestions')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Questions {sortField === 'totalQuestions' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      onClick={() => handleSort('avgAccuracy')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Accuracy {sortField === 'avgAccuracy' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      onClick={() => handleSort('avgHonesty')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Honesty {sortField === 'avgHonesty' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      onClick={() => handleSort('coveragePercent')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Efforts {sortField === 'coveragePercent' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      onClick={() => handleSort('avgMastery')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Mastery {sortField === 'avgMastery' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      onClick={() => handleSort('totalTimeSpent')}
                      className="sortable-th"
                      style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Time Spent {sortField === 'totalTimeSpent' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                    </th>
                    <th 
                      style={{ padding: '10px 14px', textAlign: 'left', minWidth: '220px', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      Status / Remark
                    </th>
                  </tr>
                </thead>
                <tbody>

                  {/* ─────────────────────────────────────────────────────────────
                      SECTION 1: STUDENTS WHO PRACTICED ALL ASSIGNED TOPICS
                      (Did not practice in this duration ONLY because they have 0 pending topics!)
                     ───────────────────────────────────────────────────────────── */}
                  {fullyCoveredInactiveList.length > 0 && (
                    <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'rgba(16, 185, 129, 0.08)' }}>
                      <td colSpan={10} style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                          <span style={{ fontWeight: 800, fontSize: '13px', color: '#047857' }}>
                            🎉 All Assigned Topics Practiced ({fullyCoveredInactiveList.length} Students)
                          </span>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#065f46', background: '#d1fae5', padding: '2px 8px', borderRadius: '4px' }}>
                            0 Pending Topics • Fully Caught Up
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#047857', marginBottom: '8px' }}>
                          These students have practiced on every topic currently assigned in their syllabus. They had no pending topics to practice in this selected duration.
                        </div>
                        <div style={{ 
                          display: 'grid', 
                          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', 
                          gap: '6px 12px',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          color: '#065f46'
                        }}>
                          {[...fullyCoveredInactiveList]
                            .sort((a, b) => a.name.localeCompare(b.name))
                            .map(s => (
                              <div key={s.studentCode} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span>🟢 {s.name}</span>
                                <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#047857', background: '#d1fae5', padding: '1px 6px', borderRadius: '4px' }}>
                                  100% Topics Covered
                                </span>
                              </div>
                            ))
                          }
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* ─────────────────────────────────────────────────────────────
                      SECTION 2: STUDENTS WHO DID NOT PRACTICE & HAVE PENDING TOPICS
                      (Follow-up required!)
                     ───────────────────────────────────────────────────────────── */}
                  {pendingPracticeInactiveList.length > 0 && (
                    <tr style={{ borderBottom: '1px solid var(--border-light)', background: 'var(--danger-bg)' }}>
                      <td colSpan={10} style={{ padding: '12px 16px', color: 'var(--danger)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                          <span style={{ fontWeight: 800, fontSize: '13px', color: 'var(--danger)' }}>
                            🔴 Did Not Practice / Pending Practice ({pendingPracticeInactiveList.length} Students)
                          </span>
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#991b1b', background: '#fee2e2', padding: '2px 8px', borderRadius: '4px' }}>
                            Follow-up required
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--danger)', marginBottom: '8px' }}>
                          These students did not practice in this duration and still have unattempted assigned topics waiting to be practiced.
                        </div>
                        <div style={{ 
                          display: 'grid', 
                          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', 
                          gap: '6px 12px',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          color: 'var(--danger)'
                        }}>
                          {[...pendingPracticeInactiveList]
                            .sort((a, b) => a.name.localeCompare(b.name))
                            .map(a => (
                              <div key={a.studentCode} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span>• {a.name}</span>
                                {a.unattemptedTopicsCount ? (
                                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#991b1b', background: '#fee2e2', padding: '1px 6px', borderRadius: '4px' }}>
                                    {a.unattemptedTopicsCount} topic(s) pending
                                  </span>
                                ) : null}
                                {getLockTag(a)}
                              </div>
                            ))
                          }
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* ─────────────────────────────────────────────────────────────
                      SECTION 3: ACTIVE STUDENTS WHO PRACTICED IN THIS DURATION
                     ───────────────────────────────────────────────────────────── */}
                  {sortedActiveStudents.length === 0 ? (
                    <tr>
                      <td colSpan={10} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        📭 No active practice sessions completed in this duration.
                      </td>
                    </tr>
                  ) : (
                    (() => {
                      const tableBatchMeans = computeBatchPracticeMeans(activeList);
                      const tableClassLeaderCode = resolveClassLeaderStudentCode(activeList, durationDays);
                      return sortedActiveStudents.map((row, idx) => {
                      const evalResult = evaluateStudentPracticeRemark(
                        row,
                        durationDays,
                        tableBatchMeans,
                        tableClassLeaderCode !== null && row.studentCode === tableClassLeaderCode
                      );
                      const pendingTopics = row.totalAssignedTopics ? Math.max(0, row.totalAssignedTopics - (row.topicsAttemptedCount || 0)) : 0;
                      const isRedRemark = evalResult.badgeType === 'negligent' || evalResult.badgeType === 'careless' || evalResult.badgeType === 'backlog' || evalResult.badgeType === 'needs_practice' || evalResult.color === '#991b1b' || evalResult.bg === '#fee2e2';

                      return (
                        <tr 
                          key={row.studentCode} 
                          style={{ 
                            borderBottom: idx === sortedActiveStudents.length - 1 
                              ? (isRedRemark ? '1px solid rgba(239, 68, 68, 0.4)' : 'none') 
                              : (isRedRemark ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid var(--border-light)'),
                            borderLeft: isRedRemark ? '4px solid #e07070' : 'none',
                            background: isRedRemark
                              ? 'rgba(239, 68, 68, 0.14)'
                              : (idx % 2 === 1 ? 'var(--bg-soft-even)' : 'transparent')
                          }}
                        >
                          <td style={{ padding: '10px 14px', fontWeight: 600 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <button
                                type="button"
                                onClick={() => openStudentPracticeDetails(row)}
                                title={`Click to view ${row.name}'s practice details for ${startDate === endDate ? formatDateDMY(startDate) : `${formatDateDMY(startDate)} – ${formatDateDMY(endDate)}`}`}
                                style={{
                                  background: 'none',
                                  border: 'none',
                                  padding: 0,
                                  margin: 0,
                                  color: 'var(--text)',
                                  font: 'inherit',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  textAlign: 'left',
                                  textDecoration: 'underline',
                                  textDecorationColor: 'rgba(59, 130, 246, 0.45)',
                                  textUnderlineOffset: '3px',
                                  transition: 'color 0.15s ease'
                                }}
                                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = '#60a5fa'; }}
                                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text)'; }}
                              >
                                {row.name}
                              </button>
                              {getLockTag(row)}
                            </div>
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            {row.totalAssignedTopics ? (
                              <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                                <div style={{ 
                                  display: 'inline-flex', 
                                  alignItems: 'center', 
                                  gap: '6px', 
                                  fontSize: '11.5px', 
                                  fontWeight: 800, 
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  background: (row.topicsAttemptedCount || 0) >= row.totalAssignedTopics ? '#dcfce7' : 'var(--bg-soft)',
                                  color: (row.topicsAttemptedCount || 0) >= row.totalAssignedTopics ? '#14532d' : 'var(--text)',
                                  border: '1px solid ' + ((row.topicsAttemptedCount || 0) >= row.totalAssignedTopics ? '#86efac' : 'var(--border-light)'),
                                  whiteSpace: 'nowrap'
                                }}>
                                  <span>🔄 {row.topicsAttemptedCount || 0} practiced</span>,
                                  <span style={{ color: (row.masteredTopicsCount || 0) > 0 ? '#2d8a5e' : 'inherit' }}>🏆 {row.masteredTopicsCount || 0} mastered</span>
                                </div>
                                <div style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                  <span style={{ color: pendingTopics > 0 ? '#e07070' : '#2d8a5e', fontWeight: 800 }}>
                                    {pendingTopics} pending
                                  </span>{' '}
                                  out of {row.totalAssignedTopics} topics
                                </div>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-muted)' }}>—</span>
                            )}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700 }}>
                            <button
                              type="button"
                              onClick={() => openStudentPracticeDetails(row)}
                              title="View practice sessions"
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'inherit',
                                font: 'inherit',
                                fontWeight: 800,
                                cursor: 'pointer',
                                padding: '2px 8px',
                                borderRadius: '6px'
                              }}
                            >
                              {row.sessionsCount}
                            </button>
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 700, color: 'var(--accent)' }}>
                            {row.totalQuestions}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            <span style={{ color: 'var(--success)', fontWeight: 700 }}>{row.avgAccuracy}%</span>
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            {(() => {
                              const honestyPct = Math.round(row.avgHonesty ?? 100);
                              return (
                                <span style={{ 
                                  color: honestyPct < 75 ? 'var(--error)' : (honestyPct < 88 ? 'var(--warning)' : 'var(--success)'),
                                  fontWeight: 800
                                }}>
                                  {honestyPct}%
                                </span>
                              );
                            })()}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            {(() => {
                              const effortPct = row.effortsPercent ?? (row.totalAssignedTopics && row.totalAssignedTopics > 0
                                ? Math.round(((row.topicsAttemptedCount || 0) / row.totalAssignedTopics) * 100)
                                : 0);
                              return (
                                <span style={{ 
                                  color: effortPct < 50 ? 'var(--error)' : (effortPct < 70 ? 'var(--warning)' : 'var(--success)'),
                                  fontWeight: 700
                                }}>
                                  {effortPct}%
                                </span>
                              );
                            })()}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            <span style={{ color: 'var(--accent)', fontWeight: 700 }}>{row.avgMastery}%</span>
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                            {formatTimeSpent(row.totalTimeSpent)}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'left' }}>
                            <span style={{ 
                              display: 'inline-block', 
                              padding: '4px 10px', 
                              borderRadius: '6px', 
                              fontSize: '11.5px', 
                              fontWeight: 800, 
                              background: evalResult.bg, 
                              color: evalResult.color, 
                              border: evalResult.border || 'none',
                              whiteSpace: 'nowrap'
                            }}>
                              {evalResult.text}
                            </span>
                          </td>
                        </tr>
                      );
                    });
                    })()
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <WhatsAppFieldSelectModal
        isOpen={showDpWaFieldModal}
        title="Select Fields for Practice WhatsApp Card"
        subtitle="Choose which sections and columns to include in the practice track report image."
        fields={DAILY_PRACTICE_WA_FIELDS}
        storageKey="los_wa_fields_daily_practice"
        confirmLabel="Export WhatsApp Card"
        onClose={() => setShowDpWaFieldModal(false)}
        onConfirm={(fields) => {
          setShowDpWaFieldModal(false);
          handleExportWhatsAppImage(fields);
        }}
      />

      {/* Practice Details Modal for Selected Student & Date/Period */}
      {selectedDetailStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Practice details for ${selectedDetailStudent.name}`}
          onClick={closeStudentPracticeDetails}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(4px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '920px',
              maxHeight: '88vh',
              background: 'var(--card-bg, #0f172a)',
              border: '1px solid var(--border, #334155)',
              borderRadius: '16px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 64px rgba(0, 0, 0, 0.5)'
            }}
          >
            {/* Header */}
            <div style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-light, #1e293b)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--text)' }}>
                  {selectedDetailStudent.name}
                  {selectedDetailStudent.className ? (
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginLeft: '8px' }}>
                      • {selectedDetailStudent.className}
                    </span>
                  ) : null}
                </h2>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                  Practice sessions for{' '}
                  <strong style={{ color: 'var(--text)' }}>
                    {startDate === endDate
                      ? formatDateDMY(startDate)
                      : `${formatDateDMY(startDate)} – ${formatDateDMY(endDate)}`}
                  </strong>
                </div>
              </div>
              <button
                type="button"
                onClick={closeStudentPracticeDetails}
                aria-label="Close practice details modal"
                style={{
                  background: 'var(--bg-soft, #1e293b)',
                  border: '1px solid var(--border-light, #334155)',
                  color: 'var(--text)',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                ✕ Close
              </button>
            </div>

            {/* Summary KPI Strip */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '10px',
              padding: '12px 20px',
              borderBottom: '1px solid var(--border-light, #1e293b)',
              background: 'rgba(15, 23, 42, 0.5)'
            }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Sessions</div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text)' }}>{selectedDetailStudent.sessionsCount}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Questions</div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--accent, #a78bfa)' }}>{selectedDetailStudent.totalQuestions}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Avg Accuracy</div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--success, #34d399)' }}>{selectedDetailStudent.avgAccuracy}%</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Honesty</div>
                <div style={{
                  fontSize: '17px',
                  fontWeight: 800,
                  color: Math.round(selectedDetailStudent.avgHonesty ?? 100) < 75 ? 'var(--error, #f87171)' : 'var(--success, #34d399)'
                }}>
                  {Math.round(selectedDetailStudent.avgHonesty ?? 100)}%
                </div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Time Spent</div>
                <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text)' }}>{formatTimeSpent(selectedDetailStudent.totalTimeSpent)}</div>
              </div>
            </div>

            {/* Body */}
            <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1 }}>
              {practiceDetailsLoading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13.5px' }}>
                  ⏳ Loading practice sessions...
                </div>
              ) : practiceDetailsError ? (
                <div style={{
                  padding: '20px',
                  borderRadius: '10px',
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  color: '#fca5a5',
                  fontSize: '13px',
                  textAlign: 'center'
                }}>
                  {practiceDetailsError}
                </div>
              ) : practiceDetails.length === 0 ? (
                <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13.5px' }}>
                  📭 No practice sessions found for this student in the selected period.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {practiceDetails.map((sess) => {
                    const isVoided = sess.type === 'practice_voided';
                    const timeStr = sess.createdAt ? formatTimeIST(sess.createdAt) : '—';
                    const dateStr = sess.createdAt ? formatDateDMY(sess.createdAt) : '';
                    const accColor = sess.scorePercent >= 80 ? '#34d399' : sess.scorePercent >= 50 ? '#fbbf24' : '#f87171';
                    const honestyColor = sess.effectiveHonestyScore < 75 ? '#f87171' : sess.effectiveHonestyScore < 88 ? '#fbbf24' : '#34d399';
                    const masteryDelta = sess.masteryBefore !== null && sess.masteryAfter !== null
                      ? parseFloat((sess.masteryAfter - sess.masteryBefore).toFixed(1))
                      : null;

                    return (
                      <div
                        key={sess.id}
                        style={{
                          padding: '12px 14px',
                          borderRadius: '12px',
                          border: isVoided ? '1px solid rgba(239, 68, 68, 0.45)' : '1px solid var(--border-light, #1e293b)',
                          background: isVoided ? 'rgba(239, 68, 68, 0.08)' : 'rgba(30, 41, 59, 0.45)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '14px',
                          flexWrap: 'wrap'
                        }}
                      >
                        <div style={{ minWidth: '220px', flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text)' }}>
                              {sess.topicTitle}
                            </span>
                            {sess.setNumber ? (
                              <span style={{
                                fontSize: '10.5px',
                                fontWeight: 700,
                                padding: '1px 7px',
                                borderRadius: '999px',
                                background: 'rgba(59, 130, 246, 0.16)',
                                color: '#93c5fd',
                                border: '1px solid rgba(59, 130, 246, 0.35)'
                              }}>
                                Set {sess.setNumber}
                              </span>
                            ) : null}
                            {isVoided ? (
                              <span
                                title={sess.voidReason || 'Session voided'}
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  padding: '1px 7px',
                                  borderRadius: '999px',
                                  background: 'rgba(239, 68, 68, 0.2)',
                                  color: '#fca5a5'
                                }}
                              >
                                Voided
                              </span>
                            ) : null}
                          </div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <span>{startDate !== endDate && dateStr ? `${dateStr} • ` : ''}{timeStr}</span>
                            {sess.subjectName ? <span>• {sess.subjectName}</span> : null}
                            {sess.chapterName ? <span>• {sess.chapterName}</span> : null}
                            {sess.topicCode ? <span style={{ opacity: 0.7 }}>({sess.topicCode})</span> : null}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                          <div style={{ textAlign: 'center', minWidth: '66px' }}>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>Score</div>
                            <div style={{ fontSize: '13.5px', fontWeight: 800, color: accColor }}>
                              {sess.correctCount}/{sess.totalQuestions} ({sess.scorePercent}%)
                            </div>
                          </div>

                          <div style={{ textAlign: 'center', minWidth: '86px' }}>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>Mastery</div>
                            <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)' }}>
                              {sess.masteryBefore !== null && sess.masteryAfter !== null
                                ? (
                                  <>
                                    {sess.masteryBefore}% → {sess.masteryAfter}%
                                    {masteryDelta !== null && masteryDelta !== 0 ? (
                                      <span style={{ marginLeft: '4px', fontSize: '11px', color: masteryDelta > 0 ? '#34d399' : '#f87171' }}>
                                        ({masteryDelta > 0 ? '+' : ''}{masteryDelta})
                                      </span>
                                    ) : null}
                                  </>
                                )
                                : (sess.masteryAfter !== null ? `${sess.masteryAfter}%` : '—')}
                            </div>
                          </div>

                          <div style={{ textAlign: 'center', minWidth: '58px' }}>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>Honesty</div>
                            <div style={{ fontSize: '13px', fontWeight: 800, color: honestyColor }}>
                              {sess.effectiveHonestyScore}%
                            </div>
                          </div>

                          <div style={{ textAlign: 'center', minWidth: '60px' }}>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600 }}>Time</div>
                            <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)' }}>
                              {formatTimeSpent(sess.durationSpent)}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => loadScorecard(sess.id, selectedDetailStudent.studentCode)}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '8px',
                              border: '1px solid rgba(59, 130, 246, 0.45)',
                              background: 'rgba(59, 130, 246, 0.16)',
                              color: '#93c5fd',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            View Scorecard
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ScorecardModal
        scorecard={scorecardData as any}
        loading={scorecardLoading}
        onClose={clearScorecard}
      />

      {lockedTopicsTarget && firebaseUser && (
        <LockedTopicsModal
          studentCode={lockedTopicsTarget.studentCode}
          studentName={lockedTopicsTarget.name}
          firebaseUser={firebaseUser}
          onClose={() => setLockedTopicsTarget(null)}
          onLocksUpdated={(sc, nextLocks) => {
            setStudents((prev) =>
              prev.map((st) => (st.studentCode === sc ? { ...st, activeLocks: nextLocks } : st))
            );
            setByClass((prev) => {
              const updated: Record<string, StudentSummary[]> = {};
              for (const [cls, list] of Object.entries(prev)) {
                updated[cls] = list.map((st) => (st.studentCode === sc ? { ...st, activeLocks: nextLocks } : st));
              }
              return updated;
            });
          }}
        />
      )}
    </div>
  );
}
