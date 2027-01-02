'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getDateKeyIST, formatTimeIST } from '@/lib/dateUtils';
import { CLASS_FEEDBACK_PRESETS, FeedbackScope, FeedbackSentiment } from '@/lib/parentLoop';

interface BatchItem {
  id: string;
  name: string;
  className: string;
}

interface StudentItem {
  studentCode: string;
  name: string;
  className: string;
  studentMode?: 'regular' | 'autonomous' | 'limited';
  sq?: number | null;
  systemSQ100?: number | null;
  sqSystem30?: number | null;
  pq?: number | null;
  pqSystem30?: number | null;
  pqCheckedInDays?: number;
  pqExpectedDays?: number;
  teacherSQ?: number | null;
  teacherPQ?: number | null;
  teacherSQNote?: string;
  teacherPQNote?: string;
  batchIds: string[];
}

interface NoteItem {
  id: string;
  dateKeyIST: string;
  scope: FeedbackScope;
  batchId: string;
  batchName: string;
  targetStudentCodes: string[];
  tag: string;
  tagLabel: string;
  note: string;
  sentiment: FeedbackSentiment;
  createdByName: string;
  createdAt: string | null;
}

interface CheckInItem {
  id: string;
  dateKeyIST: string;
  feedbackChips: string[];
  absentReason: string | null;
  note: string;
  evidenceId: string;
  hasCameraPhoto: boolean;
  needsTeacherHelp: boolean;
  teacherAcknowledged: boolean;
  teacherReply: string;
  submittedAt: string | null;
}

export default function AdminClassFeedbackPage() {
  const { firebaseUser, user, loading: authLoading } = useAuth();
  const router = useRouter();

  const todayKey = useMemo(() => getDateKeyIST(new Date()), []);
  const [dateKey, setDateKey] = useState(() => getDateKeyIST(new Date()));
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [checkInsByStudent, setCheckInsByStudent] = useState<Record<string, CheckInItem>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);

  // Instant client-side roster hydration so batch pills & student list appear with zero lag
  useEffect(() => {
    try {
      const raw = localStorage.getItem('yc_admin_class_feedback_roster_v1');
      if (!raw) return;
      const cached = JSON.parse(raw);
      if (Array.isArray(cached?.batches) && cached.batches.length > 0) {
        setBatches(cached.batches);
        setSelectedBatchId((prev) => prev || cached.batches[0].id);
      }
      if (Array.isArray(cached?.students) && cached.students.length > 0) {
        setStudents(cached.students);
      }
    } catch {}
  }, []);

  const shiftDateKey = (base: string, deltaDays: number) => {
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };

  // Student past notes & check-in history modal
  const [historyModal, setHistoryModal] = useState<{
    open: boolean;
    loading: boolean;
    studentName: string;
    studentCode: string;
    className: string;
    notes: NoteItem[];
    checkInsByDate: Record<string, CheckInItem>;
    filter: 'all' | 'direct' | 'batch';
  }>({
    open: false,
    loading: false,
    studentName: '',
    studentCode: '',
    className: '',
    notes: [],
    checkInsByDate: {},
    filter: 'all',
  });

  const openHistoryModal = async (s: StudentItem) => {
    if (!firebaseUser) return;
    setHistoryModal({
      open: true,
      loading: true,
      studentName: s.name,
      studentCode: s.studentCode,
      className: s.className,
      notes: [],
      checkInsByDate: {},
      filter: 'all',
    });
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch(`/api/admin/class-feedback?historyStudentCode=${encodeURIComponent(s.studentCode)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load feedback history');
      const data = await res.json();
      setHistoryModal((prev) => ({
        ...prev,
        loading: false,
        notes: data.notes || [],
        checkInsByDate: data.checkInsByDate || {},
      }));
    } catch (e: any) {
      showToast(e?.message || 'Error loading student history', 'err');
      setHistoryModal((prev) => ({ ...prev, loading: false }));
    }
  };

  // Composer state
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [scope, setScope] = useState<FeedbackScope>('batch');
  const [selectedStudentCodes, setSelectedStudentCodes] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [noteText, setNoteText] = useState<string>('');
  const [sentiment, setSentiment] = useState<FeedbackSentiment>('neutral');

  const [exportingWa, setExportingWa] = useState(false);

  // On-demand evidence photo modal
  const [photoModal, setPhotoModal] = useState<{ open: boolean; loading: boolean; name: string; url: string | null }>({
    open: false,
    loading: false,
    name: '',
    url: null,
  });

  // Manual Teacher SQ & PQ rating modal (0-50 personal observation overrides)
  const [ratingTarget, setRatingTarget] = useState<StudentItem | null>(null);
  const [editTeacherSQ, setEditTeacherSQ] = useState<string>('');
  const [editTeacherPQ, setEditTeacherPQ] = useState<string>('');
  const [editSQNote, setEditSQNote] = useState<string>('');
  const [editPQNote, setEditPQNote] = useState<string>('');
  const [savingRating, setSavingRating] = useState(false);

  const openRatingModal = (s: StudentItem) => {
    setRatingTarget(s);
    setEditTeacherSQ(typeof s.teacherSQ === 'number' ? String(s.teacherSQ) : '');
    setEditTeacherPQ(typeof s.teacherPQ === 'number' ? String(s.teacherPQ) : '');
    setEditSQNote(s.teacherSQNote || '');
    setEditPQNote(s.teacherPQNote || '');
  };

  const handleSaveRatings = async () => {
    if (!firebaseUser || !ratingTarget) return;
    setSavingRating(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/class-feedback', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentCode: ratingTarget.studentCode,
          teacherSQ: editTeacherSQ === '' ? null : Number(editTeacherSQ),
          teacherPQ: editTeacherPQ === '' ? null : Number(editTeacherPQ),
          teacherSQNote: editSQNote.trim(),
          teacherPQNote: editPQNote.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to save ratings');
      setStudents((prev) =>
        prev.map((st) => {
          if (st.studentCode !== ratingTarget.studentCode) return st;
          const sys30 = st.systemSQ100 != null ? Math.round(st.systemSQ100 * 0.30) : null;
          const nextSQ = sys30 !== null && typeof json.teacherSQ === 'number'
            ? Math.max(0, Math.min(100, sys30 + json.teacherSQ))
            : st.sq;
          const nextPQ = typeof st.pqSystem30 === 'number' && typeof json.teacherPQ === 'number'
            ? Math.max(0, Math.min(100, st.pqSystem30 + json.teacherPQ))
            : st.pq;
          return {
            ...st,
            sq: nextSQ,
            pq: nextPQ,
            teacherSQ: json.teacherSQ,
            teacherPQ: json.teacherPQ,
            teacherSQNote: json.teacherSQNote,
            teacherPQNote: json.teacherPQNote,
          };
        })
      );
      showToast(`Saved teacher SQ/PQ observation for ${ratingTarget.name}`);
      setRatingTarget(null);
    } catch (e: any) {
      showToast(e?.message || 'Error saving ratings', 'err');
    } finally {
      setSavingRating(false);
    }
  };

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (!authLoading && (!firebaseUser || user?.role !== 'admin')) {
      router.replace('/login');
    }
  }, [authLoading, firebaseUser, user, router]);

  const fetchData = useCallback(async (targetDate: string) => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch(`/api/admin/class-feedback?date=${encodeURIComponent(targetDate)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load live class feedback data');
      const data = await res.json();
      setBatches(data.batches || []);
      setStudents(data.students || []);
      setNotes(data.notes || []);
      setCheckInsByStudent(data.checkInsByStudent || {});
      if (data.batches?.length > 0) {
        setSelectedBatchId((prev) => prev || data.batches[0].id);
      }
      try {
        localStorage.setItem(
          'yc_admin_class_feedback_roster_v1',
          JSON.stringify({ batches: data.batches || [], students: data.students || [], ts: Date.now() })
        );
      } catch {}
    } catch (e: any) {
      showToast(e?.message || 'Error loading data', 'err');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (firebaseUser && user?.role === 'admin') {
      fetchData(dateKey);
    }
  }, [firebaseUser, user, dateKey, fetchData]);

  const selectedBatch = useMemo(() => batches.find((b) => b.id === selectedBatchId) || null, [batches, selectedBatchId]);

  const batchStudents = useMemo(() => {
    if (!selectedBatchId) return students;
    return students.filter((s) => s.batchIds.includes(selectedBatchId));
  }, [students, selectedBatchId]);

  const activeRosterBatchId = selectedBatchId;
  const activeRosterBatchName = selectedBatch?.name || 'Selected Batch';
  const filteredRosterStudents = batchStudents;

  const rosterNotes = useMemo(() => {
    if (!selectedBatchId) return notes;
    const baseCodes = new Set(batchStudents.map((s) => s.studentCode));
    return notes.filter((n) => {
      if (n.batchId) return n.batchId === selectedBatchId;
      return n.scope !== 'batch' && n.targetStudentCodes.some((c) => baseCodes.has(c));
    });
  }, [notes, selectedBatchId, batchStudents]);

  const availablePresets = useMemo(
    () => CLASS_FEEDBACK_PRESETS.filter((p) => p.scopes.includes(scope)),
    [scope]
  );

  const toggleStudentSelection = (code: string) => {
    if (scope === 'student') {
      setSelectedStudentCodes([code]);
      return;
    }
    setSelectedStudentCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const applyPreset = (presetId: string) => {
    const p = CLASS_FEEDBACK_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setSelectedTag(p.id);
    setNoteText(p.defaultNote);
    setSentiment(p.sentiment);
  };

  const handlePostNote = async () => {
    if (!firebaseUser) return;
    if (scope === 'batch' && !selectedBatchId) {
      showToast('Please select a batch first.', 'err');
      return;
    }
    if ((scope === 'group' || scope === 'student') && selectedStudentCodes.length === 0) {
      showToast('Please select at least 1 student from the roster.', 'err');
      return;
    }
    if (!noteText.trim()) {
      showToast('Please pick a preset or enter a short note.', 'err');
      return;
    }

    setSaving(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/class-feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dateKeyIST: dateKey,
          scope,
          batchId: selectedBatchId,
          batchName: selectedBatch?.name || '',
          targetStudentCodes: scope === 'batch' ? [] : selectedStudentCodes,
          tag: selectedTag || 'custom',
          note: noteText.trim(),
          sentiment,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to post note');
      showToast(
        scope === 'batch'
          ? `Posted to ${selectedBatch?.name || 'batch'}!`
          : `Posted to ${selectedStudentCodes.length} student${selectedStudentCodes.length > 1 ? 's' : ''}!`
      );
      setNoteText('');
      setSelectedTag('');
      setSelectedStudentCodes([]);
      await fetchData(dateKey);
    } catch (e: any) {
      showToast(e?.message || 'Error posting note', 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleViewPhoto = async (name: string, evidenceId: string) => {
    if (!firebaseUser) return;
    setPhotoModal({ open: true, loading: true, name, url: null });
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch(`/api/admin/class-feedback?evidenceId=${encodeURIComponent(evidenceId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Photo not found');
      const data = await res.json();
      setPhotoModal({ open: true, loading: false, name, url: data.photoDataUrl || null });
    } catch {
      setPhotoModal({ open: true, loading: false, name, url: null });
    }
  };

  const confirmedCount = filteredRosterStudents.filter((s) => Boolean(checkInsByStudent[s.studentCode])).length;
  const pendingCount = Math.max(0, filteredRosterStudents.length - confirmedCount);

  const handleExportWhatsAppCard = async () => {
    if (typeof window === 'undefined') return;
    if (filteredRosterStudents.length === 0) {
      showToast('No students in current filter to export.', 'err');
      return;
    }
    setExportingWa(true);
    try {
      const confirmed = filteredRosterStudents.filter((s) => Boolean(checkInsByStudent[s.studentCode]));
      const pending = filteredRosterStudents.filter((s) => !checkInsByStudent[s.studentCode]);

      const W = 900;
      const pad = 32;
      const headerH = 128;
      const kpiH = 82;
      const rowH = 34;
      const secHeaderH = 38;
      const footerH = 44;

      const confirmedBlockH = confirmed.length > 0 ? secHeaderH + confirmed.length * rowH + 14 : 0;
      const pendingBlockH = pending.length > 0 ? secHeaderH + pending.length * rowH + 14 : 0;
      const H = headerH + kpiH + 20 + confirmedBlockH + pendingBlockH + footerH;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      // Light cyan-to-mint background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#ecfdf5');
      bgGrad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Soft header band (light teal/cyan)
      const grad = ctx.createLinearGradient(0, 0, W, headerH);
      grad.addColorStop(0, '#ccfbf1');
      grad.addColorStop(1, '#cffafe');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, headerH);
      ctx.strokeStyle = '#99f6e4';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, headerH);
      ctx.lineTo(W, headerH);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f766e';
      ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
      ctx.fillText('YASHCOM LEARNING OS • DAILY CLASS FEEDBACK REPORT', W / 2, 38);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(activeRosterBatchName, W / 2, 76);

      ctx.fillStyle = '#334155';
      ctx.font = '600 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(`Date: ${dateKey}   •   Total Students: ${filteredRosterStudents.length}`, W / 2, 106);
      ctx.textAlign = 'left';

      // KPI Strip
      let y = headerH + 14;
      const kpiW = (W - pad * 2 - 20) / 3;
      const kpis = [
        { label: 'Parents Confirmed', val: `${confirmedCount}/${filteredRosterStudents.length}`, color: '#047857' },
        { label: 'Pending Check-In', val: String(pendingCount), color: pendingCount > 0 ? '#b45309' : '#047857' },
        { label: 'Notes Posted', val: String(rosterNotes.length), color: '#0369a1' },
      ];
      kpis.forEach((k, idx) => {
        const x = pad + idx * (kpiW + 10);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x, y, kpiW, kpiH - 10, 12);
        ctx.fill();
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = k.color;
        ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(k.val, x + kpiW / 2, y + 36);
        ctx.fillStyle = '#475569';
        ctx.font = '600 13px system-ui, -apple-system, sans-serif';
        ctx.fillText(k.label, x + kpiW / 2, y + 58);
      });
      ctx.textAlign = 'left';
      y += kpiH + 8;

      const drawSection = (title: string, badgeColor: string, list: StudentItem[], isConfirmed: boolean) => {
        if (list.length === 0) return;
        ctx.fillStyle = badgeColor;
        ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
        ctx.fillText(`${title} (${list.length})`, pad, y + 24);
        y += secHeaderH;

        list.forEach((s, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(240,253,250,0.85)';
          ctx.fillRect(pad, y, W - pad * 2, rowH - 2);
          ctx.strokeStyle = 'rgba(153,246,228,0.6)';
          ctx.lineWidth = 0.75;
          ctx.strokeRect(pad, y, W - pad * 2, rowH - 2);

          ctx.fillStyle = '#64748b';
          ctx.font = '600 14px system-ui, -apple-system, sans-serif';
          ctx.fillText(`${idx + 1}.`, pad + 12, y + 22);

          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
          ctx.fillText(String(s.name || '').slice(0, 38), pad + 44, y + 22);

          const ciExpected = s.pqExpectedDays && s.pqExpectedDays > 0 ? s.pqExpectedDays : 0;
          const ciDays = s.pqCheckedInDays ?? 0;
          const ciPct = ciExpected > 0 ? Math.min(100, Math.round((ciDays / ciExpected) * 100)) : null;
          const ciTxt = ciPct !== null ? `CI ${ciPct}%` : 'CI —';
          const ciColor = ciPct === null ? '#64748b' : ciPct >= 75 ? '#047857' : ciPct >= 40 ? '#b45309' : '#be123c';
          const sqTxt = s.sq != null ? `SQ ${s.sq}` : 'SQ —';
          ctx.textAlign = 'right';
          ctx.fillStyle = '#0369a1';
          ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
          ctx.fillText(sqTxt, W - pad - 185, y + 22);
          ctx.fillStyle = ciColor;
          ctx.fillText(ciTxt, W - pad - 115, y + 22);
          ctx.textAlign = 'left';

          ctx.fillStyle = isConfirmed ? '#047857' : '#b45309';
          ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(isConfirmed ? '✓ Confirmed' : 'Pending', W - pad - 12, y + 22);
          ctx.textAlign = 'left';

          y += rowH;
        });
        y += 14;
      };

      drawSection('✓ Parents Confirmed', '#047857', confirmed, true);
      drawSection('⏳ Pending Follow-Up', '#b45309', pending, false);

      ctx.fillStyle = '#475569';
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Generated by YASHCOM Learning OS • For Parent WhatsApp Sharing', W / 2, H - 16);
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

      const cleanBatch = activeRosterBatchName.replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileName = `Class_Feedback_${cleanBatch}_${dateKey}.png`;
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

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)', padding: '14px 12px 60px' }}>
      <div style={{ maxWidth: '920px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Link href="/admin" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary)', textDecoration: 'none' }}>← Admin</Link>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>•</span>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#2aa66a' }}>Parent Window: 9:20–10:20 PM IST</span>
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 900, margin: '4px 0 0' }}>Live Class Feedback</h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setDateKey(shiftDateKey(dateKey, -1))}
              title="Previous day"
              style={{
                padding: '7px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
                fontWeight: 700,
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              ‹ Prev
            </button>
            <input
              type="date"
              value={dateKey}
              max={todayKey}
              onChange={(e) => { if (e.target.value) setDateKey(e.target.value); }}
              style={{
                padding: '7px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: 'var(--text)',
                colorScheme: 'dark',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            />
            <button
              type="button"
              disabled={dateKey >= todayKey}
              onClick={() => setDateKey(shiftDateKey(dateKey, 1))}
              title="Next day"
              style={{
                padding: '7px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                color: dateKey >= todayKey ? 'var(--text-muted)' : 'var(--text)',
                fontWeight: 700,
                fontSize: '12.5px',
                opacity: dateKey >= todayKey ? 0.45 : 1,
                cursor: dateKey >= todayKey ? 'not-allowed' : 'pointer',
              }}
            >
              Next ›
            </button>
            {dateKey !== todayKey && (
              <button
                type="button"
                onClick={() => setDateKey(todayKey)}
                style={{
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: '1px solid rgba(110, 152, 194, 0.45)',
                  background: 'rgba(75, 118, 160, 0.2)',
                  color: '#bdd0e3',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                Today
              </button>
            )}
          </div>
        </div>

        {dateKey !== todayKey && (
          <div style={{
            marginBottom: '12px',
            padding: '8px 12px',
            borderRadius: '10px',
            background: 'rgba(201, 141, 40, 0.14)',
            border: '1px solid rgba(201, 141, 40, 0.35)',
            color: '#d9a44a',
            fontSize: '12.5px',
            fontWeight: 700,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}>
            <span>📅 Viewing past records for <strong>{dateKey}</strong></span>
            <button
              type="button"
              onClick={() => setDateKey(todayKey)}
              style={{ background: 'none', border: 'none', color: '#bdd0e3', fontWeight: 700, fontSize: '12px', cursor: 'pointer', textDecoration: 'underline' }}
            >
              Back to Today
            </button>
          </div>
        )}

        {toast && (
          <div style={{
            marginBottom: '12px',
            padding: '10px 14px',
            borderRadius: '10px',
            background: toast.type === 'ok' ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
            border: `1px solid ${toast.type === 'ok' ? '#2aa66a' : '#e07070'}`,
            color: toast.type === 'ok' ? '#2aa66a' : '#e07070',
            fontWeight: 700,
            fontSize: '13px',
          }}>
            {toast.msg}
          </div>
        )}

        {/* Batch Pills + Summary (sorted numerically by class via SSOT) */}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
          {batches.map((b) => {
            const active = selectedBatchId === b.id;
            return (
              <button
                key={b.id}
                type="button"
                className="liquid-glass-pill"
                onClick={() => { setSelectedBatchId(b.id); setSelectedStudentCodes([]); }}
                style={{
                  padding: '7px 14px',
                  border: active ? '1px solid rgba(110, 152, 194, 0.42)' : '1px solid var(--glass-border)',
                  background: active ? 'rgba(75, 118, 160, 0.20)' : undefined,
                  color: active ? '#bdd0e3' : 'var(--text)',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {b.name}
              </button>
            );
          })}
        </div>

        {/* Fast Composer Card */}
        <div className="card card-blue" style={{
          borderRadius: '14px',
          padding: '14px',
          marginBottom: '14px',
        }}>
          {/* 3-Way Scope Switch */}
          <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexWrap: 'wrap' }}>
            {([
              { id: 'batch', label: 'Full Batch' },
              { id: 'group', label: `Selected Group (${selectedStudentCodes.length})` },
              { id: 'student', label: 'Personal (1 Student)' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => { setScope(opt.id); setSelectedStudentCodes([]); }}
                style={{
                  flex: 1,
                  minWidth: '120px',
                  padding: '7px 10px',
                  borderRadius: '999px',
                  border: scope === opt.id ? '1px solid rgba(110, 152, 194, 0.38)' : '1px solid rgba(255,255,255,0.08)',
                  background: scope === opt.id ? 'rgba(75, 118, 160, 0.14)' : 'transparent',
                  color: scope === opt.id ? '#a9c0d8' : 'var(--text-muted)',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* 1-Tap Preset Chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
            {availablePresets.map((p) => {
              const active = selectedTag === p.id;
              const color = p.sentiment === 'positive' ? '#2aa66a' : p.sentiment === 'attention' ? '#e07070' : '#c98d28';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '999px',
                    border: `1px solid ${active ? color : 'var(--border)'}`,
                    background: active ? `${color}22` : 'transparent',
                    color: active ? color : 'var(--text)',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {p.sentiment === 'positive' ? '🟢 ' : p.sentiment === 'attention' ? '🔴 ' : '🟡 '}{p.label}
                </button>
              );
            })}
          </div>

          {/* Note Input (Voice Keyboard Friendly) */}
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            rows={2}
            placeholder="Write or speak a short Hinglish note for parents (e.g. Aaj class mein formulas learn nahi kiye)..."
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--text)',
              fontSize: '13.5px',
              marginBottom: '10px',
              resize: 'vertical',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              {(['attention', 'neutral', 'positive'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSentiment(st)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '6px',
                    border: sentiment === st ? '1.5px solid var(--text)' : '1px solid var(--border)',
                    background: sentiment === st ? 'rgba(148,163,184,0.2)' : 'transparent',
                    color: st === 'positive' ? '#2aa66a' : st === 'attention' ? '#e07070' : '#c98d28',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    textTransform: 'capitalize',
                  }}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handlePostNote}
              style={{
                padding: '8px 18px',
                borderRadius: '999px',
                border: '1px solid rgba(110, 152, 194, 0.38)',
                background: '#27384d',
                color: '#cbd7e3',
                fontWeight: 700,
                fontSize: '12.5px',
                cursor: saving ? 'wait' : 'pointer',
              }}
            >
              {saving ? 'Posting...' : scope === 'batch' ? 'Post to Full Batch' : `Post to ${selectedStudentCodes.length} Selected`}
            </button>
          </div>
        </div>

        {/* Live Parent Check-In Stats Strip (synced with active roster filter) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '14px' }}>
          <div className="liquid-glass-card" style={{ borderRadius: '12px', padding: '10px', textAlign: 'center' }}>
            <div style={{ fontSize: '19px', fontWeight: 800, color: '#58a380' }}>{confirmedCount}/{filteredRosterStudents.length}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Parents Confirmed</div>
          </div>
          <div className="liquid-glass-card" style={{ borderRadius: '12px', padding: '10px', textAlign: 'center' }}>
            <div style={{ fontSize: '19px', fontWeight: 800, color: pendingCount > 0 ? '#c98d28' : '#58a380' }}>{pendingCount}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Pending</div>
          </div>
          <div className="liquid-glass-card" style={{ borderRadius: '12px', padding: '10px', textAlign: 'center' }}>
            <div style={{ fontSize: '19px', fontWeight: 800, color: '#789aba' }}>{rosterNotes.length}</div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Notes Posted</div>
          </div>
        </div>

        {/* Roster with Group/Personal Selection + Parent Confirmation Status */}
        <div className="card card-emerald" style={{ borderRadius: '14px', padding: '14px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
            <h2 style={{ fontSize: '14.5px', fontWeight: 900, margin: 0 }}>
              {scope === 'batch' ? `Batch Roster & Parent Follow-Up (${filteredRosterStudents.length})` : `Tap Students to Target (${selectedStudentCodes.length} selected)`}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                disabled={exportingWa || filteredRosterStudents.length === 0}
                onClick={handleExportWhatsAppCard}
                title="Copy PNG card to clipboard & download for WhatsApp sharing"
                style={{
                  padding: '5px 11px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 800,
                  border: '1px solid rgba(37, 211, 102, 0.42)',
                  background: 'rgba(37, 211, 102, 0.14)',
                  color: '#34d399',
                  cursor: exportingWa ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {exportingWa ? 'Exporting...' : '📲 WhatsApp Card'}
              </button>
              {scope === 'group' && filteredRosterStudents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedStudentCodes(selectedStudentCodes.length === filteredRosterStudents.length ? [] : filteredRosterStudents.map((s) => s.studentCode))}
                  style={{ fontSize: '11.5px', fontWeight: 700, color: '#4b9dc8', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  {selectedStudentCodes.length === filteredRosterStudents.length ? 'Clear All' : 'Select All'}
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>Loading roster...</div>
          ) : filteredRosterStudents.length === 0 ? (
            <div style={{ padding: '14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
              No active students in this batch.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {filteredRosterStudents.map((s) => {
                const isSelected = selectedStudentCodes.includes(s.studentCode);
                const ci = checkInsByStudent[s.studentCode];
                const sqColor = s.sq == null ? 'var(--text-muted)' : s.sq >= 85 ? '#2aa66a' : s.sq >= 70 ? '#5a87ba' : s.sq >= 50 ? '#c98d28' : '#cf6666';
                const pqColor = s.pq == null ? 'var(--text-muted)' : s.pq >= 85 ? '#2aa66a' : s.pq >= 70 ? '#5a87ba' : s.pq >= 50 ? '#c98d28' : '#cf6666';
                return (
                  <div
                    key={s.studentCode}
                    onClick={() => { if (scope !== 'batch') toggleStudentSelection(s.studentCode); }}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 6px',
                      borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                      background: isSelected ? 'rgba(75, 157, 200, 0.10)' : 'transparent',
                      borderRadius: isSelected ? '6px' : '0',
                      cursor: scope !== 'batch' ? 'pointer' : 'default',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0, flex: 1 }}>
                      {scope !== 'batch' && (
                        <input type="checkbox" checked={isSelected} readOnly style={{ width: '14px', height: '14px', flexShrink: 0 }} />
                      )}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); openRatingModal(s); }}
                        title={`Click to edit Teacher SQ/PQ (0–70). SQ: System ${s.sqSystem30 ?? '—'}/30 + Teacher ${s.teacherSQ ?? '—'}/70 | PQ: System ${s.pqSystem30 ?? '—'}/30 (${s.pqCheckedInDays ?? 0}/${s.pqExpectedDays ?? 1} check-in) + Teacher ${s.teacherPQ ?? '—'}/70`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0, fontSize: '10px', fontWeight: 800, background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
                      >
                        <span style={{ padding: '1px 5px', borderRadius: '999px', background: typeof s.teacherSQ === 'number' ? 'rgba(74,158,116,0.12)' : 'rgba(255,255,255,0.04)', border: `1px solid ${typeof s.teacherSQ === 'number' ? 'rgba(74,158,116,0.32)' : 'rgba(255,255,255,0.09)'}`, color: typeof s.teacherSQ === 'number' ? '#58a380' : sqColor }}>
                          SQ {s.sq ?? '—'}
                        </span>
                        <span style={{ padding: '1px 5px', borderRadius: '999px', background: typeof s.teacherPQ === 'number' ? 'rgba(93,150,181,0.12)' : 'rgba(255,255,255,0.04)', border: `1px solid ${typeof s.teacherPQ === 'number' ? 'rgba(93,150,181,0.32)' : 'rgba(255,255,255,0.09)'}`, color: typeof s.teacherPQ === 'number' ? '#789aba' : pqColor }}>
                          PQ {s.pq ?? '—'}
                        </span>
                        {(() => {
                          const exp = s.pqExpectedDays && s.pqExpectedDays > 0 ? s.pqExpectedDays : 0;
                          const pct = exp > 0 ? Math.min(100, Math.round(((s.pqCheckedInDays ?? 0) / exp) * 100)) : null;
                          const clr = pct === null ? 'var(--text-muted)' : pct >= 75 ? '#34d399' : pct >= 40 ? '#fbbf24' : '#fb7185';
                          const bg = pct === null ? 'rgba(255,255,255,0.04)' : pct >= 75 ? 'rgba(52,211,153,0.12)' : pct >= 40 ? 'rgba(251,191,36,0.12)' : 'rgba(251,113,133,0.12)';
                          const bd = pct === null ? 'rgba(255,255,255,0.09)' : pct >= 75 ? 'rgba(52,211,153,0.32)' : pct >= 40 ? 'rgba(251,191,36,0.32)' : 'rgba(251,113,133,0.32)';
                          return (
                            <span
                              title={`Parent Check-ins: ${s.pqCheckedInDays ?? 0}/${exp} days`}
                              style={{ padding: '1px 5px', borderRadius: '999px', background: bg, border: `1px solid ${bd}`, color: clr }}
                            >
                              {pct !== null ? `${pct}%` : '—%'}
                            </span>
                          );
                        })()}
                      </button>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {s.name}
                        </span>
                        {s.className && (
                          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', flexShrink: 0 }}>
                            • {s.className}
                          </span>
                        )}
                        {s.studentMode === 'autonomous' && (
                          <span
                            title="Autonomous Mode — Camera + PQ check-in enabled on Student Dashboard"
                            style={{
                              fontSize: '9.5px',
                              fontWeight: 900,
                              padding: '0 4px',
                              borderRadius: '4px',
                              background: 'rgba(201,141,40,0.16)',
                              color: '#c98d28',
                              border: '1px solid rgba(201,141,40,0.35)',
                              flexShrink: 0,
                            }}
                          >
                            A
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); openHistoryModal(s); }}
                        title="View past notes & parent check-in history"
                        style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '10.5px',
                          fontWeight: 700,
                          border: '1px solid var(--border)',
                          background: 'var(--bg)',
                          color: '#a9c0d8',
                          cursor: 'pointer',
                        }}
                      >
                        📜 History
                      </button>
                      {ci ? (
                        <>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 800,
                            background: 'rgba(16,185,129,0.16)',
                            color: '#2aa66a',
                          }}>
                            ✓ Confirmed
                          </span>
                          {ci.hasCameraPhoto && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleViewPhoto(s.name, ci.evidenceId); }}
                              style={{
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: 700,
                                border: '1px solid var(--border)',
                                background: 'var(--surface)',
                                color: 'var(--text)',
                                cursor: 'pointer',
                              }}
                            >
                              📷 Photo
                            </button>
                          )}
                        </>
                      ) : (
                        <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Pending</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Posted Notes Timeline (strictly filtered by active roster batch) */}
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '14px' }}>
          <h2 style={{ fontSize: '14.5px', fontWeight: 900, margin: '0 0 10px' }}>
            Notes Posted on {dateKey} {activeRosterBatchId ? `• ${activeRosterBatchName}` : '• All Batches'}
          </h2>
          {rosterNotes.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>No class notes posted for {activeRosterBatchId ? activeRosterBatchName : 'this date'} yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {rosterNotes.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    borderLeft: `4px solid ${n.sentiment === 'positive' ? '#2aa66a' : n.sentiment === 'attention' ? '#e07070' : '#c98d28'}`,
                    background: 'var(--bg)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px' }}>
                    <span>
                      {n.scope === 'batch' ? 'Full Batch' : n.scope === 'group' ? `Group (${n.targetStudentCodes.length})` : 'Personal'} • {n.tagLabel}
                    </span>
                    <span>{n.createdAt ? formatTimeIST(n.createdAt, { uppercase: true }) : ''}</span>
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>{n.note}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* On-Demand Check-In Photo Audit Modal */}
      {photoModal.open && (
        <div
          onClick={() => setPhotoModal({ open: false, loading: false, name: '', url: null })}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '14px',
              padding: '16px',
              maxWidth: '340px',
              width: '100%',
              textAlign: 'center',
            }}
          >
            <h3 style={{ fontSize: '15px', fontWeight: 900, margin: '0 0 10px' }}>{photoModal.name} — Check-In Photo</h3>
            {photoModal.loading ? (
              <div style={{ padding: '24px', color: 'var(--text-muted)', fontSize: '13px' }}>Loading snapshot...</div>
            ) : photoModal.url ? (
              <img src={photoModal.url} alt="Parent check-in snapshot" style={{ width: '100%', borderRadius: '10px', border: '1px solid var(--border)' }} />
            ) : (
              <div style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '13px' }}>Snapshot unavailable.</div>
            )}
            <button
              type="button"
              onClick={() => setPhotoModal({ open: false, loading: false, name: '', url: null })}
              style={{
                marginTop: '12px',
                padding: '8px 18px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--text)',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
      {/* Student Feedback & Check-In History Modal */}
      {historyModal.open && (
        <div
          onClick={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 9999,
            overflow: 'hidden',
            overscrollBehavior: 'contain',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '16px',
              maxWidth: '580px',
              width: '100%',
              maxHeight: '85dvh',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 900, margin: 0, color: 'var(--text)' }}>
                  📜 Feedback History — {historyModal.studentName}
                </h3>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {historyModal.className ? `Class ${historyModal.className} • ` : ''}Past notes posted & parent check-ins
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal((prev) => ({ ...prev, open: false }))}
                style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', fontSize: '18px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)', display: 'flex', gap: '6px', flexWrap: 'wrap', flexShrink: 0 }}>
              {([
                { id: 'all', label: `All (${historyModal.notes.length})` },
                { id: 'direct', label: `Personal & Group (${historyModal.notes.filter((n) => n.scope !== 'batch').length})` },
                { id: 'batch', label: `Full Batch (${historyModal.notes.filter((n) => n.scope === 'batch').length})` },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHistoryModal((prev) => ({ ...prev, filter: tab.id }))}
                  style={{
                    padding: '5px 11px',
                    borderRadius: '999px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: historyModal.filter === tab.id ? '1px solid rgba(110, 152, 194, 0.45)' : '1px solid var(--border)',
                    background: historyModal.filter === tab.id ? 'rgba(75, 118, 160, 0.2)' : 'transparent',
                    color: historyModal.filter === tab.id ? '#bdd0e3' : 'var(--text-muted)',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ padding: '14px 16px', overflowY: 'auto', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', overscrollBehavior: 'contain', flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {historyModal.loading ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                  Loading past feedback history...
                </div>
              ) : (() => {
                const filtered = historyModal.notes.filter((n) => {
                  if (historyModal.filter === 'direct') return n.scope !== 'batch';
                  if (historyModal.filter === 'batch') return n.scope === 'batch';
                  return true;
                });
                if (filtered.length === 0) {
                  return (
                    <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                      No past notes found for this filter.
                    </div>
                  );
                }
                return filtered.map((n) => {
                  const ci = historyModal.checkInsByDate[n.dateKeyIST];
                  const borderCol = n.sentiment === 'positive' ? '#2aa66a' : n.sentiment === 'attention' ? '#e07070' : '#c98d28';
                  return (
                    <div
                      key={n.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        borderLeft: `4px solid ${borderCol}`,
                        background: 'var(--bg)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '4px', gap: '8px', flexWrap: 'wrap' }}>
                        <span>
                          📅 {n.dateKeyIST} • {n.scope === 'batch' ? 'Full Batch' : n.scope === 'group' ? `Group (${n.targetStudentCodes.length})` : 'Personal'} • {n.tagLabel}
                        </span>
                        <span>{n.createdAt ? formatTimeIST(n.createdAt, { uppercase: true }) : ''}</span>
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>{n.note}</div>
                      <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', fontSize: '11px' }}>
                        <span style={{ color: 'var(--text-muted)' }}>By {n.createdByName || 'Teacher'}</span>
                        {ci ? (
                          <span style={{ color: '#2aa66a', fontWeight: 700 }}>
                            ✓ Parent Confirmed {ci.note ? `• "${ci.note}"` : ''}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>Parent not confirmed on this day</span>
                        )}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Manual Teacher SQ & PQ Observation Modal */}
      {ratingTarget && (
        <div
          onClick={() => setRatingTarget(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-card"
            style={{
              borderRadius: '16px',
              padding: '16px',
              maxWidth: '400px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: 900, margin: 0, color: 'var(--text)' }}>
                Teacher Observation — {ratingTarget.name}
              </h3>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Your manual rating (0–70) overrides automatic tags for the Teacher part (70% Teacher + 30% System).
              </div>
            </div>

            {/* Teacher SQ */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 800, gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ color: '#58a380' }}>Teacher SQ (0–70)</span>
                <span style={{ color: 'var(--text)', fontSize: '11.5px' }}>
                  {ratingTarget.systemSQ100 != null ? `System: ${Math.round(ratingTarget.systemSQ100 * 0.30)}/30 • ` : ''}
                  {editTeacherSQ === '' ? 'Teacher: Auto' : `Teacher: ${editTeacherSQ}/70`}
                  {ratingTarget.systemSQ100 != null && editTeacherSQ !== '' && Number.isFinite(Number(editTeacherSQ))
                    ? ` • Total: ${Math.min(100, Math.max(0, Math.round(ratingTarget.systemSQ100 * 0.30) + Math.round(Number(editTeacherSQ))))}/100`
                    : ''}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', minWidth: '10px' }}>0</span>
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={1}
                  value={editTeacherSQ === '' ? 35 : Math.max(0, Math.min(70, Number(editTeacherSQ) || 0))}
                  onChange={(e) => setEditTeacherSQ(e.target.value)}
                  style={{ flex: 1, accentColor: '#58a380', cursor: 'pointer', height: '6px' }}
                />
                <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', minWidth: '16px', textAlign: 'right' }}>70</span>
                <input
                  type="number"
                  min={0}
                  max={70}
                  value={editTeacherSQ}
                  onChange={(e) => setEditTeacherSQ(e.target.value)}
                  placeholder="Auto"
                  className="liquid-glass-pill"
                  style={{ width: '62px', padding: '4px 8px', fontSize: '11.5px', color: 'var(--text)', outline: 'none', textAlign: 'center' }}
                />
                {editTeacherSQ !== '' && (
                  <button
                    type="button"
                    onClick={() => setEditTeacherSQ('')}
                    className="liquid-glass-pill"
                    style={{ padding: '4px 8px', fontSize: '10px', color: 'var(--text-muted)', cursor: 'pointer' }}
                    title="Reset to Auto"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="text"
                value={editSQNote}
                onChange={(e) => setEditSQNote(e.target.value)}
                placeholder="Optional SQ observation note..."
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--text)',
                  fontSize: '11.5px',
                }}
              />
            </div>

            {/* Teacher PQ */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 800, gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ color: '#4b9dc8' }}>Teacher PQ (0–70)</span>
                <span style={{ color: 'var(--text)', fontSize: '11.5px' }}>
                  {ratingTarget.pqSystem30 != null ? `System: ${ratingTarget.pqSystem30}/30 • ` : ''}
                  {editTeacherPQ === '' ? 'Teacher: Auto' : `Teacher: ${editTeacherPQ}/70`}
                  {ratingTarget.pqSystem30 != null && editTeacherPQ !== '' && Number.isFinite(Number(editTeacherPQ))
                    ? ` • Total: ${Math.min(100, Math.max(0, ratingTarget.pqSystem30 + Math.round(Number(editTeacherPQ))))}/100`
                    : ''}
                </span>
              </div>
              {ratingTarget.pqExpectedDays ? (
                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '-4px' }}>
                  Parent check-ins: {ratingTarget.pqCheckedInDays ?? 0}/{ratingTarget.pqExpectedDays} days
                </div>
              ) : null}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', minWidth: '10px' }}>0</span>
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={1}
                  value={editTeacherPQ === '' ? 35 : Math.max(0, Math.min(70, Number(editTeacherPQ) || 0))}
                  onChange={(e) => setEditTeacherPQ(e.target.value)}
                  style={{ flex: 1, accentColor: '#4b9dc8', cursor: 'pointer', height: '6px' }}
                />
                <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', minWidth: '16px', textAlign: 'right' }}>70</span>
                <input
                  type="number"
                  min={0}
                  max={70}
                  value={editTeacherPQ}
                  onChange={(e) => setEditTeacherPQ(e.target.value)}
                  placeholder="Auto"
                  className="liquid-glass-pill"
                  style={{ width: '62px', padding: '4px 8px', fontSize: '11.5px', color: 'var(--text)', outline: 'none', textAlign: 'center' }}
                />
                {editTeacherPQ !== '' && (
                  <button
                    type="button"
                    onClick={() => setEditTeacherPQ('')}
                    className="liquid-glass-pill"
                    style={{ padding: '4px 8px', fontSize: '10px', color: 'var(--text-muted)', cursor: 'pointer' }}
                    title="Reset to Auto"
                  >
                    Auto
                  </button>
                )}
              </div>
              <input
                type="text"
                value={editPQNote}
                onChange={(e) => setEditPQNote(e.target.value)}
                placeholder="Optional PQ observation note..."
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  color: 'var(--text)',
                  fontSize: '11.5px',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="liquid-glass-pill"
                style={{ flex: 1, padding: '8px', fontSize: '12px', fontWeight: 700, color: 'var(--text)', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingRating}
                onClick={handleSaveRatings}
                style={{
                  flex: 2,
                  padding: '8px',
                  borderRadius: '999px',
                  border: 'none',
                  background: '#3b6699',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: savingRating ? 'wait' : 'pointer',
                }}
              >
                {savingRating ? 'Saving...' : 'Save Observation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
