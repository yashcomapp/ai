'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchWithToken } from '@/lib/swrFetcher';
import { FLUENCY_SKILLS, FluencySkillId, SkillProgressRecord } from '@/lib/fluencyLab/types';
import { RefreshCw } from 'lucide-react';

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
    return { bg: 'var(--success-bg)', color: 'var(--success)', border: 'rgba(95, 160, 123, 0.30)' };
  }
  if (rec.accuracy >= 50) {
    return { bg: 'var(--warning-bg)', color: 'var(--warning)', border: 'rgba(194, 155, 87, 0.30)' };
  }
  return { bg: 'var(--danger-bg)', color: 'var(--danger)', border: 'rgba(196, 126, 110, 0.30)' };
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
      const resp = await fetchWithToken(`/api/admin/fluency?className=${encodeURIComponent(cls)}`, firebaseUser);
      setData(resp);
      if (resp && resp.rows?.length === 0 && cls === 'Class 8' && resp.classes?.length > 0) {
        const match = resp.classes.find((c: string) => c.toLowerCase().includes('8'));
        const nextCls = match || 'all';
        setSelectedClass(nextCls);
        if (nextCls !== cls) {
          const resp2 = await fetchWithToken(`/api/admin/fluency?className=${encodeURIComponent(nextCls)}`, firebaseUser);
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

  const totalQuestionsAll = (data?.rows || []).reduce((s, r) => s + r.totalAttempts, 0);

  return (
    <div style={{ maxWidth: '1180px', margin: '0 auto', padding: '14px 16px' }}>
      {/* Matte Obsidian Header Banner */}
      <div className="yc-page-banner yc-page-banner--navy" style={{ marginBottom: '12px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: '#8fb0ca', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
            Isolated Foundation Report · Min 10 Qs/sprint
          </div>
          <h1 style={{ fontSize: 'clamp(1.4rem, 3vw, 1.85rem)' }}>Fluency Drill Lab</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="form-control"
            style={{ width: 'auto', minWidth: '140px', height: '36px', fontSize: '12.5px', borderRadius: '999px' }}
          >
            <option value="all">All Classes</option>
            {(data?.classes || []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            onClick={() => loadData(selectedClass)}
            className="btn btn-secondary btn-sm"
            style={{ height: '36px', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0 14px' }}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {/* Bento Summary Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '12px' }}>
        <div className="yc-bento-stat" style={{ background: 'var(--surface)', cursor: 'default' }}>
          <div className="yc-bento-stat-value">{data?.totalStudents ?? 0}</div>
          <div className="yc-bento-stat-label">Active students</div>
        </div>
        <div className="yc-bento-stat" style={{ background: 'var(--yc-sage-bg)', borderColor: 'rgba(95, 160, 123, 0.2)', cursor: 'default' }}>
          <div className="yc-bento-stat-value" style={{ color: '#c9d6cd' }}>{data?.practicedStudents ?? 0}</div>
          <div className="yc-bento-stat-label" style={{ color: '#8fa698' }}>Started drilling</div>
        </div>
        <div className="yc-bento-stat yc-bento-stat--plum" style={{ cursor: 'default' }}>
          <div className="yc-bento-stat-value" style={{ color: '#d2cde0' }}>{totalQuestionsAll}</div>
          <div className="yc-bento-stat-label" style={{ color: '#9f96b3' }}>Verified questions solved</div>
        </div>
        <div className="yc-bento-stat" style={{ background: 'var(--surface)', cursor: 'default' }}>
          <div style={{ fontSize: '12px', display: 'flex', gap: '10px', flexWrap: 'wrap', fontWeight: 600 }}>
            <span style={{ color: 'var(--success)' }}>● ≥80%</span>
            <span style={{ color: 'var(--warning)' }}>● 50–79%</span>
            <span style={{ color: 'var(--danger)' }}>● &lt;50%</span>
          </div>
          <div className="yc-bento-stat-label">Click any cell for mistake traps</div>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: '16px', border: '1px solid var(--danger-border)', background: 'var(--danger-bg)', color: 'var(--danger)', marginBottom: '12px', fontSize: '13px' }}>
          {error}
        </div>
      )}

      <div className="table-container" style={{ borderRadius: '22px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '12px 14px' }}>Student</th>
              <th style={{ textAlign: 'left', padding: '12px 10px' }}>Class</th>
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
                <td colSpan={7} style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  Loading Fluency Lab heatmap…
                </td>
              </tr>
            ) : !data || data.rows.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  No active students found for this filter.
                </td>
              </tr>
            ) : (
              data.rows.map((row, idx) => (
                <tr key={`${row.name}-${idx}`}>
                  <td style={{ padding: '10px 14px', fontWeight: 600, fontSize: '13px', color: 'var(--text-white)' }}>{row.name}</td>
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
                            minWidth: '112px',
                            padding: '7px 10px',
                            borderRadius: '14px',
                            border: `1px solid ${st.border}`,
                            background: st.bg,
                            color: st.color,
                            fontSize: '11.5px',
                            fontWeight: 600,
                            cursor: rec && rec.attempts > 0 ? 'pointer' : 'default',
                          }}
                        >
                          {rec && rec.attempts > 0 ? (
                            <>
                              <div>L{rec.level} · {rec.accuracy}%</div>
                              <div style={{ fontSize: '10px', opacity: 0.85, fontWeight: 500 }}>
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
                  <td style={{ padding: '10px 14px', textAlign: 'right', fontSize: '12.5px', fontWeight: 600, color: 'var(--text-white)' }}>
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
            background: 'rgba(0,0,0,0.6)',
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
              border: '1px solid var(--border-popover)',
              borderRadius: '24px',
              padding: '22px',
              width: '100%',
              maxWidth: '460px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 600, color: 'var(--text-white)' }}>
                {selectedDetail.studentName} — {selectedDetail.skillTitle}
              </h3>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Level {selectedDetail.record.level} · {selectedDetail.record.correct}/{selectedDetail.record.attempts} correct ({selectedDetail.record.accuracy}%) · Best Streak: {selectedDetail.record.bestStreak}
                {(selectedDetail.record.rapidGuessCount || 0) > 0 ? ` · ⚡ ${selectedDetail.record.rapidGuessCount} rapid guesses (<3s)` : ''}
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-white)', marginBottom: '8px' }}>
                Top Mistake Traps Recorded
              </div>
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
                          border: '1px solid var(--border)',
                          borderRadius: '12px',
                          padding: '9px 12px',
                        }}
                      >
                        <span>{tag}</span>
                        <span style={{ fontWeight: 700, color: 'var(--danger)', flexShrink: 0 }}>{cnt}×</span>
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
