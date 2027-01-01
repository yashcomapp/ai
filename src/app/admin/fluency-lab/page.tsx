'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchWithToken } from '@/lib/swrFetcher';
import { FLUENCY_SKILLS, FluencySkillId, SkillProgressRecord } from '@/lib/fluencyLab/types';
import { RefreshCw, Zap } from 'lucide-react';

interface AdminFluencyRow {
  name: string;
  className: string;
  totalAttempts: number;
  totalCorrect: number;
  overallAccuracy: number | null;
  updatedAt: string | null;
  skills: Record<FluencySkillId, SkillProgressRecord>;
}

interface AdminFluencyResponse {
  classes: string[];
  rows: AdminFluencyRow[];
  totalStudents: number;
  practicedStudents: number;
}

function getCellStyle(rec?: SkillProgressRecord) {
  if (!rec || rec.attempts === 0) {
    return { bg: 'var(--bg)', color: 'var(--text-muted)', border: 'var(--border)' };
  }
  if (rec.accuracy >= 80) {
    return { bg: 'rgba(16, 185, 129, 0.14)', color: 'var(--success)', border: 'rgba(16, 185, 129, 0.35)' };
  }
  if (rec.accuracy >= 50) {
    return { bg: 'rgba(245, 158, 11, 0.14)', color: 'var(--warning)', border: 'rgba(245, 158, 11, 0.35)' };
  }
  return { bg: 'rgba(239, 68, 68, 0.14)', color: 'var(--danger)', border: 'rgba(239, 68, 68, 0.35)' };
}

export default function AdminFluencyLabPage() {
  const { firebaseUser } = useAuth();
  const [selectedClass, setSelectedClass] = useState('Class 8');
  const [data, setData] = useState<AdminFluencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<{
    studentName: string;
    skillTitle: string;
    record: SkillProgressRecord;
  } | null>(null);

  const loadData = async (cls: string) => {
    if (!firebaseUser) return;
    try {
      setLoading(true);
      setError('');
      const resp = await fetchWithToken(
        `/api/admin/fluency?className=${encodeURIComponent(cls)}`,
        firebaseUser
      );
      setData(resp);
      // If selected class has zero rows on first load, fall back to 'all'
      if (resp && resp.rows?.length === 0 && cls === 'Class 8' && resp.classes?.length > 0) {
        const match = resp.classes.find((c: string) => c.toLowerCase().includes('8'));
        const nextCls = match || 'all';
        setSelectedClass(nextCls);
        if (nextCls !== cls) {
          const resp2 = await fetchWithToken(
            `/api/admin/fluency?className=${encodeURIComponent(nextCls)}`,
            firebaseUser
          );
          setData(resp2);
        }
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to load fluency drill report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!firebaseUser) return;
    loadData(selectedClass);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser, selectedClass]);

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto', padding: '16px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '16px',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Zap size={20} color="var(--accent)" />
            Fluency Drill Lab Heatmap
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
            Separate from regular curriculum syllabus, Exam Average, and Topic Mastery. Click any cell to view top mistake traps.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="form-control"
            style={{ width: 'auto', minWidth: '140px', height: '36px', fontSize: '12.5px' }}
          >
            <option value="all">All Classes</option>
            {(data?.classes || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            onClick={() => loadData(selectedClass)}
            className="btn btn-secondary btn-sm"
            style={{ height: '36px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary pills */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '16px' }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '12px 14px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700 }}>Active Students</div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '2px' }}>{data?.totalStudents ?? 0}</div>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '12px 14px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700 }}>Started Drilling</div>
          <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '2px', color: 'var(--accent)' }}>
            {data?.practicedStudents ?? 0}
          </div>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '12px 14px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700 }}>Legend</div>
          <div style={{ fontSize: '11.5px', marginTop: '6px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ color: 'var(--success)', fontWeight: 700 }}>● ≥80%</span>
            <span style={{ color: 'var(--warning)', fontWeight: 700 }}>● 50–79%</span>
            <span style={{ color: 'var(--danger)', fontWeight: 700 }}>● &lt;50%</span>
          </div>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--danger)', color: 'var(--danger)', marginBottom: '14px', fontSize: '13px' }}>
          {error}
        </div>
      )}

      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '16px',
          overflowX: 'auto',
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border)', textAlign: 'left', fontSize: '12px', color: 'var(--text-muted)' }}>
              <th style={{ padding: '12px 14px' }}>Student</th>
              <th style={{ padding: '12px 10px' }}>Class</th>
              {FLUENCY_SKILLS.map((sk) => (
                <th key={sk.id} style={{ padding: '12px 10px', textAlign: 'center' }}>
                  {sk.icon} {sk.shortTitle}
                </th>
              ))}
              <th style={{ padding: '12px 14px', textAlign: 'right' }}>Total Qs</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data ? (
              <tr>
                <td colSpan={7} style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  Loading Fluency Lab heatmap...
                </td>
              </tr>
            ) : !data || data.rows.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  No active students found for this filter.
                </td>
              </tr>
            ) : (
              data.rows.map((row, idx) => (
                <tr key={`${row.name}-${idx}`} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td style={{ padding: '10px 14px', fontWeight: 700, fontSize: '13px' }}>{row.name}</td>
                  <td style={{ padding: '10px', fontSize: '12px', color: 'var(--text-muted)' }}>{row.className}</td>
                  {FLUENCY_SKILLS.map((sk) => {
                    const rec = row.skills?.[sk.id];
                    const st = getCellStyle(rec);
                    return (
                      <td key={sk.id} style={{ padding: '8px', textAlign: 'center' }}>
                        <button
                          onClick={() =>
                            rec && rec.attempts > 0
                              ? setSelectedDetail({ studentName: row.name, skillTitle: sk.title, record: rec })
                              : null
                          }
                          style={{
                            width: '100%',
                            minWidth: '108px',
                            padding: '7px 8px',
                            borderRadius: '10px',
                            border: `1px solid ${st.border}`,
                            background: st.bg,
                            color: st.color,
                            fontSize: '11.5px',
                            fontWeight: 700,
                            cursor: rec && rec.attempts > 0 ? 'pointer' : 'default',
                          }}
                        >
                          {rec && rec.attempts > 0 ? (
                            <>
                              <div>L{rec.level} · {rec.accuracy}%</div>
                              <div style={{ fontSize: '10px', opacity: 0.85, fontWeight: 600 }}>
                                {rec.attempts} Qs{(rec.rapidGuessCount || 0) > 0 ? ` · ⚡${rec.rapidGuessCount} fast` : ''}
                              </div>
                            </>
                          ) : (
                            'Not started'
                          )}
                        </button>
                      </td>
                    );
                  })}
                  <td style={{ padding: '10px 14px', textAlign: 'right', fontSize: '12.5px', fontWeight: 800 }}>
                    {row.totalAttempts}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Misconception Modal */}
      {selectedDetail && (
        <div
          onClick={() => setSelectedDetail(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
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
              borderRadius: '18px',
              padding: '20px',
              width: '100%',
              maxWidth: '460px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                {selectedDetail.studentName} — {selectedDetail.skillTitle}
              </h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Level {selectedDetail.record.level} · {selectedDetail.record.correct}/{selectedDetail.record.attempts} correct ({selectedDetail.record.accuracy}%) · Best Streak: {selectedDetail.record.bestStreak}
                {(selectedDetail.record.rapidGuessCount || 0) > 0 ? ` · ⚡ ${selectedDetail.record.rapidGuessCount} rapid guesses (<3s)` : ''}
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px' }}>
              <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>Top Mistake Traps Recorded:</div>
              {Object.keys(selectedDetail.record.topMisconceptions || {}).length === 0 ? (
                <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>No recurring traps recorded yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {Object.entries(selectedDetail.record.topMisconceptions)
                    .sort((a, b) => b[1] - a[1])
                    .map(([tag, cnt]) => (
                      <div
                        key={tag}
                        style={{
                          fontSize: '12px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '10px',
                          background: 'var(--bg)',
                          borderRadius: '8px',
                          padding: '8px 10px',
                        }}
                      >
                        <span>{tag}</span>
                        <span style={{ fontWeight: 800, color: 'var(--danger)', flexShrink: 0 }}>{cnt}×</span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedDetail(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
