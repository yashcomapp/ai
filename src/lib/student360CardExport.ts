/**
 * High-Resolution Bilingual Light-Theme WhatsApp Card Exporter for Student 360° Report.
 * Uses `loadHtml2Canvas` (same engine as Exam Report & SQ Dossier cards)
 * for crisp SVG bento rings, clean print-ready contrast, and Devanagari/Marathi typography.
 */
import { loadHtml2Canvas } from '@/lib/lqCardExport';

export interface Student360CardInput {
  studentName: string;
  batchName: string;
  generatedAtIST: string;
  sq: { total: number; tierLabel?: string; tierColor?: string } | null;
  pq: { total: number; tierLabel?: string; tierColor?: string } | null;
  practiceEffort?: {
    effortsPercent: number;
    rushedCount: number;
    tier?: 'selfStarter' | 'needsPush' | 'careless';
    label: string;
    color: string;
    parentHint: string;
  } | null;
  exams: {
    present: number;
    absent: number;
    total: number;
    averagePercentage: number;
    absentPercentage: number;
    subjects: Array<{
      subject: string;
      present: number;
      absent: number;
      total: number;
      avgPct: number;
    }>;
  };
  mastery: {
    lqScore: number;
    totalTopics: number;
    masteredCount: number;
    readyCount: number;
    practicingCount: number;
    needsAttentionCount: number;
    subjects: Array<{
      subject: string;
      total: number;
      mastered: number;
      ready: number;
      masteryPct: number;
    }>;
  };
  attendance: {
    totalDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    lateDays: number;
    attendancePercentage: number;
  };
  feedbackCount: number;
  latestFeedbackNote: string;
  /** Optional pre-filled message for native mobile Share Sheet / WhatsApp caption */
  shareText?: string;
  /** Optional wa.me URL to auto-open on desktop after copying the PNG to clipboard */
  openParentWaUrl?: string | null;
}

function buildRingSvg(pct: number, fg: string, track: string, textColor: string, size = 54): string {
  const safe = Math.max(0, Math.min(100, Math.round(pct)));
  const r = 22;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - safe / 100);
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 56 56" style="flex-shrink:0;">
      <circle cx="28" cy="28" r="${r}" fill="none" stroke="${track}" stroke-width="6"></circle>
      <circle cx="28" cy="28" r="${r}" fill="none" stroke="${fg}" stroke-width="6"
        stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
        stroke-linecap="round" transform="rotate(-90 28 28)"></circle>
      <text x="50%" y="52%" dominant-baseline="central" text-anchor="middle"
        fill="${textColor}" font-size="13.5" font-weight="800">${safe}%</text>
    </svg>
  `;
}

// Semantic score-driven light-mode palettes (NEVER index-based!)
// Higher score % = better: >=80% Green, 50-79% Amber, <50% Red
function getLightScorePalette(scorePct: number) {
  const safe = Number(scorePct) || 0;
  if (safe >= 80) {
    return { bg: '#ecfdf5', fg: '#059669', tr: '#d1fae5', bd: '#6ee7b7', tx: '#064e3b', sub: '#047857' };
  }
  if (safe >= 50) {
    return { bg: '#fffbeb', fg: '#d97706', tr: '#fef3c7', bd: '#fcd34d', tx: '#78350f', sub: '#b45309' };
  }
  return { bg: '#fef2f2', fg: '#dc2626', tr: '#fee2e2', bd: '#fca5a5', tx: '#7f1d1d', sub: '#b91c1c' };
}

export async function exportStudent360WhatsAppCard(
  input: Student360CardInput
): Promise<{ copied: boolean; shared: boolean; openedWa: boolean; fileName: string }> {
  const html2canvas = await loadHtml2Canvas();
  if (!html2canvas) {
    throw new Error('Could not initialize image generator.');
  }

  const W = 1120;
  const pct = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  const escapeHtml = (str: string) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const sqBadge = input.sq
    ? `<span style="display:inline-flex;align-items:center;padding:7px 16px;border-radius:999px;background:#ffffff;border:2px solid #2563eb;color:#1e3a8a;font-size:18px;font-weight:800;box-shadow:0 2px 6px rgba(15,23,42,0.08);">SQ: ${Math.round(input.sq.total)}%</span>`
    : '';
  const pqBadge = input.pq
    ? `<span style="display:inline-flex;align-items:center;padding:7px 16px;border-radius:999px;background:#ffffff;border:2px solid #7c3aed;color:#4c1d95;font-size:18px;font-weight:800;box-shadow:0 2px 6px rgba(15,23,42,0.08);">PQ: ${Math.round(input.pq.total)}%</span>`
    : '';

  const absentPct = input.exams.absentPercentage;
  const hasAbsences = input.exams.absent > 0;
  const absentBannerBg = hasAbsences ? '#fef2f2' : '#ecfdf5';
  const absentBannerBorder = hasAbsences ? '#dc2626' : '#059669';
  const absentBannerText = hasAbsences ? '#991b1b' : '#065f46';
  const absentBannerSub = hasAbsences ? '#b91c1c' : '#047857';
  const absentBannerLabel = hasAbsences
    ? 'EXAM ABSENTEEISM / परीक्षा गैरहजेरी'
    : 'PERFECT EXAM ATTENDANCE / उत्कृष्ट परीक्षा उपस्थिती';

  // Section 1: Subject-wise exam cards in 1 horizontal row
  const examSubjHtml = input.exams.subjects.length > 0
    ? `
      <div style="display:grid;grid-template-columns:repeat(${Math.min(input.exams.subjects.length, 4)},minmax(0,1fr));gap:10px;margin-top:10px;">
        ${input.exams.subjects.map((s, i) => {
          const p = getLightScorePalette(s.avgPct);
          const absTag = s.absent > 0
            ? `<span style="color:#dc2626;font-weight:800;"> · ${pct(s.absent, s.total)}% absent</span>`
            : '';
          return `
            <div style="background:${p.bg};border:1.5px solid ${p.bd};border-radius:14px;padding:10px 12px;display:flex;align-items:center;gap:10px;">
              ${buildRingSvg(s.avgPct, p.fg, p.tr, p.tx, 52)}
              <div style="min-width:0;flex:1;">
                <div style="font-size:13px;font-weight:800;color:${p.tx};line-height:1.2;word-break:break-word;">${escapeHtml(s.subject)}</div>
                <div style="font-size:11px;font-weight:600;color:${p.sub};margin-top:3px;">${s.present}/${s.total} present${absTag}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `
    : '';

  // Section 2: Subject-wise mastery cards in 1 horizontal row
  const masterySubjHtml = input.mastery.subjects.length > 0
    ? `
      <div style="display:grid;grid-template-columns:repeat(${Math.min(input.mastery.subjects.length, 4)},minmax(0,1fr));gap:10px;margin-top:10px;">
        ${input.mastery.subjects.map((s, i) => {
          const p = getLightScorePalette(s.masteryPct);
          return `
            <div style="background:${p.bg};border:1.5px solid ${p.bd};border-radius:14px;padding:10px 12px;display:flex;align-items:center;gap:10px;">
              ${buildRingSvg(s.masteryPct, p.fg, p.tr, p.tx, 52)}
              <div style="min-width:0;flex:1;">
                <div style="font-size:13px;font-weight:800;color:${p.tx};line-height:1.2;word-break:break-word;">${escapeHtml(s.subject)}</div>
                <div style="font-size:11px;font-weight:600;color:${p.sub};margin-top:3px;">${s.mastered + s.ready}/${s.total} ready/mastered</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `
    : '';

  const effort = input.practiceEffort;
  const effortVal = effort ? `${effort.effortsPercent}%` : '—';
  const effortSub = effort ? `${effort.label}${effort.rushedCount > 0 ? ` · ${effort.rushedCount} rushed` : ''}` : 'No data';
  const effortTone = !effort
    ? { bg: '#f8fafc', bd: '#cbd5e1', tx: '#334155', sub: '#475569' }
    : effort.tier === 'selfStarter'
      ? { bg: '#ecfdf5', bd: '#6ee7b7', tx: '#065f46', sub: '#047857' }
      : effort.tier === 'careless'
        ? { bg: '#fef2f2', bd: '#fca5a5', tx: '#991b1b', sub: '#b91c1c' }
        : { bg: '#fffbeb', bd: '#fcd34d', tx: '#92400e', sub: '#b45309' };

  const latestNoteBlock = input.latestFeedbackNote
    ? `
      <div style="margin-top:10px;padding:12px 14px;border-radius:12px;background:#f8fafc;border:1.5px solid #e2e8f0;border-left:4px solid #2563eb;color:#0f172a;font-size:13.5px;line-height:1.45;">
        <span style="color:#1e3a8a;font-weight:800;font-size:11.5px;text-transform:uppercase;letter-spacing:0.5px;">Latest Teacher Note / नवीनतम शिक्षक अभिप्राय:</span>
        <div style="margin-top:4px;font-weight:600;color:#1e293b;">${escapeHtml(input.latestFeedbackNote.slice(0, 220))}${input.latestFeedbackNote.length > 220 ? '…' : ''}</div>
      </div>
    `
    : '';

  const html = `
    <div style="
      width:${W}px;
      padding:28px 30px 24px;
      background:#f1f5f9;
      color:#0f172a;
      font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Devanagari','Mangal',sans-serif;
      box-sizing:border-box;
    ">
      <!-- Header Banner -->
      <div style="
        background:linear-gradient(135deg,#1e3a8a 0%,#2563eb 100%);
        border-radius:20px;
        padding:20px 24px;
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:16px;
        margin-bottom:14px;
        box-shadow:0 6px 18px rgba(30,58,138,0.18);
      ">
        <div>
          <div style="font-size:12px;font-weight:800;color:#bfdbfe;letter-spacing:1px;text-transform:uppercase;">
            YASHCOM LEARNING OS  •  STUDENT 360° REPORT / समग्र प्रगती अहवाल
          </div>
          <div style="font-size:32px;font-weight:800;color:#ffffff;margin-top:4px;line-height:1.15;">
            ${escapeHtml(input.studentName)}
          </div>
          <div style="font-size:14px;font-weight:600;color:#dbeafe;margin-top:4px;">
            ${escapeHtml(input.batchName)}  •  ${escapeHtml(input.generatedAtIST)}
          </div>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
          ${sqBadge}
          ${pqBadge}
        </div>
      </div>

      <!-- Top Overall 4-KPI Strip (1 Line) -->
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px;">
        <div style="background:#eff6ff;border:1.5px solid #bfdbfe;border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.5px;">Exams / परीक्षा</div>
          <div style="font-size:34px;font-weight:800;color:#1e3a8a;line-height:1.1;margin-top:4px;">${input.exams.present > 0 ? `${input.exams.averagePercentage}%` : '—'}</div>
          <div style="font-size:12px;font-weight:600;color:#1d4ed8;margin-top:4px;">${input.exams.present}P / ${input.exams.absent}A (${input.exams.total} total)</div>
        </div>
        <div style="background:#f5f3ff;border:1.5px solid #ddd6fe;border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:#6d28d9;text-transform:uppercase;letter-spacing:0.5px;">Topic Mastery / प्रभुत्व</div>
          <div style="font-size:34px;font-weight:800;color:#4c1d95;line-height:1.1;margin-top:4px;">${input.mastery.totalTopics > 0 ? `${input.mastery.lqScore}%` : '—'}</div>
          <div style="font-size:12px;font-weight:600;color:#6d28d9;margin-top:4px;">${input.mastery.masteredCount + input.mastery.readyCount}/${input.mastery.totalTopics} ready/mastered</div>
        </div>
        <div style="background:${effortTone.bg};border:1.5px solid ${effortTone.bd};border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:${effortTone.sub};text-transform:uppercase;letter-spacing:0.5px;">Practice Effort / प्रयत्न</div>
          <div style="font-size:34px;font-weight:800;color:${effortTone.tx};line-height:1.1;margin-top:4px;">${effortVal}</div>
          <div style="font-size:12px;font-weight:700;color:${effortTone.sub};margin-top:4px;">${escapeHtml(effortSub)}</div>
        </div>
        <div style="background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:#047857;text-transform:uppercase;letter-spacing:0.5px;">Attendance / उपस्थिती</div>
          <div style="font-size:34px;font-weight:800;color:#064e3b;line-height:1.1;margin-top:4px;">${input.attendance.totalDays > 0 ? `${input.attendance.attendancePercentage}%` : '—'}</div>
          <div style="font-size:12px;font-weight:600;color:#047857;margin-top:4px;">${input.attendance.presentDays}P / ${input.attendance.absentDays}A / ${input.attendance.leaveDays}L</div>
        </div>
      </div>

      <!-- PROMINENT EXAM ABSENTEEISM PERCENTAGE BANNER (NO LISTING) -->
      <div style="
        background:${absentBannerBg};
        border:2.5px solid ${absentBannerBorder};
        border-radius:16px;
        padding:14px 20px;
        display:flex;
        justify-content:space-between;
        align-items:center;
        margin-bottom:14px;
      ">
        <div>
          <div style="font-size:13.5px;font-weight:900;color:${absentBannerText};letter-spacing:0.6px;text-transform:uppercase;">
            ${hasAbsences ? '🚨 ' : '✅ '}${absentBannerLabel}
          </div>
          <div style="font-size:12.5px;font-weight:600;color:${absentBannerSub};margin-top:3px;">
            ${hasAbsences
              ? `${input.exams.absent} out of ${input.exams.total} exams missed  •  नियमित परीक्षा देणे आवश्यक आहे`
              : `All ${input.exams.total} conducted exams attempted  •  सर्व परीक्षा वेळेवर दिल्या`}
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:40px;font-weight:900;color:${hasAbsences ? '#dc2626' : '#059669'};line-height:1;">
            ${absentPct}%
          </div>
          <div style="font-size:11px;font-weight:800;color:${absentBannerSub};text-transform:uppercase;letter-spacing:0.5px;">
            Absent / गैरहजेरी
          </div>
        </div>
      </div>

      <!-- SECTION 1: EXAM REGISTER BENTO CARDS (1 LINE) -->
      <div style="background:#ffffff;border:1.5px solid #e2e8f0;border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:0 2px 6px rgba(15,23,42,0.04);">
        <div style="font-size:12px;font-weight:800;color:#1e3a8a;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
          📝 EXAM REGISTER SUMMARY / परीक्षा सारांश
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
          <div style="background:#ecfdf5;border:1.5px solid #a7f3d0;border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:11.5px;font-weight:700;color:#047857;">Present / हजर</div>
              <div style="font-size:26px;font-weight:800;color:#064e3b;line-height:1.1;margin-top:2px;">${input.exams.present}</div>
            </div>
            <div style="font-size:19px;font-weight:800;color:#059669;">${pct(input.exams.present, input.exams.total)}%</div>
          </div>
          <div style="background:${hasAbsences ? '#fef2f2' : '#f8fafc'};border:1.5px solid ${hasAbsences ? '#fca5a5' : '#e2e8f0'};border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:11.5px;font-weight:700;color:${hasAbsences ? '#b91c1c' : '#64748b'};">Absent / गैरहजर</div>
              <div style="font-size:26px;font-weight:800;color:${hasAbsences ? '#991b1b' : '#334155'};line-height:1.1;margin-top:2px;">${input.exams.absent}</div>
            </div>
            <div style="font-size:19px;font-weight:800;color:${hasAbsences ? '#dc2626' : '#64748b'};">${absentPct}%</div>
          </div>
          <div style="background:#eff6ff;border:1.5px solid #bfdbfe;border-radius:14px;padding:11px 14px;">
            <div style="font-size:11.5px;font-weight:700;color:#1d4ed8;">Total Exams / एकूण</div>
            <div style="font-size:26px;font-weight:800;color:#1e3a8a;line-height:1.1;margin-top:2px;">${input.exams.total}</div>
          </div>
          <div style="background:#f5f3ff;border:1.5px solid #ddd6fe;border-radius:14px;padding:11px 14px;">
            <div style="font-size:11.5px;font-weight:700;color:#6d28d9;">Average / सरासरी</div>
            <div style="font-size:26px;font-weight:800;color:#4c1d95;line-height:1.1;margin-top:2px;">${input.exams.present > 0 ? `${input.exams.averagePercentage}%` : '—'}</div>
          </div>
        </div>
        ${examSubjHtml}
      </div>

      <!-- SECTION 2: LEARNING / TOPIC MASTERY BENTO CARDS (1 LINE) -->
      <div style="background:#ffffff;border:1.5px solid #e2e8f0;border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:0 2px 6px rgba(15,23,42,0.04);">
        <div style="font-size:12px;font-weight:800;color:#4c1d95;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
          📚 TOPIC MASTERY BREAKDOWN / घटकनिहाय प्रभुत्व (${input.mastery.totalTopics} Topics)
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
          <div style="background:#ecfdf5;border:1.5px solid #6ee7b7;border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#065f46;">🟢 Mastered</div>
              <div style="font-size:26px;font-weight:800;color:#064e3b;line-height:1.1;margin-top:2px;">${input.mastery.masteredCount}</div>
              <div style="font-size:10.5px;color:#047857;">Exam verified</div>
            </div>
            <div style="font-size:21px;font-weight:800;color:#059669;">${pct(input.mastery.masteredCount, input.mastery.totalTopics)}%</div>
          </div>
          <div style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#1e3a8a;">🔵 Ready</div>
              <div style="font-size:26px;font-weight:800;color:#1e3a8a;line-height:1.1;margin-top:2px;">${input.mastery.readyCount}</div>
              <div style="font-size:10.5px;color:#1d4ed8;">Prove in exam</div>
            </div>
            <div style="font-size:21px;font-weight:800;color:#2563eb;">${pct(input.mastery.readyCount, input.mastery.totalTopics)}%</div>
          </div>
          <div style="background:#fffbeb;border:1.5px solid #fcd34d;border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#92400e;">🟡 Practice</div>
              <div style="font-size:26px;font-weight:800;color:#78350f;line-height:1.1;margin-top:2px;">${input.mastery.practicingCount}</div>
              <div style="font-size:10.5px;color:#b45309;">In progress</div>
            </div>
            <div style="font-size:21px;font-weight:800;color:#d97706;">${pct(input.mastery.practicingCount, input.mastery.totalTopics)}%</div>
          </div>
          <div style="background:#fef2f2;border:1.5px solid #fca5a5;border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#991b1b;">🔴 Focus</div>
              <div style="font-size:26px;font-weight:800;color:#7f1d1d;line-height:1.1;margin-top:2px;">${input.mastery.needsAttentionCount}</div>
              <div style="font-size:10.5px;color:#b91c1c;">Needs review</div>
            </div>
            <div style="font-size:21px;font-weight:800;color:#dc2626;">${pct(input.mastery.needsAttentionCount, input.mastery.totalTopics)}%</div>
          </div>
        </div>
        ${masterySubjHtml}
      </div>

      <!-- SECTION 3: CLASS ATTENDANCE & FEEDBACK -->
      <div style="background:#ffffff;border:1.5px solid #e2e8f0;border-radius:18px;padding:14px 16px;margin-bottom:14px;box-shadow:0 2px 6px rgba(15,23,42,0.04);">
        <div style="font-size:12px;font-weight:800;color:#065f46;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
          🗓️ CLASS ATTENDANCE & FEEDBACK / वर्ग उपस्थिती आणि अभिप्राय
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;">
          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#059669;">${input.attendance.presentDays}</div>
            <div style="font-size:11px;font-weight:600;color:#047857;">Present / हजर</div>
          </div>
          <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#dc2626;">${input.attendance.absentDays}</div>
            <div style="font-size:11px;font-weight:600;color:#b91c1c;">Absent / गैरहजर</div>
          </div>
          <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#d97706;">${input.attendance.leaveDays}</div>
            <div style="font-size:11px;font-weight:600;color:#b45309;">Leaves / रजा</div>
          </div>
          <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#2563eb;">${input.attendance.lateDays}</div>
            <div style="font-size:11px;font-weight:600;color:#1d4ed8;">Late / उशीर</div>
          </div>
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#0f172a;">${input.feedbackCount}</div>
            <div style="font-size:11px;font-weight:600;color:#475569;">Notes / अभिप्राय</div>
          </div>
        </div>
        ${latestNoteBlock}
      </div>

      <!-- Bilingual Footer -->
      <div style="border-top:1.5px solid #cbd5e1;padding-top:12px;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#475569;font-weight:600;">
        <span><strong style="color:#0f172a;">YASHCOM FOUNDATION, SHEGAON</strong> • Student 360° Parent Report</span>
        <span>विद्यार्थ्याचा समग्र प्रगती अहवाल • Confidential</span>
      </div>
    </div>
  `;

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-10000px';
  container.style.top = '0';
  container.style.zIndex = '-1';
  container.innerHTML = html;
  document.body.appendChild(container);

  try {
    const target = container.firstElementChild as HTMLElement;
    const canvas = await html2canvas(target, {
      scale: 2,
      backgroundColor: '#f1f5f9',
      useCORS: true,
      logging: false,
    });

    const blob: Blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b: Blob | null) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
    );

    const safeName = input.studentName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Student360_${safeName}_${input.generatedAtIST}.png`;

    // Always copy PNG to clipboard on desktop so Ctrl+V pastes the image directly in WhatsApp Web
    let copied = false;
    try {
      if (navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new (window as any).ClipboardItem({ 'image/png': blob })]);
        copied = true;
      }
    } catch {}

    // Mobile/Tablet: use native Web Share API with the PNG file attached (opens WhatsApp directly with image!)
    let shared = false;
    try {
      const pngFile = new File([blob], fileName, { type: 'image/png' });
      const nav = navigator as any;
      if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [pngFile] })) {
        await nav.share({
          files: [pngFile],
          title: `Student 360° Report — ${input.studentName}`,
          text: input.shareText || `Student 360° Report for ${input.studentName}`,
        });
        shared = true;
      }
    } catch (shareErr: any) {
      // User dismissed share sheet — do not treat as fatal error
      if (shareErr?.name === 'AbortError') {
        return { copied, shared: false, openedWa: false, fileName };
      }
    }

    // Download PNG backup if not shared via native sheet
    if (!shared) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // Desktop: auto-open the parent's WhatsApp Web chat right after copying the PNG
    let openedWa = false;
    if (!shared && input.openParentWaUrl) {
      try {
        const win = window.open(input.openParentWaUrl, '_blank', 'noopener,noreferrer');
        openedWa = Boolean(win);
      } catch {}
    }

    return { copied, shared, openedWa, fileName };
  } finally {
    document.body.removeChild(container);
  }
}
