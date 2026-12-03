import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole, isStudentLimited } from '@/lib/auth';
import { getStudentLearningData } from '@/lib/studentDb';
import { getFromCache, setInCache } from '@/lib/firebase/cache';
import { shouldBypassCache } from '@/lib/cacheBypassGuard';

export async function GET(req: NextRequest) {
  try {
    const student = await verifyRole(req, 'student');
    if (!student) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    if (isStudentLimited(student)) {
      return NextResponse.json({ message: 'Access Denied. Limited Mode students do not have access to Learning OS.' }, { status: 403 });
    }

    const studentCode = student.userData?.studentCode || '';
    const bypassCache = shouldBypassCache(req, studentCode);

    const cacheKey = `student_learning_${studentCode}`;
    const responseHeaders: Record<string, string> = {
      'Cache-Control': 'private, max-age=60, stale-while-revalidate=120'
    };
    if (student.claimsUpdated) {
      responseHeaders['x-claims-updated'] = 'true';
    }

    if (!bypassCache) {
      const cached = getFromCache<any>(cacheKey);
      if (cached) {
        return NextResponse.json(cached, { headers: responseHeaders });
      }
    }

    const data = await getStudentLearningData(student.userData, undefined, bypassCache);
    if (studentCode) {
      setInCache(cacheKey, data, 300000); // 5 min in-memory cache (patched/invalidated on submit)
    }
    return NextResponse.json(data, { headers: responseHeaders });

  } catch (error: any) {
    console.error('API get learning path error:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
