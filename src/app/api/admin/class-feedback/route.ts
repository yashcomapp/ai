import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { getDateKeyIST, parseDateInput } from '@/lib/dateUtils';
import {
  CLASS_FEEDBACK_PRESETS,
  FeedbackScope,
  FeedbackSentiment,
  PARENT_LOOP_LAUNCH_DATE_IST,
  computeParentQuotient,
} from '@/lib/parentLoop';
import { QuotientService } from '@/services/quotient.service';
import { getStudentMode } from '@/types/user.types';
import { invalidateDailyLoopFeedbackCache, invalidateDailyLoopStudentCache } from '@/lib/dailyLoopServer';
import { ReportCacheManager } from '@/lib/reportCache';
import { sortBatchesAscending } from '@/lib/batchUtils';
import { isDemoUser } from '@/lib/studentDb';

export const dynamic = 'force-dynamic';

const ROSTER_CACHE_KEY = 'class_feedback_roster_v1';
const ROSTER_CACHE_TTL_SEC = 120;

interface CachedRosterBundle {
  batches: Array<{ id: string; name: string; className: string }>;
  activeStudentDocs: any[];
  overridesByStudent: Array<[string, any]>;
  checkInDaysByStudent: Array<[string, string[]]>;
  followupStatsByStudent: Array<[string, { pos: number; neg: number; hasAck: boolean }]>;
  noteDaysByBatch: Array<[string, string[]]>;
  noteDaysByStudent: Array<[string, string[]]>;
  bulkLqMap: Record<string, any>;
}

function shiftDateKeyIST(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export async function GET(req: NextRequest) {
  try {
    const adminAuth = await verifyRole(req, 'admin');
    if (!adminAuth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);

    // On-demand single evidence photo lookup (Rule U — never bundled in list queries)
    const evidenceId = searchParams.get('evidenceId');
    if (evidenceId) {
      const evSnap = await adminDb.collection('parentCheckInEvidence').doc(evidenceId).get();
      if (!evSnap.exists) {
        return NextResponse.json({ message: 'Check-in photo not found.' }, { status: 404 });
      }
      const ev = evSnap.data() as any;
      return NextResponse.json({
        evidenceId,
        studentCode: ev.studentCode,
        dateKeyIST: ev.dateKeyIST,
        photoDataUrl: ev.photoDataUrl || null,
      });
    }

    // On-demand full feedback & parent check-in history for a single student
    const historyStudentCode = String(searchParams.get('historyStudentCode') || '').trim();
    if (historyStudentCode) {
      const [userSnap, directNotesSnap, checkInsSnap] = await Promise.all([
        adminDb.collection('users')
          .where('role', '==', 'student')
          .where('studentCode', '==', historyStudentCode)
          .select('studentCode', 'name', 'displayName', 'className', 'class', 'batchIds', 'batchId')
          .limit(1)
          .get(),
        adminDb.collection('dailyClassFeedback')
          .where('targetStudentCodes', 'array-contains', historyStudentCode)
          .limit(100)
          .get(),
        adminDb.collection('parentDailyCheckIns')
          .where('studentCode', '==', historyStudentCode)
          .limit(60)
          .get(),
      ]);

      const uData = userSnap.empty ? null : (userSnap.docs[0].data() as any);
      const studentBatchIds: string[] = uData
        ? (Array.isArray(uData.batchIds) ? uData.batchIds.filter(Boolean) : (uData.batchId ? [uData.batchId] : []))
        : [];

      let batchNotesDocs: any[] = [];
      if (studentBatchIds.length > 0) {
        const bSnap = await adminDb.collection('dailyClassFeedback')
          .where('batchId', 'in', studentBatchIds.slice(0, 10))
          .limit(120)
          .get()
          .catch(() => ({ docs: [] as any[] }));
        batchNotesDocs = bSnap.docs.filter((d: any) => (d.data() as any)?.scope === 'batch');
      }

      const noteMap = new Map<string, any>();
      const formatNote = (d: any) => {
        const data = d.data() as any;
        return {
          id: d.id,
          dateKeyIST: String(data.dateKeyIST || ''),
          scope: (data.scope || 'batch') as FeedbackScope,
          batchId: String(data.batchId || ''),
          batchName: String(data.batchName || ''),
          targetStudentCodes: Array.isArray(data.targetStudentCodes) ? data.targetStudentCodes : [],
          tag: String(data.tag || 'custom'),
          tagLabel: String(data.tagLabel || 'Class Note'),
          note: String(data.note || ''),
          sentiment: (data.sentiment || 'neutral') as FeedbackSentiment,
          createdByName: String(data.createdByName || 'Teacher'),
          createdAt: parseDateInput(data.createdAt)?.toISOString() || null,
        };
      };
      directNotesSnap.docs.forEach((d: any) => noteMap.set(d.id, formatNote(d)));
      batchNotesDocs.forEach((d: any) => noteMap.set(d.id, formatNote(d)));

      const historyNotes = Array.from(noteMap.values()).sort((a, b) => {
        const dCmp = (b.dateKeyIST || '').localeCompare(a.dateKeyIST || '');
        if (dCmp !== 0) return dCmp;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });

      const checkInsByDate: Record<string, any> = {};
      checkInsSnap.docs.forEach((d: any) => {
        const data = d.data() as any;
        const dk = String(data.dateKeyIST || '');
        if (!dk) return;
        checkInsByDate[dk] = {
          id: d.id,
          dateKeyIST: dk,
          feedbackChips: Array.isArray(data.feedbackChips) ? data.feedbackChips : [],
          absentReason: data.absentReason || null,
          note: String(data.note || ''),
          evidenceId: data.evidenceId || d.id,
          hasCameraPhoto: Boolean(data.hasCameraPhoto),
          needsTeacherHelp: Boolean(data.needsTeacherHelp),
          teacherAcknowledged: Boolean(data.teacherAcknowledged),
          teacherReply: String(data.teacherReply || ''),
          submittedAt: parseDateInput(data.createdAt)?.toISOString() || null,
        };
      });

      return NextResponse.json({
        student: {
          studentCode: historyStudentCode,
          name: String(uData?.name || uData?.displayName || 'Student'),
          className: String(uData?.className || uData?.class || ''),
        },
        notes: historyNotes,
        checkInsByDate,
      });
    }

    const todayKey = getDateKeyIST(new Date());
    const dateKey = searchParams.get('date') || todayKey;
    const rawRollingStart = shiftDateKeyIST(todayKey, -30);
    const rollingStartKey = rawRollingStart > PARENT_LOOP_LAUNCH_DATE_IST
      ? rawRollingStart
      : PARENT_LOOP_LAUNCH_DATE_IST;

    // Only the selected date's notes & check-ins are fetched on every request (fast path for date switching)
    const [notesSnap, checkInsSnap] = await Promise.all([
      adminDb.collection('dailyClassFeedback')
        .where('dateKeyIST', '==', dateKey)
        .get(),
      adminDb.collection('parentDailyCheckIns')
        .where('dateKeyIST', '==', dateKey)
        .get(),
    ]);

    let bundle = ReportCacheManager.get(ROSTER_CACHE_KEY) as CachedRosterBundle | null;
    if (!bundle) {
      const [batchesSnap, studentsSnap, rollingCheckInsSnap, rollingNotesSnap, overridesSnap, cachedBulkLqMap] = await Promise.all([
        adminDb.collection('batches').select('name', 'batchName', 'className', 'class').get(),
        adminDb.collection('users')
          .where('role', '==', 'student')
          .select('studentCode', 'name', 'displayName', 'email', 'isDemo', 'className', 'class', 'batchIds', 'batchId', 'status', 'studentMode', 'autonomous', 'isAutonomous')
          .get(),
        adminDb.collection('parentDailyCheckIns')
          .where('dateKeyIST', '>=', rollingStartKey)
          .select('studentCode', 'dateKeyIST', 'teacherAcknowledged', 'teacherFollowUpSentiment')
          .get()
          .catch(() => ({ docs: [] as any[] })),
        adminDb.collection('dailyClassFeedback')
          .where('dateKeyIST', '>=', rollingStartKey)
          .select('dateKeyIST', 'batchId', 'scope', 'targetStudentCodes')
          .get()
          .catch(() => ({ docs: [] as any[] })),
        adminDb.collection('teacherQuotientOverrides').get().catch(() => ({ docs: [] as any[] })),
        ReportCacheManager.getReport<Record<string, any>>('bulk-learning-quotients-v4-report-monthly').catch(() => null),
      ]);

      const batches = sortBatchesAscending(
        batchesSnap.docs.map((d) => {
          const data = d.data() as any;
          return {
            id: d.id,
            name: String(data.name || data.batchName || d.id),
            className: String(data.className || data.class || ''),
          };
        })
      );

      // Filter active non-demo, non-limited students first so bulk LQ fallback only computes active roster
      const activeStudentDocs = studentsSnap.docs
        .map((d) => d.data() as any)
        .filter((data) => {
          const mode = getStudentMode(data);
          return data.status !== 'inactive' && mode !== 'limited' && Boolean(data.studentCode) && !isDemoUser(data);
        });

      let bulkLqMap = cachedBulkLqMap;
      if (!bulkLqMap || Object.keys(bulkLqMap).length === 0) {
        const codes = activeStudentDocs.map((d) => String(d.studentCode)).filter(Boolean);
        if (codes.length > 0) {
          try {
            bulkLqMap = await QuotientService.calculateBulkQuotients(codes, 'monthly');
            await ReportCacheManager.setReport('bulk-learning-quotients-v4-report-monthly', bulkLqMap, 1800);
          } catch (e) {
            console.error('Fallback bulk LQ calculation failed:', e);
            bulkLqMap = {};
          }
        } else {
          bulkLqMap = {};
        }
      }

      const checkInDaysMap = new Map<string, Set<string>>();
      const followupStatsMap = new Map<string, { pos: number; neg: number; hasAck: boolean }>();
      rollingCheckInsSnap.docs.forEach((d: any) => {
        const data = d.data() as any;
        const sc = String(data.studentCode || '');
        const dk = String(data.dateKeyIST || '');
        if (!sc || !dk) return;
        if (!checkInDaysMap.has(sc)) checkInDaysMap.set(sc, new Set());
        checkInDaysMap.get(sc)!.add(dk);
        const stat = followupStatsMap.get(sc) || { pos: 0, neg: 0, hasAck: false };
        if (data.teacherAcknowledged) {
          stat.hasAck = true;
          stat.pos++;
        }
        if (data.teacherFollowUpSentiment === 'positive') stat.pos++;
        if (data.teacherFollowUpSentiment === 'attention') stat.neg++;
        followupStatsMap.set(sc, stat);
      });

      const noteDaysBatchMap = new Map<string, Set<string>>();
      const noteDaysStudentMap = new Map<string, Set<string>>();
      rollingNotesSnap.docs.forEach((d: any) => {
        const data = d.data() as any;
        const dk = String(data.dateKeyIST || '');
        if (!dk || dk < PARENT_LOOP_LAUNCH_DATE_IST) return;
        if (data.scope === 'batch' && data.batchId) {
          const bid = String(data.batchId);
          if (!noteDaysBatchMap.has(bid)) noteDaysBatchMap.set(bid, new Set());
          noteDaysBatchMap.get(bid)!.add(dk);
        } else if (Array.isArray(data.targetStudentCodes)) {
          for (const rawSc of data.targetStudentCodes) {
            const sc = String(rawSc || '');
            if (!sc) continue;
            if (!noteDaysStudentMap.has(sc)) noteDaysStudentMap.set(sc, new Set());
            noteDaysStudentMap.get(sc)!.add(dk);
          }
        }
      });

      bundle = {
        batches,
        activeStudentDocs,
        overridesByStudent: overridesSnap.docs.map((d: any) => [d.id, d.data()] as [string, any]),
        checkInDaysByStudent: Array.from(checkInDaysMap.entries()).map(([k, v]) => [k, Array.from(v)]),
        followupStatsByStudent: Array.from(followupStatsMap.entries()),
        noteDaysByBatch: Array.from(noteDaysBatchMap.entries()).map(([k, v]) => [k, Array.from(v)]),
        noteDaysByStudent: Array.from(noteDaysStudentMap.entries()).map(([k, v]) => [k, Array.from(v)]),
        bulkLqMap,
      };
      ReportCacheManager.set(ROSTER_CACHE_KEY, bundle, ROSTER_CACHE_TTL_SEC);
    }

    const { batches, activeStudentDocs, bulkLqMap } = bundle;
    const overridesByStudent = new Map<string, any>(bundle.overridesByStudent);
    const checkInDaysByStudent = new Map<string, Set<string>>(bundle.checkInDaysByStudent.map(([k, v]) => [k, new Set(v)]));
    const followupStatsByStudent = new Map<string, { pos: number; neg: number; hasAck: boolean }>(bundle.followupStatsByStudent);
    const noteDaysByBatch = new Map<string, Set<string>>(bundle.noteDaysByBatch.map(([k, v]) => [k, new Set(v)]));
    const noteDaysByStudent = new Map<string, Set<string>>(bundle.noteDaysByStudent.map(([k, v]) => [k, new Set(v)]));

    // Exclude inactive, demo/test ("Student User" / s@c.com), and limited-mode students (SSOT Rule 2C)
    const students = activeStudentDocs
      .map((data) => {
        const mode = getStudentMode(data);
        const sc = String(data.studentCode);
        const batchIds = Array.isArray(data.batchIds) ? data.batchIds.filter(Boolean) : (data.batchId ? [data.batchId] : []);
        // 1-doc bulk LQ lookup (RAM-cached) + in-memory daily_loop lookup (zero extra per-student reads)
        const dlCached = ReportCacheManager.get(`daily_loop_${sc}_${dateKey}`) as any;
        const bulkEntry = bulkLqMap && bulkLqMap[sc] ? bulkLqMap[sc] : null;
        const systemSQ100 = typeof bulkEntry?.overallQuotient === 'number'
          ? Math.round(bulkEntry.overallQuotient)
          : (typeof dlCached?.sq?.system30 === 'number' ? Math.round((dlCached.sq.system30 * 100) / 30) : null);
        const ov = overridesByStudent.get(sc) || null;
        const teacherSQ = typeof ov?.teacherSQ === 'number'
          ? ov.teacherSQ
          : (typeof ov?.teacherSQ50 === 'number' ? Math.round((ov.teacherSQ50 * 70) / 50) : null);
        const teacherPQ = typeof ov?.teacherPQ === 'number'
          ? ov.teacherPQ
          : (typeof ov?.teacherPQ50 === 'number' ? Math.round((ov.teacherPQ50 * 70) / 50) : null);
        const systemSQ30 = systemSQ100 !== null ? Math.round(systemSQ100 * 0.30) : null;
        const combinedSQ = systemSQ30 !== null && teacherSQ !== null
          ? Math.max(0, Math.min(100, systemSQ30 + teacherSQ))
          : (typeof dlCached?.sq?.total === 'number' ? dlCached.sq.total : systemSQ100);

        // Live Parent Quotient (30% system check-in consistency + 70% teacher override/history)
        const checkedDaysSet = checkInDaysByStudent.get(sc) || new Set<string>();
        const expectedDaysSet = new Set<string>();
        checkedDaysSet.forEach((dk) => expectedDaysSet.add(dk));
        const stNoteDays = noteDaysByStudent.get(sc);
        if (stNoteDays) stNoteDays.forEach((dk) => expectedDaysSet.add(dk));
        batchIds.forEach((bid: string) => {
          const bDays = noteDaysByBatch.get(bid);
          if (bDays) bDays.forEach((dk) => expectedDaysSet.add(dk));
        });
        const expectedDays = Math.max(1, expectedDaysSet.size || 1);
        const checkedInDays = checkedDaysSet.size;
        const fStat = followupStatsByStudent.get(sc) || { pos: 0, neg: 0, hasAck: false };
        const pqResult = computeParentQuotient({
          checkedInDays,
          expectedDays,
          timelyAckRatio: checkedInDays > 0 ? 1 : 0,
          teacherFollowupPositive: fStat.pos,
          teacherFollowupNegative: fStat.neg,
          hasTeacherHistory: fStat.hasAck || fStat.pos > 0 || fStat.neg > 0,
          missedStreak: 0,
          teacherOverride70: teacherPQ,
          teacherOverrideNote: String(ov?.teacherPQNote || ''),
        });
        const pqScore = pqResult.total;

        return {
          studentCode: sc,
          name: String(data.name || data.displayName || 'Student'),
          className: String(data.className || data.class || ''),
          studentMode: mode,
          sq: combinedSQ,
          systemSQ100,
          sqSystem30: systemSQ30,
          pq: pqScore,
          pqSystem30: pqResult.system30,
          pqCheckedInDays: checkedInDays,
          pqExpectedDays: expectedDays,
          teacherSQ,
          teacherPQ,
          teacherSQNote: String(ov?.teacherSQNote || ''),
          teacherPQNote: String(ov?.teacherPQNote || ''),
          batchIds,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const notes = notesSnap.docs
      .map((d) => {
        const data = d.data() as any;
        return {
          id: d.id,
          dateKeyIST: String(data.dateKeyIST || dateKey),
          scope: (data.scope || 'batch') as FeedbackScope,
          batchId: String(data.batchId || ''),
          batchName: String(data.batchName || ''),
          targetStudentCodes: Array.isArray(data.targetStudentCodes) ? data.targetStudentCodes : [],
          tag: String(data.tag || 'custom'),
          tagLabel: String(data.tagLabel || 'Class Note'),
          note: String(data.note || ''),
          sentiment: (data.sentiment || 'neutral') as FeedbackSentiment,
          createdByName: String(data.createdByName || 'Teacher'),
          createdAt: parseDateInput(data.createdAt)?.toISOString() || null,
        };
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const checkInsByStudent: Record<string, any> = {};
    for (const d of checkInsSnap.docs) {
      const data = d.data() as any;
      if (!data.studentCode) continue;
      checkInsByStudent[String(data.studentCode)] = {
        id: d.id,
        dateKeyIST: String(data.dateKeyIST || dateKey),
        feedbackChips: Array.isArray(data.feedbackChips) ? data.feedbackChips : [],
        absentReason: data.absentReason || null,
        note: String(data.note || ''),
        evidenceId: data.evidenceId || d.id,
        hasCameraPhoto: Boolean(data.hasCameraPhoto),
        needsTeacherHelp: Boolean(data.needsTeacherHelp),
        teacherAcknowledged: Boolean(data.teacherAcknowledged),
        teacherReply: String(data.teacherReply || ''),
        submittedAt: parseDateInput(data.createdAt)?.toISOString() || null,
      };
    }

    return NextResponse.json({
      dateKeyIST: dateKey,
      batches,
      students,
      notes,
      checkInsByStudent,
    });
  } catch (error: any) {
    console.error('GET /api/admin/class-feedback error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await verifyRole(req, 'admin');
    if (!adminAuth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const scope: FeedbackScope = ['batch', 'group', 'student'].includes(body?.scope) ? body.scope : 'batch';
    const batchId = String(body?.batchId || '').trim();
    const batchName = String(body?.batchName || '').trim();
    const targetStudentCodes: string[] = Array.isArray(body?.targetStudentCodes)
      ? Array.from(new Set(body.targetStudentCodes.map((c: any) => String(c || '').trim()).filter(Boolean)))
      : [];

    if (scope === 'batch' && !batchId) {
      return NextResponse.json({ message: 'Please select a batch for Full Batch feedback.' }, { status: 400 });
    }
    if ((scope === 'group' || scope === 'student') && targetStudentCodes.length === 0) {
      return NextResponse.json({ message: 'Please select at least 1 student.' }, { status: 400 });
    }

    const preset = CLASS_FEEDBACK_PRESETS.find((p) => p.id === body?.tag);
    const note = String(body?.note || preset?.defaultNote || '').trim().slice(0, 400);
    if (!note) {
      return NextResponse.json({ message: 'Please enter a feedback note or pick a preset.' }, { status: 400 });
    }

    const sentiment: FeedbackSentiment = ['positive', 'neutral', 'attention'].includes(body?.sentiment)
      ? body.sentiment
      : (preset?.sentiment || 'neutral');
    const weight = typeof body?.weight === 'number' ? body.weight : (preset?.weight ?? 0);
    const tag = preset?.id || String(body?.tag || 'custom');
    const tagLabel = preset?.label || String(body?.tagLabel || 'Class Note');
    const dateKeyIST = typeof body?.dateKeyIST === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dateKeyIST)
      ? body.dateKeyIST
      : getDateKeyIST(new Date());

    const ref = await adminDb.collection('dailyClassFeedback').add({
      dateKeyIST,
      scope,
      batchId,
      batchName,
      targetStudentCodes: scope === 'batch' ? [] : targetStudentCodes,
      tag,
      tagLabel,
      note,
      sentiment,
      weight,
      createdByEmail: adminAuth.userData?.email || '',
      createdByName: adminAuth.userData?.name || adminAuth.userData?.displayName || 'Teacher',
      createdAt: FieldValue.serverTimestamp(),
    });

    invalidateDailyLoopFeedbackCache();
    ReportCacheManager.invalidate(ROSTER_CACHE_KEY);

    return NextResponse.json({
      ok: true,
      id: ref.id,
      dateKeyIST,
      scope,
      targetCount: scope === 'batch' ? 'batch' : targetStudentCodes.length,
    });
  } catch (error: any) {
    console.error('POST /api/admin/class-feedback error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminAuth = await verifyRole(req, 'admin');
    if (!adminAuth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const checkInId = String(body?.checkInId || '').trim();
    if (!checkInId) {
      return NextResponse.json({ message: 'checkInId is required.' }, { status: 400 });
    }

    const reply = String(body?.teacherReply || '').trim().slice(0, 240);
    const sentiment = ['positive', 'attention'].includes(body?.teacherFollowUpSentiment)
      ? body.teacherFollowUpSentiment
      : undefined;

    const payload: Record<string, any> = {
      teacherAcknowledged: true,
      teacherAcknowledgedAt: FieldValue.serverTimestamp(),
      teacherAcknowledgedBy: adminAuth.userData?.name || adminAuth.userData?.email || 'Teacher',
    };
    if (reply) payload.teacherReply = reply;
    if (sentiment) payload.teacherFollowUpSentiment = sentiment;

    await adminDb.collection('parentDailyCheckIns').doc(checkInId).set(payload, { merge: true });
    const scMatch = checkInId.split('_')[0];
    if (scMatch && scMatch.startsWith('ST-')) {
      invalidateDailyLoopStudentCache(scMatch);
    } else {
      invalidateDailyLoopFeedbackCache();
    }
    ReportCacheManager.invalidate(ROSTER_CACHE_KEY);
    return NextResponse.json({ ok: true, checkInId });
  } catch (error: any) {
    console.error('PATCH /api/admin/class-feedback error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const adminAuth = await verifyRole(req, 'admin');
    if (!adminAuth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const studentCode = String(body?.studentCode || '').trim();
    if (!studentCode) {
      return NextResponse.json({ message: 'studentCode is required.' }, { status: 400 });
    }

    const clamp70 = (val: any): number | null => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      if (!Number.isFinite(n)) return null;
      return Math.max(0, Math.min(70, Math.round(n)));
    };

    const teacherSQ = clamp70(body?.teacherSQ ?? body?.teacherSQ50);
    const teacherPQ = clamp70(body?.teacherPQ ?? body?.teacherPQ50);
    const teacherSQNote = String(body?.teacherSQNote || '').trim().slice(0, 200);
    const teacherPQNote = String(body?.teacherPQNote || '').trim().slice(0, 200);

    await adminDb.collection('teacherQuotientOverrides').doc(studentCode).set(
      {
        studentCode,
        teacherSQ,
        teacherPQ,
        teacherSQNote,
        teacherPQNote,
        updatedBy: adminAuth.userData?.name || adminAuth.userData?.email || 'Teacher',
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    invalidateDailyLoopStudentCache(studentCode);
    ReportCacheManager.invalidate(ROSTER_CACHE_KEY);

    return NextResponse.json({
      ok: true,
      studentCode,
      teacherSQ,
      teacherPQ,
      teacherSQNote,
      teacherPQNote,
    });
  } catch (error: any) {
    console.error('PUT /api/admin/class-feedback error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}
