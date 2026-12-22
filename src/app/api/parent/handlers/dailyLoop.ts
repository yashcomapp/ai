import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { buildDailyLoopPayload, saveDailyCheckIn } from '@/lib/dailyLoopServer';

function getLinkedStudentCodes(parentData: any): string[] {
  const codes = new Set<string>();
  if (parentData?.studentCode) codes.add(String(parentData.studentCode).trim());
  if (Array.isArray(parentData?.studentCodes)) {
    parentData.studentCodes.forEach((c: any) => {
      if (c) codes.add(String(c).trim());
    });
  }
  if (Array.isArray(parentData?.children)) {
    parentData.children.forEach((c: any) => {
      const code = typeof c === 'string' ? c : c?.studentCode;
      if (code) codes.add(String(code).trim());
    });
  }
  return Array.from(codes).filter(Boolean);
}

async function resolveStudentDocForParent(parentData: any, requestedCode?: string | null) {
  const linked = getLinkedStudentCodes(parentData);
  const targetCode = requestedCode && requestedCode !== 'all'
    ? requestedCode.trim()
    : (linked[0] || '');

  if (!targetCode) return null;
  if (linked.length > 0 && !linked.includes(targetCode)) {
    return { forbidden: true as const };
  }

  // Strictly enforce role === 'student' (SSOT Rule 2D)
  const snap = await adminDb.collection('users')
    .where('studentCode', '==', targetCode)
    .where('role', '==', 'student')
    .limit(1)
    .get();

  if (snap.empty) return null;
  const data = snap.docs[0].data() as any;
  if (data.status === 'inactive') return null;

  return {
    forbidden: false as const,
    studentCode: targetCode,
    name: String(data.name || data.displayName || 'Student'),
    className: String(data.className || data.class || ''),
    batchIds: Array.isArray(data.batchIds) ? data.batchIds.filter(Boolean) : (data.batchId ? [data.batchId] : []),
  };
}

export async function GET(req: NextRequest) {
  try {
    const parentAuth = await verifyRole(req, 'parent');
    if (!parentAuth) {
      return NextResponse.json({ message: 'Unauthorized. Parent role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const student = await resolveStudentDocForParent(parentAuth.userData, searchParams.get('studentCode'));
    if (!student) {
      return NextResponse.json({ message: 'No active student found for this parent.' }, { status: 404 });
    }
    if (student.forbidden) {
      return NextResponse.json({ message: 'Forbidden student access.' }, { status: 403 });
    }

    const payload = await buildDailyLoopPayload(student);
    return NextResponse.json(payload);
  } catch (error: any) {
    console.error('GET /api/parent/daily-loop error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parentAuth = await verifyRole(req, 'parent');
    if (!parentAuth) {
      return NextResponse.json({ message: 'Unauthorized. Parent role required.' }, { status: 403 });
    }

    const body = await req.json();
    const student = await resolveStudentDocForParent(parentAuth.userData, body?.studentCode);
    if (!student) {
      return NextResponse.json({ message: 'No active student found.' }, { status: 404 });
    }
    if (student.forbidden) {
      return NextResponse.json({ message: 'Forbidden student access.' }, { status: 403 });
    }

    const result = await saveDailyCheckIn({
      student,
      submittedByEmail: parentAuth.userData?.email || '',
      submittedByRole: 'parent',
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
    console.error('POST /api/parent/daily-loop error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}
