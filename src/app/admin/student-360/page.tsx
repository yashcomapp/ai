'use client';

import React, { useEffect, useMemo, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import { useAuth } from '@/context/AuthContext';
import { createTokenFetcher } from '@/lib/swrFetcher';
import { PageHeaderBar } from '@/components/common/PageShell';
import ExamRegisterView, { ExamRegisterData } from '@/components/ExamRegisterView';
import { LearningTabControls } from '@/components/learning';

interface Student360Payload {
  generatedAtIST: string;
  student: {
    name: string;
    className: string;
    batchName: string;
    status: string;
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
    subject?: string;
    note?: string;
    message?: string;
    teacherName?: string;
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
    teacherReply: string;
  }>;
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function Student360Content() {
  const { user, firebaseUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const studentCode = searchParams.get('studentCode') || '';
  const [activeTab, setActiveTab] = useState<'exams' | 'mastery' | 'feedback' | 'attendance'>('exams');
  const [topicFilter, setTopicFilter] = useState<'all' | 'needsAttention' | 'continuePractice' | 'practiceReady' | 'mastered'>('needsAttention');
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

  const handleExportWhatsAppCard = async () => {
    if (!s360) return;
    setExportingWa(true);
    try {
      const W = 1080;
      const subjRows = subjectSummary.slice(0, 6);
      const latestNote = feedbackNotes[0]?.note || feedbackNotes[0]?.message || checkIns[0]?.note || '';
      const H = 640 + subjRows.length * 52 + (latestNote ? 105 : 0);

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      // Matte Obsidian dark background
      ctx.fillStyle = '#0e1116';
      ctx.fillRect(0, 0, W, H);

      // Header Banner
      const grad = ctx.createLinearGradient(0, 0, W, 140);
      grad.addColorStop(0, '#1e2c44');
      grad.addColorStop(1, '#162030');
      drawRoundedRect(ctx, 36, 32, W - 72, 128, 22);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 165, 196, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#9bb0c9';
      ctx.font = '700 17px system-ui, -apple-system, sans-serif';
      ctx.fillText('YASHCOM LEARNING OS  •  STUDENT 360° REPORT', 68, 70);

      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 36px system-ui, -apple-system, sans-serif';
      const sqText = s360.sq ? `SQ: ${Math.round(s360.sq.total)}%` : '';
      const pqText = s360.pq ? `PQ: ${Math.round(s360.pq.total)}%` : '';
      const badgeSuffix = [sqText, pqText].filter(Boolean).join('  •  ');
      ctx.fillText(badgeSuffix ? `${s360.student.name}   (${badgeSuffix})` : s360.student.name, 68, 114);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(`${s360.student.batchName}  •  ${s360.generatedAtIST}`, 68, 142);

      // 4 KPI Cards (standardized % scale everywhere)
      const examAvg = examData?.summary?.present ? `${examData.summary.averagePercentage}%` : '—';
      const examSub = examData ? `${examData.summary.present}/${examData.summary.total} present • ${examData.summary.absent} absent` : '—';
      const readyMastered = s360.mastery.masteryReadyCount ?? s360.mastery.masteredCount;
      const readyPct = s360.mastery.masteryReadyPct ?? s360.mastery.averageMastery;
      const masteryVal = s360.mastery.totalTopics > 0 ? `${s360.mastery.averageMastery}%` : '—';
      const masterySub = `${readyMastered}/${s360.mastery.totalTopics} Ready/Mastered`;
      const effortVal = s360.practiceEffort ? `${s360.practiceEffort.effortsPercent}%` : '—';
      const effortSub = s360.practiceEffort
        ? `${s360.practiceEffort.label}${s360.practiceEffort.rushedCount > 0 ? ` • ${s360.practiceEffort.rushedCount} rushed` : ''}`
        : '—';
      const attVal = s360.attendance.summary.totalDays > 0 ? `${s360.attendance.summary.attendancePercentage}%` : '—';
      const attSub = `${s360.attendance.summary.presentDays}P • ${s360.attendance.summary.absentDays}A • ${s360.attendance.summary.leaveDays}L`;

      const kpis = [
        { label: 'EXAM AVG', value: examAvg, sub: examSub, bg: '#162536', border: 'rgba(125,165,196,0.3)', color: '#d2dce8' },
        { label: 'TOPIC MASTERY', value: masteryVal, sub: masterySub, bg: '#1f1c2e', border: 'rgba(154,134,186,0.3)', color: '#d2cde0' },
        { label: 'PRACTICE EFFORT', value: effortVal, sub: effortSub, bg: '#2b201c', border: 'rgba(196,126,110,0.3)', color: s360.practiceEffort?.color || '#dfd0cb' },
        { label: 'ATTENDANCE', value: attVal, sub: attSub, bg: '#14261e', border: 'rgba(95,160,123,0.3)', color: '#cddbd2' },
      ];

      const cardW = (W - 72 - 3 * 16) / 4;
      kpis.forEach((k, i) => {
        const cx = 36 + i * (cardW + 16);
        const cy = 186;
        drawRoundedRect(ctx, cx, cy, cardW, 134, 18);
        ctx.fillStyle = k.bg;
        ctx.fill();
        ctx.strokeStyle = k.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.label, cx + 18, cy + 32);

        ctx.fillStyle = k.color;
        ctx.font = '700 42px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.value, cx + 18, cy + 84);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.sub, cx + 18, cy + 114);
      });

      // Topic Mastery Strip
      let y = 352;
      drawRoundedRect(ctx, 36, y, W - 72, 92, 18);
      ctx.fillStyle = '#151921';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 14px system-ui, -apple-system, sans-serif';
      ctx.fillText('TOPIC MASTERY BREAKDOWN', 60, y + 30);

      const mItems = [
        { label: `🟢 Mastered: ${s360.mastery.masteredCount}`, color: '#5fa07b' },
        { label: `🔵 Ready: ${s360.mastery.readyCount ?? 0}`, color: '#4a8ec2' },
        { label: `🟡 Practicing: ${s360.mastery.practicingCount}`, color: '#c29b57' },
        { label: `🔴 Focus: ${s360.mastery.needsAttentionCount}`, color: '#c47e6e' },
      ];
      mItems.forEach((m, i) => {
        ctx.fillStyle = m.color;
        ctx.font = '700 20px system-ui, -apple-system, sans-serif';
        ctx.fillText(m.label, 60 + i * 245, y + 68);
      });
      y += 116;

      // Subject-wise Exams
      if (subjRows.length > 0) {
        drawRoundedRect(ctx, 36, y, W - 72, 62 + subjRows.length * 48, 18);
        ctx.fillStyle = '#151921';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 14px system-ui, -apple-system, sans-serif';
        ctx.fillText('SUBJECT-WISE EXAM PERFORMANCE', 60, y + 32);

        subjRows.forEach((s, i) => {
          const ry = y + 72 + i * 48;
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 19px system-ui, -apple-system, sans-serif';
          ctx.fillText(s.subject.slice(0, 38), 60, ry);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 16px system-ui, -apple-system, sans-serif';
          ctx.fillText(`${s.present}/${s.total} present${s.absent > 0 ? `  •  ${s.absent} absent` : ''}`, 560, ry);

          ctx.fillStyle = s.present === 0 ? '#64748b' : s.avgPct >= 75 ? '#5fa07b' : s.avgPct >= 50 ? '#c29b57' : '#c47e6e';
          ctx.font = '700 22px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(s.present > 0 ? `${s.avgPct}%` : '—', W - 64, ry);
          ctx.textAlign = 'left';
        });
        y += 84 + subjRows.length * 48;
      }

      // Latest Live Class Feedback snippet
      if (latestNote) {
        drawRoundedRect(ctx, 36, y, W - 72, 86, 18);
        ctx.fillStyle = '#151921';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        ctx.fillText('LATEST CLASS FEEDBACK', 60, y + 28);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '500 18px system-ui, -apple-system, sans-serif';
        const snippet = latestNote.length > 92 ? `${latestNote.slice(0, 92)}…` : latestNote;
        ctx.fillText(snippet, 60, y + 60);
      }

      // Footer
      ctx.fillStyle = '#64748b';
      ctx.font = '600 14px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Generated by YASHCOM Learning OS  •  Student 360° Parent Report', W / 2, H - 22);
      ctx.textAlign = 'left';

      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Blob export failed'))), 'image/png')
      );

      let copied = false;
      try {
        if (navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
          await navigator.clipboard.write([new (window as any).ClipboardItem({ 'image/png': blob })]);
          copied = true;
        }
      } catch {}

      const safeName = s360.student.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileName = `Student360_${safeName}_${s360.generatedAtIST}.png`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      showToast(copied ? 'WhatsApp card copied! Paste (Ctrl+V) in WhatsApp.' : `Downloaded ${fileName}`);
    } catch (e: any) {
      showToast(e?.message || 'Failed to export WhatsApp card', 'err');
    } finally {
      setExportingWa(false);
    }
  };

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

            {/* Tab 2: Topic Mastery (reuses exact Student/Parent LearningTabControls 2x2 cards) */}
            {activeTab === 'mastery' && (() => {
              const filteredTopics = s360.mastery.topics.filter((t) => {
                if (topicFilter === 'all') return true;
                if (topicFilter === 'continuePractice') return t.state === 'practicing';
                return t.state === topicFilter;
              });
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
                  <div className="card" style={{ padding: '12px', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {filteredTopics.length === 0 ? (
                      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                        No topics in this category.
                      </div>
                    ) : (
                      filteredTopics.map((t) => {
                        const dot = t.state === 'mastered' ? '🟢' : t.state === 'practiceReady' ? '🔵' : t.state === 'practicing' ? '🟡' : t.state === 'needsAttention' ? '🔴' : '⚪';
                        const pctColor = t.state === 'mastered' ? '#5fa07b' : t.state === 'practiceReady' ? '#4a8ec2' : t.state === 'practicing' ? '#c29b57' : t.state === 'needsAttention' ? '#c47e6e' : 'var(--text-muted)';
                        const metaParts = [
                          t.subjectName,
                          t.chapterName,
                          t.setsRequired ? `${t.practiceCount ?? 0}/${t.setsRequired} sets` : null,
                          `${t.attempts}/${t.requiredConfidence} Qs`,
                          t.examAccuracy !== null && t.examAccuracy !== undefined && (t.examTotal || 0) > 0
                            ? `Exam ${t.examAccuracy}%`
                            : null,
                        ].filter(Boolean);
                        return (
                          <div key={t.topicCode} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '11px 13px', borderRadius: '14px', background: 'var(--surface-2)', border: '1px solid var(--border-light)' }}>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--text-white)' }}>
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
                      })
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Tab 3: Live Class Feedback */}
            {activeTab === 'feedback' && (
              <div className="card" style={{ padding: '14px', borderRadius: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {feedbackNotes.length === 0 && checkIns.length === 0 ? (
                  <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                    No live class feedback or check-ins recorded yet.
                  </div>
                ) : (
                  <>
                    {feedbackNotes.map((n) => (
                      <div key={n.id} style={{ padding: '12px', borderRadius: '14px', background: 'var(--surface-2)', border: '1px solid var(--border-light)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          <span style={{ fontWeight: 600, color: '#9bb0c9' }}>{n.subject || n.category || 'Class Note'}</span>
                          <span>{n.dateKeyIST || ''}</span>
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--text-white)', marginTop: '5px', lineHeight: 1.45 }}>
                          {n.note || n.message || '—'}
                        </div>
                      </div>
                    ))}
                    {checkIns.map((c) => (
                      <div key={c.dateKeyIST} style={{ padding: '12px', borderRadius: '14px', background: 'var(--surface-2)', border: '1px solid var(--border-light)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          <span style={{ fontWeight: 600, color: '#8fa698' }}>Daily Check-in</span>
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
            )}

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
