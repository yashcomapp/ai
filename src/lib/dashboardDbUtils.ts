import { adminDb } from '@/lib/firebase/admin';
import { getFromCache, setInCache } from '@/lib/firebase/cache';
export { calculateTimeLogSummary } from '@/lib/dashboardMetrics';

/**
 * Deduplicate assignments by examId to prevent double-counting across batch & student-specific assignments.
 */
export function deduplicateAssignments(assignmentDocs: any[]): Map<string, any> {
  const uniqueAssignments = new Map<string, any>();
  assignmentDocs.forEach((doc: any) => {
    const d = typeof doc.data === 'function' ? doc.data() : doc;
    const examId = d.examId;
    if (examId) {
      if (d.examType === 'entrance') return; // Skip entrance exams from absent statistics
      const currentEndAt = d.endAt?.toDate ? d.endAt.toDate() : new Date(d.endAt);
      const existing = uniqueAssignments.get(examId);
      if (!existing || currentEndAt > existing.endAt) {
        uniqueAssignments.set(examId, {
          id: doc.id || examId,
          ...d,
          examId,
          endAt: currentEndAt,
          examType: d.examType || (doc.ref?.parent?.id?.includes('subjective') ? 'subjective' : 'objective')
        });
      }
    }
  });
  return uniqueAssignments;
}

/**
 * Resolves the student's latest integrity compliance score (0-100%) from Firestore snapshots.
 */
export function resolveIntegrityScore(integritySnapshot: any): { integrityScore: number; latestRecord: any | null } {
  if (!integritySnapshot || integritySnapshot.empty) {
    return { integrityScore: 100, latestRecord: null };
  }

  const records = integritySnapshot.docs.map((doc: any) => doc.data());
  records.sort((a: any, b: any) => {
    const ad = a.weekStart?.toDate ? a.weekStart.toDate() : new Date(a.weekStart || 0);
    const bd = b.weekStart?.toDate ? b.weekStart.toDate() : new Date(b.weekStart || 0);
    return bd.getTime() - ad.getTime();
  });

  const latest = records[0];
  const score = typeof latest?.integrityScore === 'number' ? latest.integrityScore : (typeof latest?.overallScore === 'number' ? latest.overallScore : 100);
  return { integrityScore: score, latestRecord: latest };
}



/**
 * SSOT for resolving all valid, active studentCodes linked to a parent account.
 * Searches explicit studentCodes array, studentCode field, and queries user accounts
 * by parentEmail and parentPhone with role === 'student'.
 */
export async function resolveParentStudentCodes(parentData: any): Promise<string[]> {
  const studentCodes: string[] = [];
  if (Array.isArray(parentData?.studentCodes)) {
    parentData.studentCodes.forEach((code: any) => {
      if (typeof code === 'string' && code.startsWith('ST-')) {
        studentCodes.push(code);
      }
    });
  } else if (typeof parentData?.studentCode === 'string' && parentData.studentCode.startsWith('ST-')) {
    // Only fall back to legacy single studentCode if studentCodes array was never initialized on this parent doc.
    // If studentCodes exists (even if empty []), it is the SSOT and leftover legacy studentCode is ignored.
    studentCodes.push(parentData.studentCode);
  }

  const parentEmail = parentData?.email?.toLowerCase();
  const parentDocId = parentData?.id || parentData?.uid;
  const parentPhone = parentData?.phone || parentData?.parentPhone || parentData?.mobile;

  // Zero-Cost Read Optimization: If parent has multiple stored studentCodes, return immediately
  if (studentCodes.length > 1) {
    return Array.from(new Set(studentCodes.filter(Boolean)));
  }

  // If array has exactly 1 studentCode, throttle fallback sibling discovery to once per 5 minutes
  let shouldCheckFallback = studentCodes.length === 0;
  if (studentCodes.length === 1) {
    const siblingCheckKey = `parent_sibling_check_${parentEmail || parentDocId || studentCodes[0]}`;
    const hasCheckedSiblingsRecently = getFromCache<boolean>(siblingCheckKey);
    if (!hasCheckedSiblingsRecently) {
      shouldCheckFallback = true;
      setInCache(siblingCheckKey, true, 300000); // 5 min cooldown
    }
  }

  if (shouldCheckFallback && (parentEmail || parentPhone)) {
    try {
      const [emailSnap, phoneSnap] = await Promise.all([
        parentEmail
          ? adminDb.collection('users')
              .where('role', '==', 'student')
              .where('parentEmail', '==', parentEmail)
              .get()
              .catch(() => ({ docs: [] } as any))
          : Promise.resolve({ docs: [] } as any),
        parentPhone
          ? adminDb.collection('users')
              .where('role', '==', 'student')
              .where('parentPhone', '==', parentPhone)
              .get()
              .catch(() => ({ docs: [] } as any))
          : Promise.resolve({ docs: [] } as any)
      ]);

      let newlyDiscovered = false;
      emailSnap.docs.forEach((doc: any) => {
        const data = doc.data();
        if (data.status !== 'inactive' && typeof data.studentCode === 'string' && data.studentCode.startsWith('ST-') && !studentCodes.includes(data.studentCode)) {
          studentCodes.push(data.studentCode);
          newlyDiscovered = true;
        }
      });
      phoneSnap.docs.forEach((doc: any) => {
        const data = doc.data();
        if (data.status !== 'inactive' && typeof data.studentCode === 'string' && data.studentCode.startsWith('ST-') && !studentCodes.includes(data.studentCode)) {
          studentCodes.push(data.studentCode);
          newlyDiscovered = true;
        }
      });

      // Self-heal parent document by caching resolved studentCodes if newly discovered or empty
      if (parentDocId && (newlyDiscovered || (parentData?.studentCodes || []).length === 0) && studentCodes.length > 0) {
        await adminDb.collection('users').doc(parentDocId).update({
          studentCodes: Array.from(new Set(studentCodes.filter(Boolean)))
        }).catch(() => null);
      }
    } catch (err) {
      console.warn('Error resolving parent student codes:', err);
    }
  }

  const uniqueCodes = Array.from(new Set(studentCodes.filter(Boolean)));
  if (uniqueCodes.length === 0) return [];

  // Filter out any deactivated student accounts
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueCodes.length; i += 30) {
    chunks.push(uniqueCodes.slice(i, i + 30));
  }
  const activeCodes: string[] = [];
  await Promise.all(chunks.map(async chunk => {
    const snap = await adminDb.collection('users')
      .where('role', '==', 'student')
      .where('studentCode', 'in', chunk)
      .get()
      .catch(() => ({ docs: [] } as any));
    snap.docs.forEach((d: any) => {
      const sData = d.data();
      if (sData.status !== 'inactive' && sData.studentCode) {
        activeCodes.push(sData.studentCode);
      }
    });
  }));

  return Array.from(new Set(activeCodes));
}

