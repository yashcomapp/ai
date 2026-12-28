'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { AlertTriangle, Clock, RotateCcw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { createTokenFetcher } from '@/lib/swrFetcher';
import { triggerNavStart } from '@/components/NavigationProgressBar';
import { getStudentMode } from '@/types/user.types';

interface ExamItem {
  id: string;
  name: string;
  subject: string;
  questionsCount: number;
  duration?: number;
  totalTime?: number;
  totalMarks: number;
  mode?: string;
  startAt?: string | null;
  openMode?: string | null;
  lateEntryRestriction?: boolean;
}

interface DashboardExamsPayload {
  profile?: any;
  resultsSummary?: {
    pendingReviewCount?: number;
  };
  peerReviews?: {
    count: number;
    firstExamId?: string | null;
  };
  exams?: {
    pendingObjectiveExams: ExamItem[];
    scheduledObjectiveExams: ExamItem[];
    pendingSubjectiveExams: ExamItem[];
    scheduledSubjectiveExams: ExamItem[];
    pendingEntranceExams?: ExamItem[];
    scheduledEntranceExams?: ExamItem[];
  };
}

export default function StudentExamsPage() {
  const { user, firebaseUser } = useAuth();
  const router = useRouter();
  const [examTab, setExamTab] = useState<'objective' | 'subjective' | 'mock'>('objective');
  const [nowMs, setNowMs] = useState<number>(Date.now());

  const baseFetcher = createTokenFetcher(firebaseUser);
  const fetcher = async (url: string) => {
    const resData = await baseFetcher(url);
    if (resData) {
      try {
        const payload = JSON.stringify({ _cachedAt: Date.now(), data: resData });
        sessionStorage.setItem('yc_student_dashboard_cache', payload);
        localStorage.setItem('yc_student_dashboard_cache', payload);
      } catch {}
    }
    return resData;
  };

  const [localCache] = useState<DashboardExamsPayload | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    try {
      const raw = sessionStorage.getItem('yc_student_dashboard_cache') || localStorage.getItem('yc_student_dashboard_cache');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Date.now() - (parsed?._cachedAt || 0) < 180000) {
          return parsed.data || parsed;
        }
      }
    } catch {}
    return undefined;
  });

  const hasScheduledSoonOrElapsed = (() => {
    const scheduled = [
      ...(localCache?.exams?.scheduledObjectiveExams || []),
      ...(localCache?.exams?.scheduledSubjectiveExams || []),
      ...(localCache?.exams?.scheduledEntranceExams || []),
    ];
    const now = Date.now();
    return scheduled.some((e) => {
      const startMs = e.startAt ? new Date(e.startAt).getTime() : 0;
      return startMs > 0 && startMs <= now + 10 * 60 * 1000;
    });
  })();

  const { data, isLoading } = useSWR<DashboardExamsPayload>(
    firebaseUser ? '/api/student/dashboard' : null,
    fetcher,
    {
      fallbackData: localCache,
      revalidateOnFocus: true,
      revalidateOnMount: !localCache || hasScheduledSoonOrElapsed,
      revalidateIfStale: hasScheduledSoonOrElapsed,
      dedupingInterval: 15000,
    }
  );

  const isLimited = getStudentMode(user) === 'limited' || getStudentMode(data?.profile) === 'limited';
  const exams = data?.exams || {
    pendingObjectiveExams: [],
    scheduledObjectiveExams: [],
    pendingSubjectiveExams: [],
    scheduledSubjectiveExams: [],
    pendingEntranceExams: [],
    scheduledEntranceExams: [],
  };
  const peerReviews = data?.peerReviews || { count: 0, firstExamId: null };

  useEffect(() => {
    if (((user as any)?.autonomous || isLimited) && examTab !== 'objective') {
      setExamTab('objective');
    }
  }, [user, isLimited, examTab]);

  // Live countdown ticker: ticks every 1s inside the final 60s, and schedules exact
  // wake-up timeouts for upcoming startAt / late-entry cutoff boundaries so students
  // who open this page early unlock at the exact millisecond of 06:00:00 AM.
  useEffect(() => {
    const all = [
      ...(exams.scheduledObjectiveExams || []),
      ...(exams.scheduledSubjectiveExams || []),
      ...(exams.scheduledEntranceExams || []),
      ...(exams.pendingObjectiveExams || []),
      ...(exams.pendingSubjectiveExams || []),
    ];
    const currentNow = Date.now();
    let near = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const scheduleBoundary = (targetMs: number) => {
      const delay = targetMs - currentNow;
      if (delay > 0 && delay <= 60 * 60 * 1000) {
        timeouts.push(setTimeout(() => setNowMs(Date.now()), delay + 50));
        // Also wake up at T-60s so countdown switches to 1s ticks automatically
        if (delay > 60000) {
          timeouts.push(setTimeout(() => setNowMs(Date.now()), delay - 60000));
        }
      }
      if (delay > 0 && delay <= 60000) near = true;
    };

    for (const exam of all) {
      const startMs = exam.startAt ? new Date(exam.startAt).getTime() : 0;
      if (startMs > 0) scheduleBoundary(startMs);
      if (exam.openMode === 'scheduled' && exam.lateEntryRestriction === true && startMs > 0) {
        scheduleBoundary(startMs + 5 * 60 * 1000);
      }
    }

    const timer = setInterval(() => setNowMs(Date.now()), near ? 1000 : 30000);
    return () => {
      clearInterval(timer);
      timeouts.forEach(clearTimeout);
    };
  }, [data, nowMs > 0 ? Math.floor(nowMs / 60000) : 0]);

  const handleStartExam = (examId: string, isSubjective: boolean) => {
    triggerNavStart();
    if (isSubjective) {
      router.push(`/student/take-subjective-exam?examId=${encodeURIComponent(examId)}`);
    } else {
      router.push(`/student/take-exam?examId=${encodeURIComponent(examId)}`);
    }
  };

  const renderExamRow = (exam: ExamItem, kind: 'live' | 'scheduled', isSubjective: boolean, isMock = false) => {
    const startMs = exam.startAt ? new Date(exam.startAt).getTime() : 0;
    // Auto-transition scheduled -> live the instant startAt passes (even with cached data)
    const effectiveKind: 'live' | 'scheduled' =
      kind === 'scheduled' && startMs > 0 && nowMs >= startMs ? 'live' : kind;
    const lateLimitMs =
      effectiveKind === 'live' &&
      exam.openMode === 'scheduled' &&
      startMs > 0 &&
      exam.lateEntryRestriction === true
        ? startMs + 5 * 60 * 1000
        : 0;
    const isLateLocked = lateLimitMs > 0 && nowMs > lateLimitMs;
    const secondsLeftToJoin = lateLimitMs > 0 ? Math.max(0, Math.floor((lateLimitMs - nowMs) / 1000)) : 0;
    const secondsUntilStart = effectiveKind === 'scheduled' && startMs > 0 ? Math.max(0, Math.floor((startMs - nowMs) / 1000)) : 0;
    const durationVal = isSubjective ? exam.totalTime : exam.duration;

    return (
      <div
        key={exam.id}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          padding: '14px 16px',
          background: 'var(--surface)',
          borderRadius: '20px',
          border: isLateLocked ? '1px solid rgba(196, 126, 110, 0.35)' : '1px solid var(--border)',
          opacity: effectiveKind === 'scheduled' ? 0.88 : 1,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '14.5px', fontWeight: 600, color: 'var(--text-white)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={exam.name}>
            {exam.name}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
            {exam.subject} · {exam.questionsCount} Qs · {durationVal} mins · {exam.totalMarks} Marks
            {isSubjective && exam.mode ? ` · ${exam.mode}` : ''}
          </div>
          {effectiveKind === 'live' && isLateLocked && (
            <div style={{ marginTop: '5px', color: 'var(--danger)', fontWeight: 600, fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <AlertTriangle size={12} /> Entry closed (5 min late-entry limit)
            </div>
          )}
          {effectiveKind === 'live' && !isLateLocked && lateLimitMs > 0 && (
            <div style={{ marginTop: '5px', color: 'var(--success)', fontWeight: 600, fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={12} /> LIVE · Entry closes in {Math.floor(secondsLeftToJoin / 60)}m {String(secondsLeftToJoin % 60).padStart(2, '0')}s
            </div>
          )}
          {effectiveKind === 'scheduled' && (
            <div style={{ marginTop: '5px', color: 'var(--warning)', fontWeight: 600, fontSize: '11.5px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={12} />
              Starts: {exam.startAt ? new Date(exam.startAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
              {secondsUntilStart > 0 && secondsUntilStart < 3600 ? ` (in ${Math.floor(secondsUntilStart / 60)}m ${String(secondsUntilStart % 60).padStart(2, '0')}s)` : ''}
            </div>
          )}
        </div>

        {effectiveKind === 'scheduled' ? (
          <button
            type="button"
            disabled
            style={{
              padding: '8px 14px',
              borderRadius: '999px',
              border: '1px solid var(--border)',
              background: 'var(--surface-2)',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'not-allowed',
              flexShrink: 0,
            }}
          >
            Locked
          </button>
        ) : isLateLocked ? (
          <button
            type="button"
            disabled
            style={{
              padding: '8px 14px',
              borderRadius: '999px',
              border: '1px solid rgba(196, 126, 110, 0.28)',
              background: 'var(--yc-terra-bg)',
              color: 'var(--danger)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'not-allowed',
              flexShrink: 0,
            }}
          >
            Closed
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleStartExam(exam.id, isSubjective && !isMock)}
            style={{
              padding: '8px 18px',
              borderRadius: '999px',
              border: 'none',
              background: '#c6cedb',
              color: '#14171e',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            Start
          </button>
        )}
      </div>
    );
  };

  const objCount = exams.pendingObjectiveExams.length + exams.scheduledObjectiveExams.length;
  const subCount = exams.pendingSubjectiveExams.length + exams.scheduledSubjectiveExams.length;
  const mockCount = (exams.pendingEntranceExams?.length || 0) + (exams.scheduledEntranceExams?.length || 0);

  return (
    <div style={{ maxWidth: '1000px', width: '100%', margin: '0 auto', padding: '10px 12px 30px' }}>
      <div className="yc-page-banner yc-page-banner--navy">
        <h1>Exams</h1>
      </div>

      {/* Peer Review Banner (if pending) */}
      {!isLimited && peerReviews.count > 0 && (
        <div
          onClick={() => {
            if (peerReviews.firstExamId) {
              triggerNavStart();
              router.push(`/student/take-subjective-exam?examId=${encodeURIComponent(peerReviews.firstExamId)}&mode=peer-review`);
            }
          }}
          style={{
            marginBottom: '12px',
            padding: '12px 16px',
            borderRadius: '20px',
            background: 'var(--yc-sage-bg)',
            border: '1px solid rgba(95, 160, 123, 0.22)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            gap: '10px',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: '#cddbd2' }}>
            <RotateCcw size={15} color="#5fa07b" /> Peer Review Pending ({peerReviews.count})
          </span>
          <span style={{ fontSize: '12px', color: '#8fa698', fontWeight: 600 }}>Open →</span>
        </div>
      )}

      {/* Segmented Pill Tabs: Obj / Sub / Mock */}
      {!isLimited && (user as any)?.autonomous !== true && (
        <div style={{
          display: 'flex',
          gap: '6px',
          padding: '4px',
          borderRadius: '999px',
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          marginBottom: '12px',
        }}>
          {([
            ['objective', 'Objective', objCount],
            ['subjective', 'Subjective', subCount],
            ['mock', 'Mock', mockCount],
          ] as const).map(([key, label, count]) => {
            const on = examTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setExamTab(key)}
                style={{
                  flex: 1,
                  padding: '9px 10px',
                  borderRadius: '999px',
                  border: on ? '1px solid rgba(255,255,255,0.09)' : '1px solid transparent',
                  background: on ? 'var(--yc-nav-active-bg)' : 'transparent',
                  color: on ? 'var(--text-white)' : 'var(--text-muted)',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <span>{label}</span>
                <span style={{
                  fontSize: '11px',
                  padding: '1px 6px',
                  borderRadius: '999px',
                  background: on ? 'rgba(255,255,255,0.12)' : 'var(--surface-2)',
                  color: on ? 'var(--text-white)' : 'var(--text-muted)',
                }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Exam Lists */}
      {isLoading && !data ? (
        <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
          Loading scheduled exams...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {examTab === 'objective' && (
            objCount === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
                No pending or upcoming objective exams.
              </div>
            ) : (
              <>
                {exams.pendingObjectiveExams.map((e) => renderExamRow(e, 'live', false))}
                {exams.scheduledObjectiveExams.map((e) => renderExamRow(e, 'scheduled', false))}
              </>
            )
          )}

          {examTab === 'subjective' && (
            subCount === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
                No pending or upcoming subjective exams.
              </div>
            ) : (
              <>
                {exams.pendingSubjectiveExams.map((e) => renderExamRow(e, 'live', true))}
                {exams.scheduledSubjectiveExams.map((e) => renderExamRow(e, 'scheduled', true))}
              </>
            )
          )}

          {examTab === 'mock' && (
            mockCount === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
                No pending or upcoming mock exams.
              </div>
            ) : (
              <>
                {(exams.pendingEntranceExams || []).map((e) => renderExamRow(e, 'live', false, true))}
                {(exams.scheduledEntranceExams || []).map((e) => renderExamRow(e, 'scheduled', false, true))}
              </>
            )
          )}
        </div>
      )}
    </div>
  );
}
