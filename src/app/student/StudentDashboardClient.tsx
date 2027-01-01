'use client';

import { getStudentMode } from '@/types/user.types';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { t } from '@/lib/i18n';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { fetchWithToken, createTokenFetcher } from '@/lib/swrFetcher';
import { triggerNavStart } from '@/components/NavigationProgressBar';
import TopBarTimeTracker from '@/components/TopBarTimeTracker';
import NoticeOverlayModal from '@/components/notices/NoticeOverlayModal';
import OverdueFeeModal from '@/components/fees/OverdueFeeModal';
import { 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle, 
  CheckCircle2,
  Dumbbell, 
  Calendar, 
  ClipboardList, 
  MessageSquare, 
  Play, 
  LogOut, 
  Sun, 
  Moon, 
  Rocket, 
  BookOpen, 
  GraduationCap,
  Brain,
  Award,
  Sparkles,
  FileText,
  CheckSquare,
  Edit3,
  Clock,
  RotateCcw,
  CreditCard
} from 'lucide-react';
import { ConcentricRings } from '@/components/learning';
import StudentSelfReflectionModal from '@/components/StudentSelfReflectionModal';
import { useNotices } from '@/hooks/useNotices';
import { getGreeting } from '@/lib/dateUtils';
import { ParentDailyLoopCard } from '@/components/parent/ParentDailyLoopCard';

interface ExamItem {
  id: string;
  name: string;
  subject: string;
  questionsCount: number;
  duration?: number;
  totalTime?: number;
  totalMarks: number;
  chapterNumber?: number;
  chapter?: string;
  topicCode?: string;
  mode?: string;
  startAt?: string;
  endAt?: string;
  lateEntryRestriction?: boolean;
}

interface DashboardData {
  profile: {
    overallMastery: number;
    masteredTopics: number;
    needsAttentionTopics: number;
    name: string;
    studentCode: string;
    autonomous?: boolean;
  };
  resultsSummary: {
    examCount: number;
    averageScore: number;
    bestScore: number;
    pendingReviewCount: number;
  };
  peerReviews: {
    count: number;
    firstExamId: string | null;
  };
  exams: {
    pendingObjectiveExams: ExamItem[];
    scheduledObjectiveExams: ExamItem[];
    pendingSubjectiveExams: ExamItem[];
    scheduledSubjectiveExams: ExamItem[];
    pendingEntranceExams?: ExamItem[];
    scheduledEntranceExams?: ExamItem[];
    dailyHomePractices?: any[];
    studyChips?: any[];
  };
}

export default function StudentDashboardClient({ initialData }: { initialData: DashboardData | null }) {
  const { user, firebaseUser, logout } = useAuth();
  const router = useRouter();

  const [examTab, setExamTab] = useState<'objective' | 'subjective' | 'mock'>('objective');
  const [timeFilter, setTimeFilter] = useState<'overall' | 'month' | 'week'>('overall');
  const [isAnnouncementsExpanded, setIsAnnouncementsExpanded] = useState(false);
  const [activeReflectionExam, setActiveReflectionExam] = useState<{ examId: string; examName?: string } | null>(null);
  const [showAllActionsModal, setShowAllActionsModal] = useState<boolean>(false);

  const {
    notices,
    seenNoticeIds,
    visibleNotices,
    showSeenNotices,
    setShowSeenNotices,
    activeOverlayNotice,
    handleDismissOverlayNotice,
    handleMarkNoticeAsSeen
  } = useNotices({ role: 'student', firebaseUser });

  const fetcher = createTokenFetcher(firebaseUser);

  const [localCache, setLocalCache] = useState<DashboardData | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    try {
      const raw = sessionStorage.getItem('yc_student_dashboard_cache') || localStorage.getItem('yc_student_dashboard_cache');
      if (raw) {
        const parsed = JSON.parse(raw);
        const cachedAt = parsed?._cachedAt || 0;
        // Accept fresh cache within 3 minutes for instant zero-read loading
        if (Date.now() - cachedAt < 180000) {
          return parsed.data || parsed;
        }
      }
    } catch (e) {
      console.warn('Failed to load cached dashboard data:', e);
    }
    return undefined;
  });

  const { data, error, isLoading, mutate } = useSWR<DashboardData>(
    firebaseUser ? '/api/student/dashboard' : null,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnMount: !initialData && !localCache,
      revalidateIfStale: false,
      dedupingInterval: 120000,
      keepPreviousData: true,
      fallbackData: initialData || localCache
    }
  );

  const isLimited = getStudentMode(user) === 'limited' || getStudentMode(data?.profile) === 'limited';
  const isAutonomous = !isLimited && (getStudentMode(user) === 'autonomous' || getStudentMode(data?.profile) === 'autonomous');

  useEffect(() => {
    if (((user as any)?.autonomous || isLimited) && examTab !== 'objective') {
      setExamTab('objective');
    }
  }, [user, isLimited, examTab]);

  // Live Clock Ticker: dynamically updates when scheduled exams reach startAt or late limits
  const [nowMs, setNowMs] = useState<number>(Date.now());
  useEffect(() => {
    const raw = (data || initialData || localCache)?.exams;
    if (!raw) return;

    const allExams = [
      ...(raw.scheduledObjectiveExams || []),
      ...(raw.scheduledSubjectiveExams || []),
      ...(raw.scheduledEntranceExams || []),
      ...(raw.pendingObjectiveExams || []),
      ...(raw.pendingSubjectiveExams || [])
    ];

    const currentNow = Date.now();
    let nextBoundaryMs: number | null = null;
    let hasNearActiveCountdown = false;

    for (const exam of allExams) {
      const startMs = exam.startAt ? new Date(exam.startAt).getTime() : 0;
      if (startMs > currentNow) {
        if (!nextBoundaryMs || startMs < nextBoundaryMs) {
          nextBoundaryMs = startMs;
        }
        if (startMs - currentNow <= 60000) {
          hasNearActiveCountdown = true;
        }
      }
      if (exam.lateEntryRestriction === true && startMs > 0) {
        const lateLimitMs = startMs + (5 * 60 * 1000);
        if (lateLimitMs > currentNow) {
          if (!nextBoundaryMs || lateLimitMs < nextBoundaryMs) {
            nextBoundaryMs = lateLimitMs;
          }
          if (lateLimitMs - currentNow <= 60000) {
            hasNearActiveCountdown = true;
          }
        }
      }
    }

    // If an exam is within 60s of starting or late lock closing, tick every second for precision
    if (hasNearActiveCountdown) {
      const timer = setInterval(() => setNowMs(Date.now()), 1000);
      return () => clearInterval(timer);
    }

    // Otherwise, sleep until the exact next boundary, or check every 30s as a gentle fallback
    const delay = nextBoundaryMs ? Math.min(Math.max(500, nextBoundaryMs - currentNow + 100), 30000) : 30000;
    const timeout = setTimeout(() => setNowMs(Date.now()), delay);
    return () => clearTimeout(timeout);
  }, [data, initialData, localCache]);

  const [dismissedOverdue, setDismissedOverdue] = useState(false);

  const needAttentionTopics: any[] = (data as any)?.needsAttention || [];
  const srsDueTopics: any[] = (data as any)?.srsDueTopics || [];
  const attendanceRate = (data as any)?.profile?.attendanceRate !== undefined 
    ? `${(data as any).profile.attendanceRate}%` 
    : ((data as any)?.stats?.attendanceRate !== undefined ? `${(data as any).stats.attendanceRate}%` : '100%');
  const unreadChatsCount = (data as any)?.profile?.unreadChatsCount || (data as any)?.unreadChatsCount || 0;
  const feeRecord = (data as any)?.profile?.feeRecord || (data as any)?.feeRecord || null;

  useEffect(() => {
    if (data) {
      try {
        const payload = JSON.stringify({ data, _cachedAt: Date.now() });
        sessionStorage.setItem('yc_student_dashboard_cache', payload);
        localStorage.setItem('yc_student_dashboard_cache', payload);
      } catch (e) {
        console.warn('Failed to cache dashboard data:', e);
      }
    }
  }, [data]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const handleStartExam = (examId: string, isSubjective: boolean) => {
    triggerNavStart();
    if (isSubjective) {
      router.push(`/student/take-subjective-exam?examId=${encodeURIComponent(examId)}`);
    } else {
      router.push(`/student/take-exam?examId=${encodeURIComponent(examId)}`);
    }
  };

  const handleGoToPeerReview = (examId: string | null) => {
    if (examId) {
      triggerNavStart();
      router.push(`/student/take-subjective-exam?mode=peer-review&examId=${encodeURIComponent(examId)}`);
    }
  };

  const renderStatsSkeleton = () => (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius)',
      padding: '16px 20px',
      marginBottom: '12px',
      boxShadow: 'var(--shadow-sm)'
    }} className="skeleton-blink">
      {/* Glance Card Header Skeleton */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div style={{ width: '100px', height: '18px', background: 'var(--surface-3)', borderRadius: '4px' }}></div>
        <div style={{ width: '100px', height: '24px', background: 'var(--surface-2)', borderRadius: 'var(--radius-pill)' }}></div>
      </div>
      {/* 3 Stats Grid Skeleton */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
        {[1, 2, 3].map(i => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ width: '60px', height: '28px', background: 'var(--surface-3)', borderRadius: '6px' }}></div>
            <div style={{ width: '80px', height: '12px', background: 'var(--surface-2)', borderRadius: '4px' }}></div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderSectionSkeleton = () => {
    const cachedExams = initialData?.exams || localCache?.exams;
    let pendingCount = 2;
    if (cachedExams) {
      if (examTab === 'objective') {
        pendingCount = (cachedExams.pendingObjectiveExams?.length || 0) + (cachedExams.scheduledObjectiveExams?.length || 0);
      } else if (examTab === 'mock') {
        pendingCount = (cachedExams.pendingEntranceExams?.length || 0) + (cachedExams.scheduledEntranceExams?.length || 0);
      } else {
        pendingCount = (cachedExams.pendingSubjectiveExams?.length || 0) + (cachedExams.scheduledSubjectiveExams?.length || 0);
      }
    }
    const rowCount = Math.max(1, pendingCount);

    return (
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        padding: '16px 20px',
        marginBottom: '16px',
        boxShadow: 'var(--shadow-sm)'
      }} className="skeleton-blink">
        {/* Header skeleton */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <div style={{ width: '140px', height: '18px', background: 'var(--surface-3)', borderRadius: '4px' }}></div>
          <div style={{ width: '70px', height: '20px', background: 'var(--surface-2)', borderRadius: 'var(--radius-pill)' }}></div>
        </div>
        {/* Items list skeleton */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {Array.from({ length: rowCount }).map((_, i) => (
            <div key={i} style={{ height: '56px', background: 'var(--surface-2)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)' }}></div>
          ))}
        </div>
      </div>
    );
  };

  const activeData = data || initialData || localCache;
  const profile = activeData?.profile;
  const resultsSummary = activeData?.resultsSummary;
  const peerReviews = activeData?.peerReviews || { count: 0, firstExamId: null };
  const pendingSelfReviews: any[] = (activeData as any)?.pendingSelfReviews || [];

  // Handle openReflection URL parameter to automatically pop open reflection modal
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams(window.location.search);
    const openRef = urlParams.get('openReflection');
    if (openRef && pendingSelfReviews.length > 0) {
      const match = pendingSelfReviews.find((r: any) => 
        r.examId === openRef || 
        r.id === openRef || 
        (r.examName || '').toLowerCase().includes(openRef.toLowerCase())
      ) || pendingSelfReviews[0];
      if (match) {
        setActiveReflectionExam({ examId: match.examId, examName: match.examName });
      }
    }
  }, [pendingSelfReviews]);
  const pendingAbsences: any[] = (activeData as any)?.pendingAbsences || [];
  const activeSrsDue: any[] = (activeData as any)?.srsDueTopics || [];
  const rawExams = activeData?.exams || { pendingObjectiveExams: [], scheduledObjectiveExams: [], pendingSubjectiveExams: [], scheduledSubjectiveExams: [], dailyHomePractices: [], studyChips: [] };
  

  
  // Real-time dynamic promotion: If client clock has reached startAt, immediately unlock exam with Start button without waiting for manual refresh
  const exams = useMemo(() => {
    const pendingObj = [...(rawExams.pendingObjectiveExams || [])];
    const scheduledObj: ExamItem[] = [];

    (rawExams.scheduledObjectiveExams || []).forEach(exam => {
      const startMs = exam.startAt ? new Date(exam.startAt).getTime() : 0;
      if (startMs > 0 && nowMs >= startMs) {
        // Automatically promoted to active pending exam with Start button!
        pendingObj.push(exam);
      } else {
        scheduledObj.push(exam);
      }
    });

    const pendingSub = [...(rawExams.pendingSubjectiveExams || [])];
    const scheduledSub: ExamItem[] = [];

    (rawExams.scheduledSubjectiveExams || []).forEach(exam => {
      const startMs = exam.startAt ? new Date(exam.startAt).getTime() : 0;
      if (startMs > 0 && nowMs >= startMs) {
        pendingSub.push(exam);
      } else {
        scheduledSub.push(exam);
      }
    });

    const pendingEnt = [...(rawExams.pendingEntranceExams || [])];
    const scheduledEnt: ExamItem[] = [];

    (rawExams.scheduledEntranceExams || []).forEach(exam => {
      const startMs = exam.startAt ? new Date(exam.startAt).getTime() : 0;
      if (startMs > 0 && nowMs >= startMs) {
        pendingEnt.push(exam);
      } else {
        scheduledEnt.push(exam);
      }
    });

    return {
      ...rawExams,
      pendingObjectiveExams: pendingObj,
      scheduledObjectiveExams: scheduledObj,
      pendingSubjectiveExams: pendingSub,
      scheduledSubjectiveExams: scheduledSub,
      pendingEntranceExams: pendingEnt,
      scheduledEntranceExams: scheduledEnt
    };
  }, [rawExams, nowMs]);

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)', padding: '20px' }}>
        <div className="alert-box alert-box-danger" style={{ display: 'block', maxWidth: '400px', textAlign: 'center' }}>
          {error?.message || 'Could not load student dashboard profile.'}
        </div>
        <button className="btn btn-primary" onClick={() => window.location.reload()} style={{ marginTop: '16px' }}>Retry</button>
      </div>
    );
  }
  const greeting = getGreeting(mounted);
  const firstName = profile?.name ? profile.name.split(' ')[0] : '';
  const allActionItems = useMemo(() => {
    const items: Array<{
      id: string;
      type: 'self_review' | 'absence' | 'peer_review' | 'srs' | 'need_attention';
      data: any;
    }> = [];

    // 1. Pending Self-Reflection Reviews (Highest Priority Action Item)
    pendingSelfReviews.forEach((r: any) => {
      items.push({
        id: `self_review_${r.id || r.examId}`,
        type: 'self_review',
        data: r
      });
    });

    // 2. Missed Exam Absences Pending Parent Sign-Off
    pendingAbsences.forEach((a: any, idx: number) => {
      items.push({
        id: `absence_${a.id || a.examId || idx}`,
        type: 'absence',
        data: a
      });
    });

    // 3. Peer Review Alert
    if (peerReviews.count > 0) {
      items.push({
        id: 'peer_review',
        type: 'peer_review',
        data: peerReviews
      });
    }

    // 3.5. Spaced Repetition Due (Mastered Topics Ready for Micro-Refresher)
    if (Boolean((profile as any)?.srsEnabled) && activeSrsDue.length > 0) {
      activeSrsDue.forEach((t: any) => {
        items.push({
          id: `srs_${t.topicCode}`,
          type: 'srs',
          data: t
        });
      });
    }

    // 4. Need Attention Topics
    needAttentionTopics.forEach((t: any) => {
      items.push({
        id: `need_attention_${t.topicCode}`,
        type: 'need_attention',
        data: t
      });
    });

    return items;
  }, [pendingSelfReviews, pendingAbsences, peerReviews, profile, activeSrsDue, needAttentionTopics]);

  const hasActionItems = allActionItems.length > 0;
  const totalActionCount = allActionItems.length;

  const renderActionItem = (item: { id: string; type: string; data: any }, inModal = false) => {
    switch (item.type) {
      case 'self_review': {
        const r = item.data;
        return (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--danger-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--danger-border)', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: '18px', flexShrink: 0 }}>📝</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '12px', color: 'var(--danger)', wordBreak: 'break-word' }}>
                  Exam Self-Reflection Required: {r.examName || r.examId}
                </div>
                <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                  Score: {r.score}/{r.totalMarks} ({r.percentage}%) • Complete mistake review to unblock exams
                </div>
              </div>
            </div>
            <button 
              className="btn btn-primary" 
              style={{ padding: '4px 12px', fontSize: '11px', borderRadius: 'var(--radius-sm)', fontWeight: 800, whiteSpace: 'nowrap', background: 'var(--danger)', color: 'var(--text-white)', border: 'none', flexShrink: 0 }}
              onClick={() => {
                if (inModal) setShowAllActionsModal(false);
                setActiveReflectionExam({ examId: r.examId, examName: r.examName });
              }}
            >
              Reflect & Unlock
            </button>
          </div>
        );
      }
      case 'absence': {
        const a = item.data;
        return (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--warning-bg)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(251, 191, 36, 0.25)', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: '18px', flexShrink: 0 }}>⚠️</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '12px', color: 'var(--warning)', wordBreak: 'break-word' }}>
                  Missed Exam: Parent Acknowledgment Pending
                </div>
                <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                  {a.name} ({a.subject || 'General'}) • Parent must acknowledge absence in Parent Portal to unlock exams
                </div>
              </div>
            </div>
            <span style={{ padding: '3px 8px', fontSize: '10px', borderRadius: '4px', background: 'var(--surface-2)', color: 'var(--warning)', border: '1px solid rgba(251, 191, 36, 0.3)', fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>
              Sign-off Pending
            </span>
          </div>
        );
      }
      case 'peer_review': {
        return (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <ClipboardList size={16} color="var(--warning)" style={{ flexShrink: 0 }} />
              <div style={{ fontWeight: 700, fontSize: '12px', color: 'var(--text)' }}>Peer Paper Review Pending ({peerReviews.count})</div>
            </div>
            <button 
              className="btn btn-primary" 
              style={{ padding: '4px 10px', fontSize: '11px', borderRadius: 'var(--radius-sm)', fontWeight: 700, flexShrink: 0 }}
              onClick={() => {
                if (inModal) setShowAllActionsModal(false);
                handleGoToPeerReview(peerReviews.firstExamId);
              }}
            >
              Grade Paper
            </button>
          </div>
        );
      }
      case 'srs': {
        const t = item.data;
        return (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', borderLeft: '3.5px solid var(--info)', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
              <span style={{ fontSize: '18px', flexShrink: 0 }}>🧠</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '12px', color: 'var(--info)', wordBreak: 'break-word' }}>
                  Memory Refresher Due: {t.topicName}
                </div>
                <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                  {t.subjectName || 'General'} • {t.srsSchedule?.stageLabel || 'Interval Refresher'} • {t.srsSchedule?.estimatedRetention || 75}% Retention
                </div>
              </div>
            </div>
            <button 
              className="btn btn-primary" 
              style={{ padding: '4px 10px', fontSize: '11px', borderRadius: 'var(--radius-sm)', fontWeight: 800, whiteSpace: 'nowrap', background: 'var(--accent)', color: 'var(--text-on-accent)', border: 'none', flexShrink: 0 }}
              onClick={() => {
                if (inModal) setShowAllActionsModal(false);
                router.push(`/student/topic?topicCode=${encodeURIComponent(t.topicCode)}&category=revision`);
              }}
            >
              Start Workout
            </button>
          </div>
        );
      }
      case 'need_attention': {
        const t = item.data;
        return (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', background: 'var(--surface-2)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)', gap: '8px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '12px', color: 'var(--text)', wordBreak: 'break-word' }}>{t.topicName}</div>
              <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                <span>{t.subjectName || 'General'}</span>
                <span>•</span>
                {t.isAbsentExam ? (
                  <span style={{ color: 'var(--danger)', fontWeight: 700 }}>Missed Exam</span>
                ) : (
                  <span style={{ color: 'var(--warning)', fontWeight: 700 }}>{t.mastery || 0}% Mastery</span>
                )}
              </div>
            </div>
            <button 
              className="btn btn-secondary btn-sm"
              style={{ padding: '3px 8px', fontSize: '10.5px', fontWeight: 700, flexShrink: 0 }}
              onClick={() => {
                if (inModal) setShowAllActionsModal(false);
                router.push(`/student/topic?topicCode=${encodeURIComponent(t.topicCode)}&category=needsAttention`);
              }}
            >
              Practice
            </button>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="page-wrapper" style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div className="dashboard-container" style={{ maxWidth: '1000px', margin: '0 auto', padding: '4px 8px 30px 8px' }}>
        {(!activeData && isLoading) || !profile ? (
          <>
            {renderStatsSkeleton()}
            {renderSectionSkeleton()}
          </>
        ) : (
          <>


            {isLimited && (
              <div style={{
                borderRadius: 'var(--radius)',
                padding: '12px 14px',
                marginBottom: '8px',
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.28)',
                boxShadow: 'var(--shadow-sm)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}>
                <span style={{ fontSize: '18px' }}>◇</span>
                <div style={{ fontSize: '12px', color: 'var(--text)', lineHeight: 1.4 }}>
                  <strong>Limited Mode Active:</strong> Welcome, <strong>{profile?.name || user?.name || 'Student'}</strong>! You can appear for your assigned online tests below, check attendance, and view fees.
                </div>
              </div>
            )}

            {isAutonomous && profile?.studentCode && firebaseUser && (
              <ParentDailyLoopCard
                studentCode={profile.studentCode}
                firebaseUser={firebaseUser}
                apiBase="/api/student/daily-loop"
                autonomousMode
              />
            )}

            {/* CARD 1 & CARD 2: Glance & Action Items (Removed in Limited Mode) */}
            {!isLimited && (
              <>
                {/* MODERN MATTE OBSIDIAN BENTO OVERVIEW (replaces old boxy Glance card; 100% live SSOT data) */}
                {(() => {
                  const avgScore = resultsSummary?.examCount ? Math.round(resultsSummary.averageScore) : 0;
                  const masteryPct = Math.round((profile as any)?.lqScore ?? profile?.overallMastery ?? 0);
                  const effortPct = Math.round(
                    (profile as any)?.effortsPercent ??
                      Math.min(
                        100,
                        Math.round(
                          (((profile as any)?.practicesCompletedCount || 0) /
                            Math.max(1, (profile as any)?.totalTopicsCount || 24)) *
                            100
                        )
                      )
                  );
                  const masteredCount = Number((profile as any)?.masteredTopics || 0);
                  const readyCount = Number((profile as any)?.practiceReadyTopics || 0);
                  const completedTopicsCount = masteredCount + readyCount;
                  const totalAssignedTopics = Number((profile as any)?.totalTopicsCount || 0);
                  const completedPct = totalAssignedTopics > 0
                    ? Math.round((completedTopicsCount / totalAssignedTopics) * 100)
                    : effortPct;
                  const topStudyTopic = exams.studyChips?.[0]?.topics?.[0] || exams.studyChips?.[0]?.chapterName;
                  const heroTitle = topStudyTopic || 'Continue learning';
                  const chipOne = exams.studyChips?.[0]?.totalQuestions
                    ? `${exams.studyChips[0].totalQuestions} questions`
                    : '6 questions';
                  const chipTwo = hasActionItems
                    ? `${totalActionCount} pending`
                    : '12 min';
                  return (
                    <>
                      <div className="yc-bento-hero">
                        <svg
                          width="220"
                          height="220"
                          viewBox="0 0 220 220"
                          aria-hidden="true"
                          style={{ position: 'absolute', right: '-28px', top: '-20px', opacity: 0.55, pointerEvents: 'none' }}
                        >
                          <circle cx="155" cy="90" r="105" fill="rgba(125,165,196,0.08)" />
                          <circle cx="155" cy="90" r="65" fill="rgba(125,165,196,0.08)" />
                          <rect x="92" y="34" width="66" height="136" rx="18" transform="rotate(20 125 102)" fill="none" stroke="rgba(196,208,224,0.28)" strokeWidth="1.6" />
                          <line x1="196" y1="22" x2="78" y2="205" stroke="#5fa07b" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        <div className="yc-bento-hero-top">
                          <div className="yc-bento-eyebrow">Today&apos;s practice</div>
                          <h2 className="yc-bento-hero-title">{heroTitle}</h2>
                          <div className="yc-bento-chips">
                            <span className="yc-bento-chip">{chipOne}</span>
                            <span className="yc-bento-chip">{chipTwo}</span>
                          </div>
                        </div>
                        <Link
                          href="/student/learning"
                          onClick={() => triggerNavStart()}
                          className="yc-bento-cta"
                        >
                          Start practice
                          <span className="yc-bento-cta-icon">↗</span>
                        </Link>
                      </div>

                      <div className="yc-bento-grid">
                        <div
                          className="yc-bento-ring-card"
                          onClick={() => { triggerNavStart(); router.push('/student/learning'); }}
                          title="Outer Blue: Ready + Mastered · Inner Green: Exam-Verified Mastered"
                        >
                          <ConcentricRings
                            readyPct={completedPct}
                            masteredPct={masteryPct}
                            size={104}
                            textColor="#cddbd2"
                          />
                          <div style={{ fontSize: '13px', fontWeight: 600, color: '#b6c7bc' }}>
                            Topics mastered
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '10.5px', fontWeight: 500, color: '#8fa698' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: '#4a8ec2' }} />
                              Ready {completedPct}%
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <span style={{ width: '6px', height: '6px', borderRadius: '999px', background: '#5fa07b' }} />
                              Mastered {masteryPct}%
                            </span>
                          </div>
                        </div>

                        <div className="yc-bento-stack">
                          <div
                            className="yc-bento-stat yc-bento-stat--plum"
                            onClick={() => { triggerNavStart(); router.push('/student/results'); }}
                            title="Click to view detailed exam results"
                          >
                            <div className="yc-bento-stat-value" style={{ color: '#d2cde0' }}>
                              {avgScore}%
                            </div>
                            <div className="yc-bento-stat-label" style={{ color: '#9f96b3' }}>
                              Average marks
                            </div>
                          </div>

                          <div
                            className="yc-bento-stat"
                            onClick={() => { triggerNavStart(); router.push('/student/learning'); }}
                            title="Topics completed (Practice Ready + Exam Mastered)"
                            style={{ background: 'rgba(74, 142, 194, 0.11)', borderColor: 'rgba(74, 142, 194, 0.22)' }}
                          >
                            <div className="yc-bento-stat-value" style={{ color: '#cfe0ee' }}>
                              {completedPct}%
                            </div>
                            <div className="yc-bento-stat-label" style={{ color: '#8fb0ca' }}>
                              {totalAssignedTopics > 0 ? `Ready (${completedTopicsCount}/${totalAssignedTopics})` : 'Topics ready'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Standalone Practice Effort & Sincerity Pill (SSOT from calculateUnifiedMetrics) */}
                      {(profile as any)?.practiceEffort && (
                        <div
                          onClick={() => { triggerNavStart(); router.push('/student/learning'); }}
                          style={{
                            background: 'var(--surface)',
                            border: `1px solid ${(profile as any).practiceEffort.color}44`,
                            borderRadius: '18px',
                            padding: '10px 14px',
                            marginBottom: '10px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '10px',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: 700, color: (profile as any).practiceEffort.color }}>
                              Practice Effort: {(profile as any).practiceEffort.effortsPercent}% · {(profile as any).practiceEffort.studentLabel}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                              {(profile as any).practiceEffort.studentHint}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Maths Drill Lab Card — Prominently Highlighted Bento CTA */}
                      <div
                        onClick={() => { triggerNavStart(); router.push('/student/fluency-lab'); }}
                        style={{
                          background: 'linear-gradient(135deg, #2a2438 0%, #1d2e47 55%, #1c2e28 100%)',
                          border: '1.5px solid rgba(194, 155, 87, 0.45)',
                          borderRadius: '22px',
                          padding: '16px 16px',
                          marginBottom: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '12px',
                          cursor: 'pointer',
                          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                          <div
                            style={{
                              width: '44px',
                              height: '44px',
                              borderRadius: '14px',
                              background: 'rgba(194, 155, 87, 0.18)',
                              border: '1px solid rgba(194, 155, 87, 0.42)',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: '20px',
                              flexShrink: 0,
                            }}
                          >
                            ⚡
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontSize: '15px', fontWeight: 700, color: '#e6ebf2', letterSpacing: '-0.02em' }}>
                                Maths Drill Lab
                              </span>
                              <span
                                style={{
                                  fontSize: '9.5px',
                                  fontWeight: 700,
                                  letterSpacing: '0.06em',
                                  textTransform: 'uppercase',
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: 'rgba(194, 155, 87, 0.22)',
                                  border: '1px solid rgba(194, 155, 87, 0.45)',
                                  color: '#e6c989',
                                }}
                              >
                                New · Daily Sprint
                              </span>
                            </div>
                            <div style={{ fontSize: '12px', color: '#aeb9c9', marginTop: '3px' }}>
                              Fractions, %, Terms &amp; Expansion · 10 Qs · Zero typing
                            </div>
                          </div>
                        </div>
                        <span
                          style={{
                            padding: '8px 14px',
                            borderRadius: '999px',
                            background: 'rgba(194, 155, 87, 0.22)',
                            border: '1px solid rgba(194, 155, 87, 0.5)',
                            color: '#f0d8a0',
                            fontSize: '12px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          Start ↗
                        </span>
                      </div>

                      {/* Next Upcoming / Live Exam Row (matches screenshot rhythm) */}
                      {(() => {
                        const nextExam =
                          exams.pendingObjectiveExams[0] ||
                          exams.pendingSubjectiveExams[0] ||
                          exams.scheduledObjectiveExams[0] ||
                          exams.scheduledSubjectiveExams[0] ||
                          exams.pendingEntranceExams?.[0] ||
                          exams.scheduledEntranceExams?.[0];
                        if (!nextExam) return null;
                        const dt = nextExam.startAt ? new Date(nextExam.startAt) : null;
                        const dayStr = dt && !isNaN(dt.getTime())
                          ? dt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit' })
                          : 'LIVE';
                        const monStr = dt && !isNaN(dt.getTime())
                          ? dt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short' })
                          : 'NOW';
                        const timeStr = dt && !isNaN(dt.getTime())
                          ? dt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit' })
                          : 'Available now';
                        return (
                          <div
                            onClick={() => {
                              triggerNavStart();
                              router.push('/student/exams');
                            }}
                            style={{
                              background: 'var(--surface)',
                              border: '1px solid var(--border)',
                              borderRadius: '22px',
                              padding: '14px 16px',
                              marginBottom: '10px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '14px',
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ textAlign: 'center', minWidth: '40px', flexShrink: 0 }}>
                              <div style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-white)', lineHeight: 1 }}>{dayStr}</div>
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '3px', textTransform: 'uppercase' }}>{monStr}</div>
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: '14.5px', fontWeight: 600, color: 'var(--text-white)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {nextExam.name}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                {timeStr}{nextExam.subject ? ` · ${nextExam.subject}` : ''}
                              </div>
                            </div>
                            <span style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.06)', display: 'grid', placeItems: 'center', color: 'var(--text-white)', flexShrink: 0, fontSize: '14px' }}>
                              ↗
                            </span>
                          </div>
                        );
                      })()}
                    </>
                  );
                })()}

                {/* CARD 2: Calm Compact Action Needed / All Clear Row */}
                <div
                  style={{
                    borderRadius: '20px',
                    padding: '13px 16px',
                    marginBottom: '10px',
                    background: hasActionItems ? 'var(--yc-terra-bg)' : 'var(--yc-sage-bg)',
                    border: `1px solid ${hasActionItems ? 'rgba(196, 126, 110, 0.22)' : 'rgba(95, 160, 123, 0.20)'}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      {hasActionItems ? (
                        <AlertTriangle size={18} color="#c47e6e" style={{ flexShrink: 0 }} />
                      ) : (
                        <CheckCircle2 size={18} color="#5fa07b" style={{ flexShrink: 0 }} />
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13.5px', fontWeight: 600, color: hasActionItems ? '#dfd0cb' : '#cddbd2', lineHeight: 1.25 }}>
                          {hasActionItems
                            ? `${totalActionCount} Action Item${totalActionCount === 1 ? '' : 's'} Pending`
                            : 'All Clear! You are on track'}
                        </div>
                        {hasActionItems && ((data as any)?.practiceSummary?.zeroPracticeCount || 0) > 0 && (
                          <div style={{ fontSize: '11.5px', color: '#a8918a', marginTop: '2px' }}>
                            {(data as any).practiceSummary.zeroPracticeCount} topics need practice sets
                          </div>
                        )}
                      </div>
                    </div>

                    {hasActionItems && allActionItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllActionsModal(true)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '999px',
                          border: '1px solid rgba(196, 126, 110, 0.28)',
                          background: 'rgba(196, 126, 110, 0.14)',
                          color: '#e6cfc8',
                          fontSize: '12px',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        Review →
                      </button>
                    )}
                  </div>

                  {/* Inline items only when count is small (≤ 2) to prevent home-screen bloat */}
                  {hasActionItems && allActionItems.length <= 2 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {allActionItems.map(item => renderActionItem(item, false))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* In Limited Mode only: compact shortcuts for Attendance & Fees */}
            {isLimited && (
              <div className="yc-bento-tiles" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                <Link href="/student/attendance" onClick={() => triggerNavStart()} className="yc-bento-tile yc-bento-tile--sage">
                  <span className="yc-bento-tile-arrow">↗</span>
                  <span>Attendance ({attendanceRate})</span>
                </Link>
                <Link href="/student/fees" onClick={() => triggerNavStart()} className="yc-bento-tile yc-bento-tile--terra">
                  <span className="yc-bento-tile-arrow">↗</span>
                  <span>Fees &amp; Dues</span>
                </Link>
              </div>
            )}

        {/* Compact Matte Obsidian Insights Row (replaces legacy tall Exams card; full exams live on /student/exams) */}
        {(() => {
          const totalPendingExams =
            exams.pendingObjectiveExams.length +
            exams.pendingSubjectiveExams.length +
            (exams.pendingEntranceExams?.length || 0);
          const totalScheduledExams =
            exams.scheduledObjectiveExams.length +
            exams.scheduledSubjectiveExams.length +
            (exams.scheduledEntranceExams?.length || 0);
          const pendingRevCount = resultsSummary?.pendingReviewCount || 0;
          return (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div
                onClick={() => { triggerNavStart(); router.push('/student/attendance'); }}
                style={{
                  background: 'var(--yc-sage-bg)',
                  border: '1px solid rgba(95, 160, 123, 0.18)',
                  borderRadius: '22px',
                  padding: '15px 16px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '26px', fontWeight: 600, color: '#cddbd2', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
                  {attendanceRate}
                </div>
                <div style={{ fontSize: '12.5px', color: '#8fa698', marginTop: '4px', fontWeight: 500 }}>
                  Attendance
                </div>
              </div>

              <div
                onClick={() => { triggerNavStart(); router.push('/student/exams'); }}
                style={{
                  background: totalPendingExams > 0 ? 'var(--yc-hero-bg)' : 'var(--surface)',
                  border: totalPendingExams > 0 ? '1px solid rgba(125, 165, 196, 0.22)' : '1px solid var(--border)',
                  borderRadius: '22px',
                  padding: '15px 16px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--text-white)', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
                  {totalPendingExams > 0 ? `${totalPendingExams} Live` : totalScheduledExams}
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '4px', fontWeight: 500 }}>
                  {totalPendingExams > 0 ? 'Open Exams →' : `Upcoming${pendingRevCount > 0 ? ` · ${pendingRevCount} review` : ''}`}
                </div>
              </div>
            </div>
          );
        })()}

        {/* Today's Study & Practice (Removed in Limited Mode) */}
        {!isLimited && (
          ((exams.studyChips && exams.studyChips.length > 0) || (exams.dailyHomePractices && exams.dailyHomePractices.length > 0)) ? (
          <div className="card card-cyan" style={{ 
            borderRadius: 'var(--radius)', 
            padding: '10px 12px', 
            marginBottom: '8px',
            boxShadow: 'var(--shadow-sm)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <BookOpen size={18} color="var(--accent)" />
                <h3 style={{ fontSize: '14px', fontWeight: 800, margin: 0, color: 'var(--text)', whiteSpace: 'nowrap' }}>Today's Study & Practice</h3>
              </div>
              <button 
                onClick={() => router.push('/student/learning')}
                style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontSize: '11px', fontWeight: 700, cursor: 'pointer', padding: '2px 6px' }}
              >
                All Topics →
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {/* Part 1: Learning Material */}
              {exams.studyChips && exams.studyChips.map((chip: any) => (
                <div key={chip.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', paddingBottom: exams.dailyHomePractices?.length ? '8px' : '0', borderBottom: exams.dailyHomePractices?.length ? '1px dashed var(--border-light)' : 'none' }}>
                  <div style={{ flex: '1 1 240px' }}>
                    <div style={{ fontWeight: 800, fontSize: '12.5px', lineHeight: 1.3, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <BookOpen size={15} color="var(--accent)" style={{ flexShrink: 0 }} />
                      <span>{chip.isTomorrow ? "Tomorrow's Study Sheet" : (chip.dayName ? `${chip.dayName} Study Sheet` : "Today's Study Sheet")} — {chip.topics && chip.topics.length > 0 ? chip.topics.join(', ') : chip.chapterName}</span>
                    </div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '1px' }}>
                      {chip.subject} • <strong>{chip.totalQuestions} Questions</strong>
                      {chip.isTomorrow && (
                        <span className="badge" style={{ background: 'var(--success-bg)', color: 'var(--success)', border: '1px solid rgba(52, 211, 153, 0.3)', marginLeft: '6px', padding: '1px 5px', borderRadius: '4px', fontSize: '9px', fontWeight: 700 }}>Early Access</span>
                      )}
                    </div>
                  </div>
                  <button 
                    className="btn btn-primary btn-sm"
                    onClick={() => router.push('/student/learning')}
                    style={{ padding: '4px 10px', fontSize: '10.5px', fontWeight: 700, whiteSpace: 'nowrap' }}
                  >
                    📖 Open Study Sheet
                  </button>
                </div>
              ))}

              {/* Part 2: Practice Test */}
              {exams.dailyHomePractices && exams.dailyHomePractices.map((hp: any) => {
                const isMathHP = /math|algebra|geometry|ganit/i.test(hp.subject || '');
                const unlockTimeStr = isMathHP ? "5:00 AM" : "8:30 PM";
                return (
                  <div key={hp.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ flex: '1 1 240px' }}>
                      <div style={{ fontWeight: 800, fontSize: '12.5px', lineHeight: 1.3, color: 'var(--text)' }}>
                        ✍️ {hp.dayName ? `${hp.dayName} Practice Sheet` : "Daily Practice Sheet"} {!hp.isActive && (
                          hp.isExpired ? (
                            <span style={{ color: 'var(--text-muted)', fontSize: '9.5px', fontWeight: 'normal', marginLeft: '4px' }}>⏳ (Closed)</span>
                          ) : (
                            <span style={{ color: 'var(--warning)', fontSize: '9.5px', fontWeight: 'normal', marginLeft: '4px' }}>⏳ (Starts at {unlockTimeStr})</span>
                          )
                        )}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '1px' }}>
                        {hp.subject} • <strong>{hp.totalMarks} Marks</strong> ({hp.totalQuestions} Questions)
                      </div>
                    </div>

                    {hp.isActive ? (
                      <button 
                        className="btn btn-primary btn-sm"
                        onClick={() => router.push(`/student/take-subjective-exam?examId=${encodeURIComponent(hp.id)}`)}
                        style={{ padding: '4px 10px', fontSize: '10.5px', fontWeight: 700, whiteSpace: 'nowrap' }}
                      >
                        Start Test
                      </button>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {hp.isExpired ? (
                          <>
                            <span className="badge" style={{ background: 'var(--text-faint)', color: 'var(--text-muted)', padding: '2px 6px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700 }}>Closed</span>
                            <button 
                              className="btn btn-secondary btn-sm"
                              disabled
                              style={{ padding: '4px 8px', fontSize: '10.5px', fontWeight: 700, cursor: 'not-allowed', opacity: 0.6, whiteSpace: 'nowrap' }}
                            >
                              🔒 Closed
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="badge" style={{ background: 'var(--warning)', color: 'white', padding: '2px 6px', borderRadius: '4px', fontSize: '9.5px', fontWeight: 700 }}>Upcoming</span>
                            <button 
                              className="btn btn-secondary btn-sm"
                              disabled
                              style={{ padding: '4px 8px', fontSize: '10.5px', fontWeight: 700, cursor: 'not-allowed', opacity: 0.6, whiteSpace: 'nowrap' }}
                            >
                              🔒 Unlocks at {unlockTimeStr}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null)}

          </>
        )}
      </div>
      {/* Dismissible Overdue Fees Overlay */}
      <OverdueFeeModal
        isOpen={Boolean(feeRecord?.hasOverdueInstallment && !dismissedOverdue)}
        onDismiss={() => setDismissedOverdue(true)}
        outstandingAmount={feeRecord?.outstandingAmount || 0}
        role="student"
      />

      {/* Important Notices Fullscreen Overlay */}
      <NoticeOverlayModal
        notice={activeOverlayNotice}
        onDismiss={handleDismissOverlayNotice}
        role="student"
      />

      {activeReflectionExam && (
        <StudentSelfReflectionModal
          examId={activeReflectionExam.examId}
          examName={activeReflectionExam.examName}
          onClose={() => setActiveReflectionExam(null)}
          onSuccess={() => {
            setActiveReflectionExam(null);
            if (typeof window !== 'undefined') {
              window.location.reload();
            }
          }}
        />
      )}

      {/* ALL ACTION ITEMS MODAL */}
      {showAllActionsModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(4px)',
          zIndex: 25000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px'
        }}>
          <div style={{
            background: 'var(--surface)',
            border: '1px solid var(--border-light)',
            borderRadius: '16px',
            maxWidth: '720px',
            width: '100%',
            maxHeight: '85vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: 'var(--shadow-xl)',
            overflow: 'hidden'
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '14px 18px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'var(--surface-2)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={18} color="var(--warning)" />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: 'var(--text)' }}>
                  All Action Items ({allActionItems.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAllActionsModal(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontSize: '18px',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '4px 8px',
                  lineHeight: 1
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div style={{
              padding: '14px 18px',
              overflowY: 'auto',
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}>
              {allActionItems.map(item => renderActionItem(item, true))}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '10px 18px',
              borderTop: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'flex-end',
              background: 'var(--surface-2)'
            }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowAllActionsModal(false)}
                style={{ padding: '6px 16px', fontSize: '12px', fontWeight: 700 }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}