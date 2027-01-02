'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import ModalShell from '@/components/common/ModalShell';
import { formatDateDMY, getDateKeyIST } from '@/lib/dateUtils';
import {
  AttendanceLedgerEntry,
  computeAttendanceInsights,
  exportAttendanceWhatsAppCard,
} from '@/lib/attendanceCardExport';

type DurationKey = '7d' | 'this_month' | '30d' | '90d' | 'all';

const DURATION_OPTIONS: Array<{ key: DurationKey; label: string; fullLabel: string }> = [
  { key: '7d', label: '7 Days', fullLabel: 'Last 7 Days' },
  { key: 'this_month', label: 'This Month', fullLabel: 'This Month' },
  { key: '30d', label: '30 Days', fullLabel: 'Last 30 Days' },
  { key: '90d', label: '3 Months', fullLabel: 'Last 3 Months' },
  { key: 'all', label: 'All Time', fullLabel: 'All Time' },
];

function subtractDaysISO(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
}

function getStatusBadge(status: string) {
  const s = (status || '').toLowerCase();
  if (s === 'present') {
    return { label: 'Present', bg: 'rgba(22, 163, 74, 0.14)', color: '#15803d', border: 'rgba(22, 163, 74, 0.35)' };
  }
  if (s === 'absent') {
    return { label: 'Absent', bg: 'rgba(220, 38, 38, 0.14)', color: '#b91c1c', border: 'rgba(220, 38, 38, 0.35)' };
  }
  if (s === 'late') {
    return { label: 'Late', bg: 'rgba(234, 88, 12, 0.14)', color: '#c2410c', border: 'rgba(234, 88, 12, 0.35)' };
  }
  if (s === 'leave') {
    return { label: 'Leave', bg: 'rgba(37, 99, 235, 0.14)', color: '#1d4ed8', border: 'rgba(37, 99, 235, 0.35)' };
  }
  if (s === 'half_day') {
    return { label: 'Half Day', bg: 'rgba(124, 58, 237, 0.14)', color: '#6d28d9', border: 'rgba(124, 58, 237, 0.35)' };
  }
  return { label: status || 'Unknown', bg: 'var(--bg-soft)', color: 'var(--text-muted)', border: 'var(--border-light)' };
}

export interface StudentAttendanceLedgerModalProps {
  isOpen: boolean;
  studentCode: string | null;
  studentName: string;
  onClose: () => void;
}

export default function StudentAttendanceLedgerModal({
  isOpen,
  studentCode,
  studentName,
  onClose,
}: StudentAttendanceLedgerModalProps) {
  const { firebaseUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [duration, setDuration] = useState<DurationKey>('30d');
  const [entries, setEntries] = useState<AttendanceLedgerEntry[]>([]);
  const [meta, setMeta] = useState<{ name: string; batchName: string; parentMobile: string | null }>({
    name: studentName,
    batchName: '',
    parentMobile: null,
  });
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen || !studentCode || !firebaseUser) return;
    let cancelled = false;

    async function loadLedger() {
      setLoading(true);
      setError('');
      setExportNotice(null);
      try {
        const token = await firebaseUser!.getIdToken();
        const res = await fetch(
          `/api/admin/attendance/ledger?studentCode=${encodeURIComponent(studentCode!)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load attendance ledger.');
        if (!cancelled) {
          setEntries(Array.isArray(data.entries) ? data.entries : []);
          setMeta({
            name: data.student?.name || studentName,
            batchName: data.student?.batchName || '',
            parentMobile: data.student?.parentMobile || null,
          });
        }
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Unable to fetch attendance ledger.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadLedger();
    return () => {
      cancelled = true;
    };
  }, [isOpen, studentCode, firebaseUser, studentName]);

  const todayIso = useMemo(() => getDateKeyIST(), []);

  const { filteredEntries, durationLabel, dateRangeText } = useMemo(() => {
    const opt = DURATION_OPTIONS.find(o => o.key === duration) || DURATION_OPTIONS[2];
    if (duration === 'all') {
      const oldest = entries.length > 0 ? entries[entries.length - 1].date : '';
      const newest = entries.length > 0 ? entries[0].date : '';
      return {
        filteredEntries: entries,
        durationLabel: opt.fullLabel,
        dateRangeText: oldest && newest ? `${formatDateDMY(oldest)} – ${formatDateDMY(newest)}` : '',
      };
    }

    let cutoff = todayIso;
    if (duration === '7d') cutoff = subtractDaysISO(todayIso, 6);
    else if (duration === '30d') cutoff = subtractDaysISO(todayIso, 29);
    else if (duration === '90d') cutoff = subtractDaysISO(todayIso, 89);
    else if (duration === 'this_month') cutoff = `${todayIso.slice(0, 7)}-01`;

    const filtered = entries.filter(e => e.date >= cutoff && e.date <= todayIso);
    return {
      filteredEntries: filtered,
      durationLabel: opt.fullLabel,
      dateRangeText: `${formatDateDMY(cutoff)} – ${formatDateDMY(todayIso)}`,
    };
  }, [entries, duration, todayIso]);

  const insights = useMemo(
    () => computeAttendanceInsights(filteredEntries, durationLabel),
    [filteredEntries, durationLabel]
  );

  const handleExportWhatsApp = async () => {
    if (exporting) return;
    setExporting(true);
    setExportNotice(null);
    try {
      const res = await exportAttendanceWhatsAppCard({
        studentName: meta.name || studentName,
        batchName: meta.batchName || 'Class',
        durationLabel,
        dateRangeText,
        entries: filteredEntries,
        parentMobile: meta.parentMobile,
        openWhatsApp: true,
      });

      if (res.shared) {
        setExportNotice({ type: 'success', text: '✅ Shared attendance report image via WhatsApp!' });
      } else if (res.copied && res.openedWa) {
        setExportNotice({
          type: 'success',
          text: '✅ Light-yellow PNG copied & downloaded! WhatsApp opened — press Ctrl+V to paste the image.',
        });
      } else if (res.copied) {
        setExportNotice({
          type: 'success',
          text: '✅ Light-yellow PNG copied to clipboard & downloaded! Open WhatsApp and press Ctrl+V.',
        });
      } else {
        setExportNotice({
          type: 'success',
          text: `✅ Light-yellow PNG downloaded (${res.fileName}). Attach it in WhatsApp.`,
        });
      }
    } catch (e: any) {
      setExportNotice({ type: 'error', text: e.message || 'Failed to export WhatsApp image.' });
    } finally {
      setExporting(false);
    }
  };

  const { summary, tier, trend, worstWeekday } = insights;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="880px"
      width="96%"
      align="flex-start"
      padding="24px 12px"
      cardStyle={{
        padding: 0,
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border-light)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Attendance Ledger
          </div>
          <h3 style={{ margin: '2px 0 0 0', fontSize: '1.15rem', fontWeight: 800, color: 'var(--text)' }}>
            {meta.name || studentName}
          </h3>
          {meta.batchName && (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', fontWeight: 600 }}>
              {meta.batchName}
              {dateRangeText ? ` • ${dateRangeText}` : ''}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={handleExportWhatsApp}
            disabled={loading || exporting || filteredEntries.length === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#16a34a',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: loading || exporting || filteredEntries.length === 0 ? 'not-allowed' : 'pointer',
              opacity: loading || exporting || filteredEntries.length === 0 ? 0.6 : 1,
            }}
            title="Generate light-yellow Attendance Insights PNG and share via WhatsApp"
          >
            <span>💬</span>
            <span>{exporting ? 'Generating...' : 'Export to WhatsApp'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ledger modal"
            style={{
              border: 'none',
              background: 'var(--bg-soft)',
              color: 'var(--text-muted)',
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '1.2rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ×
          </button>
        </div>
      </div>

      {/* Duration Filter Bar */}
      <div
        style={{
          padding: '12px 20px',
          background: 'var(--bg-soft)',
          borderBottom: '1px solid var(--border-light)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginRight: '4px' }}>
            Duration:
          </span>
          {DURATION_OPTIONS.map(opt => {
            const active = duration === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setDuration(opt.key);
                  setExportNotice(null);
                }}
                style={{
                  padding: '5px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '1.5px solid var(--accent)' : '1px solid var(--border-light)',
                  background: active ? 'var(--accent)' : 'var(--surface)',
                  color: active ? '#ffffff' : 'var(--text)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>
          {filteredEntries.length} session{filteredEntries.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Body */}
      <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {exportNotice && (
          <div
            className={`alert-box ${exportNotice.type === 'success' ? 'alert-box-success' : 'alert-box-danger'}`}
            style={{ fontSize: '12px', padding: '10px 12px', margin: 0 }}
          >
            {exportNotice.text}
          </div>
        )}

        {error && (
          <div className="alert-box alert-box-danger" style={{ fontSize: '12.5px', padding: '12px', margin: 0 }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
            Loading attendance ledger...
          </div>
        ) : (
          <>
            {/* KPI Summary Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px' }}>
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: tier.bg, border: `1.5px solid ${tier.border}`, textAlign: 'center' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: tier.color, lineHeight: 1.1 }}>
                  {summary.attendancePercentage}%
                </div>
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: tier.color, marginTop: '3px' }}>
                  {tier.label}
                </div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--bg-soft)', border: '1px solid var(--border-light)', textAlign: 'center' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: 'var(--text)', lineHeight: 1.1 }}>{summary.totalDays}</div>
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-muted)', marginTop: '3px' }}>Total Days</div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(22, 163, 74, 0.09)', border: '1px solid rgba(22, 163, 74, 0.25)', textAlign: 'center' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#15803d', lineHeight: 1.1 }}>{summary.presentDays}</div>
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#166534', marginTop: '3px' }}>Present</div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(220, 38, 38, 0.09)', border: '1px solid rgba(220, 38, 38, 0.25)', textAlign: 'center' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#b91c1c', lineHeight: 1.1 }}>{summary.absentDays}</div>
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#991b1b', marginTop: '3px' }}>Absent</div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(37, 99, 235, 0.09)', border: '1px solid rgba(37, 99, 235, 0.25)', textAlign: 'center' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#1d4ed8', lineHeight: 1.1 }}>{summary.leaveDays}</div>
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#1e40af', marginTop: '3px' }}>Leaves</div>
              </div>
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(234, 88, 12, 0.09)', border: '1px solid rgba(234, 88, 12, 0.25)', textAlign: 'center' }}>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: '#c2410c', lineHeight: 1.1 }}>
                  {summary.lateDays}{summary.halfDays > 0 ? `+${summary.halfDays}½` : ''}
                </div>
                <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#9a3412', marginTop: '3px' }}>
                  Late{summary.halfDays > 0 ? ' / ½' : ''}
                </div>
              </div>
            </div>

            {/* Meaningful Insights Preview */}
            {filteredEntries.length > 0 && (
              <div
                style={{
                  background: '#fef9c3',
                  border: '1.5px solid #eab308',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  color: '#422006',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 800, color: '#713f12', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                    💡 Attendance Insights (Included in WhatsApp Card)
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '8px', fontSize: '12px' }}>
                  <div style={{ background: '#fefce8', border: '1px solid #facc15', borderRadius: '8px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#854d0e', textTransform: 'uppercase' }}>⏱ Punctuality</div>
                    <div style={{ fontWeight: 900, fontSize: '15px', marginTop: '2px' }}>{insights.punctualityRate}% on-time</div>
                  </div>
                  <div style={{ background: '#fefce8', border: '1px solid #facc15', borderRadius: '8px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#854d0e', textTransform: 'uppercase' }}>🔥 Streak</div>
                    <div style={{ fontWeight: 900, fontSize: '15px', marginTop: '2px' }}>{insights.currentStreak} now · {insights.longestStreak} best</div>
                  </div>
                  <div style={{ background: '#fefce8', border: '1px solid #facc15', borderRadius: '8px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#854d0e', textTransform: 'uppercase' }}>📈 Trend</div>
                    <div style={{ fontWeight: 900, fontSize: '14px', marginTop: '2px', color: trend.direction === 'declining' ? '#991b1b' : trend.direction === 'improving' ? '#14532d' : '#422006' }}>
                      {trend.direction === 'improving'
                        ? `↑ Improving (+${Math.abs(trend.deltaPct)}%)`
                        : trend.direction === 'declining'
                        ? `↓ Declining (-${Math.abs(trend.deltaPct)}%)`
                        : trend.direction === 'steady'
                        ? `→ Steady (${trend.recentPct}%)`
                        : 'Need ≥4 days'}
                    </div>
                  </div>
                  <div style={{ background: '#fefce8', border: '1px solid #facc15', borderRadius: '8px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '10px', fontWeight: 800, color: '#854d0e', textTransform: 'uppercase' }}>
                      🎯 {worstWeekday ? 'Most Absent Day' : 'Absences'}
                    </div>
                    <div style={{ fontWeight: 900, fontSize: '14px', marginTop: '2px', color: worstWeekday ? '#9a3412' : '#14532d' }}>
                      {worstWeekday
                        ? `${worstWeekday.day} (${worstWeekday.absent} abs)`
                        : 'Zero absences!'}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '12px', fontWeight: 600, color: '#422006', lineHeight: 1.4 }}>
                  {insights.parentNote.en}
                </div>
              </div>
            )}

            {/* Detailed Ledger Table */}
            <div style={{ border: '1px solid var(--border-light)', borderRadius: '10px', overflow: 'hidden' }}>
              {filteredEntries.length === 0 ? (
                <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                  No attendance entries recorded for {durationLabel.toLowerCase()}.
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '12.5px' }}>
                    <thead>
                      <tr style={{ background: 'var(--bg-soft)', borderBottom: '1px solid var(--border-light)' }}>
                        <th style={{ padding: '9px 12px', fontSize: '10.5px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Date</th>
                        <th style={{ padding: '9px 12px', fontSize: '10.5px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Day</th>
                        <th style={{ padding: '9px 12px', fontSize: '10.5px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Status</th>
                        <th style={{ padding: '9px 12px', fontSize: '10.5px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Remarks</th>
                        <th style={{ padding: '9px 12px', fontSize: '10.5px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEntries.map(entry => {
                        const badge = getStatusBadge(entry.status);
                        return (
                          <tr key={entry.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                            <td style={{ padding: '8px 12px', fontWeight: 700, whiteSpace: 'nowrap' }}>
                              {formatDateDMY(entry.date)}
                            </td>
                            <td style={{ padding: '8px 12px', color: 'var(--text-muted)', fontWeight: 600 }}>
                              {entry.weekday || '—'}
                            </td>
                            <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>
                              <span
                                style={{
                                  display: 'inline-block',
                                  padding: '2px 9px',
                                  borderRadius: '999px',
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  background: badge.bg,
                                  color: badge.color,
                                  border: `1px solid ${badge.border}`,
                                }}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td style={{ padding: '8px 12px', color: 'var(--text-muted)' }}>
                              {entry.remarks || '—'}
                            </td>
                            <td style={{ padding: '8px 12px', fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                              {entry.selfMarked ? `Self (${entry.selfMarkedBy || 'student'})` : 'Teacher'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}
