/**
 * ==============================================================================
 * ATTENDANCE LEDGER INSIGHTS & LIGHT-YELLOW WHATSAPP CARD EXPORTER
 * ==============================================================================
 * Computes meaningful attendance insights (using calculateAttendanceSummary SSOT)
 * and renders a high-resolution, light-yellow (#fef9c3) WhatsApp report image.
 * ==============================================================================
 */
import { calculateAttendanceSummary, AttendanceSummary } from '@/lib/attendanceUtils';
import { formatDateDMY, getDateKeyIST, formatDateTimeIST } from '@/lib/dateUtils';
import { loadHtml2Canvas, formatReportStudentName } from '@/lib/lqCardExport';

export interface AttendanceLedgerEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weekday: string; // Mon, Tue, ...
  batchName: string;
  status: 'present' | 'absent' | 'late' | 'leave' | 'half_day' | string;
  remarks?: string;
  selfMarked?: boolean;
  selfMarkedBy?: string | null;
  selfMarkedAt?: string | null;
  markedBy?: string | null;
}

export interface WeekdayStat {
  day: string;
  total: number;
  present: number;
  absent: number;
  leave: number;
  late: number;
  rate: number;
}

export interface AttendanceInsights {
  summary: AttendanceSummary;
  punctualityRate: number;
  onTimeDays: number;
  currentStreak: number;
  longestStreak: number;
  lastAbsentDate: string | null;
  daysSinceLastAbsent: number | null;
  worstWeekday: WeekdayStat | null;
  weekdayStats: WeekdayStat[];
  trend: {
    direction: 'improving' | 'declining' | 'steady' | 'insufficient';
    deltaPct: number;
    recentPct: number;
    earlierPct: number;
  };
  tier: {
    key: 'excellent' | 'good' | 'watch' | 'critical';
    label: string;
    marathiLabel: string;
    color: string;
    bg: string;
    border: string;
  };
  parentNote: {
    en: string;
    mr: string;
  };
  notableEntries: AttendanceLedgerEntry[];
}

const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function computeAttendanceInsights(
  entries: AttendanceLedgerEntry[],
  durationLabel = 'Selected Period'
): AttendanceInsights {
  const validEntries = entries.filter(e => e && e.status && e.status !== 'not_marked');
  const summary = calculateAttendanceSummary(validEntries);

  // Sort chronologically (oldest -> newest) for streak & trend analysis
  const chrono = [...validEntries].sort((a, b) => a.date.localeCompare(b.date));

  // Punctuality: among full-present sessions (present + late), % that were on-time
  const onTimeDays = Math.max(0, summary.presentDays - summary.lateDays);
  const punctualityRate = summary.presentDays > 0
    ? Math.round((onTimeDays / summary.presentDays) * 100)
    : 100;

  // Streaks (present or late count as attending)
  let longestStreak = 0;
  let running = 0;
  for (const e of chrono) {
    const s = e.status.toLowerCase();
    if (s === 'present' || s === 'late') {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else if (s === 'absent') {
      running = 0;
    }
    // leave / half_day neither resets nor extends sharply
  }

  let currentStreak = 0;
  for (let i = chrono.length - 1; i >= 0; i--) {
    const s = chrono[i].status.toLowerCase();
    if (s === 'present' || s === 'late') {
      currentStreak++;
    } else if (s === 'absent') {
      break;
    } else {
      break;
    }
  }

  // Last absence
  let lastAbsentDate: string | null = null;
  let daysSinceLastAbsent: number | null = null;
  for (let i = chrono.length - 1; i >= 0; i--) {
    if (chrono[i].status.toLowerCase() === 'absent') {
      lastAbsentDate = chrono[i].date;
      daysSinceLastAbsent = chrono.length - 1 - i;
      break;
    }
  }

  // Weekday breakdown
  const dayMap = new Map<string, WeekdayStat>();
  for (const e of chrono) {
    const d = e.weekday || '—';
    if (!WEEKDAY_ORDER.includes(d)) continue;
    if (!dayMap.has(d)) {
      dayMap.set(d, { day: d, total: 0, present: 0, absent: 0, leave: 0, late: 0, rate: 100 });
    }
    const st = dayMap.get(d)!;
    st.total++;
    const s = e.status.toLowerCase();
    if (s === 'present') st.present++;
    else if (s === 'late') { st.present++; st.late++; }
    else if (s === 'absent') st.absent++;
    else if (s === 'leave') st.leave++;
  }
  const weekdayStats: WeekdayStat[] = WEEKDAY_ORDER
    .filter(d => dayMap.has(d))
    .map(d => {
      const st = dayMap.get(d)!;
      st.rate = st.total > 0 ? Math.round((st.present / st.total) * 100) : 100;
      return st;
    });

  let worstWeekday: WeekdayStat | null = null;
  const withAbsences = weekdayStats.filter(w => w.absent > 0);
  if (withAbsences.length > 0) {
    worstWeekday = [...withAbsences].sort((a, b) => {
      if (b.absent !== a.absent) return b.absent - a.absent;
      return a.rate - b.rate;
    })[0];
  }

  // Trend: compare newer half vs earlier half
  let trend: AttendanceInsights['trend'] = {
    direction: 'insufficient',
    deltaPct: 0,
    recentPct: summary.attendancePercentage,
    earlierPct: summary.attendancePercentage,
  };
  if (chrono.length >= 4) {
    const mid = Math.floor(chrono.length / 2);
    const earlier = chrono.slice(0, mid);
    const recent = chrono.slice(mid);
    const earlierPct = calculateAttendanceSummary(earlier).attendancePercentage;
    const recentPct = calculateAttendanceSummary(recent).attendancePercentage;
    const deltaPct = recentPct - earlierPct;
    let direction: 'improving' | 'declining' | 'steady' = 'steady';
    if (deltaPct >= 5) direction = 'improving';
    else if (deltaPct <= -5) direction = 'declining';
    trend = { direction, deltaPct, recentPct, earlierPct };
  }

  // Semantic tier
  const pct = summary.attendancePercentage;
  let tier: AttendanceInsights['tier'];
  if (summary.totalDays === 0) {
    tier = {
      key: 'good',
      label: 'No Records',
      marathiLabel: 'नोंद नाही',
      color: '#475569',
      bg: '#f1f5f9',
      border: '#cbd5e1',
    };
  } else if (pct >= 90) {
    tier = {
      key: 'excellent',
      label: 'Excellent Consistency',
      marathiLabel: 'उत्कृष्ट उपस्थिती',
      color: '#14532d',
      bg: '#dcfce7',
      border: '#86efac',
    };
  } else if (pct >= 75) {
    tier = {
      key: 'good',
      label: 'Regular Attendance',
      marathiLabel: 'चांगली उपस्थिती',
      color: '#1e3a8a',
      bg: '#dbeafe',
      border: '#93c5fd',
    };
  } else if (pct >= 60) {
    tier = {
      key: 'watch',
      label: 'Needs Improvement',
      marathiLabel: 'सुधारणेची गरज',
      color: '#92400e',
      bg: '#ffedd5',
      border: '#fdba74',
    };
  } else {
    tier = {
      key: 'critical',
      label: 'Action Required',
      marathiLabel: 'तातडीचे लक्ष आवश्यक',
      color: '#991b1b',
      bg: '#fee2e2',
      border: '#fca5a5',
    };
  }

  // Meaningful tailored bilingual parent note
  let parentNote: { en: string; mr: string };
  if (summary.totalDays === 0) {
    parentNote = {
      en: `No marked attendance sessions found for ${durationLabel.toLowerCase()}.`,
      mr: `निवडलेल्या कालावधीत कोणतीही उपस्थिती नोंद आढळली नाही.`,
    };
  } else if (pct >= 90 && summary.absentDays === 0 && summary.lateDays === 0) {
    parentNote = {
      en: `Outstanding! Zero absences and 100% on-time arrival across ${summary.totalDays} sessions. Keep up this great discipline!`,
      mr: `अप्रतिम! ${summary.totalDays} दिवसांत एकही गैरहजेरी नाही आणि सर्व दिवस वेळेवर उपस्थित. हे सातत्य असेच ठेवा!`,
    };
  } else if (pct >= 90) {
    parentNote = {
      en: `Great consistency (${pct}%) with a best streak of ${longestStreak} days. ${summary.lateDays > 0 ? `Slightly improving punctuality (${summary.lateDays} late) will make it perfect.` : 'Consistent effort supports strong learning outcomes.'}`,
      mr: `उत्कृष्ट सातत्य (${pct}%) आणि सलग ${longestStreak} दिवसांची उपस्थिती. ${summary.lateDays > 0 ? `वेळेवर येण्याकडे (${summary.lateDays} वेळा उशीर) थोडे लक्ष द्या.` : 'नियमित उपस्थितीमुळे अभ्यास उत्तम राहतो.'}`,
    };
  } else if (pct >= 75) {
    parentNote = {
      en: `Good attendance (${pct}%), though ${summary.absentDays} absence(s)${worstWeekday ? ` (most often on ${worstWeekday.day})` : ''} were recorded. Planning regular attendance helps avoid topic gaps.`,
      mr: `उपस्थिती चांगली आहे (${pct}%), पण ${summary.absentDays} गैरहजेरी${worstWeekday ? ` (विशेषतः ${worstWeekday.day} रोजी)` : ''} नोंदवली आहे. नियमित हजेरीने अभ्यासात खंड पडत नाही.`,
    };
  } else {
    parentNote = {
      en: `Attendance is at ${pct}% (${summary.absentDays} absent, ${summary.leaveDays} leave out of ${summary.totalDays} sessions). Please prioritize daily class attendance and inform in advance for genuine leaves.`,
      mr: `उपस्थिती फक्त ${pct}% आहे (${summary.totalDays} पैकी ${summary.absentDays} गैरहजर, ${summary.leaveDays} रजा). कृपया दररोज नियमित उपस्थित राहण्याकडे लक्ष द्या आणि अडचण असल्यास आधी कळवा.`,
    };
  }

  // Recent notable (non-present) entries, newest first
  const notableEntries = [...validEntries]
    .filter(e => e.status.toLowerCase() !== 'present')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);

  return {
    summary,
    punctualityRate,
    onTimeDays,
    currentStreak,
    longestStreak,
    lastAbsentDate,
    daysSinceLastAbsent,
    worstWeekday,
    weekdayStats,
    trend,
    tier,
    parentNote,
    notableEntries,
  };
}

function buildRingSvg(pct: number, fg: string, track: string, textColor: string, size = 96): string {
  const safe = Math.max(0, Math.min(100, Math.round(pct)));
  const r = 38;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - safe / 100);
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 96 96" style="flex-shrink:0;">
      <circle cx="48" cy="48" r="${r}" fill="#fefce8" stroke="${track}" stroke-width="10"></circle>
      <circle cx="48" cy="48" r="${r}" fill="none" stroke="${fg}" stroke-width="10"
        stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
        stroke-linecap="round" transform="rotate(-90 48 48)"></circle>
      <text x="50%" y="52%" dominant-baseline="central" text-anchor="middle"
        fill="${textColor}" font-size="22" font-weight="900" font-family="system-ui, -apple-system, sans-serif">${safe}%</text>
    </svg>
  `;
}

function getStatusPillMeta(status: string) {
  const s = (status || '').toLowerCase();
  if (s === 'present') return { short: 'P', label: 'Present', bg: '#dcfce7', color: '#14532d', border: '#86efac' };
  if (s === 'absent') return { short: 'A', label: 'Absent', bg: '#fee2e2', color: '#991b1b', border: '#fca5a5' };
  if (s === 'late') return { short: 'L', label: 'Late', bg: '#ffedd5', color: '#9a3412', border: '#fdba74' };
  if (s === 'leave') return { short: 'LV', label: 'Leave', bg: '#dbeafe', color: '#1e3a8a', border: '#93c5fd' };
  if (s === 'half_day') return { short: '½', label: 'Half Day', bg: '#f3e8ff', color: '#6b21a8', border: '#d8b4fe' };
  return { short: '-', label: status, bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
}

export interface ExportAttendanceCardParams {
  studentName: string;
  batchName: string;
  durationLabel: string;
  dateRangeText: string;
  entries: AttendanceLedgerEntry[];
  parentMobile?: string | null;
  openWhatsApp?: boolean;
}

export async function exportAttendanceWhatsAppCard(
  params: ExportAttendanceCardParams
): Promise<{ copied: boolean; shared: boolean; openedWa: boolean; fileName: string }> {
  if (typeof window === 'undefined') {
    throw new Error('WhatsApp export is only available in the browser.');
  }

  const html2canvas = await loadHtml2Canvas();
  if (!html2canvas) {
    throw new Error('Could not load image export library.');
  }

  const { studentName, batchName, durationLabel, dateRangeText, entries, parentMobile, openWhatsApp = true } = params;
  const cleanName = formatReportStudentName(studentName) || studentName || 'Student';
  const insights = computeAttendanceInsights(entries, durationLabel);
  const { summary, tier, trend, worstWeekday, weekdayStats, notableEntries } = insights;

  const ringFg = summary.attendancePercentage >= 90
    ? '#15803d'
    : summary.attendancePercentage >= 75
    ? '#1d4ed8'
    : summary.attendancePercentage >= 60
    ? '#c2410c'
    : '#b91c1c';

  const trendText = trend.direction === 'improving'
    ? `↑ Improving (+${Math.abs(trend.deltaPct)}%)`
    : trend.direction === 'declining'
    ? `↓ Declining (-${Math.abs(trend.deltaPct)}%)`
    : trend.direction === 'steady'
    ? `→ Steady (${trend.recentPct}%)`
    : 'More data needed';

  const trendColor = trend.direction === 'improving'
    ? '#14532d'
    : trend.direction === 'declining'
    ? '#991b1b'
    : '#475569';

  const trendSub = trend.direction === 'insufficient'
    ? 'At least 4 sessions required'
    : `Earlier ${trend.earlierPct}% → Recent ${trend.recentPct}%`;

  const watchTitle = worstWeekday
    ? `${worstWeekday.day} (${worstWeekday.absent} abs)`
    : insights.lastAbsentDate
    ? formatDateDMY(insights.lastAbsentDate)
    : 'Zero Absences';

  const watchSub = worstWeekday
    ? `Only ${worstWeekday.rate}% on ${worstWeekday.day}s`
    : insights.lastAbsentDate
    ? `${insights.daysSinceLastAbsent ?? 0} sessions ago`
    : 'Perfect presence in period!';

  const watchColor = worstWeekday || insights.lastAbsentDate ? '#9a3412' : '#14532d';

  // Visual timeline of most recent up to 24 marked sessions (oldest -> newest)
  const timelineEntries = [...entries]
    .filter(e => e && e.status && e.status !== 'not_marked')
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-24);

  const timelineHtml = timelineEntries.length > 0
    ? `
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
        ${timelineEntries.map(e => {
          const m = getStatusPillMeta(e.status);
          const dm = e.date.split('-').length === 3 ? `${e.date.split('-')[2]}/${e.date.split('-')[1]}` : e.date;
          return `
            <div style="width:38px;border-radius:8px;background:${m.bg};border:1.5px solid ${m.border};padding:4px 2px;text-align:center;">
              <div style="font-size:12px;font-weight:900;color:${m.color};line-height:1.1;">${m.short}</div>
              <div style="font-size:8.5px;font-weight:700;color:${m.color};opacity:0.85;margin-top:2px;">${escapeHtml(dm)}</div>
            </div>
          `;
        }).join('')}
      </div>
    `
    : `<div style="font-size:12px;color:#78350f;margin-top:6px;">No marked sessions in this period.</div>`;

  // Weekday mini bar chart
  const weekdayHtml = weekdayStats.length > 0
    ? `
      <div style="display:grid;grid-template-columns:repeat(${weekdayStats.length},minmax(0,1fr));gap:8px;margin-top:10px;">
        ${weekdayStats.map(w => {
          const barColor = w.rate >= 90 ? '#16a34a' : w.rate >= 75 ? '#2563eb' : w.rate >= 60 ? '#ea580c' : '#dc2626';
          return `
            <div style="background:#fefce8;border:1px solid #facc15;border-radius:10px;padding:8px 6px;text-align:center;">
              <div style="font-size:11px;font-weight:800;color:#422006;">${escapeHtml(w.day)}</div>
              <div style="height:44px;width:18px;background:#fef08a;border-radius:999px;margin:6px auto;position:relative;overflow:hidden;border:1px solid #eab308;">
                <div style="position:absolute;bottom:0;left:0;right:0;height:${Math.max(4, w.rate)}%;background:${barColor};border-radius:999px;"></div>
              </div>
              <div style="font-size:12px;font-weight:900;color:${barColor};">${w.rate}%</div>
              <div style="font-size:9px;font-weight:600;color:#713f12;">${w.present}/${w.total}${w.absent > 0 ? ` · ${w.absent}A` : ''}</div>
            </div>
          `;
        }).join('')}
      </div>
    `
    : '';

  // Notable dates compact table (Absent / Late / Leave / Half-Day)
  const notableHtml = notableEntries.length > 0
    ? `
      <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:12px 16px;margin-top:12px;">
        <div style="font-size:11.5px;font-weight:800;color:#713f12;text-transform:uppercase;letter-spacing:0.6px;margin-bottom:8px;">
          📋 Notable Attendance Log (Recent Absences / Leaves / Late)
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
          <tbody>
            ${notableEntries.map(e => {
              const m = getStatusPillMeta(e.status);
              return `
                <tr style="border-top:1px solid #fde047;">
                  <td style="padding:5px 8px 5px 0;font-weight:800;color:#422006;width:108px;white-space:nowrap;">${escapeHtml(formatDateDMY(e.date))}</td>
                  <td style="padding:5px 8px;font-weight:700;color:#713f12;width:44px;">${escapeHtml(e.weekday)}</td>
                  <td style="padding:5px 8px;width:82px;">
                    <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:${m.bg};color:${m.color};border:1px solid ${m.border};font-size:10.5px;font-weight:800;">${m.label}</span>
                  </td>
                  <td style="padding:5px 0 5px 8px;color:#451a03;font-weight:500;">${escapeHtml(e.remarks || '—')}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `
    : '';

  const generatedStamp = formatDateTimeIST(new Date());

  // LIGHT YELLOW background (#fef9c3) with warm cream inner cards (#fefce8) & high-contrast typography
  const html = `
    <div style="width:1040px;background:#fef9c3;padding:26px 28px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans Devanagari',sans-serif;color:#422006;box-sizing:border-box;border:3px solid #eab308;border-radius:20px;">
      <!-- Header -->
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #eab308;padding-bottom:14px;margin-bottom:16px;gap:16px;">
        <div>
          <div style="display:inline-flex;align-items:center;gap:6px;background:#fef08a;border:1.5px solid #ca8a04;color:#713f12;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;">
            YASHCOM FOUNDATION, SHEGAON • उपस्थिती अहवाल
          </div>
          <div style="font-size:28px;font-weight:900;color:#422006;margin-top:8px;line-height:1.15;">
            ${escapeHtml(cleanName)}
          </div>
          <div style="font-size:13.5px;font-weight:700;color:#713f12;margin-top:4px;">
            Batch: <span style="color:#422006;">${escapeHtml(batchName)}</span> &nbsp;•&nbsp;
            Period: <span style="color:#422006;">${escapeHtml(durationLabel)}</span>
            ${dateRangeText ? ` (${escapeHtml(dateRangeText)})` : ''}
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <span style="display:inline-block;padding:6px 14px;border-radius:999px;background:${tier.bg};color:${tier.color};border:2px solid ${tier.border};font-size:13.5px;font-weight:900;">
            ${escapeHtml(tier.label)}
          </span>
          <div style="font-size:11px;font-weight:700;color:#713f12;margin-top:5px;">
            ${escapeHtml(tier.marathiLabel)}
          </div>
          <div style="font-size:10.5px;color:#854d0e;margin-top:4px;">
            Generated: ${escapeHtml(generatedStamp)} IST
          </div>
        </div>
      </div>

      <!-- Hero Summary Strip -->
      <div style="display:grid;grid-template-columns:230px 1fr;gap:14px;margin-bottom:14px;align-items:stretch;">
        <div style="background:#fefce8;border:2px solid #eab308;border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:12px;">
          ${buildRingSvg(summary.attendancePercentage, ringFg, '#fde68a', '#422006', 92)}
          <div>
            <div style="font-size:11px;font-weight:800;color:#854d0e;text-transform:uppercase;letter-spacing:0.4px;">Attendance</div>
            <div style="font-size:15px;font-weight:900;color:#422006;margin-top:2px;">${summary.effectivePresentDays} / ${summary.totalDays}</div>
            <div style="font-size:10.5px;font-weight:700;color:#713f12;margin-top:1px;">effective days</div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;">
          <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:12px 10px;text-align:center;display:flex;flex-direction:column;justify-content:center;">
            <div style="font-size:26px;font-weight:900;color:#422006;line-height:1;">${summary.totalDays}</div>
            <div style="font-size:11px;font-weight:800;color:#713f12;margin-top:4px;">Total Days</div>
            <div style="font-size:9.5px;color:#854d0e;">एकूण दिवस</div>
          </div>
          <div style="background:#dcfce7;border:1.5px solid #86efac;border-radius:14px;padding:12px 10px;text-align:center;display:flex;flex-direction:column;justify-content:center;">
            <div style="font-size:26px;font-weight:900;color:#14532d;line-height:1;">${summary.presentDays}</div>
            <div style="font-size:11px;font-weight:800;color:#166534;margin-top:4px;">Present</div>
            <div style="font-size:9.5px;color:#15803d;">हजर</div>
          </div>
          <div style="background:#fee2e2;border:1.5px solid #fca5a5;border-radius:14px;padding:12px 10px;text-align:center;display:flex;flex-direction:column;justify-content:center;">
            <div style="font-size:26px;font-weight:900;color:#991b1b;line-height:1;">${summary.absentDays}</div>
            <div style="font-size:11px;font-weight:800;color:#991b1b;margin-top:4px;">Absent</div>
            <div style="font-size:9.5px;color:#b91c1c;">गैरहजर</div>
          </div>
          <div style="background:#dbeafe;border:1.5px solid #93c5fd;border-radius:14px;padding:12px 10px;text-align:center;display:flex;flex-direction:column;justify-content:center;">
            <div style="font-size:26px;font-weight:900;color:#1e3a8a;line-height:1;">${summary.leaveDays}</div>
            <div style="font-size:11px;font-weight:800;color:#1e40af;margin-top:4px;">Leaves</div>
            <div style="font-size:9.5px;color:#1d4ed8;">रजा</div>
          </div>
          <div style="background:#ffedd5;border:1.5px solid #fdba74;border-radius:14px;padding:12px 10px;text-align:center;display:flex;flex-direction:column;justify-content:center;">
            <div style="font-size:26px;font-weight:900;color:#9a3412;line-height:1;">${summary.lateDays}${summary.halfDays > 0 ? `+${summary.halfDays}½` : ''}</div>
            <div style="font-size:11px;font-weight:800;color:#9a3412;margin-top:4px;">Late${summary.halfDays > 0 ? ' / ½' : ''}</div>
            <div style="font-size:9.5px;color:#c2410c;">उशीर</div>
          </div>
        </div>
      </div>

      <!-- Meaningful Insights Grid -->
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px;">
        <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:11px 13px;">
          <div style="font-size:10.5px;font-weight:800;color:#854d0e;text-transform:uppercase;">⏱ Punctuality</div>
          <div style="font-size:21px;font-weight:900;color:${insights.punctualityRate >= 85 ? '#14532d' : '#9a3412'};margin-top:4px;">${insights.punctualityRate}%</div>
          <div style="font-size:10.5px;font-weight:600;color:#713f12;margin-top:2px;">${insights.onTimeDays} on-time · ${summary.lateDays} late</div>
        </div>

        <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:11px 13px;">
          <div style="font-size:10.5px;font-weight:800;color:#854d0e;text-transform:uppercase;">🔥 Streak</div>
          <div style="font-size:21px;font-weight:900;color:#422006;margin-top:4px;">${insights.currentStreak} <span style="font-size:12px;font-weight:700;color:#713f12;">now</span></div>
          <div style="font-size:10.5px;font-weight:600;color:#713f12;margin-top:2px;">Best streak: ${insights.longestStreak} days</div>
        </div>

        <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:11px 13px;">
          <div style="font-size:10.5px;font-weight:800;color:#854d0e;text-transform:uppercase;">📈 Trend</div>
          <div style="font-size:16.5px;font-weight:900;color:${trendColor};margin-top:7px;">${escapeHtml(trendText)}</div>
          <div style="font-size:10.5px;font-weight:600;color:#713f12;margin-top:3px;">${escapeHtml(trendSub)}</div>
        </div>

        <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:11px 13px;">
          <div style="font-size:10.5px;font-weight:800;color:#854d0e;text-transform:uppercase;">🎯 ${worstWeekday ? 'Pattern Alert' : 'Last Absence'}</div>
          <div style="font-size:16.5px;font-weight:900;color:${watchColor};margin-top:7px;">${escapeHtml(watchTitle)}</div>
          <div style="font-size:10.5px;font-weight:600;color:#713f12;margin-top:3px;">${escapeHtml(watchSub)}</div>
        </div>
      </div>

      <!-- Recent Timeline + Legend -->
      <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:12px 16px;margin-bottom:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="font-size:11.5px;font-weight:800;color:#713f12;text-transform:uppercase;letter-spacing:0.6px;">
            🗓️ Recent Attendance Timeline (Last ${timelineEntries.length} Sessions)
          </div>
          <div style="display:flex;gap:10px;font-size:10px;font-weight:700;color:#713f12;">
            <span>🟢 P: Present</span>
            <span>🔴 A: Absent</span>
            <span>🟠 L: Late</span>
            <span>🔵 LV: Leave</span>
            <span>🟣 ½: Half-Day</span>
          </div>
        </div>
        ${timelineHtml}
      </div>

      <!-- Weekday Consistency Breakdown -->
      ${weekdayStats.length > 0 ? `
        <div style="background:#fefce8;border:1.5px solid #eab308;border-radius:14px;padding:12px 16px;">
          <div style="font-size:11.5px;font-weight:800;color:#713f12;text-transform:uppercase;letter-spacing:0.6px;">
            📊 Day-of-Week Attendance Pattern
          </div>
          ${weekdayHtml}
        </div>
      ` : ''}

      <!-- Notable Absences/Leaves -->
      ${notableHtml}

      <!-- Parent Guidance Note -->
      <div style="background:#fef08a;border:2px solid #ca8a04;border-radius:14px;padding:12px 16px;margin-top:14px;">
        <div style="font-size:11px;font-weight:900;color:#713f12;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">
          💡 Key Takeaway & Parent Note • महत्त्वाची सूचना
        </div>
        <div style="font-size:12.5px;font-weight:700;color:#422006;line-height:1.45;">
          ${escapeHtml(insights.parentNote.en)}
        </div>
        <div style="font-size:12px;font-weight:600;color:#713f12;line-height:1.45;margin-top:4px;">
          ${escapeHtml(insights.parentNote.mr)}
        </div>
      </div>

      <!-- Footer -->
      <div style="border-top:1.5px solid #eab308;margin-top:14px;padding-top:10px;display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;color:#713f12;">
        <span><strong style="color:#422006;">YASHCOM FOUNDATION, SHEGAON</strong> • Student Attendance Ledger</span>
        <span>${escapeHtml(durationLabel)} Summary • Confidential</span>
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
      backgroundColor: '#fef9c3',
      useCORS: true,
      logging: false,
    });

    const blob: Blob = await new Promise((resolve, reject) =>
      canvas.toBlob((b: Blob | null) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
    );

    const safeName = cleanName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Attendance_${safeName}_${getDateKeyIST()}.png`;

    // 1. Copy PNG to clipboard (for instant Ctrl+V in WhatsApp Web/Desktop)
    let copied = false;
    try {
      if (navigator.clipboard && typeof (window as any).ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new (window as any).ClipboardItem({ 'image/png': blob })]);
        copied = true;
      }
    } catch {}

    const caption = `📊 Attendance Report (${durationLabel}) — ${cleanName}\n` +
      `Attendance: ${summary.attendancePercentage}% (${summary.effectivePresentDays}/${summary.totalDays} days)\n` +
      `Present: ${summary.presentDays} | Absent: ${summary.absentDays} | Leave: ${summary.leaveDays} | Late: ${summary.lateDays}\n` +
      `${insights.parentNote.en}`;

    // 2. Mobile Web Share API (attaches the PNG directly into WhatsApp)
    let shared = false;
    try {
      const pngFile = new File([blob], fileName, { type: 'image/png' });
      const nav = navigator as any;
      if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [pngFile] })) {
        await nav.share({
          files: [pngFile],
          title: `Attendance Report — ${cleanName}`,
          text: caption,
        });
        shared = true;
      }
    } catch (shareErr: any) {
      if (shareErr?.name === 'AbortError') {
        return { copied, shared: false, openedWa: false, fileName };
      }
    }

    // 3. Desktop backup PNG download
    if (!shared) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    // 4. Open WhatsApp chat (parent's number if available, else general share URL)
    let openedWa = false;
    if (!shared && openWhatsApp) {
      const waDigits = parentMobile ? String(parentMobile).replace(/\D/g, '') : '';
      const waUrl = waDigits
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(caption)}`
        : `https://wa.me/?text=${encodeURIComponent(caption)}`;
      try {
        const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
        openedWa = Boolean(win);
      } catch {}
    }

    return { copied, shared, openedWa, fileName };
  } finally {
    document.body.removeChild(container);
  }
}
