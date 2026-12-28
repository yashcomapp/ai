import { NextRequest, NextResponse } from 'next/server';
import { verifyRole } from '@/lib/auth';
import { getDashboardData } from '@/lib/studentDb';
import { getFromCache, setInCache } from '@/lib/firebase/cache';
import { shouldBypassCache } from '@/lib/cacheBypassGuard';


/**
 * Zero-read SSOT safeguard: if a cached dashboard payload contains scheduled
 * exams whose startAt has now elapsed, promote them immediately to pending
 * so students never see a stale "Locked" button across the exam start time.
 */
function promoteElapsedScheduledExams(payload: any, nowMs: number): any {
  const exams = payload?.exams;
  if (!exams) return payload;

  const promotePair = (scheduledKey: string, pendingKey: string) => {
    const scheduled = Array.isArray(exams[scheduledKey]) ? exams[scheduledKey] : [];
    if (scheduled.length === 0) return null;
    const stillScheduled: any[] = [];
    const newlyLive: any[] = [];
    for (const exam of scheduled) {
      const startMs = exam?.startAt ? new Date(exam.startAt).getTime() : 0;
      if (startMs > 0 && nowMs >= startMs) {
        newlyLive.push(exam);
      } else {
        stillScheduled.push(exam);
      }
    }
    if (newlyLive.length === 0) return null;
    const pending = Array.isArray(exams[pendingKey]) ? exams[pendingKey] : [];
    const existingIds = new Set(pending.map((e: any) => e?.id));
    const mergedPending = [...newlyLive.filter((e: any) => !existingIds.has(e?.id)), ...pending];
    return { scheduledKey, stillScheduled, pendingKey, mergedPending };
  };

  const changes = [
    promotePair('scheduledObjectiveExams', 'pendingObjectiveExams'),
    promotePair('scheduledSubjectiveExams', 'pendingSubjectiveExams'),
    promotePair('scheduledEntranceExams', 'pendingEntranceExams'),
  ].filter(Boolean) as Array<{ scheduledKey: string; stillScheduled: any[]; pendingKey: string; mergedPending: any[] }>;

  if (changes.length === 0) return payload;
  const nextExams = { ...exams };
  for (const c of changes) {
    nextExams[c.scheduledKey] = c.stillScheduled;
    nextExams[c.pendingKey] = c.mergedPending;
  }
  return { ...payload, exams: nextExams };
}

export async function GET(req: NextRequest) {
  try {
    const student = await verifyRole(req, 'student');
    if (!student) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    const { uid } = student.decodedToken;
    const userData = student.userData || {};
    const studentCode = userData.studentCode || uid;

    const { searchParams } = new URL(req.url);
    const rangeDays = parseInt(searchParams.get('rangeDays') || '7', 10);

    const responseHeaders: Record<string, string> = {
      'Cache-Control': 'private, no-cache'
    };
    if (student.claimsUpdated) {
      responseHeaders['x-claims-updated'] = 'true';
    }

    const bypassCache = shouldBypassCache(req, studentCode || uid);

    const cacheKey = `student_dashboard_${studentCode}_${rangeDays}`;
    if (!bypassCache) {
      const cached = getFromCache<any>(cacheKey);
      if (cached) {
        return NextResponse.json(promoteElapsedScheduledExams(cached, Date.now()), { headers: responseHeaders });
      }
    }

    const data = await getDashboardData(uid, userData, rangeDays, bypassCache);
    setInCache(cacheKey, data, 300000); // 5 min in-memory cache (patched/invalidated on submit)

    return NextResponse.json(promoteElapsedScheduledExams(data, Date.now()), { headers: responseHeaders });
  } catch (error: any) {
    console.error('API student dashboard route error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
