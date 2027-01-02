'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchWithToken } from '@/lib/swrFetcher';
import { FLUENCY_SKILLS, FluencySkillId, SkillProgressRecord } from '@/lib/fluencyLab/types';
import { Camera, RefreshCw } from 'lucide-react';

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

interface HeatPalette {
  bg: string;
  color: string;
  border: string;
  canvasBg: string;
  canvasText: string;
}

// Deep Red (Not Started / very low) -> Amber -> Medium Green -> Deep Green (90-100%)
function getHeatPalette(accuracy: number | null, hasAttempts: boolean): HeatPalette {
  if (!hasAttempts || accuracy === null) {
    return {
      bg: '#4c1414',
      color: '#fecaca',
      border: '#991b1b',
      canvasBg: '#7f1d1d',
      canvasText: '#fee2e2',
    };
  }
  if (accuracy >= 90) {
    return {
      bg: '#064e3b',
      color: '#a7f3d0',
      border: '#10b981',
      canvasBg: '#065f46',
      canvasText: '#d1fae5',
    };
  }
  if (accuracy >= 80) {
    return {
      bg: '#14532d',
      color: '#bbf7d0',
      border: '#22c55e',
      canvasBg: '#166534',
      canvasText: '#dcfce7',
    };
  }
  if (accuracy >= 65) {
    return {
      bg: '#365314',
      color: '#d9f99d',
      border: '#65a30d',
      canvasBg: '#3f6212',
      canvasText: '#ecfccb',
    };
  }
  if (accuracy >= 45) {
    return {
      bg: '#78350f',
      color: '#fde68a',
      border: '#d97706',
      canvasBg: '#92400e',
      canvasText: '#fef3c7',
    };
  }
  return {
    bg: '#7f1d1d',
    color: '#fecaca',
    border: '#ef4444',
    canvasBg: '#991b1b',
    canvasText: '#fee2e2',
  };
}

function formatRelativeIST(iso: string | null): string {
  if (!iso) return 'Never';
  const dt = new Date(iso);
  if (isNaN(dt.getTime())) return 'Never';
  const diffMin = Math.floor((Date.now() - dt.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return dt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default function AdminFluencyLabPage() {
  const { firebaseUser } = useAuth();
  const [selectedClass, setSelectedClass] = useState('Class 8');
  const [data, setData] = useState<AdminFluencyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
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

  const insights = useMemo(() => {
    const rows = data?.rows || [];
    const totalQuestionsAll = rows.reduce((s, r) => s + r.totalAttempts, 0);
    const totalCorrectAll = rows.reduce((s, r) => s + r.totalCorrect, 0);
    const classAvg = totalQuestionsAll > 0 ? Math.round((totalCorrectAll / totalQuestionsAll) * 100) : null;
    const notStartedCount = rows.filter((r) => r.totalAttempts === 0).length;
    const masteredCount = rows.filter((r) => r.totalAttempts > 0 && (r.overallAccuracy || 0) >= 90).length;
    const rapidGuessTotal = rows.reduce(
      (sum, r) =>
        sum +
        FLUENCY_SKILLS.reduce((skSum, sk) => skSum + (r.skills?.[sk.id]?.rapidGuessCount || 0), 0),
      0
    );

    const skillAverages: Record<FluencySkillId, number | null> = {
      fractions: null,
      percentages: null,
      terms: null,
      expansion: null,
    };
    const trapCounts: Record<string, { count: number; students: Set<string> }> = {};

    for (const sk of FLUENCY_SKILLS) {
      let att = 0;
      let cor = 0;
      for (const r of rows) {
        const rec = r.skills?.[sk.id];
        if (rec) {
          att += rec.attempts || 0;
          cor += rec.correct || 0;
          for (const [tag, cnt] of Object.entries(rec.topMisconceptions || {})) {
            if (!trapCounts[tag]) trapCounts[tag] = { count: 0, students: new Set() };
            trapCounts[tag].count += cnt;
            trapCounts[tag].students.add(r.name);
          }
        }
      }
      skillAverages[sk.id] = att > 0 ? Math.round((cor / att) * 100) : null;
    }

    const topTraps = Object.entries(trapCounts)
      .map(([tag, info]) => ({ tag, count: info.count, studentCount: info.students.size }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    return {
      totalQuestionsAll,
      classAvg,
      notStartedCount,
      masteredCount,
      rapidGuessTotal,
      skillAverages,
      topTraps,
    };
  }, [data]);

  const sortedRows = useMemo(() => {
    const rows = [...(data?.rows || [])];
    // Sort by cumulative accuracy desc, keeping Not Started grouped at bottom alphabetically
    rows.sort((a, b) => {
      if (a.totalAttempts === 0 && b.totalAttempts === 0) return a.name.localeCompare(b.name);
      if (a.totalAttempts === 0) return 1;
      if (b.totalAttempts === 0) return -1;
      return (b.overallAccuracy || 0) - (a.overallAccuracy || 0) || b.totalAttempts - a.totalAttempts;
    });
    return rows;
  }, [data]);

  const handleExportWhatsApp = async () => {
    if (!data || sortedRows.length === 0) return;
    try {
      setExporting(true);
      const scale = 2;
      const width = 1080;
      const pad = 28;
      const rowH = 44;
      const headerH = 128;
      const kpiH = 74;
      const tableHeaderH = 42;
      const footAvgH = 44;
      const legendH = 48;
      const trapH = insights.topTraps.length > 0 ? 34 + insights.topTraps.length * 22 : 0;
      const height = headerH + kpiH + 18 + tableHeaderH + sortedRows.length * rowH + footAvgH + legendH + trapH + pad;

      const canvas = document.createElement('canvas');
      canvas.width = width * scale;
      canvas.height = height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');
      ctx.scale(scale, scale);

      // Matte Obsidian background
      ctx.fillStyle = '#0f1218';
      ctx.fillRect(0, 0, width, height);

      // Header Banner
      const grad = ctx.createLinearGradient(pad, pad, width - pad, headerH);
      grad.addColorStop(0, '#1d2e47');
      grad.addColorStop(1, '#263c5a');
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, pad, pad, width - pad * 2, headerH - pad, 18);
      ctx.fill();

      const classLabel = selectedClass === 'all' ? 'All Classes' : selectedClass;
      const dateStr = new Date().toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      ctx.fillStyle = '#8fb0ca';
      ctx.font = '600 13px Inter, Segoe UI, sans-serif';
      ctx.fillText('YASHCOM · FOUNDATION FLUENCY DRILL LAB', pad + 22, pad + 32);

      ctx.fillStyle = '#e6ebf2';
      ctx.font = '700 28px Inter, Segoe UI, sans-serif';
      ctx.fillText(`Class Heatmap — ${classLabel}`, pad + 22, pad + 68);

      ctx.fillStyle = '#aeb9c9';
      ctx.font = '500 13px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(dateStr, width - pad - 22, pad + 32);
      ctx.fillText('Min 10 Qs/sprint · Separate from Syllabus', width - pad - 22, pad + 68);
      ctx.textAlign = 'left';

      // KPI Strip
      const kpis = [
        { label: 'Active Students', value: String(data.totalStudents), color: '#e6ebf2' },
        { label: 'Not Started', value: String(insights.notStartedCount), color: '#fca5a5' },
        { label: 'Class Accuracy', value: insights.classAvg !== null ? `${insights.classAvg}%` : '—', color: '#a7f3d0' },
        { label: '90%+ Ready', value: String(insights.masteredCount), color: '#6ee7b7' },
        { label: 'Verified Qs', value: String(insights.totalQuestionsAll), color: '#d2cde0' },
      ];
      const kpiGap = 10;
      const kpiW = (width - pad * 2 - kpiGap * (kpis.length - 1)) / kpis.length;
      const kpiY = headerH + 12;
      kpis.forEach((k, i) => {
        const kx = pad + i * (kpiW + kpiGap);
        ctx.fillStyle = '#181c26';
        drawRoundedRect(ctx, kx, kpiY, kpiW, kpiH - 10, 14);
        ctx.fill();
        ctx.fillStyle = k.color;
        ctx.font = '700 22px Inter, Segoe UI, sans-serif';
        ctx.fillText(k.value, kx + 14, kpiY + 30);
        ctx.fillStyle = '#8f9aab';
        ctx.font = '500 11.5px Inter, Segoe UI, sans-serif';
        ctx.fillText(k.label, kx + 14, kpiY + 49);
      });

      // Table Columns
      const tableY = kpiY + kpiH + 6;
      const cols = [
        { label: 'STUDENT', x: pad, w: 230, align: 'left' as const },
        { label: 'FRACTIONS', x: pad + 230, w: 126, align: 'center' as const },
        { label: 'PERCENT', x: pad + 356, w: 126, align: 'center' as const },
        { label: 'TERMS', x: pad + 482, w: 126, align: 'center' as const },
        { label: 'EXPANSION', x: pad + 608, w: 126, align: 'center' as const },
        { label: 'CUMULATIVE', x: pad + 734, w: 132, align: 'center' as const },
        { label: 'Qs / LAST', x: pad + 866, w: width - pad * 2 - 866, align: 'right' as const },
      ];

      ctx.fillStyle = '#1f2430';
      drawRoundedRect(ctx, pad, tableY, width - pad * 2, tableHeaderH, 10);
      ctx.fill();
      ctx.fillStyle = '#9ba5b5';
      ctx.font = '700 11.5px Inter, Segoe UI, sans-serif';
      cols.forEach((c) => {
        ctx.textAlign = c.align;
        const tx = c.align === 'left' ? c.x + 12 : c.align === 'right' ? c.x + c.w - 12 : c.x + c.w / 2;
        ctx.fillText(c.label, tx, tableY + 26);
      });

      // Rows
      sortedRows.forEach((row, rIdx) => {
        const ry = tableY + tableHeaderH + rIdx * rowH;
        ctx.fillStyle = rIdx % 2 === 0 ? '#141821' : '#181c26';
        ctx.fillRect(pad, ry, width - pad * 2, rowH);

        // Name
        ctx.textAlign = 'left';
        ctx.fillStyle = '#e6ebf2';
        ctx.font = '600 13.5px Inter, Segoe UI, sans-serif';
        const nm = row.name.length > 24 ? `${row.name.slice(0, 23)}…` : row.name;
        ctx.fillText(nm, cols[0].x + 12, ry + 27);

        // 4 skill heat cells
        FLUENCY_SKILLS.forEach((sk, sIdx) => {
          const rec = row.skills?.[sk.id];
          const hasAtt = Boolean(rec && rec.attempts > 0);
          const pal = getHeatPalette(hasAtt ? rec.accuracy : null, hasAtt);
          const c = cols[1 + sIdx];
          ctx.fillStyle = pal.canvasBg;
          drawRoundedRect(ctx, c.x + 4, ry + 5, c.w - 8, rowH - 10, 8);
          ctx.fill();
          ctx.fillStyle = pal.canvasText;
          ctx.textAlign = 'center';
          ctx.font = '700 12px Inter, Segoe UI, sans-serif';
          ctx.fillText(
            hasAtt ? `L${rec.level} · ${rec.accuracy}%` : 'NOT STARTED',
            c.x + c.w / 2,
            ry + 26
          );
        });

        // Cumulative Accuracy cell
        const cCol = cols[5];
        const cHas = row.totalAttempts > 0;
        const cPal = getHeatPalette(row.overallAccuracy, cHas);
        ctx.fillStyle = cPal.canvasBg;
        drawRoundedRect(ctx, cCol.x + 4, ry + 5, cCol.w - 8, rowH - 10, 8);
        ctx.fill();
        ctx.fillStyle = cPal.canvasText;
        ctx.textAlign = 'center';
        ctx.font = '700 12.5px Inter, Segoe UI, sans-serif';
        ctx.fillText(
          cHas ? `${row.overallAccuracy}%` : '0%',
          cCol.x + cCol.w / 2,
          ry + 26
        );

        // Total Qs / Last Active
        const qCol = cols[6];
        ctx.textAlign = 'right';
        ctx.fillStyle = '#d0d7e2';
        ctx.font = '600 12px Inter, Segoe UI, sans-serif';
        ctx.fillText(`${row.totalAttempts} Qs`, qCol.x + qCol.w - 12, ry + 20);
        ctx.fillStyle = '#7c8798';
        ctx.font = '500 10.5px Inter, Segoe UI, sans-serif';
        ctx.fillText(formatRelativeIST(row.updatedAt), qCol.x + qCol.w - 12, ry + 35);
      });

      // Class Average Footer Row
      const fy = tableY + tableHeaderH + sortedRows.length * rowH;
      ctx.fillStyle = '#1f2430';
      drawRoundedRect(ctx, pad, fy, width - pad * 2, footAvgH, 10);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e6ebf2';
      ctx.font = '700 12.5px Inter, Segoe UI, sans-serif';
      ctx.fillText('CLASS AVERAGE', cols[0].x + 12, fy + 27);
      FLUENCY_SKILLS.forEach((sk, sIdx) => {
        const avg = insights.skillAverages[sk.id];
        const pal = getHeatPalette(avg, avg !== null);
        const c = cols[1 + sIdx];
        ctx.fillStyle = pal.canvasBg;
        drawRoundedRect(ctx, c.x + 4, fy + 6, c.w - 8, footAvgH - 12, 8);
        ctx.fill();
        ctx.fillStyle = pal.canvasText;
        ctx.textAlign = 'center';
        ctx.font = '700 12px Inter, Segoe UI, sans-serif';
        ctx.fillText(avg !== null ? `${avg}%` : '—', c.x + c.w / 2, fy + 27);
      });
      const cumCol = cols[5];
      const cumPal = getHeatPalette(insights.classAvg, insights.classAvg !== null);
      ctx.fillStyle = cumPal.canvasBg;
      drawRoundedRect(ctx, cumCol.x + 4, fy + 6, cumCol.w - 8, footAvgH - 12, 8);
      ctx.fill();
      ctx.fillStyle = cumPal.canvasText;
      ctx.textAlign = 'center';
      ctx.fillText(insights.classAvg !== null ? `${insights.classAvg}%` : '—', cumCol.x + cumCol.w / 2, fy + 27);

      // Legend Row
      const ly = fy + footAvgH + 14;
      const legendItems = [
        { label: 'Not Started / <45%', color: '#991b1b' },
        { label: '45–64%', color: '#92400e' },
        { label: '65–79%', color: '#3f6212' },
        { label: '80–89%', color: '#166534' },
        { label: '90–100% (Mastered)', color: '#065f46' },
      ];
      let lx = pad;
      ctx.textAlign = 'left';
      ctx.font = '600 11.5px Inter, Segoe UI, sans-serif';
      legendItems.forEach((it) => {
        ctx.fillStyle = it.color;
        drawRoundedRect(ctx, lx, ly + 4, 16, 12, 4);
        ctx.fill();
        ctx.fillStyle = '#aeb9c9';
        ctx.fillText(it.label, lx + 22, ly + 14);
        lx += ctx.measureText(it.label).width + 44;
      });

      // Top Class Mistake Traps footer
      if (insights.topTraps.length > 0) {
        const ty = ly + 32;
        ctx.fillStyle = '#181c26';
        drawRoundedRect(ctx, pad, ty, width - pad * 2, trapH - 8, 12);
        ctx.fill();
        ctx.fillStyle = '#f8b4b4';
        ctx.font = '700 11.5px Inter, Segoe UI, sans-serif';
        ctx.fillText('TOP CLASS MISTAKE TRAPS TO REVIEW:', pad + 14, ty + 20);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 11.5px Inter, Segoe UI, sans-serif';
        insights.topTraps.forEach((t, i) => {
          ctx.fillText(`• ${t.tag} (${t.count}× across ${t.studentCount} students)`, pad + 14, ty + 40 + i * 20);
        });
      }

      const fileName = `Fluency_Heatmap_${classLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
      let sharedOrCopied = false;

      await new Promise<void>((resolve) => {
        canvas.toBlob(async (blob) => {
          if (!blob) {
            resolve();
            return;
          }
          try {
            if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
              sharedOrCopied = true;
            }
          } catch {}
          resolve();
        }, 'image/png');
      });

      const link = document.createElement('a');
      link.download = fileName;
      link.href = canvas.toDataURL('image/png');
      link.click();

      alert(
        sharedOrCopied
          ? `✅ WhatsApp Heatmap Exported!\n\n1. Downloaded: ${fileName}\n2. Copied to Clipboard (Ctrl+V in WhatsApp Web).`
          : `✅ WhatsApp Heatmap downloaded as ${fileName}!`
      );
    } catch (e: any) {
      alert(`❌ Export failed: ${e?.message || e}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '1220px',
        minWidth: 0,
        boxSizing: 'border-box',
        margin: '0 auto',
        padding: '12px 12px 24px',
        overflowX: 'hidden',
      }}
    >
      {/* Matte Obsidian Header Banner */}
      <div className="yc-page-banner yc-page-banner--navy" style={{ marginBottom: '12px', flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '11px', fontWeight: 600, color: '#8fb0ca', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
            Isolated Foundation Report · Min 10 Qs/sprint
          </div>
          <h1 style={{ fontSize: 'clamp(1.35rem, 4vw, 1.85rem)' }}>Fluency Drill Lab</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="form-control"
            style={{ width: 'auto', minWidth: '126px', height: '36px', fontSize: '12.5px', borderRadius: '999px' }}
          >
            <option value="all">All Classes</option>
            {(data?.classes || []).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            onClick={() => loadData(selectedClass)}
            className="btn btn-secondary btn-sm"
            style={{ height: '36px', display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '0 13px' }}
          >
            <RefreshCw size={14} />
            Refresh
          </button>
          <button
            onClick={handleExportWhatsApp}
            disabled={exporting || !data || sortedRows.length === 0}
            className="btn btn-primary btn-sm"
            style={{
              height: '36px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '0 14px',
              background: '#166534',
              borderColor: 'rgba(34, 197, 94, 0.35)',
              color: '#dcfce7',
            }}
          >
            <Camera size={14} />
            {exporting ? 'Exporting…' : 'Export WhatsApp'}
          </button>
        </div>
      </div>

      {/* Bento Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px', marginBottom: '12px' }}>
        <div className="yc-bento-stat" style={{ background: 'var(--surface)', cursor: 'default' }}>
          <div className="yc-bento-stat-value">{data?.totalStudents ?? 0}</div>
          <div className="yc-bento-stat-label">Active students</div>
        </div>
        <div className="yc-bento-stat" style={{ background: '#4c1414', borderColor: '#991b1b', cursor: 'default' }}>
          <div className="yc-bento-stat-value" style={{ color: '#fecaca' }}>{insights.notStartedCount}</div>
          <div className="yc-bento-stat-label" style={{ color: '#fca5a5' }}>Not started yet</div>
        </div>
        <div className="yc-bento-stat" style={{ background: '#064e3b', borderColor: '#10b981', cursor: 'default' }}>
          <div className="yc-bento-stat-value" style={{ color: '#a7f3d0' }}>
            {insights.classAvg !== null ? `${insights.classAvg}%` : '—'}
          </div>
          <div className="yc-bento-stat-label" style={{ color: '#6ee7b7' }}>Class cumulative avg</div>
        </div>
        <div className="yc-bento-stat yc-bento-stat--plum" style={{ cursor: 'default' }}>
          <div className="yc-bento-stat-value" style={{ color: '#d2cde0' }}>{insights.masteredCount}</div>
          <div className="yc-bento-stat-label" style={{ color: '#9f96b3' }}>
            Students at 90%+ · {insights.totalQuestionsAll} Qs
          </div>
        </div>
      </div>

      {/* Class-Wide Top Mistake Traps Insight Banner */}
      {insights.topTraps.length > 0 && (
        <div
          style={{
            background: 'var(--yc-terra-bg)',
            border: '1px solid rgba(196, 126, 110, 0.28)',
            borderRadius: '18px',
            padding: '12px 16px',
            marginBottom: '12px',
          }}
        >
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#f3c1b5', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
            Board Review Insight · Top Class Mistake Traps
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {insights.topTraps.map((t) => (
              <div key={t.tag} style={{ fontSize: '12.5px', color: 'var(--text)', display: 'flex', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <span>• {t.tag}</span>
                <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#fca5a5' }}>
                  {t.count}× across {t.studentCount} {t.studentCount === 1 ? 'student' : 'students'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Color Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px', fontSize: '11px', color: 'var(--text-muted)' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#7f1d1d' }} /> Not started / &lt;45%</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#92400e' }} /> 45–64%</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#3f6212' }} /> 65–79%</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#166534' }} /> 80–89%</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#065f46' }} /> 90–100%</span>
        </div>
        <span>Swipe horizontally on mobile →</span>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: '16px', border: '1px solid var(--danger-border)', background: 'var(--danger-bg)', color: 'var(--danger)', marginBottom: '12px', fontSize: '13px' }}>
          {error}
        </div>
      )}

      {/* Smooth Touch Horizontal Scroll Table Wrapper */}
      <div
        className="table-container"
        data-no-swipe
        style={{
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          overflowX: 'auto',
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-x pan-y',
          borderRadius: '20px',
        }}
      >
        <table style={{ width: 'max-content', minWidth: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '11px 12px', position: 'sticky', left: 0, zIndex: 2, background: 'var(--surface-2)', minWidth: '150px' }}>
                Student
              </th>
              <th style={{ textAlign: 'left', padding: '11px 8px' }}>Class</th>
              {FLUENCY_SKILLS.map((sk) => (
                <th key={sk.id} style={{ padding: '11px 8px', textAlign: 'center', minWidth: '116px' }}>
                  {sk.icon} {sk.shortTitle}
                </th>
              ))}
              <th style={{ padding: '11px 10px', textAlign: 'center', minWidth: '108px' }}>Cumulative</th>
              <th style={{ padding: '11px 10px', textAlign: 'right', minWidth: '88px' }}>Total Qs</th>
              <th style={{ padding: '11px 12px', textAlign: 'right', minWidth: '90px' }}>Last Active</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data ? (
              <tr>
                <td colSpan={9} style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  Loading Fluency Lab heatmap…
                </td>
              </tr>
            ) : sortedRows.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ padding: '28px', textAlign: 'center', fontSize: '13px', color: 'var(--text-muted)' }}>
                  No active students found for this filter.
                </td>
              </tr>
            ) : (
              sortedRows.map((row, idx) => {
                const cumHas = row.totalAttempts > 0;
                const cumPal = getHeatPalette(row.overallAccuracy, cumHas);
                return (
                  <tr key={`${row.name}-${idx}`}>
                    <td
                      style={{
                        padding: '9px 12px',
                        fontWeight: 600,
                        fontSize: '12.5px',
                        color: 'var(--text-white)',
                        position: 'sticky',
                        left: 0,
                        zIndex: 1,
                        background: 'var(--surface)',
                        borderRight: '1px solid var(--border-light)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {row.name}
                    </td>
                    <td style={{ padding: '9px 8px', fontSize: '11.5px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {row.className}
                    </td>
                    {FLUENCY_SKILLS.map((sk) => {
                      const rec = row.skills?.[sk.id];
                      const hasAtt = Boolean(rec && rec.attempts > 0);
                      const pal = getHeatPalette(hasAtt ? rec.accuracy : null, hasAtt);
                      return (
                        <td key={sk.id} style={{ padding: '6px', textAlign: 'center' }}>
                          <button
                            onClick={() =>
                              hasAtt && rec
                                ? setSelectedDetail({ studentName: row.name, skillTitle: sk.title, record: rec })
                                : null
                            }
                            style={{
                              width: '100%',
                              minWidth: '106px',
                              padding: '7px 8px',
                              borderRadius: '11px',
                              border: `1px solid ${pal.border}`,
                              background: pal.bg,
                              color: pal.color,
                              fontSize: '11.5px',
                              fontWeight: 700,
                              cursor: hasAtt ? 'pointer' : 'default',
                            }}
                          >
                            {hasAtt && rec ? (
                              <>
                                <div>L{rec.level} · {rec.accuracy}%</div>
                                <div style={{ fontSize: '10px', opacity: 0.9, fontWeight: 500 }}>
                                  {rec.attempts} Qs{(rec.rapidGuessCount || 0) > 0 ? ` · ⚡${rec.rapidGuessCount}` : ''}
                                </div>
                              </>
                            ) : (
                              'Not started'
                            )}
                          </button>
                        </td>
                      );
                    })}
                    <td style={{ padding: '6px', textAlign: 'center' }}>
                      <div
                        style={{
                          padding: '7px 10px',
                          borderRadius: '11px',
                          border: `1px solid ${cumPal.border}`,
                          background: cumPal.bg,
                          color: cumPal.color,
                          fontSize: '12px',
                          fontWeight: 800,
                        }}
                      >
                        {cumHas ? `${row.overallAccuracy}%` : '0%'}
                      </div>
                    </td>
                    <td style={{ padding: '9px 10px', textAlign: 'right', fontSize: '12px', fontWeight: 700, color: 'var(--text-white)' }}>
                      {row.totalAttempts}
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'right', fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {formatRelativeIST(row.updatedAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {sortedRows.length > 0 && (
            <tfoot>
              <tr style={{ background: 'var(--surface-2)', borderTop: '1px solid var(--border)' }}>
                <td colSpan={2} style={{ padding: '10px 12px', fontWeight: 700, fontSize: '12px', color: 'var(--text-white)', position: 'sticky', left: 0, background: 'var(--surface-2)' }}>
                  Class Average
                </td>
                {FLUENCY_SKILLS.map((sk) => {
                  const avg = insights.skillAverages[sk.id];
                  const pal = getHeatPalette(avg, avg !== null);
                  return (
                    <td key={sk.id} style={{ padding: '6px', textAlign: 'center' }}>
                      <div style={{ padding: '6px 8px', borderRadius: '10px', background: pal.bg, border: `1px solid ${pal.border}`, color: pal.color, fontSize: '11.5px', fontWeight: 700 }}>
                        {avg !== null ? `${avg}%` : '—'}
                      </div>
                    </td>
                  );
                })}
                <td style={{ padding: '6px', textAlign: 'center' }}>
                  {(() => {
                    const pal = getHeatPalette(insights.classAvg, insights.classAvg !== null);
                    return (
                      <div style={{ padding: '6px 8px', borderRadius: '10px', background: pal.bg, border: `1px solid ${pal.border}`, color: pal.color, fontSize: '12px', fontWeight: 800 }}>
                        {insights.classAvg !== null ? `${insights.classAvg}%` : '—'}
                      </div>
                    );
                  })()}
                </td>
                <td style={{ padding: '10px 10px', textAlign: 'right', fontSize: '12px', fontWeight: 700, color: 'var(--text-white)' }}>
                  {insights.totalQuestionsAll}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'right', fontSize: '11px', color: 'var(--text-muted)' }}>
                  {insights.rapidGuessTotal > 0 ? `⚡${insights.rapidGuessTotal} fast` : '—'}
                </td>
              </tr>
            </tfoot>
          )}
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
                Level {selectedDetail.record.level} · {selectedDetail.record.correct}/{selectedDetail.record.attempts} correct ({selectedDetail.record.accuracy}%) · Avg{' '}
                {selectedDetail.record.attempts > 0
                  ? `${Math.round((selectedDetail.record.totalTimeSec || 0) / selectedDetail.record.attempts)}s/Q`
                  : '—'} · Best Streak: {selectedDetail.record.bestStreak}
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
