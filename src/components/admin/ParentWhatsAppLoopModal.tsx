'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { exportStudent360WhatsAppCard } from '@/lib/student360CardExport';

export interface LoopStudentItem {
  studentCode?: string;
  name: string;
}

interface PreparedStudent {
  studentName: string;
  batchName: string;
  parentPhone: string;
  waUrl: string | null;
  copied: boolean;
  fileName: string;
  sqPct: number | null;
  pqPct: number | null;
  examPct: number;
  absentPct: number;
}

function buildParentWaUrl(rawPhone: string, text: string): string | null {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits || digits.length < 10) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export default function ParentWhatsAppLoopModal({
  open,
  onClose,
  students,
}: {
  open: boolean;
  onClose: () => void;
  students: LoopStudentItem[];
}) {
  const { firebaseUser } = useAuth();
  const validStudents = students.filter((s) => Boolean(s.studentCode));

  const [index, setIndex] = useState(0);
  const [statuses, setStatuses] = useState<Record<string, 'sent' | 'skipped'>>({});
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState<PreparedStudent | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setIndex(0);
      setStatuses({});
      setPrepared(null);
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const current = validStudents[index] || null;
  const sentCount = Object.values(statuses).filter((v) => v === 'sent').length;
  const skippedCount = Object.values(statuses).filter((v) => v === 'skipped').length;
  const isDone = validStudents.length === 0 || index >= validStudents.length;

  const handlePrepareAndCopy = async () => {
    if (!current?.studentCode || !firebaseUser) return;
    setPreparing(true);
    setError('');
    setPrepared(null);
    try {
      const token = await firebaseUser.getIdToken();
      const headers = { Authorization: `Bearer ${token}` };
      const codeEnc = encodeURIComponent(current.studentCode);

      const [s360Res, examRes, fbRes] = await Promise.all([
        fetch(`/api/admin/student-360?studentCode=${codeEnc}`, { headers }),
        fetch(`/api/student/exam-register?studentCode=${codeEnc}`, { headers }),
        fetch(`/api/admin/class-feedback?historyStudentCode=${codeEnc}`, { headers }),
      ]);

      if (!s360Res.ok) {
        const err = await s360Res.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to load Student 360° data');
      }

      const s360 = await s360Res.json();
      const examData = examRes.ok ? await examRes.json() : null;
      const fbData = fbRes.ok ? await fbRes.json() : null;

      const examsArr = Array.isArray(examData?.exams) ? examData.exams : [];
      const subjExamMap = new Map<string, { subject: string; present: number; absent: number; total: number; pctSum: number }>();
      for (const e of examsArr) {
        const key = String(e.subjectName || 'General').trim() || 'General';
        const entry = subjExamMap.get(key) || { subject: key, present: 0, absent: 0, total: 0, pctSum: 0 };
        entry.total += 1;
        if (e.status === 'absent') entry.absent += 1;
        else {
          entry.present += 1;
          entry.pctSum += Number(e.percentage || 0);
        }
        subjExamMap.set(key, entry);
      }
      const examSubjects = Array.from(subjExamMap.values())
        .map((s) => ({
          subject: s.subject,
          present: s.present,
          absent: s.absent,
          total: s.total,
          avgPct: s.present > 0 ? Math.round(s.pctSum / s.present) : 0,
        }))
        .sort((a, b) => a.subject.localeCompare(b.subject));

      const topicsArr = Array.isArray(s360?.mastery?.topics) ? s360.mastery.topics : [];
      const subjMastMap = new Map<string, { subject: string; total: number; mastered: number; ready: number; masterySum: number }>();
      for (const t of topicsArr) {
        const key = String(t.subjectName || 'General').trim() || 'General';
        const entry = subjMastMap.get(key) || { subject: key, total: 0, mastered: 0, ready: 0, masterySum: 0 };
        entry.total += 1;
        entry.masterySum += Number(t.mastery || 0);
        if (t.state === 'mastered') entry.mastered += 1;
        else if (t.state === 'practiceReady') entry.ready += 1;
        subjMastMap.set(key, entry);
      }
      const masterySubjects = Array.from(subjMastMap.values())
        .map((s) => ({
          subject: s.subject,
          total: s.total,
          mastered: s.mastered,
          ready: s.ready,
          masteryPct: s.total > 0 ? Math.round(s.masterySum / s.total) : 0,
        }))
        .sort((a, b) => a.subject.localeCompare(b.subject));

      const present = examData?.summary?.present ?? 0;
      const absent = examData?.summary?.absent ?? 0;
      const total = examData?.summary?.total ?? (present + absent);
      const absentPercentage = total > 0 ? Math.round((absent / total) * 100) : 0;

      const notes = Array.isArray(fbData?.notes) ? fbData.notes : [];
      const checkIns = fbData?.checkInsByDate ? Object.values(fbData.checkInsByDate) as any[] : [];
      const latestNote = notes[0]?.note || notes[0]?.message || checkIns[0]?.note || '';

      const parentPhone = String(s360.student.parentPhone || '').trim();
      const message = [
        `📊 *Student 360° Report / समग्र प्रगती अहवाल*`,
        `*${s360.student.name}* (${s360.student.batchName})`,
        s360.sq ? `• *SQ:* ${Math.round(s360.sq.total)}%` : '',
        s360.pq ? `• *PQ:* ${Math.round(s360.pq.total)}%` : '',
        `• *Exams:* ${examData?.summary?.averagePercentage ?? 0}% (${present}P / ${absent}A · ${absentPercentage}% absent)`,
        `• *Topic Mastery:* ${s360.mastery.averageMastery}% (${(s360.mastery.masteredCount + (s360.mastery.readyCount ?? 0))}/${s360.mastery.totalTopics} ready/mastered)`,
        s360.practiceEffort ? `• *Practice Effort:* ${s360.practiceEffort.effortsPercent}% (${s360.practiceEffort.label})` : '',
        `• *Attendance:* ${s360.attendance.summary.attendancePercentage}%`,
        '',
        'प्रिय पालक, सविस्तर प्रगती कार्ड सोबत जोडले आहे. — *YASHCOM Foundation*',
      ].filter(Boolean).join('\n');
      const waUrl = buildParentWaUrl(parentPhone, message);

      const { copied, fileName } = await exportStudent360WhatsAppCard({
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
          subjects: examSubjects,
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
        feedbackCount: notes.length + checkIns.length,
        latestFeedbackNote: latestNote,
        shareText: message,
        openParentWaUrl: waUrl,
      });

      setPrepared({
        studentName: s360.student.name,
        batchName: s360.student.batchName,
        parentPhone,
        waUrl,
        copied,
        fileName,
        sqPct: s360.sq ? Math.round(s360.sq.total) : null,
        pqPct: s360.pq ? Math.round(s360.pq.total) : null,
        examPct: examData?.summary?.averagePercentage ?? 0,
        absentPct: absentPercentage,
      });
    } catch (e: any) {
      setError(e?.message || 'Failed to prepare card');
    } finally {
      setPreparing(false);
    }
  };

  const advance = (status: 'sent' | 'skipped') => {
    if (current?.studentCode) {
      setStatuses((prev) => ({ ...prev, [current.studentCode!]: status }));
    }
    setPrepared(null);
    setError('');
    setIndex((i) => i + 1);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', zIndex: 25000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div style={{ background: 'var(--surface-popover, #151921)', border: '1px solid var(--border-popover, rgba(255,255,255,0.12))', borderRadius: '20px', maxWidth: '520px', width: '100%', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px', color: 'var(--text-white)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>📲 Parent WhatsApp Loop</h3>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Parent numbers only · Sent: <strong style={{ color: '#5fa07b' }}>{sentCount}</strong> · Skipped: {skippedCount} · Total: {validStudents.length}
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text-white)', borderRadius: '8px', padding: '4px 10px', cursor: 'pointer' }}>✕</button>
        </div>

        {/* Progress Bar */}
        <div style={{ height: '6px', background: 'var(--surface-2)', borderRadius: '999px', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${validStudents.length > 0 ? Math.min(100, Math.round((index / validStudents.length) * 100)) : 100}%`, background: '#5fa07b', transition: 'width 0.2s ease' }} />
        </div>

        {isDone ? (
          <div style={{ textAlign: 'center', padding: '24px 12px' }}>
            <div style={{ fontSize: '36px' }}>✅</div>
            <div style={{ fontSize: '16px', fontWeight: 700, marginTop: '8px' }}>Loop Complete</div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
              Sent: {sentCount} · Skipped: {skippedCount}
            </div>
            <button type="button" onClick={onClose} style={{ marginTop: '16px', padding: '8px 18px', borderRadius: '999px', border: 'none', background: '#5fa07b', color: '#0e1116', fontWeight: 700, cursor: 'pointer' }}>
              Done
            </button>
          </div>
        ) : (
          <>
            <div style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: '14px', padding: '14px 16px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                Student {index + 1} of {validStudents.length}
              </div>
              <div style={{ fontSize: '19px', fontWeight: 700, marginTop: '4px' }}>
                {current?.name}
              </div>
              {prepared && (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  {prepared.batchName} · SQ: {prepared.sqPct ?? '—'}% · PQ: {prepared.pqPct ?? '—'}% · Exams: {prepared.examPct}% ({prepared.absentPct}% absent)
                </div>
              )}
            </div>

            {error && (
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--yc-terra-bg)', border: '1px solid rgba(196,126,110,0.4)', color: '#dfd0cb', fontSize: '12.5px' }}>
                ⚠️ {error}
              </div>
            )}

            <button
              type="button"
              onClick={handlePrepareAndCopy}
              disabled={preparing}
              style={{ width: '100%', padding: '11px 14px', borderRadius: '12px', border: '1px solid rgba(95,160,123,0.45)', background: 'rgba(95,160,123,0.2)', color: '#cddbd2', fontSize: '13.5px', fontWeight: 700, cursor: preparing ? 'not-allowed' : 'pointer' }}
            >
              {preparing ? 'Generating Card...' : prepared ? '↻ Re-Copy WhatsApp Card PNG' : '1. Prepare & Copy Parent Card PNG'}
            </button>

            {prepared && (
              prepared.waUrl ? (
                <a
                  href={prepared.waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'block', textAlign: 'center', padding: '11px 14px', borderRadius: '12px', background: 'rgba(37,211,102,0.2)', border: '1px solid rgba(37,211,102,0.5)', color: '#bbf7d0', fontSize: '13.5px', fontWeight: 700, textDecoration: 'none' }}
                >
                  2. Open Parent WhatsApp ({prepared.parentPhone}) → Ctrl+V & Send
                </a>
              ) : (
                <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(194,155,87,0.14)', border: '1px solid rgba(194,155,87,0.4)', color: '#e6d8bd', fontSize: '12.5px' }}>
                  No valid registered parent phone number found for this student.
                </div>
              )
            )}

            {prepared && (
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', textAlign: 'center' }}>
                {prepared.copied ? '✅ Card PNG copied to clipboard & downloaded.' : `✅ Card downloaded: ${prepared.fileName}`}
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => advance('skipped')}
                style={{ flex: 1, padding: '10px', borderRadius: '12px', border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-muted)', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
              >
                Skip →
              </button>
              <button
                type="button"
                onClick={() => advance('sent')}
                style={{ flex: 2, padding: '10px', borderRadius: '12px', border: 'none', background: '#5fa07b', color: '#0e1116', fontSize: '13.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                Mark Sent & Next →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
