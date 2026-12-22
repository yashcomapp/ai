import { NextRequest, NextResponse } from 'next/server';
import { verifyRole } from '@/lib/auth';
import { getStudentMode } from '@/types/user.types';
import { buildDailyLoopPayload, saveDailyCheckIn } from '@/lib/dailyLoopServer';

export const dynamic = 'force-dynamic';

function resolveAutonomousStudent(userData: any) {
  if (!userData || userData.status === 'inactive') return null;
  if (getStudentMode(userData) !== 'autonomous') return { forbidden: true as const };
  const studentCode = String(userData.studentCode || '').trim();
  if (!studentCode) return null;

  return {
    forbidden: false as const,
    studentCode,
    name: String(userData.name || userData.displayName || 'Student'),
    className: String(userData.className || userData.class || ''),
    batchIds: Array.isArray(userData.batchIds) ? userData.batchIds.filter(Boolean) : (userData.batchId ? [userData.batchId] : []),
  };
}

export async function GET(req: NextRequest) {
  try {
    const studentAuth = await verifyRole(req, 'student');
    if (!studentAuth) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    const student = resolveAutonomousStudent(studentAuth.userData);
    if (!student) {
      return NextResponse.json({ message: 'Active autonomous student not found.' }, { status: 404 });
    }
    if (student.forbidden) {
      return NextResponse.json({ message: 'Daily loop is only on the Student portal for autonomous mode students.' }, { status: 403 });
    }

    const payload = await buildDailyLoopPayload(student);
    return NextResponse.json(payload);
  } catch (error: any) {
    console.error('GET /api/student/daily-loop error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const studentAuth = await verifyRole(req, 'student');
    if (!studentAuth) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    const student = resolveAutonomousStudent(studentAuth.userData);
    if (!student) {
      return NextResponse.json({ message: 'Active autonomous student not found.' }, { status: 404 });
    }
    if (student.forbidden) {
      return NextResponse.json({ message: 'Daily loop check-in is only enabled for autonomous mode students.' }, { status: 403 });
    }

    const body = await req.json();
    const result = await saveDailyCheckIn({
      student,
      submittedByEmail: studentAuth.userData?.email || '',
      submittedByRole: 'autonomous_student',
      body,
    });

    if (!result.ok) {
      return NextResponse.json(
        { message: result.message, windowState: result.windowState },
        { status: result.status }
      );
    }
    return NextResponse.json(result.data);
  } catch (error: any) {
    console.error('POST /api/student/daily-loop error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}
