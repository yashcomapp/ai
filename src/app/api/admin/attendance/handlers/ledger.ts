import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { calculateAttendanceSummary } from '@/lib/attendanceUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function normalizePhoneForWa(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length >= 10) return digits;
  return null;
}

function getWeekdayLabel(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return '';
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return WEEKDAYS[d.getUTCDay()] || '';
}

export async function GET(req: NextRequest) {
  try {
    const admin = await verifyRole(req, 'admin');
    if (!admin) {
      return NextResponse.json({ error: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const rawStudentCode = searchParams.get('studentCode')?.trim().toUpperCase();

    if (!rawStudentCode) {
      return NextResponse.json({ error: 'Missing studentCode parameter.' }, { status: 400 });
    }

    // Rule 2D: Always enforce role === 'student' when querying by studentCode
    const studentSnap = await adminDb.collection('users')
      .where('role', '==', 'student')
      .where('studentCode', '==', rawStudentCode)
      .limit(1)
      .get();

    if (studentSnap.empty) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const studentDoc = studentSnap.docs[0];
    const sd = studentDoc.data();
    const studentName = (sd.name || 'Student').trim();
    const batchIds: string[] = Array.isArray(sd.batchIds) && sd.batchIds.length > 0
      ? sd.batchIds
      : (sd.batchId ? [sd.batchId] : []);

    // Lookup parent mobile (prefer parent profile doc, fall back to student doc fields)
    let parentMobile = normalizePhoneForWa(sd.parentMobile || sd.parentPhone || sd.mobile || sd.phone);
    let batchName = sd.batchName || sd.className || 'Class';

    const [parentSnap1, parentSnap2, batchSnaps] = await Promise.all([
      adminDb.collection('users')
        .where('role', '==', 'parent')
        .where('studentCode', '==', rawStudentCode)
        .limit(1)
        .get(),
      adminDb.collection('users')
        .where('role', '==', 'parent')
        .where('studentCodes', 'array-contains', rawStudentCode)
        .limit(1)
        .get(),
      batchIds.length > 0
        ? adminDb.getAll(...batchIds.map(id => adminDb.collection('batches').doc(id))).catch(() => [])
        : Promise.resolve([])
    ]);

    if (!parentMobile) {
      const parentDoc = parentSnap1.docs[0] || parentSnap2.docs[0];
      if (parentDoc) {
        const pd = parentDoc.data();
        parentMobile = normalizePhoneForWa(pd.mobile || pd.phone || pd.parentMobile || pd.whatsapp);
      }
    }

    if (Array.isArray(batchSnaps) && batchSnaps.length > 0) {
      const names = batchSnaps
        .filter((b: any) => b && b.exists)
        .map((b: any) => b.data()?.name)
        .filter(Boolean);
      if (names.length > 0) {
        batchName = names.join(', ');
      }
    }

    if (batchIds.length === 0) {
      return NextResponse.json({
        success: true,
        student: {
          name: studentName,
          batchName,
          parentMobile,
        },
        stats: calculateAttendanceSummary([]),
        entries: [],
      });
    }

    // Fetch attendance documents for all student batches (chunked by 30 for Firestore 'in' limit)
    const chunks: string[][] = [];
    for (let i = 0; i < batchIds.length; i += 30) {
      chunks.push(batchIds.slice(i, i + 30));
    }

    const snaps = await Promise.all(
      chunks.map(chunk =>
        adminDb.collection('attendance').where('batchId', 'in', chunk).get()
      )
    );

    const allDocs = snaps.flatMap(s => s.docs);

    const entries: any[] = [];
    const recordsForSummary: any[] = [];

    // Deduplicate by date+batchId in case of duplicate chunks
    const seen = new Set<string>();

    for (const doc of allDocs) {
      if (seen.has(doc.id)) continue;
      seen.add(doc.id);

      const data = doc.data();
      const dateStr: string = data.date || '';
      if (!dateStr) continue;

      const records = data.records || {};
      const rec = records[rawStudentCode] || records[sd.studentCode];
      if (!rec || !rec.status || rec.status === 'not_marked') continue;

      const status = String(rec.status).toLowerCase();
      recordsForSummary.push({ ...rec, status });

      entries.push({
        id: doc.id,
        date: dateStr,
        weekday: getWeekdayLabel(dateStr),
        batchName: data.batchName || batchName,
        status,
        remarks: rec.remarks || '',
        selfMarked: !!rec.selfMarked,
        selfMarkedBy: rec.selfMarkedBy || null,
        selfMarkedAt: rec.selfMarkedAt || null,
        markedBy: data.markedBy || null,
      });
    }

    // Sort newest first
    entries.sort((a, b) => b.date.localeCompare(a.date));

    const summary = calculateAttendanceSummary(recordsForSummary);

    return NextResponse.json({
      success: true,
      student: {
        name: studentName,
        batchName,
        className: sd.className || '',
        parentMobile,
      },
      stats: summary,
      entries,
    });
  } catch (error: any) {
    console.error('API GET admin attendance ledger error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
