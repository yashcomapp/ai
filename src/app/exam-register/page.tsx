'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { createTokenFetcher } from '@/lib/swrFetcher';
import { useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import dynamic from 'next/dynamic';
import { Check, AlertCircle, MessageSquare } from 'lucide-react';
import { useScorecard } from '@/hooks/useScorecard';
import { getStudentMode } from '@/types/user.types';
import { PageHeaderBar } from '@/components/common/PageShell';

const ScorecardModal = dynamic(() => import('@/components/ScorecardModal'), { ssr: false });

interface ExamRecord {
  examId: string;
  name: string;
  date: string;
  maxMarks: number;
  score: number;
  percentage: number;
  status: 'present' | 'absent';
  chapterName?: string;
  topicName?: string;
  absenceReason?: string;
}

interface RegisterData {
  studentName: string;
  studentCode: string;
  batchName: string;
  exams: ExamRecord[];
  summary: {
    total: number;
    present: number;
    absent: number;
    averagePercentage: number;
  };
}

function ExamRegisterContent() {
  const { user, firebaseUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const studentCodeParam = searchParams.get('studentCode');
  const { scorecard, loading: scorecardLoading, loadScorecard, setScorecard } = useScorecard();
  const [filter, setFilter] = useState<'all' | 'present' | 'absent'>('all');

  const fetcher = createTokenFetcher(firebaseUser);
  const targetCode = studentCodeParam || (user?.role === 'student' ? user?.studentCode : '');

  const { data, error, isLoading, mutate } = useSWR<RegisterData>(
    user && targetCode ? `/api/student/exam-register?studentCode=${encodeURIComponent(targetCode)}` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );

  const handleUpdateAbsenceReason = async (record: ExamRecord) => {
    const current = record.absenceReason || '';
    const newReason = prompt(`Enter absence reason for "${record.name || record.chapterName}":`, current);
    if (newReason === null) return;
    try {
      const token = await firebaseUser?.getIdToken();
      const res = await fetch('/api/student/exam-register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentCode: targetCode,
          examId: record.examId,
          reason: newReason.trim(),
        }),
      });
      if (res.ok) {
        mutate();
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.message || 'Failed to update absence reason');
      }
    } catch (e: any) {
      alert(e.message || 'Error updating absence reason');
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/register');
    }
  }, [user, authLoading, router]);

  if (authLoading || !user) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: 'var(--bg)', color: 'var(--text-muted)' }}>
        <span>Verifying credentials...</span>
      </div>
    );
  }

  if (user?.role === 'student' && getStudentMode(user) === 'limited') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', padding: '24px', textAlign: 'center', background: 'var(--bg)' }}>
        <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--text-white)', marginBottom: '8px' }}>Access Restricted</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
          Exam register is restricted for Limited Mode student accounts.
        </p>
      </div>
    );
  }

  const backHref = user.role === 'parent' ? '/parent/review' : user.role === 'admin' ? '/admin' : '/student/exams';
  const roleForHeader = user.role === 'parent' ? 'parent' : user.role === 'admin' ? 'admin' : 'student';

  const sortedExams = [...(data?.exams || [])].sort((a, b) => {
    const dateA = a.date ? new Date(a.date).getTime() : 0;
    const dateB = b.date ? new Date(b.date).getTime() : 0;
    return dateB - dateA;
  });

  const filteredExams = sortedExams.filter((r) => (filter === 'all' ? true : r.status === filter));

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <PageHeaderBar role={roleForHeader} backHref={backHref} maxWidth="960px" />

      <main style={{ maxWidth: '960px', width: '100%', margin: '0 auto', padding: '8px 12px 40px', flex: 1, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Title Banner */}
        <div className="yc-page-banner yc-page-banner--navy">
          <h1>Exam Register</h1>
          {data?.batchName && (
            <span style={{
              fontSize: '11.5px',
              fontWeight: 600,
              padding: '5px 12px',
              borderRadius: '999px',
              background: 'rgba(17, 19, 24, 0.55)',
              border: '1px solid rgba(255, 255, 255, 0.10)',
              color: '#d2dce8',
              whiteSpace: 'nowrap',
            }}>
              {data.batchName}
            </span>
          )}
        </div>

        {isLoading && (
          <div style={{ padding: '40px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
            Retrieving exam register...
          </div>
        )}

        {error && (
          <div className="alert-box alert-box-danger" style={{ borderRadius: '18px' }}>
            Error loading exam register records. Please try again.
          </div>
        )}

        {!isLoading && !error && data && (
          <>
            {/* 2×2 Matte Obsidian Bento Summary Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
              <div style={{ background: 'var(--yc-sage-bg)', border: '1px solid rgba(95, 160, 123, 0.18)', borderRadius: '22px', padding: '14px 16px' }}>
                <div style={{ fontSize: '28px', fontWeight: 600, color: '#cddbd2', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
                  {data.summary.present}
                </div>
                <div style={{ fontSize: '12px', color: '#8fa698', marginTop: '3px', fontWeight: 500 }}>Present</div>
              </div>

              <div style={{ background: data.summary.absent > 0 ? 'var(--yc-terra-bg)' : 'var(--surface)', border: `1px solid ${data.summary.absent > 0 ? 'rgba(196, 126, 110, 0.22)' : 'var(--border)'}`, borderRadius: '22px', padding: '14px 16px' }}>
                <div style={{ fontSize: '28px', fontWeight: 600, color: data.summary.absent > 0 ? '#dfd0cb' : 'var(--text-white)', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
                  {data.summary.absent}
                </div>
                <div style={{ fontSize: '12px', color: data.summary.absent > 0 ? '#a8918a' : 'var(--text-muted)', marginTop: '3px', fontWeight: 500 }}>Absent</div>
              </div>

              <div style={{ background: 'var(--yc-hero-bg)', border: '1px solid rgba(125, 165, 196, 0.18)', borderRadius: '22px', padding: '14px 16px' }}>
                <div style={{ fontSize: '28px', fontWeight: 600, color: '#d2dce8', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
                  {data.summary.total}
                </div>
                <div style={{ fontSize: '12px', color: '#9bb0c9', marginTop: '3px', fontWeight: 500 }}>Total Exams</div>
              </div>

              <div style={{ background: 'var(--yc-plum-bg)', border: '1px solid rgba(154, 134, 186, 0.18)', borderRadius: '22px', padding: '14px 16px' }}>
                <div style={{ fontSize: '28px', fontWeight: 600, color: '#d2cde0', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
                  {data.summary.present > 0 ? `${data.summary.averagePercentage}%` : '—'}
                </div>
                <div style={{ fontSize: '12px', color: '#9f96b3', marginTop: '3px', fontWeight: 500 }}>Average</div>
              </div>
            </div>

            {/* Filter Pill Bar */}
            <div style={{
              display: 'flex',
              gap: '6px',
              padding: '4px',
              borderRadius: '999px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
            }}>
              {([
                ['all', 'All', data.summary.total],
                ['present', 'Present', data.summary.present],
                ['absent', 'Absent', data.summary.absent],
              ] as const).map(([key, label, count]) => {
                const on = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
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
                      gap: '5px',
                    }}
                  >
                    <span>{label}</span>
                    <span style={{
                      fontSize: '11px',
                      padding: '1px 6px',
                      borderRadius: '999px',
                      background: on ? 'rgba(255,255,255,0.12)' : 'var(--surface-2)',
                      color: 'inherit',
                    }}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Clean Mobile-First Exam List */}
            <div className="card" style={{ padding: '6px 14px', borderRadius: '24px' }}>
              {filteredExams.length === 0 ? (
                <div style={{ padding: '28px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                  No exams in this filter.
                </div>
              ) : (
                filteredExams.map((record, idx) => {
                  const isAbsent = record.status === 'absent';
                  const displayName = record.name && record.name !== '—'
                    ? record.name
                    : (record.chapterName && record.topicName
                        ? `${record.chapterName} — ${record.topicName}`
                        : record.chapterName || 'Exam');
                  const scoreColor = isAbsent
                    ? '#c47e6e'
                    : record.percentage >= 75
                      ? '#5fa07b'
                      : record.percentage >= 50
                        ? '#c29b57'
                        : '#c47e6e';

                  return (
                    <div
                      key={record.examId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '13px 2px',
                        borderBottom: idx < filteredExams.length - 1 ? '1px solid var(--border-light)' : 'none',
                      }}
                    >
                      <span style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        flexShrink: 0,
                        display: 'grid',
                        placeItems: 'center',
                        background: isAbsent ? 'var(--yc-terra-bg)' : 'var(--yc-sage-bg)',
                        color: isAbsent ? '#c47e6e' : '#5fa07b',
                      }}>
                        {isAbsent ? <AlertCircle size={16} /> : <Check size={16} />}
                      </span>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          onClick={() => {
                            if (isAbsent) {
                              alert(`No Scorecard: The student was absent for "${displayName}".`);
                              return;
                            }
                            if (record.examId) {
                              loadScorecard(record.examId, targetCode);
                            }
                          }}
                          style={{
                            fontSize: '14px',
                            fontWeight: 600,
                            color: isAbsent ? 'var(--text-white)' : '#96b8d2',
                            cursor: !isAbsent && record.examId ? 'pointer' : 'default',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={displayName}
                        >
                          {displayName}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '3px' }}>
                          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {record.date || '—'}
                          </span>
                          {isAbsent && (
                            <button
                              type="button"
                              onClick={() => handleUpdateAbsenceReason(record)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '11px',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                background: 'var(--surface-2)',
                                border: `1px solid ${record.absenceReason ? 'var(--border)' : 'rgba(196,126,110,0.32)'}`,
                                color: record.absenceReason ? 'var(--text-2)' : '#c47e6e',
                                cursor: 'pointer',
                              }}
                            >
                              <MessageSquare size={10} />
                              {record.absenceReason || 'Add reason'}
                            </button>
                          )}
                        </div>
                      </div>

                      <span style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        padding: '5px 11px',
                        borderRadius: '999px',
                        background: 'var(--surface-2)',
                        color: scoreColor,
                        border: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}>
                        {isAbsent ? 'Absent' : `${record.percentage}%`}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {scorecard && (
          <ScorecardModal
            scorecard={scorecard}
            loading={scorecardLoading}
            onClose={() => setScorecard(null)}
          />
        )}
      </main>
    </div>
  );
}

export default function ExamRegisterPage() {
  return (
    <Suspense fallback={<div style={{ padding: '40px 12px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg)', minHeight: '100vh' }}>Loading exam register...</div>}>
      <ExamRegisterContent />
    </Suspense>
  );
}
