'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import { useAuth } from '@/context/AuthContext';
import { createTokenFetcher } from '@/lib/swrFetcher';
import { PageHeaderBar } from '@/components/common/PageShell';
import ExamRegisterView, { ExamRegisterData } from '@/components/ExamRegisterView';
import { LearningTabControls, SubjectBentoCard } from '@/components/learning';
import { exportStudent360WhatsAppCard } from '@/lib/student360CardExport';

interface Student360Payload {
  generatedAtIST: string;
  student: {
    name: string;
    className: string;
    batchName: string;
    status: string;
    parentPhone?: string;
    studentPhone?: string;
  };
  sq?: {
    total: number;
    tierLabel?: string;
    tierColor?: string;
    detailLine?: string;
  } | null;
  pq?: {
    total: number;
    tierLabel?: string;
    tierColor?: string;
  } | null;
  practiceEffort?: {
    effortsPercent: number;
    rushedCount: number;
    avgAccuracy: number | null;
    tier: 'selfStarter' | 'needsPush' | 'careless';
    label: 'Self-Starter' | 'Needs Push' | 'Careless';
    studentLabel: string;
    color: string;
    parentHint: string;
    studentHint: string;
  };
  attendance: {
    summary: {
      totalDays: number;
      presentDays: number;
      absentDays: number;
      leaveDays: number;
      lateDays: number;
      halfDays: number;
      effectivePresentDays: number;
      attendancePercentage: number;
    };
    logs: Array<{
      date: string;
      batchName: string;
      status: string;
      remarks: string;
    }>;
  };
  mastery: {
    totalTopics: number;
    averageMastery: number;
    masteryReadyCount?: number;
    masteryReadyPct?: number;
    masteredCount: number;
    readyCount?: number;
    practicingCount: number;
    needsAttentionCount: number;
    topics: Array<{
      topicCode: string;
      topicName: string;
      chapterName: string;
      subjectName: string;
      mastery: number;
      attempts: number;
      requiredConfidence: number;
      practiceCount?: number;
      setsRequired?: number;
      examAccuracy?: number | null;
      examTotal?: number;
      state: string;
    }>;
  };
}

interface FeedbackHistoryPayload {
  notes?: Array<{
    id: string;
    dateKeyIST?: string;
    scope?: string;
    tag?: string;
    tagLabel?: string;
    sentiment?: 'positive' | 'negative' | 'neutral' | string;
    subject?: string;
    note?: string;
    message?: string;
    teacherName?: string;
    createdByName?: string;
    category?: string;
    chips?: string[];
    feedbackChips?: string[];
    createdAt?: string | null;
  }>;
  checkInsByDate?: Record<string, {
    dateKeyIST: string;
    feedbackChips: string[];
    absentReason: string | null;
    note: string;
    needsTeacherHelp: boolean;
    teacherAcknowledged?: boolean;
    teacherReply: string;
  }>;
}

function buildWhatsAppUrl(rawPhone: string | undefined, message: string): string | null {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits || digits.length < 10) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

function Student360Content() {
  const { user, firebaseUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const studentCode = searchParams.get('studentCode') || '';
  const [activeTab, setActiveTab] = useState<'exams' | 'mastery' | 'feedback' | 'attendance'>('exams');
  const [topicFilter, setTopicFilter] = useState<'all' | 'needsAttention' | 'continuePractice' | 'practiceReady' | 'mastered'>('needsAttention');
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'positive' | 'negative' | 'neutral' | 'checkins'>('all');
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(() => new Set());
  const [exportingWa, setExportingWa] = useState(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null);

  const showToast = (msg: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (!authLoading && (!user || user.role !== 'admin')) {
      router.replace('/admin');
    }
  }, [authLoading, user, router]);

  const fetcher = createTokenFetcher(firebaseUser);
  const canLoad = Boolean(user && user.role === 'admin' && studentCode);

  const { data: s360, isLoading: s360Loading } = useSWR<Student360Payload>(
    canLoad ? `/api/admin/student-360?studentCode=${encodeURIComponent(studentCode)}` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  const { data: examData } = useSWR<ExamRegisterData>(
    canLoad ? `/api/student/exam-register?studentCode=${encodeURIComponent(studentCode)}` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  const { data: feedbackData } = useSWR<FeedbackHistoryPayload>(
    canLoad ? `/api/admin/class-feedback?historyStudentCode=${encodeURIComponent(studentCode)}` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 }
  );

  const subjectSummary = useMemo(() => {
    const exams = examData?.exams || [];
    const map = new Map<string, { subject: string; total: number; present: number; absent: number; pctSum: number }>();
    for (const e of exams) {
      const key = String(e.subjectName || 'General').trim() || 'General';
      const entry = map.get(key) || { subject: key, total: 0, present: 0, absent: 0, pctSum: 0 };
      entry.total += 1;
      if (e.status === 'absent') entry.absent += 1;
      else {
        entry.present += 1;
        entry.pctSum += Number(e.percentage || 0);
      }
      map.set(key, entry);
    }
    return Array.from(map.values())
      .map((s) => ({
        subject: s.subject,
        total: s.total,
        present: s.present,
        absent: s.absent,
        avgPct: s.present > 0 ? Math.round(s.pctSum / s.present) : 0,
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [examData?.exams]);

  const feedbackNotes = feedbackData?.notes || [];
  const checkIns = Object.values(feedbackData?.checkInsByDate || {}).sort((a, b) =>
    (b.dateKeyIST || '').localeCompare(a.dateKeyIST || '')
  );
  const totalFeedbackCount = feedbackNotes.length + checkIns.length;

  const masterySubjects = useMemo(() => {
    const list = s360?.mastery?.topics || [];
    const map = new Map<string, { subject: string; total: number; mastered: number; ready: number; masterySum: number }>();
    for (const t of list) {
      const key = String(t.subjectName || 'General').trim() || 'General';
      const entry = map.get(key) || { subject: key, total: 0, mastered: 0, ready: 0, masterySum: 0 };
      entry.total += 1;
      entry.masterySum += Number(t.mastery || 0);
      if (t.state === 'mastered') entry.mastered += 1;
      else if (t.state === 'practiceReady') entry.ready += 1;
      map.set(key, entry);
    }
    return Array.from(map.values())
      .map((s) => ({
        subject: s.subject,
        total: s.total,
        mastered: s.mastered,
        ready: s.ready,
        masteryPct: s.total > 0 ? Math.round(s.masterySum / s.total) : 0,
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
  }, [s360?.mastery?.topics]);

  const handleExportWhatsAppCard = async () => {
    if (!s360) return;
    setExportingWa(true);
    try {
      const present = examData?.summary?.present ?? 0;
      const absent = examData?.summary?.absent ?? 0;
      const total = examData?.summary?.total ?? (present + absent);
      const absentPercentage = total > 0 ? Math.round((absent / total) * 100) : 0;
      const latestNote = feedbackNotes[0]?.note || feedbackNotes[0]?.message || checkIns[0]?.note || '';
      const parentMessage = buildShareText(true);
      const waTarget = buildWhatsAppUrl(s360.student.parentPhone, parentMessage);
      const { copied, shared, openedWa, fileName } = await exportStudent360WhatsAppCard({
        studentName: s360.student.name,
        batchName: s360.student.batchName,
        generatedAtIST: s360.generatedAtIST,
        sq: s360.sq || null,
        pq: s360.pq || null,
        practiceEffort: s360.practiceEffort || null,
        exams: {
          present,
          absent,
          total,
          averagePercentage: examData?.summary?.averagePercentage ?? 0,
          absentPercentage,
          subjects: subjectSummary,
        },
        mastery: {
          lqScore: s360.mastery.averageMastery,
          totalTopics: s360.mastery.totalTopics,
          masteredCount: s360.mastery.masteredCount,
          readyCount: s360.mastery.readyCount ?? 0,
          practicingCount: s360.mastery.practicingCount,
          needsAttentionCount: s360.mastery.needsAttentionCount,
          subjects: masterySubjects,
        },
        attendance: s360.attendance.summary,
        feedbackCount: totalFeedbackCount,
        latestFeedbackNote: latestNote,
        shareText: parentMessage,
        openParentWaUrl: waTarget,
      });
      if (shared) {
        showToast('Opened share sheet with PNG image attached!');
      } else if (openedWa) {
        showToast(copied ? 'WhatsApp opened & PNG copied — press Ctrl+V and Send!' : `WhatsApp opened! Attach ${fileName} and Send.`);
      } else {
        showToast(copied ? 'WhatsApp card copied! Paste (Ctrl+V) in WhatsApp.' : 'Downloaded ' + fileName);
      }
    } catch (e: any) {
      showToast(e?.message || 'Failed to export WhatsApp card', 'err');
    } finally {
      setExportingWa(false);
    }
  };

  const buildShareText = (isParent: boolean) => {
    if (!s360) return '';
    const present = examData?.summary?.present ?? 0;
    const absent = examData?.summary?.absent ?? 0;
    const total = examData?.summary?.total ?? (present + absent);
    const absPct = total > 0 ? Math.round((absent / total) * 100) : 0;
    const lines = [
      `📊 *Student 360° Report / समग्र प्रगती अहवाल*`,
      `*${s360.student.name}* (${s360.student.batchName})`,
      s360.sq ? `• *SQ:* ${Math.round(s360.sq.total)}%` : '',
      isParent && s360.pq ? `• *PQ:* ${Math.round(s360.pq.total)}%` : '',
      `• *Exams:* ${examData?.summary?.averagePercentage ?? 0}% (${present}P / ${absent}A · ${absPct}% absent)`,
      `• *Topic Mastery:* ${s360.mastery.averageMastery}% (${(s360.mastery.masteredCount + (s360.mastery.readyCount ?? 0))}/${s360.mastery.totalTopics} ready/mastered)`,
      s360.practiceEffort ? `• *Practice Effort:* ${s360.practiceEffort.effortsPercent}% (${isParent ? s360.practiceEffort.label : s360.practiceEffort.studentLabel})` : '',
      `• *Attendance:* ${s360.attendance.summary.attendancePercentage}%`,
      '',
      isParent
        ? 'प्रिय पालक, सविस्तर प्रगती कार्ड सोबत जोडले आहे. — *YASHCOM Foundation*'
        : 'Keep up the sincere practice! — *YASHCOM Foundation*',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const parentWaUrl = s360 ? buildWhatsAppUrl(s360.student.parentPhone, buildShareText(true)) : null;

  if (authLoading || !user) {
    return (
      <div style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg)', minHeight: '100vh' }}>
        Verifying admin access...
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <PageHeaderBar role="admin" backHref="/admin/students" maxWidth="1040px" />

      <main style={{ maxWidth: '1040px', width: '100%', margin: '0 auto', padding: '8px 12px 48px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Header Banner */}
        <div className="yc-page-banner yc-page-banner--navy" style={{ flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0 }}>{s360?.student?.name || 'Student 360° Report'}</h1>
              {s360?.sq && (
                <span
                  title={s360.sq.detailLine || `Student Quotient (${s360.sq.tierLabel || ''})`}
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 800,
                    padding: '4px 12px',
                    borderRadius: '999px',
                    background: 'rgba(17, 19, 24, 0.55)',
                    border: `1.5px solid ${s360.sq.tierColor || 'rgba(125,165,196,0.45)'}`,
                    color: s360.sq.tierColor || '#d2dce8',
                    whiteSpace: 'nowrap',
                  }}
                >
                  SQ: {Math.round(s360.sq.total)}%
                </span>
              )}
              {s360?.pq && (
                <span
                  title={`Parent Quotient (${s360.pq.tierLabel || ''})`}
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 800,
                    padding: '4px 12px',
                    borderRadius: '999px',
                    background: 'rgba(17, 19, 24, 0.55)',
                    border: `1.5px solid ${s360.pq.tierColor || 'rgba(154,134,186,0.45)'}`,
                    color: s360.pq.tierColor || '#d2cde0',
                    whiteSpace: 'nowrap',
                  }}
                >
                  PQ: {Math.round(s360.pq.total)}%
                </span>
              )}
            </div>
            {s360?.student?.batchName && (
              <span style={{ fontSize: '12px', color: '#9bb0c9', fontWeight: 500 }}>
                {s360.student.batchName}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={!s360 || exportingWa}
              onClick={handleExportWhatsAppCard}
              style={{
                padding: '8px 14px',
                borderRadius: '999px',
                background: 'rgba(95, 160, 123, 0.2)',
                border: '1px solid rgba(95, 160, 123, 0.45)',
                color: '#cddbd2',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: !s360 || exportingWa ? 'not-allowed' : 'pointer',
                whiteSpace: 'nowrap',
              }}
              title="Copy PNG summary card to clipboard & download for WhatsApp sharing"
            >
              {exportingWa ? 'Exporting...' : '📲 WhatsApp Card'}
            </button>
            {parentWaUrl && (
              <a
                href={parentWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open WhatsApp chat with Parent (${s360?.student.parentPhone})`}
                style={{
                  padding: '8px 13px',
                  borderRadius: '999px',
                  background: 'rgba(37, 211, 102, 0.16)',
                  border: '1px solid rgba(37, 211, 102, 0.45)',
                  color: '#bbf7d0',
                  fontSize: '12px',
                  fontWeight: 700,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                💬 Parent
              </a>
            )}
          </div>
        </div>

        {toast && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '14px',
              fontSize: '12.5px',
              fontWeight: 600,
              background: toast.kind === 'err' ? 'var(--yc-terra-bg)' : 'var(--yc-sage-bg)',
              border: `1px solid ${toast.kind === 'err' ? 'rgba(196,126,110,0.35)' : 'rgba(95,160,123,0.35)'}`,
              color: toast.kind === 'err' ? '#dfd0cb' : '#cddbd2',
            }}
          >
            {toast.msg}
          </div>
        )}

        {!studentCode && (
          <div className="card" style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
            Missing student selection. Open this page from Students, Reports, Exam Report, or Live Activity Monitor.
          </div>
        )}

        {studentCode && s360Loading && (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
            Loading Student 360° profile...
          </div>
        )}

        {studentCode && s360 && (
          <>
            {/* 5-Pillar Standardized % Summary Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <div style={{ background: 'var(--yc-hero-bg)', border: '1px solid rgba(125,165,196,0.18)', borderRadius: '20px', padding: '14px 16px' }}>
                <div style={{ fontSize: '26px', fontWeight: 600, color: '#d2dce8', lineHeight: 1.05 }}>
                  {examData?.summary?.present ? `${examData.summary.averagePercentage}%` : '—'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#9bb0c9', marginTop: '4px' }}>
                  Exams · {examData ? `${examData.summary.present}P / ${examData.summary.absent}A` : '—'}
                </div>
              </div>

              <div style={{ background: 'var(--yc-plum-bg)', border: '1px solid rgba(154,134,186,0.18)', borderRadius: '20px', padding: '14px 16px' }}>
                <div style={{ fontSize: '26px', fontWeight: 600, color: '#d2cde0', lineHeight: 1.05 }}>
                  {s360.mastery.totalTopics > 0 ? `${s360.mastery.averageMastery}%` : '—'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#9f96b3', marginTop: '4px' }}>
                  Topic Mastery · {s360.mastery.masteryReadyCount ?? s360.mastery.masteredCount}/{s360.mastery.totalTopics} ready
                </div>
              </div>

              <div
                title={s360.practiceEffort?.parentHint || ''}
                style={{ background: 'var(--surface)', border: `1px solid ${s360.practiceEffort ? `${s360.practiceEffort.color}44` : 'var(--border)'}`, borderRadius: '20px', padding: '14px 16px' }}
              >
                <div style={{ fontSize: '26px', fontWeight: 600, color: s360.practiceEffort?.color || 'var(--text-white)', lineHeight: 1.05 }}>
                  {s360.practiceEffort ? `${s360.practiceEffort.effortsPercent}%` : '—'}
                </div>
                <div style={{ fontSize: '11.5px', color: s360.practiceEffort?.color || 'var(--text-muted)', marginTop: '4px', fontWeight: 600 }}>
                  {s360.practiceEffort
                    ? `${s360.practiceEffort.label}${s360.practiceEffort.rushedCount > 0 ? ` · ${s360.practiceEffort.rushedCount} rushed` : ''}`
                    : 'Practice Effort'}
                </div>
              </div>

              <div style={{ background: 'var(--yc-sage-bg)', border: '1px solid rgba(95,160,123,0.18)', borderRadius: '20px', padding: '14px 16px' }}>
                <div style={{ fontSize: '26px', fontWeight: 600, color: '#cddbd2', lineHeight: 1.05 }}>
                  {s360.attendance.summary.totalDays > 0 ? `${s360.attendance.summary.attendancePercentage}%` : '—'}
                </div>
                <div style={{ fontSize: '11.5px', color: '#8fa698', marginTop: '4px' }}>
                  Attendance · {s360.attendance.summary.presentDays}P / {s360.attendance.summary.absentDays}A
                </div>
              </div>

              <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '20px', padding: '14px 16px' }}>
                <div style={{ fontSize: '26px', fontWeight: 600, color: 'var(--text-white)', lineHeight: 1.05 }}>
                  {totalFeedbackCount}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Feedback ({feedbackNotes.length} notes)
                </div>
              </div>
            </div>

            {/* 4 Segmented Pill Tabs */}
            <div style={{
              display: 'flex',
              gap: '6px',
              padding: '4px',
              borderRadius: '999px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              overflowX: 'auto',
            }}>
              {([
                ['exams', 'Exams'],
                ['mastery', 'Topic Mastery'],
                ['feedback', 'Class Feedback'],
                ['attendance', 'Attendance'],
              ] as const).map(([key, label]) => {
                const on = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      borderRadius: '999px',
                      border: on ? '1px solid rgba(255,255,255,0.09)' : '1px solid transparent',
                      background: on ? 'var(--yc-nav-active-bg)' : 'transparent',
                      color: on ? 'var(--text-white)' : 'var(--text-muted)',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Tab 1: Exams (reuses ExamRegisterView SSOT) */}
            {activeTab === 'exams' && (
              <ExamRegisterView studentCodeParam={studentCode} title="Exam Register" maxWidth="1040px" padding="0" />
            )}

            {/* Tab 2: Topic Mastery (reuses exact Student/Parent LearningTabControls + SubjectBentoCard 2x2 grid) */}
            {activeTab === 'mastery' && (() => {
              const filteredTopics = s360.mastery.topics.filter((t) => {
                if (topicFilter === 'all') return true;
                if (topicFilter === 'continuePractice') return t.state === 'practicing';
                return t.state === topicFilter;
              });

              // Group filtered topics by canonical subject for the exact 2x2 SubjectBentoCard grid
              const subjectMap = new Map<string, { name: string; topics: typeof filteredTopics; chapters: Set<string>; masterySum: number }>();
              for (const t of filteredTopics) {
                const subj = String(t.subjectName || 'General').trim() || 'General';
                const entry = subjectMap.get(subj) || { name: subj, topics: [], chapters: new Set<string>(), masterySum: 0 };
                entry.topics.push(t);
                if (t.chapterName) entry.chapters.add(t.chapterName);
                entry.masterySum += Number(t.mastery || 0);
                subjectMap.set(subj, entry);
              }
              const subjectCards = Array.from(subjectMap.values())
                .map((s) => ({
                  name: s.name,
                  topics: s.topics,
                  chaptersCount: s.chapters.size,
                  topicsCount: s.topics.length,
                  mastery: s.topics.length > 0 ? Math.round(s.masterySum / s.topics.length) : 0,
                }))
                .sort((a, b) => a.name.localeCompare(b.name));

              const toggleSubj = (subj: string) => {
                setExpandedSubjects((prev) => {
                  const next = new Set(prev);
                  if (next.has(subj)) next.delete(subj);
                  else next.add(subj);
                  return next;
                });
              };

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <LearningTabControls
                    activeTab={topicFilter}
                    onSelectTab={setTopicFilter}
                    counts={{
                      all: s360.mastery.totalTopics,
                      needsAttention: s360.mastery.needsAttentionCount,
                      continuePractice: s360.mastery.practicingCount,
                      practiceReady: s360.mastery.readyCount ?? 0,
                      mastered: s360.mastery.masteredCount,
                    }}
                  />
                  {subjectCards.length === 0 ? (
                    <div className="card" style={{ padding: '24px', borderRadius: '22px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                      No topics in this category.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
                      {subjectCards.map((subj, idx) => {
                        const isExpanded = expandedSubjects.has(subj.name);
                        return (
                          <SubjectBentoCard
                            key={subj.name}
                            name={subj.name}
                            mastery={subj.mastery}
                            chaptersCount={subj.chaptersCount}
                            topicsCount={subj.topicsCount}
                            index={idx}
                            expanded={isExpanded}
                            onToggle={() => toggleSubj(subj.name)}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '8px' }}>
                              {subj.topics.map((t) => {
                                const dot = t.state === 'mastered' ? '🟢' : t.state === 'practiceReady' ? '🔵' : t.state === 'practicing' ? '🟡' : t.state === 'needsAttention' ? '🔴' : '⚪';
                                const pctColor = t.state === 'mastered' ? '#5fa07b' : t.state === 'practiceReady' ? '#4a8ec2' : t.state === 'practicing' ? '#c29b57' : t.state === 'needsAttention' ? '#c47e6e' : 'var(--text-muted)';
                                const metaParts = [
                                  t.chapterName,
                                  t.setsRequired ? `${t.practiceCount ?? 0}/${t.setsRequired} sets` : null,
                                  `${t.attempts}/${t.requiredConfidence} Qs`,
                                  t.examAccuracy !== null && t.examAccuracy !== undefined && (t.examTotal || 0) > 0
                                    ? `Exam ${t.examAccuracy}%`
                                    : null,
                                ].filter(Boolean);
                                return (
                                  <div key={t.topicCode} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '14px', background: 'var(--surface-2)', border: '1px solid var(--border-light)' }}>
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-white)' }}>
                                        {dot} {t.topicName}
                                      </div>
                                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '3px' }}>
                                        {metaParts.join(' · ')}
                                      </div>
                                    </div>
                                    <span style={{ fontSize: '13.5px', fontWeight: 700, color: pctColor, flexShrink: 0 }}>
                                      {t.mastery}%
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </SubjectBentoCard>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Tab 3: Live Class Feedback (2x2 Bento Summary Cards + Filtered Timeline) */}
            {activeTab === 'feedback' && (() => {
              const positiveNotes = feedbackNotes.filter((n) => n.sentiment === 'positive');
              const negativeNotes = feedbackNotes.filter((n) => n.sentiment === 'negative');
              const neutralNotes = feedbackNotes.filter((n) => n.sentiment !== 'positive' && n.sentiment !== 'negative');
              const helpNeededCount = checkIns.filter((c) => c.needsTeacherHelp).length;
              const notesTotal = feedbackNotes.length;
              const notePct = (n: number) => (notesTotal > 0 ? Math.round((n / notesTotal) * 100) : 0);

              const fbCards: Array<{
                key: 'positive' | 'negative' | 'neutral' | 'checkins';
                label: string;
                count: number;
                badge: string;
                subtitle: string;
                bg: string;
                activeBg: string;
                border: string;
                dot: string;
                text: string;
                sub: string;
              }> = [
                {
                  key: 'positive',
                  label: 'Done / Positive',
                  count: positiveNotes.length,
                  badge: `${notePct(positiveNotes.length)}%`,
                  subtitle: 'Praise & completed',
                  bg: 'var(--yc-sage-bg)',
                  activeBg: 'rgba(95,160,123,0.18)',
                  border: 'rgba(95,160,123,0.28)',
                  dot: '#5fa07b',
                  text: '#cddbd2',
                  sub: '#8fa698',
                },
                {
                  key: 'negative',
                  label: 'Not Done / Remarks',
                  count: negativeNotes.length,
                  badge: `${notePct(negativeNotes.length)}%`,
                  subtitle: 'Needs follow-up',
                  bg: 'var(--yc-terra-bg)',
                  activeBg: 'rgba(196,126,110,0.20)',
                  border: 'rgba(196,126,110,0.32)',
                  dot: '#c47e6e',
                  text: '#dfd0cb',
                  sub: '#a8918a',
                },
                {
                  key: 'neutral',
                  label: 'Class Notes',
                  count: neutralNotes.length,
                  badge: `${notePct(neutralNotes.length)}%`,
                  subtitle: 'General observations',
                  bg: 'var(--yc-hero-bg)',
                  activeBg: 'rgba(74,142,194,0.18)',
                  border: 'rgba(125,165,196,0.28)',
                  dot: '#7da5c4',
                  text: '#d2dce8',
                  sub: '#9bb0c9',
                },
                {
                  key: 'checkins',
                  label: 'Parent Check-ins',
                  count: checkIns.length,
                  badge: helpNeededCount > 0 ? `${helpNeededCount} help` : `${checkIns.filter((c) => c.teacherAcknowledged).length} ack`,
                  subtitle: helpNeededCount > 0 ? `${helpNeededCount} need teacher help` : 'Daily parent updates',
                  bg: 'rgba(194,155,87,0.12)',
                  activeBg: 'rgba(194,155,87,0.20)',
                  border: 'rgba(194,155,87,0.32)',
                  dot: '#c29b57',
                  text: '#e6d8bd',
                  sub: '#b8a378',
                },
              ];

              const visibleNotes = feedbackFilter === 'all'
                ? feedbackNotes
                : feedbackFilter === 'positive'
                  ? positiveNotes
                  : feedbackFilter === 'negative'
                    ? negativeNotes
                    : feedbackFilter === 'neutral'
                      ? neutralNotes
                      : [];
              const visibleCheckIns = feedbackFilter === 'all' || feedbackFilter === 'checkins' ? checkIns : [];

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* 2x2 Bento Summary Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
                    {fbCards.map((c) => {
                      const on = feedbackFilter === c.key;
                      return (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => setFeedbackFilter(on ? 'all' : c.key)}
                          style={{
                            textAlign: 'left',
                            padding: '14px 15px',
                            borderRadius: '20px',
                            border: `1.5px solid ${on ? c.dot : c.border}`,
                            background: on ? c.activeBg : c.bg,
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 600, color: c.text }}>
                              <span style={{ width: '8px', height: '8px', borderRadius: '999px', background: c.dot }} />
                              {c.label}
                            </span>
                            <span style={{ fontSize: '16px', fontWeight: 800, color: c.dot }}>{c.badge}</span>
                          </div>
                          <div style={{ fontSize: '26px', fontWeight: 600, color: c.text, lineHeight: 1.08 }}>{c.count}</div>
                          <div style={{ fontSize: '11px', fontWeight: 500, color: c.sub }}>{c.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Filtered Feedback List */}
                  <div className="card" style={{ padding: '14px', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {feedbackFilter !== 'all' && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                          Filtered: {feedbackFilter}
                        </span>
                        <button type="button" onClick={() => setFeedbackFilter('all')} style={{ fontSize: '11.5px', fontWeight: 700, color: '#9bb0c9', background: 'transparent', border: 'none', cursor: 'pointer' }}>
                          Show all
                        </button>
                      </div>
                    )}
                    {visibleNotes.length === 0 && visibleCheckIns.length === 0 ? (
                      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                        No feedback entries in this category.
                      </div>
                    ) : (
                      <>
                        {visibleNotes.map((n) => {
                          const sColor = n.sentiment === 'positive' ? '#5fa07b' : n.sentiment === 'negative' ? '#c47e6e' : '#7da5c4';
                          const sLabel = n.sentiment === 'positive' ? '🟢 Done / Positive' : n.sentiment === 'negative' ? '🔴 Not Done / Remark' : '🔵 Class Note';
                          return (
                            <div key={n.id} style={{ padding: '12px', borderRadius: '14px', background: 'var(--surface-2)', border: `1px solid ${sColor}33`, borderLeft: `3.5px solid ${sColor}` }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                                <span style={{ fontWeight: 700, color: sColor }}>{n.tagLabel || n.subject || sLabel}</span>
                                <span>{n.dateKeyIST || ''}{n.createdByName ? ` · ${n.createdByName}` : ''}</span>
                              </div>
                              <div style={{ fontSize: '13px', color: 'var(--text-white)', marginTop: '5px', lineHeight: 1.45 }}>
                                {n.note || n.message || '—'}
                              </div>
                            </div>
                          );
                        })}
                        {visibleCheckIns.map((c) => (
                          <div key={c.dateKeyIST} style={{ padding: '12px', borderRadius: '14px', background: 'var(--surface-2)', border: '1px solid rgba(194,155,87,0.32)', borderLeft: '3.5px solid #c29b57' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                              <span style={{ fontWeight: 700, color: '#c29b57' }}>
                                🟡 Parent Check-in{c.needsTeacherHelp ? ' · Help Requested' : c.teacherAcknowledged ? ' · Acknowledged' : ''}
                              </span>
                              <span>{c.dateKeyIST}</span>
                            </div>
                            {c.feedbackChips?.length > 0 && (
                              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                                {c.feedbackChips.map((chip) => (
                                  <span key={chip} style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '999px', background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-2)' }}>
                                    {chip}
                                  </span>
                                ))}
                              </div>
                            )}
                            {c.note && <div style={{ fontSize: '13px', color: 'var(--text-white)', marginTop: '5px' }}>{c.note}</div>}
                            {c.teacherReply && <div style={{ fontSize: '12px', color: '#9bb0c9', marginTop: '5px' }}>Reply: {c.teacherReply}</div>}
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Tab 4: Attendance */}
            {activeTab === 'attendance' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px' }}>
                  {[
                    ['Total Days', s360.attendance.summary.totalDays, 'var(--text-white)'],
                    ['Present', s360.attendance.summary.presentDays, '#5fa07b'],
                    ['Absent', s360.attendance.summary.absentDays, '#c47e6e'],
                    ['Leaves', s360.attendance.summary.leaveDays, '#c29b57'],
                    ['Late', s360.attendance.summary.lateDays, '#9bb0c9'],
                  ].map(([label, val, color]) => (
                    <div key={String(label)} className="card" style={{ padding: '12px', borderRadius: '16px', textAlign: 'center' }}>
                      <div style={{ fontSize: '22px', fontWeight: 600, color: String(color) }}>{val}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{label}</div>
                    </div>
                  ))}
                </div>
                <div className="card" style={{ padding: '8px 14px', borderRadius: '22px' }}>
                  {s360.attendance.logs.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                      No attendance logs found.
                    </div>
                  ) : (
                    s360.attendance.logs.map((log, idx) => (
                      <div key={`${log.date}_${idx}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 2px', borderBottom: idx < s360.attendance.logs.length - 1 ? '1px solid var(--border-light)' : 'none' }}>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-white)' }}>{log.date}</div>
                          {log.remarks && <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{log.remarks}</div>}
                        </div>
                        <span style={{
                          fontSize: '11.5px',
                          fontWeight: 600,
                          textTransform: 'capitalize',
                          padding: '3px 10px',
                          borderRadius: '999px',
                          background: 'var(--surface-2)',
                          color: log.status === 'present' ? '#5fa07b' : log.status === 'absent' ? '#c47e6e' : '#c29b57',
                        }}>
                          {log.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function Student360Page() {
  return (
    <Suspense fallback={<div style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg)', minHeight: '100vh' }}>Loading Student 360° Report...</div>}>
      <Student360Content />
    </Suspense>
  );
}
