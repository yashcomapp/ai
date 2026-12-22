'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  CheckInWindowState,
  DailyClassNoteItem,
  DualQuotientResult,
  PARENT_CHECKIN_FEEDBACK_OPTIONS,
  EXAM_ABSENT_REASONS,
  PARENT_CHECKIN_WINDOW,
} from '@/lib/parentLoop';
import { formatTimeIST } from '@/lib/dateUtils';

interface DailyLoopResponse {
  dateKeyIST: string;
  launchDateIST?: string;
  isLaunchPending?: boolean;
  windowState: CheckInWindowState;
  studentInfo: { studentCode: string; name: string; className: string };
  sq: DualQuotientResult;
  pq: DualQuotientResult & { checkedInDays: number; expectedDays: number; missedStreak: number };
  streak: number;
  todayNotes: DailyClassNoteItem[];
  todayPractice: {
    sessionsCount: number;
    totalQuestions: number;
    avgAccuracy: number;
    totalTimeSpent: number;
    hasRushedSession: boolean;
    topics: string[];
  };
  examAbsentAlert: { examId: string; title: string; studentName: string } | null;
  todayCheckIn: {
    id: string;
    dateKeyIST: string;
    feedbackChips: string[];
    absentReason: string | null;
    note: string;
    hasCameraPhoto: boolean;
    needsTeacherHelp: boolean;
    teacherAcknowledged: boolean;
    teacherReply: string;
    submittedAt: string | null;
  } | null;
  teacherAcknowledgedNote: { dateKeyIST: string; reply: string } | null;
  coachingPrompt: string;
}

function formatDurationShort(seconds: number): string {
  if (!seconds || seconds <= 0) return '0 min';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function QuotientHeroCard({
  title,
  subtitle,
  q,
}: {
  title: string;
  subtitle: string;
  q: DualQuotientResult & { detailLine?: string };
}) {
  const sysPct = q.teacherPending ? 100 : Math.min(100, Math.round((q.system50 / 50) * 100));
  const tchPct = q.teacherPending ? 0 : Math.min(100, Math.round(((q.teacher50 ?? 0) / 50) * 100));

  return (
    <div style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: '14px',
      padding: '12px 14px',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
        <div>
          <div style={{ fontSize: '12px', fontWeight: 900, color: 'var(--text)', letterSpacing: '0.2px' }}>{title}</div>
          <div style={{ fontSize: '10.5px', fontWeight: 600, color: 'var(--text-muted)' }}>{subtitle}</div>
        </div>
        <span style={{
          fontSize: '10px',
          fontWeight: 800,
          padding: '2px 7px',
          borderRadius: '999px',
          background: `${q.tierColor}1a`,
          color: q.tierColor,
          border: `1px solid ${q.tierColor}44`,
          whiteSpace: 'nowrap',
        }}>
          {q.tierLabel}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
        <span style={{ fontSize: '28px', fontWeight: 900, lineHeight: 1, color: q.tierColor }}>{q.total}</span>
        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>/ 100</span>
      </div>

      {/* Equal 50/50 Split Bar */}
      <div style={{ display: 'flex', gap: '3px', height: '6px', borderRadius: '999px', overflow: 'hidden', background: 'rgba(148,163,184,0.2)' }}>
        <div style={{ width: `${sysPct / (q.teacherPending ? 1 : 2)}%`, background: '#3b82f6', borderRadius: '999px' }} />
        {!q.teacherPending && (
          <div style={{ width: `${tchPct / 2}%`, background: '#10b981', borderRadius: '999px' }} />
        )}
      </div>

      <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', gap: '4px', flexWrap: 'wrap' }}>
        {q.teacherPending ? (
          <span>System-based • Teacher input pending</span>
        ) : (
          <>
            <span style={{ color: '#3b82f6' }}>System: {q.system50}/50</span>
            <span style={{ color: '#10b981' }}>Teacher: {q.teacher50}/50</span>
          </>
        )}
      </div>
      {q.detailLine && (
        <div style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)' }}>{q.detailLine}</div>
      )}
    </div>
  );
}

export function ParentDailyLoopCard({
  studentCode,
  firebaseUser,
  apiBase = '/api/parent/daily-loop',
  autonomousMode = false,
}: {
  studentCode: string;
  firebaseUser: any;
  apiBase?: string;
  autonomousMode?: boolean;
}) {
  const [loop, setLoop] = useState<DailyLoopResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandNotes, setExpandNotes] = useState(false);

  // Camera check-in modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [absentReason, setAbsentReason] = useState<string>('');
  const [optionalNote, setOptionalNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [camError, setCamError] = useState<string>('');
  const [submitError, setSubmitError] = useState<string>('');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [streamReady, setStreamReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const fetchLoop = useCallback(async () => {
    if (!firebaseUser || !studentCode) return;
    setLoading(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch(`${apiBase}?studentCode=${encodeURIComponent(studentCode)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setLoop(json);
      }
    } catch (e) {
      console.error('Failed to load daily loop:', e);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, studentCode, apiBase]);

  useEffect(() => {
    fetchLoop();
  }, [fetchLoop]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      streamRef.current = null;
    }
    setStreamReady(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCamError('');
    setCapturedPhoto(null);
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCamError('Camera access available nahi hai. Please browser permission check karein.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setStreamReady(true);
    } catch (e: any) {
      setCamError('Camera permission denied. Check-in confirm karne ke liye camera on karna zaroori hai.');
    }
  }, []);

  useEffect(() => {
    if (modalOpen) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [modalOpen, startCamera, stopCamera]);

  // Rule U: strictly compress snapshot to <= 12 KB JPEG (160x120 @ 0.45 quality)
  const captureSnapshot = () => {
    const video = videoRef.current;
    if (!video) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, 160, 120);
    let dataUrl = canvas.toDataURL('image/jpeg', 0.45);
    if (dataUrl.length > 16000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.25);
    }
    setCapturedPhoto(dataUrl);
    return dataUrl;
  };

  const toggleChip = (id: string) => {
    setSelectedChips((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const handleSubmitCheckIn = async () => {
    if (!firebaseUser || !loop) return;
    setSubmitError('');

    const photo = capturedPhoto || captureSnapshot();
    if (!photo) {
      setSubmitError('Please camera on karke photo capture karein.');
      return;
    }
    if (selectedChips.length === 0 && !absentReason) {
      setSubmitError('Please kam se kam 1 feedback option select karein.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch(apiBase, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          studentCode,
          photoDataUrl: photo,
          feedbackChips: selectedChips,
          absentReason: absentReason || undefined,
          note: optionalNote.trim(),
          acknowledgedNoteIds: loop.todayNotes.map((n) => n.id),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Check-in save nahi ho paaya.');
      setModalOpen(false);
      setSelectedChips([]);
      setAbsentReason('');
      setOptionalNote('');
      setCapturedPhoto(null);
      await fetchLoop();
    } catch (e: any) {
      setSubmitError(e?.message || 'Error submitting check-in.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '14px',
        padding: '16px',
        marginBottom: '12px',
        fontSize: '13px',
        color: 'var(--text-muted)',
        textAlign: 'center',
      }}>
        Loading today&apos;s update...
      </div>
    );
  }

  if (!loop) return null;

  const visibleNotes = expandNotes ? loop.todayNotes : loop.todayNotes.slice(0, 2);
  const windowOpen = loop.windowState.status === 'open';
  const alreadyCheckedIn = Boolean(loop.todayCheckIn);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
      {autonomousMode && (
        <div style={{
          padding: '7px 12px',
          borderRadius: '10px',
          background: 'rgba(245,158,11,0.12)',
          border: '1px solid rgba(245,158,11,0.35)',
          color: '#d97706',
          fontSize: '11.5px',
          fontWeight: 800,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
        }}>
          <span>👨‍👩‍👧 Parent Check-In Mode (Camera + PQ)</span>
          <span>{PARENT_CHECKIN_WINDOW.label}</span>
        </div>
      )}
      {/* 1. Hero Dual Quotient Cards (Equal 50/50 System + Teacher) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
        <QuotientHeroCard
          title="Student Quotient (SQ)"
          subtitle="50% System • 50% Teacher"
          q={loop.sq}
        />
        <QuotientHeroCard
          title="Parent Quotient (PQ)"
          subtitle="Home Support Rhythm"
          q={loop.pq}
        />
      </div>

      {/* Missed Streak Alert (for accountability) */}
      {loop.pq.missedStreak >= 3 && (
        <div style={{
          padding: '10px 13px',
          borderRadius: '12px',
          background: loop.pq.missedStreak >= 7 ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.12)',
          border: `1px solid ${loop.pq.missedStreak >= 7 ? '#ef4444' : '#f59e0b'}`,
          color: loop.pq.missedStreak >= 7 ? '#dc2626' : '#d97706',
          fontSize: '12.5px',
          fontWeight: 700,
        }}>
          ⚠️ Pichle <strong>{loop.pq.missedStreak} days</strong> se daily check-in pending hai. Regular check-in se bacche ka focus aur PQ dono better honge.
        </div>
      )}

      {/* Teacher Acknowledged Closed-Loop Banner */}
      {loop.teacherAcknowledgedNote && (
        <div style={{
          padding: '9px 12px',
          borderRadius: '10px',
          background: 'rgba(16,185,129,0.12)',
          border: '1px solid rgba(16,185,129,0.45)',
          color: '#059669',
          fontSize: '12px',
          fontWeight: 700,
        }}>
          ✅ {loop.teacherAcknowledgedNote.reply}
        </div>
      )}

      {/* 2. Automatic Exam Absent Alert */}
      {loop.examAbsentAlert && (
        <div style={{
          padding: '12px 14px',
          borderRadius: '12px',
          background: 'rgba(239,68,68,0.12)',
          border: '1.5px solid #ef4444',
        }}>
          <div style={{ fontSize: '12px', fontWeight: 900, color: '#dc2626', marginBottom: '3px' }}>
            🔴 Exam Absent Alert (Today)
          </div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)' }}>
            {loop.examAbsentAlert.studentName} aaj ke &ldquo;{loop.examAbsentAlert.title}&rdquo; exam mein absent tha/thi.
          </div>
        </div>
      )}

      {/* 3. Main Daily Check-In Card: Today's Live Notes + Practice + Window CTA */}
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '16px',
        padding: '14px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}>
        {/* Today's Live Class Notes Timeline */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 900, color: 'var(--text)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
              Aaj ka Live Class Note
            </span>
            <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)' }}>
              {PARENT_CHECKIN_WINDOW.label}
            </span>
          </div>

          {loop.todayNotes.length === 0 ? (
            <div style={{
              padding: '9px 11px',
              borderRadius: '10px',
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              fontSize: '12.5px',
              color: 'var(--text-muted)',
              fontWeight: 600,
            }}>
              ℹ️ Aaj koi naya class note nahi hai. Daily Practice aur revision continue rakhein.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {visibleNotes.map((n) => {
                const accent = n.sentiment === 'positive' ? '#10b981' : n.sentiment === 'attention' ? '#ef4444' : '#f59e0b';
                const scopeBadge = n.scope === 'student' ? 'Personal' : n.scope === 'group' ? 'Group' : 'Class';
                return (
                  <div
                    key={n.id}
                    style={{
                      padding: '9px 11px',
                      borderRadius: '10px',
                      background: `${accent}12`,
                      border: `1px solid ${accent}40`,
                      borderLeft: `4px solid ${accent}`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontWeight: 800, color: accent, marginBottom: '2px' }}>
                      <span>{scopeBadge} • {n.tagLabel}</span>
                      <span>{n.createdAt ? formatTimeIST(n.createdAt, { uppercase: true }) : ''}</span>
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{n.note}</div>
                  </div>
                );
              })}
              {loop.todayNotes.length > 2 && (
                <button
                  type="button"
                  onClick={() => setExpandNotes((v) => !v)}
                  style={{
                    alignSelf: 'flex-start',
                    fontSize: '11.5px',
                    fontWeight: 800,
                    color: '#2563eb',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '2px 0',
                  }}
                >
                  {expandNotes ? 'Show fewer notes' : `View all ${loop.todayNotes.length} notes`}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Today's Practice Summary (3 clear numbers) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
          <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '10px', padding: '9px', textAlign: 'center' }}>
            <div style={{ fontSize: '18px', fontWeight: 900, color: '#2563eb' }}>{loop.todayPractice.sessionsCount}</div>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)' }}>Practice Sets</div>
          </div>
          <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '10px', padding: '9px', textAlign: 'center' }}>
            <div style={{ fontSize: '18px', fontWeight: 900, color: loop.todayPractice.sessionsCount > 0 && loop.todayPractice.avgAccuracy < 60 ? '#ef4444' : '#10b981' }}>
              {loop.todayPractice.sessionsCount > 0 ? `${loop.todayPractice.avgAccuracy}%` : '—'}
            </div>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)' }}>Accuracy</div>
          </div>
          <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '10px', padding: '9px', textAlign: 'center' }}>
            <div style={{ fontSize: '18px', fontWeight: 900, color: 'var(--text)' }}>{formatDurationShort(loop.todayPractice.totalTimeSpent)}</div>
            <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)' }}>Time</div>
          </div>
        </div>

        {/* 1-Line Hinglish Coaching Prompt */}
        <div style={{
          padding: '9px 12px',
          borderRadius: '10px',
          background: 'rgba(37,99,235,0.08)',
          border: '1px solid rgba(37,99,235,0.22)',
          fontSize: '12.5px',
          fontWeight: 700,
          color: 'var(--text)',
          lineHeight: 1.4,
        }}>
          💡 <strong style={{ color: '#2563eb' }}>Parents ke liye:</strong> {loop.coachingPrompt}
        </div>

        {/* Fixed Window Action Bar (9:20 PM - 10:20 PM IST) */}
        {loop.isLaunchPending ? (
          <div style={{
            width: '100%',
            padding: '11px 14px',
            borderRadius: '12px',
            background: 'rgba(37,99,235,0.10)',
            border: '1px solid rgba(37,99,235,0.35)',
            textAlign: 'center',
            fontSize: '12.5px',
            fontWeight: 800,
            color: '#2563eb',
          }}>
            🚀 Daily Check-In kal (23/12/2026) se {PARENT_CHECKIN_WINDOW.label} par start hoga.
          </div>
        ) : alreadyCheckedIn ? (
          <div style={{
            padding: '11px 14px',
            borderRadius: '12px',
            background: 'rgba(16,185,129,0.14)',
            border: '1px solid #10b981',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
          }}>
            <span style={{ fontSize: '13px', fontWeight: 900, color: '#059669' }}>
              ✅ Aaj Confirm Hua {loop.streak > 1 ? `• 🔥 ${loop.streak}-day streak` : ''}
            </span>
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#059669' }}>
              {loop.todayCheckIn?.needsTeacherHelp ? 'Help request bhej di gayi hai' : 'Thank you!'}
            </span>
          </div>
        ) : windowOpen ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            style={{
              width: '100%',
              padding: '12px 16px',
              borderRadius: '12px',
              border: 'none',
              background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 900,
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(16,185,129,0.32)',
            }}
          >
            📷 Discuss & Confirm Now ({loop.windowState.statusTextHinglish})
          </button>
        ) : (
          <div style={{
            width: '100%',
            padding: '11px 14px',
            borderRadius: '12px',
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            textAlign: 'center',
            fontSize: '12.5px',
            fontWeight: 800,
            color: loop.windowState.status === 'before' ? '#d97706' : '#dc2626',
          }}>
            🕒 {loop.windowState.statusTextHinglish}
          </div>
        )}
      </div>

      {/* Camera-On Daily Discussion & Feedback Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '16px',
              padding: '16px',
              maxWidth: '420px',
              width: '100%',
              maxHeight: '92vh',
              overflowY: 'auto',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 900, margin: '0 0 4px' }}>📷 Discuss & Confirm</h3>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '10px' }}>
              {loop.studentInfo.name} ke saath 1 minute baat karke camera confirm karein.
            </div>

            {/* Camera Preview */}
            <div style={{
              position: 'relative',
              borderRadius: '12px',
              overflow: 'hidden',
              background: '#0f172a',
              marginBottom: '10px',
              aspectRatio: '4 / 3',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              {capturedPhoto ? (
                <img src={capturedPhoto} alt="Captured check-in" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              )}
              {camError && (
                <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.9)', color: '#fca5a5', padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontSize: '12.5px', fontWeight: 700 }}>
                  {camError}
                </div>
              )}
            </div>

            {streamReady && !capturedPhoto && (
              <button
                type="button"
                onClick={captureSnapshot}
                style={{
                  width: '100%',
                  padding: '8px',
                  borderRadius: '8px',
                  border: '1px solid #10b981',
                  background: 'rgba(16,185,129,0.14)',
                  color: '#10b981',
                  fontWeight: 800,
                  fontSize: '12.5px',
                  marginBottom: '10px',
                  cursor: 'pointer',
                }}
              >
                📸 Capture Photo
              </button>
            )}
            {capturedPhoto && (
              <button
                type="button"
                onClick={() => setCapturedPhoto(null)}
                style={{
                  width: '100%',
                  padding: '6px',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  fontWeight: 700,
                  fontSize: '12px',
                  marginBottom: '10px',
                  cursor: 'pointer',
                }}
              >
                Retake Photo
              </button>
            )}

            {/* Absent Reason (if exam absent today) */}
            {loop.examAbsentAlert && (
              <div style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#dc2626', marginBottom: '5px' }}>
                  Exam Absent Reason:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {EXAM_ABSENT_REASONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setAbsentReason(absentReason === r.id ? '' : r.id)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '999px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        border: absentReason === r.id ? '1.5px solid #dc2626' : '1px solid var(--border)',
                        background: absentReason === r.id ? 'rgba(239,68,68,0.15)' : 'transparent',
                        color: absentReason === r.id ? '#dc2626' : 'var(--text)',
                        cursor: 'pointer',
                      }}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 1-Tap Hinglish Feedback Chips */}
            <div style={{ fontSize: '11.5px', fontWeight: 800, marginBottom: '6px' }}>Aaj ka Feedback Select Karein:</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
              {PARENT_CHECKIN_FEEDBACK_OPTIONS.map((opt) => {
                const active = selectedChips.includes(opt.id);
                const c = opt.tone === 'positive' ? '#10b981' : opt.tone === 'help' ? '#ef4444' : opt.tone === 'attention' ? '#f59e0b' : '#3b82f6';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleChip(opt.id)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: 700,
                      border: `1px solid ${active ? c : 'var(--border)'}`,
                      background: active ? `${c}20` : 'transparent',
                      color: active ? c : 'var(--text)',
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={optionalNote}
              onChange={(e) => setOptionalNote(e.target.value)}
              placeholder="Optional 1-line note for teacher..."
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--text)',
                fontSize: '12.5px',
                marginBottom: '10px',
              }}
            />

            {submitError && (
              <div style={{ color: '#dc2626', fontSize: '12px', fontWeight: 700, marginBottom: '8px' }}>
                {submitError}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'transparent',
                  color: 'var(--text)',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitCheckIn}
                style={{
                  flex: 2,
                  padding: '10px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#059669',
                  color: '#ffffff',
                  fontWeight: 900,
                  cursor: submitting ? 'wait' : 'pointer',
                }}
              >
                {submitting ? 'Saving...' : 'Submit Check-In ✓'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
