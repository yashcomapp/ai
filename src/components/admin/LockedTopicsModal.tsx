'use client';

import React, { useEffect, useState, useCallback } from 'react';

export interface LockedTopicRow {
  topicCode: string;
  topicName: string;
  subjectName: string;
  chapterName: string;
  mastery: number;
  confidence: number;
  requiredConfidence: number;
  practiceCount: number;
  setsRequired: number;
  questionsPerSet: number;
  lockType: 'daily' | 'cooldown' | 'quota';
  lockLabel: string;
  unseenPracticeQuestions: number;
  totalPracticeQuestions: number;
  maxFreshSets: number;
  pendingUnlockedSets: number;
}

export default function LockedTopicsModal({
  studentCode,
  studentName,
  firebaseUser,
  onClose,
}: {
  studentCode: string;
  studentName: string;
  firebaseUser: any;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<LockedTopicRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyTopic, setBusyTopic] = useState<string | null>(null);
  const [msg, setMsg] = useState<string>('');
  const [err, setErr] = useState<string>('');

  const loadLocked = useCallback(async () => {
    if (!firebaseUser || !studentCode) return;
    setLoading(true);
    setErr('');
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch(`/api/admin/reports/locked-topics?studentCode=${encodeURIComponent(studentCode)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load locked topics');
      setRows(json.lockedTopics || []);
    } catch (e: any) {
      setErr(e?.message || 'Error loading locked topics');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, studentCode]);

  useEffect(() => {
    loadLocked();
  }, [loadLocked]);

  const handleUnlock = async (topicCode: string, setsToUnlock: number, clearCooldownOnly = false) => {
    if (!firebaseUser) return;
    setBusyTopic(topicCode);
    setMsg('');
    setErr('');
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/admin/reports/locked-topics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ studentCode, topicCode, setsToUnlock, clearCooldownOnly }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Unlock failed');
      setMsg(json.message || 'Unlocked successfully.');
      await loadLocked();
    } catch (e: any) {
      setErr(e?.message || 'Error unlocking topic');
    } finally {
      setBusyTopic(null);
    }
  };

  return (
    <div
      onClick={onClose}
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
          padding: '18px',
          maxWidth: '720px',
          width: '100%',
          maxHeight: '88vh',
          overflowY: 'auto',
          color: 'var(--text)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '10px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900 }}>🔒 Locked Topics — {studentName}</h3>
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Unlocking adds sets via the canonical <code>assignedPractices</code> queue (bypasses quota, daily & cooldown caps).
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '5px 10px',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              background: 'var(--bg)',
              color: 'var(--text)',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {msg && (
          <div style={{ padding: '8px 12px', borderRadius: '8px', background: 'rgba(16,185,129,0.14)', border: '1px solid #10b981', color: '#10b981', fontSize: '12px', fontWeight: 700, marginBottom: '10px' }}>
            ✅ {msg}
          </div>
        )}
        {err && (
          <div style={{ padding: '8px 12px', borderRadius: '8px', background: 'rgba(239,68,68,0.14)', border: '1px solid #ef4444', color: '#ef4444', fontSize: '12px', fontWeight: 700, marginBottom: '10px' }}>
            {err}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>Loading locked topics & Practice Vault counts...</div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#10b981', fontSize: '13px', fontWeight: 700 }}>No locked topics found for this student.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {rows.map((r) => (
              <div
                key={r.topicCode}
                style={{
                  padding: '11px 13px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 800 }}>
                    {r.topicName}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {r.subjectName ? `${r.subjectName} • ` : ''}{r.chapterName ? `${r.chapterName} • ` : ''}<span>{r.topicCode}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px', fontSize: '11px', fontWeight: 700 }}>
                    <span style={{ padding: '2px 7px', borderRadius: '6px', background: 'rgba(239,68,68,0.14)', color: '#ef4444' }}>
                      {r.lockLabel}
                    </span>
                    <span style={{ padding: '2px 7px', borderRadius: '6px', background: 'rgba(245,158,11,0.14)', color: '#d97706' }}>
                      Mastery: {r.mastery}%
                    </span>
                    <span style={{ padding: '2px 7px', borderRadius: '6px', background: 'rgba(59,130,246,0.14)', color: '#3b82f6' }}>
                      {r.unseenPracticeQuestions}/{r.totalPracticeQuestions} unseen Qs (up to {r.maxFreshSets} fresh set{r.maxFreshSets === 1 ? '' : 's'})
                    </span>
                    {r.pendingUnlockedSets > 0 && (
                      <span style={{ padding: '2px 7px', borderRadius: '6px', background: 'rgba(16,185,129,0.14)', color: '#10b981' }}>
                        Unlocked: {r.pendingUnlockedSets} set{r.pendingUnlockedSets === 1 ? '' : 's'} queued
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {r.lockType !== 'quota' && (
                    <button
                      type="button"
                      disabled={busyTopic === r.topicCode}
                      onClick={() => handleUnlock(r.topicCode, 1, true)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid var(--border)',
                        background: 'var(--surface)',
                        color: 'var(--text)',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: busyTopic === r.topicCode ? 'wait' : 'pointer',
                      }}
                    >
                      Clear Lock
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyTopic === r.topicCode}
                    onClick={() => handleUnlock(r.topicCode, 1)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 800,
                      cursor: busyTopic === r.topicCode ? 'wait' : 'pointer',
                    }}
                  >
                    {busyTopic === r.topicCode ? '...' : 'Unlock +1 Set'}
                  </button>
                  {r.maxFreshSets >= 2 && (
                    <button
                      type="button"
                      disabled={busyTopic === r.topicCode}
                      onClick={() => handleUnlock(r.topicCode, 2)}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '8px',
                        border: 'none',
                        background: '#059669',
                        color: '#ffffff',
                        fontSize: '11.5px',
                        fontWeight: 800,
                        cursor: busyTopic === r.topicCode ? 'wait' : 'pointer',
                      }}
                    >
                      +2 Sets
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
