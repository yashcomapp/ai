import { NextRequest, NextResponse } from 'next/server';
import { verifyRole } from '@/lib/auth';
import { adminDb } from '@/lib/firebase/admin';
import { isDemoUser } from '@/lib/studentDb';
import {
  FLUENCY_COLLECTION,
  StudentFluencyStatsDoc,
  createEmptyFluencyStats,
} from '@/lib/fluencyLab/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyRole(req, 'admin');
    if (!auth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const classFilter = (searchParams.get('className') || '').trim().toLowerCase();

    // Load active students only (Rule C & Rule D: role === 'student', exclude inactive)
    const usersSnap = await adminDb
      .collection('users')
      .where('role', '==', 'student')
      .get();

    const activeStudents: Array<{
      studentCode: string;
      name: string;
      className: string;
    }> = [];

    const classSet = new Set<string>();

    usersSnap.forEach((doc) => {
      const data = doc.data() || {};
      if (data.status === 'inactive' || isDemoUser(data)) return;
      const studentCode = String(data.studentCode || '').trim();
      if (!studentCode) return;
      const className = String(data.className || data.class || 'Unassigned').trim();
      classSet.add(className);
      if (classFilter && classFilter !== 'all' && className.toLowerCase() !== classFilter) {
        return;
      }
      activeStudents.push({
        studentCode,
        name: String(data.name || data.displayName || 'Student').trim(),
        className,
      });
    });

    const statsSnap = await adminDb.collection(FLUENCY_COLLECTION).get();
    const statsMap = new Map<string, StudentFluencyStatsDoc>();
    statsSnap.forEach((doc) => {
      const data = doc.data() as StudentFluencyStatsDoc;
      if (data?.studentCode) {
        statsMap.set(data.studentCode, data);
      }
    });

    const rows = activeStudents
      .map((st) => {
        const stats = statsMap.get(st.studentCode) || createEmptyFluencyStats(st.studentCode, st.name, st.className);
        return {
          name: st.name,
          className: st.className,
          totalAttempts: stats.totalAttempts || 0,
          totalCorrect: stats.totalCorrect || 0,
          overallAccuracy:
            stats.totalAttempts > 0 ? Math.round((stats.totalCorrect / stats.totalAttempts) * 100) : null,
          updatedAt: stats.totalAttempts > 0 ? stats.updatedAt : null,
          skills: stats.skills,
          recentSessions: stats.recentSessions || [],
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({
      classes: Array.from(classSet).sort(),
      rows,
      totalStudents: rows.length,
      practicedStudents: rows.filter((r) => r.totalAttempts > 0).length,
    });
  } catch (err: any) {
    console.error('GET /api/admin/fluency error:', err);
    return NextResponse.json({ message: err?.message || 'Internal Server Error' }, { status: 500 });
  }
}
