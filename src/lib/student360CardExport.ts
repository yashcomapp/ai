/**
 * High-Resolution Bilingual WhatsApp Card Exporter for Student 360° Report.
 * Uses `loadHtml2Canvas` (same engine as Exam Report & SQ Dossier cards)
 * for crisp SVG bento rings and Devanagari/Marathi typography.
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
}

function buildRingSvg(pct: number, fg: string, track: string, textColor: string, size = 56): string {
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

const PALETTES = [
  { bg: '#13221b', fg: '#5fa07b', tr: '#233a30', bd: 'rgba(95,160,123,0.32)', tx: '#cddbd2', sub: '#8fa698' },
  { bg: '#1c1829', fg: '#9a86ba', tr: '#312b44', bd: 'rgba(154,134,186,0.32)', tx: '#d2cde0', sub: '#9f96b3' },
  { bg: '#261b18', fg: '#c47e6e', tr: '#3f2c27', bd: 'rgba(196,126,110,0.32)', tx: '#dfd0cb', sub: '#a8918a' },
  { bg: '#152232', fg: '#7da5c4', tr: '#243a54', bd: 'rgba(125,165,196,0.32)', tx: '#d2dce8', sub: '#9bb0c9' },
];

export async function exportStudent360WhatsAppCard(input: Student360CardInput): Promise<{ copied: boolean; fileName: string }> {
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
    ? `<span style="display:inline-flex;align-items:center;padding:6px 16px;border-radius:999px;background:rgba(14,17,22,0.7);border:2px solid ${input.sq.tierColor || '#7da5c4'};color:${input.sq.tierColor || '#d2dce8'};font-size:18px;font-weight:800;">SQ: ${Math.round(input.sq.total)}%</span>`
    : '';
  const pqBadge = input.pq
    ? `<span style="display:inline-flex;align-items:center;padding:6px 16px;border-radius:999px;background:rgba(14,17,22,0.7);border:2px solid ${input.pq.tierColor || '#9a86ba'};color:${input.pq.tierColor || '#d2cde0'};font-size:18px;font-weight:800;">PQ: ${Math.round(input.pq.total)}%</span>`
    : '';

  const absentPct = input.exams.absentPercentage;
  const hasAbsences = input.exams.absent > 0;
  const absentBannerBg = hasAbsences ? 'linear-gradient(135deg,#3d1a1a 0%,#2b1315 100%)' : 'linear-gradient(135deg,#13291f 0%,#10221a 100%)';
  const absentBannerBorder = hasAbsences ? '#e06c6c' : '#5fa07b';
  const absentBannerColor = hasAbsences ? '#ffcccc' : '#c6ebd5';
  const absentBannerLabel = hasAbsences
    ? `EXAM ABSENTEEISM / परीक्षा गैरहजेरी`
    : `PERFECT EXAM ATTENDANCE / उत्कृष्ट परीक्षा उपस्थिती`;

  // Section 1: Subject-wise exam cards in 1 horizontal row
  const examSubjHtml = input.exams.subjects.length > 0
    ? `
      <div style="display:grid;grid-template-columns:repeat(${Math.min(input.exams.subjects.length, 4)},minmax(0,1fr));gap:10px;margin-top:10px;">
        ${input.exams.subjects.map((s, i) => {
          const p = PALETTES[i % PALETTES.length];
          const absTag = s.absent > 0
            ? `<span style="color:#f28b82;font-weight:800;"> · ${pct(s.absent, s.total)}% absent</span>`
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
          const p = PALETTES[(i + 1) % PALETTES.length];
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
  const effortColor = effort?.color || '#d2dce8';

  const latestNoteBlock = input.latestFeedbackNote
    ? `
      <div style="margin-top:10px;padding:12px 14px;border-radius:12px;background:#141923;border:1px solid rgba(255,255,255,0.09);color:#e2e8f0;font-size:13.5px;line-height:1.45;">
        <span style="color:#9bb0c9;font-weight:800;font-size:11.5px;text-transform:uppercase;letter-spacing:0.5px;">Latest Teacher Note / नवीनतम शिक्षक अभिप्राय:</span>
        <div style="margin-top:4px;font-weight:600;">${escapeHtml(input.latestFeedbackNote.slice(0, 220))}${input.latestFeedbackNote.length > 220 ? '…' : ''}</div>
      </div>
    `
    : '';

  const html = `
    <div style="
      width:${W}px;
      padding:28px 30px 24px;
      background:#0e1116;
      color:#f1f5f9;
      font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Devanagari','Mangal',sans-serif;
      box-sizing:border-box;
    ">
      <!-- Header Banner -->
      <div style="
        background:linear-gradient(135deg,#1d2d47 0%,#152032 100%);
        border:1.5px solid rgba(125,165,196,0.32);
        border-radius:20px;
        padding:20px 24px;
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:16px;
        margin-bottom:14px;
      ">
        <div>
          <div style="font-size:12px;font-weight:800;color:#9bb0c9;letter-spacing:1px;text-transform:uppercase;">
            YASHCOM LEARNING OS  •  STUDENT 360° REPORT / समग्र प्रगती अहवाल
          </div>
          <div style="font-size:32px;font-weight:800;color:#ffffff;margin-top:4px;line-height:1.15;">
            ${escapeHtml(input.studentName)}
          </div>
          <div style="font-size:14px;font-weight:600;color:#9bb0c9;margin-top:4px;">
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
        <div style="background:#152232;border:1.5px solid rgba(125,165,196,0.28);border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:#9bb0c9;text-transform:uppercase;letter-spacing:0.5px;">Exams / परीक्षा</div>
          <div style="font-size:34px;font-weight:800;color:#d2dce8;line-height:1.1;margin-top:4px;">${input.exams.present > 0 ? `${input.exams.averagePercentage}%` : '—'}</div>
          <div style="font-size:12px;font-weight:600;color:#9bb0c9;margin-top:4px;">${input.exams.present}P / ${input.exams.absent}A (${input.exams.total} total)</div>
        </div>
        <div style="background:#1c1829;border:1.5px solid rgba(154,134,186,0.28);border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:#9f96b3;text-transform:uppercase;letter-spacing:0.5px;">Topic Mastery / प्रभुत्व</div>
          <div style="font-size:34px;font-weight:800;color:#d2cde0;line-height:1.1;margin-top:4px;">${input.mastery.totalTopics > 0 ? `${input.mastery.lqScore}%` : '—'}</div>
          <div style="font-size:12px;font-weight:600;color:#9f96b3;margin-top:4px;">${input.mastery.masteredCount + input.mastery.readyCount}/${input.mastery.totalTopics} ready/mastered</div>
        </div>
        <div style="background:#1a1b22;border:1.5px solid ${effortColor}55;border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:${effortColor};text-transform:uppercase;letter-spacing:0.5px;">Practice Effort / प्रयत्न</div>
          <div style="font-size:34px;font-weight:800;color:${effortColor};line-height:1.1;margin-top:4px;">${effortVal}</div>
          <div style="font-size:12px;font-weight:700;color:${effortColor};margin-top:4px;">${escapeHtml(effortSub)}</div>
        </div>
        <div style="background:#13221b;border:1.5px solid rgba(95,160,123,0.28);border-radius:16px;padding:14px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:#8fa698;text-transform:uppercase;letter-spacing:0.5px;">Attendance / उपस्थिती</div>
          <div style="font-size:34px;font-weight:800;color:#cddbd2;line-height:1.1;margin-top:4px;">${input.attendance.totalDays > 0 ? `${input.attendance.attendancePercentage}%` : '—'}</div>
          <div style="font-size:12px;font-weight:600;color:#8fa698;margin-top:4px;">${input.attendance.presentDays}P / ${input.attendance.absentDays}A / ${input.attendance.leaveDays}L</div>
        </div>
      </div>

      <!-- PROMINENT EXAM ABSENTEEISM PERCENTAGE BANNER (NO LISTING) -->
      <div style="
        background:${absentBannerBg};
        border:2px solid ${absentBannerBorder};
        border-radius:16px;
        padding:14px 20px;
        display:flex;
        justify-content:space-between;
        align-items:center;
        margin-bottom:16px;
      ">
        <div>
          <div style="font-size:13px;font-weight:900;color:${absentBannerColor};letter-spacing:0.6px;text-transform:uppercase;">
            ${hasAbsences ? '🚨 ' : '✅ '}${absentBannerLabel}
          </div>
          <div style="font-size:12.5px;font-weight:600;color:${absentBannerColor};opacity:0.9;margin-top:3px;">
            ${hasAbsences
              ? `${input.exams.absent} out of ${input.exams.total} exams missed  •  नियमित परीक्षा देणे आवश्यक आहे`
              : `All ${input.exams.total} conducted exams attempted  •  सर्व परीक्षा वेळेवर दिल्या`}
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:38px;font-weight:900;color:${hasAbsences ? '#ff8080' : '#6dd19b'};line-height:1;">
            ${absentPct}%
          </div>
          <div style="font-size:11px;font-weight:800;color:${absentBannerColor};text-transform:uppercase;letter-spacing:0.5px;">
            Absent / गैरहजेरी
          </div>
        </div>
      </div>

      <!-- SECTION 1: EXAM REGISTER BENTO CARDS (1 LINE) -->
      <div style="background:#12161f;border:1px solid rgba(255,255,255,0.08);border-radius:18px;padding:14px 16px;margin-bottom:14px;">
        <div style="font-size:12px;font-weight:800;color:#9bb0c9;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
          📝 EXAM REGISTER SUMMARY / परीक्षा सारांश
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
          <div style="background:#13221b;border:1.5px solid rgba(95,160,123,0.28);border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:11.5px;font-weight:700;color:#8fa698;">Present / हजर</div>
              <div style="font-size:26px;font-weight:800;color:#cddbd2;line-height:1.1;margin-top:2px;">${input.exams.present}</div>
            </div>
            <div style="font-size:18px;font-weight:800;color:#5fa07b;">${pct(input.exams.present, input.exams.total)}%</div>
          </div>
          <div style="background:${hasAbsences ? '#2e1616' : '#161b24'};border:1.5px solid ${hasAbsences ? 'rgba(224,108,108,0.5)' : 'rgba(255,255,255,0.08)'};border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:11.5px;font-weight:700;color:${hasAbsences ? '#f2a1a1' : '#94a3b8'};">Absent / गैरहजर</div>
              <div style="font-size:26px;font-weight:800;color:${hasAbsences ? '#ffcccc' : '#e2e8f0'};line-height:1.1;margin-top:2px;">${input.exams.absent}</div>
            </div>
            <div style="font-size:18px;font-weight:800;color:${hasAbsences ? '#ff8080' : '#94a3b8'};">${absentPct}%</div>
          </div>
          <div style="background:#152232;border:1.5px solid rgba(125,165,196,0.28);border-radius:14px;padding:11px 14px;">
            <div style="font-size:11.5px;font-weight:700;color:#9bb0c9;">Total Exams / एकूण</div>
            <div style="font-size:26px;font-weight:800;color:#d2dce8;line-height:1.1;margin-top:2px;">${input.exams.total}</div>
          </div>
          <div style="background:#1c1829;border:1.5px solid rgba(154,134,186,0.28);border-radius:14px;padding:11px 14px;">
            <div style="font-size:11.5px;font-weight:700;color:#9f96b3;">Average / सरासरी</div>
            <div style="font-size:26px;font-weight:800;color:#d2cde0;line-height:1.1;margin-top:2px;">${input.exams.present > 0 ? `${input.exams.averagePercentage}%` : '—'}</div>
          </div>
        </div>
        ${examSubjHtml}
      </div>

      <!-- SECTION 2: LEARNING / TOPIC MASTERY BENTO CARDS (1 LINE) -->
      <div style="background:#12161f;border:1px solid rgba(255,255,255,0.08);border-radius:18px;padding:14px 16px;margin-bottom:14px;">
        <div style="font-size:12px;font-weight:800;color:#9f96b3;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
          📚 TOPIC MASTERY BREAKDOWN / घटकनिहाय प्रभुत्व (${input.mastery.totalTopics} Topics)
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;">
          <div style="background:#13221b;border:1.5px solid rgba(95,160,123,0.32);border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#cddbd2;">🟢 Mastered</div>
              <div style="font-size:26px;font-weight:800;color:#cddbd2;line-height:1.1;margin-top:2px;">${input.mastery.masteredCount}</div>
              <div style="font-size:10.5px;color:#8fa698;">Exam verified</div>
            </div>
            <div style="font-size:20px;font-weight:800;color:#5fa07b;">${pct(input.mastery.masteredCount, input.mastery.totalTopics)}%</div>
          </div>
          <div style="background:#152232;border:1.5px solid rgba(74,142,194,0.35);border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#cfe0ee;">🔵 Ready</div>
              <div style="font-size:26px;font-weight:800;color:#cfe0ee;line-height:1.1;margin-top:2px;">${input.mastery.readyCount}</div>
              <div style="font-size:10.5px;color:#8fb0ca;">Prove in exam</div>
            </div>
            <div style="font-size:20px;font-weight:800;color:#4a8ec2;">${pct(input.mastery.readyCount, input.mastery.totalTopics)}%</div>
          </div>
          <div style="background:#262013;border:1.5px solid rgba(194,155,87,0.35);border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#e6d8bd;">🟡 Practice</div>
              <div style="font-size:26px;font-weight:800;color:#e6d8bd;line-height:1.1;margin-top:2px;">${input.mastery.practicingCount}</div>
              <div style="font-size:10.5px;color:#b8a378;">In progress</div>
            </div>
            <div style="font-size:20px;font-weight:800;color:#c29b57;">${pct(input.mastery.practicingCount, input.mastery.totalTopics)}%</div>
          </div>
          <div style="background:#261b18;border:1.5px solid rgba(196,126,110,0.35);border-radius:14px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:12px;font-weight:700;color:#dfd0cb;">🔴 Focus</div>
              <div style="font-size:26px;font-weight:800;color:#dfd0cb;line-height:1.1;margin-top:2px;">${input.mastery.needsAttentionCount}</div>
              <div style="font-size:10.5px;color:#a8918a;">Needs review</div>
            </div>
            <div style="font-size:20px;font-weight:800;color:#c47e6e;">${pct(input.mastery.needsAttentionCount, input.mastery.totalTopics)}%</div>
          </div>
        </div>
        ${masterySubjHtml}
      </div>

      <!-- SECTION 3: CLASS ATTENDANCE & FEEDBACK -->
      <div style="background:#12161f;border:1px solid rgba(255,255,255,0.08);border-radius:18px;padding:14px 16px;margin-bottom:14px;">
        <div style="font-size:12px;font-weight:800;color:#8fa698;text-transform:uppercase;letter-spacing:0.8px;margin-bottom:10px;">
          🗓️ CLASS ATTENDANCE & FEEDBACK / वर्ग उपस्थिती आणि अभिप्राय
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;">
          <div style="background:#13221b;border:1px solid rgba(95,160,123,0.28);border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#5fa07b;">${input.attendance.presentDays}</div>
            <div style="font-size:11px;font-weight:600;color:#8fa698;">Present / हजर</div>
          </div>
          <div style="background:#261b18;border:1px solid rgba(196,126,110,0.28);border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#c47e6e;">${input.attendance.absentDays}</div>
            <div style="font-size:11px;font-weight:600;color:#a8918a;">Absent / गैरहजर</div>
          </div>
          <div style="background:#262013;border:1px solid rgba(194,155,87,0.28);border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#c29b57;">${input.attendance.leaveDays}</div>
            <div style="font-size:11px;font-weight:600;color:#b8a378;">Leaves / रजा</div>
          </div>
          <div style="background:#152232;border:1px solid rgba(125,165,196,0.28);border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#9bb0c9;">${input.attendance.lateDays}</div>
            <div style="font-size:11px;font-weight:600;color:#9bb0c9;">Late / उशीर</div>
          </div>
          <div style="background:#1a1e28;border:1px solid rgba(255,255,255,0.12);border-radius:12px;padding:9px 12px;text-align:center;">
            <div style="font-size:22px;font-weight:800;color:#e2e8f0;">${input.feedbackCount}</div>
            <div style="font-size:11px;font-weight:600;color:#94a3b8;">Notes / अभिप्राय</div>
          </div>
        </div>
        ${latestNoteBlock}
      </div>

      <!-- Bilingual Footer -->
      <div style="border-top:1.5px solid rgba(255,255,255,0.08);padding-top:12px;display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#94a3b8;font-weight:600;">
        <span><strong style="color:#d2dce8;">YASHCOM FOUNDATION, SHEGAON</strong> • Student 360° Parent Report</span>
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
      backgroundColor: '#0e1116',
      useCORS: true,
      logging: false,
    });

    const blob: Blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b: Blob | null) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
    );

    let copied = false;
    try {
      if (navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new (window as any).ClipboardItem({ 'image/png': blob })]);
        copied = true;
      }
    } catch {}

    const safeName = input.studentName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Student360_${safeName}_${input.generatedAtIST}.png`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    return { copied, fileName };
  } finally {
    document.body.removeChild(container);
  }
}
