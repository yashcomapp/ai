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

    const dateKey = searchParams.get('date') || getDateKeyIST(new Date());
    const d30 = new Date();
    d30.setDate(d30.getDate() - 30);
    const rollingStartKey = getDateKeyIST(d30) > PARENT_LOOP_LAUNCH_DATE_IST
      ? getDateKeyIST(d30)
      : PARENT_LOOP_LAUNCH_DATE_IST;

    const [batchesSnap, studentsSnap, notesSnap, checkInsSnap, rollingCheckInsSnap, rollingNotesSnap, overridesSnap, cachedBulkLqMap] = await Promise.all([
      adminDb.collection('batches').select('name', 'batchName', 'className', 'class').get(),
      adminDb.collection('users')
        .where('role', '==', 'student')
        .select('studentCode', 'name', 'displayName', 'email', 'isDemo', 'className', 'class', 'batchIds', 'batchId', 'status', 'studentMode', 'autonomous', 'isAutonomous')
        .get(),
      adminDb.collection('dailyClassFeedback')
        .where('dateKeyIST', '==', dateKey)
        .get(),
      adminDb.collection('parentDailyCheckIns')
        .where('dateKeyIST', '==', dateKey)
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

    const overridesByStudent = new Map<string, any>();
    overridesSnap.docs.forEach((d: any) => {
      overridesByStudent.set(d.id, d.data());
    });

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

    // Aggregate rolling check-ins & expected note days per student for real-time PQ calculation
    const checkInDaysByStudent = new Map<string, Set<string>>();
    const followupStatsByStudent = new Map<string, { pos: number; neg: number; hasAck: boolean }>();
    rollingCheckInsSnap.docs.forEach((d: any) => {
      const data = d.data() as any;
      const sc = String(data.studentCode || '');
      const dk = String(data.dateKeyIST || '');
      if (!sc || !dk) return;
      if (!checkInDaysByStudent.has(sc)) checkInDaysByStudent.set(sc, new Set());
      checkInDaysByStudent.get(sc)!.add(dk);
      const stat = followupStatsByStudent.get(sc) || { pos: 0, neg: 0, hasAck: false };
      if (data.teacherAcknowledged) {
        stat.hasAck = true;
        stat.pos++;
      }
      if (data.teacherFollowUpSentiment === 'positive') stat.pos++;
      if (data.teacherFollowUpSentiment === 'attention') stat.neg++;
      followupStatsByStudent.set(sc, stat);
    });

    const noteDaysByBatch = new Map<string, Set<string>>();
    const noteDaysByStudent = new Map<string, Set<string>>();
    rollingNotesSnap.docs.forEach((d: any) => {
      const data = d.data() as any;
      const dk = String(data.dateKeyIST || '');
      if (!dk || dk < PARENT_LOOP_LAUNCH_DATE_IST) return;
      if (data.scope === 'batch' && data.batchId) {
        const bid = String(data.batchId);
        if (!noteDaysByBatch.has(bid)) noteDaysByBatch.set(bid, new Set());
        noteDaysByBatch.get(bid)!.add(dk);
      } else if (Array.isArray(data.targetStudentCodes)) {
        for (const rawSc of data.targetStudentCodes) {
          const sc = String(rawSc || '');
          if (!sc) continue;
          if (!noteDaysByStudent.has(sc)) noteDaysByStudent.set(sc, new Set());
          noteDaysByStudent.get(sc)!.add(dk);
        }
      }
    });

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
