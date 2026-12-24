import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';
import { EVALUATION_SSOT_FIELDS } from '@/lib/dashboardMetrics';

export const STUDENT_EVAL_SUMMARIES_COLLECTION = 'studentEvalSummaries';

export interface StudentEvalSummaryDoc {
  studentCode: string;
  evals: Record<string, any>;
  updatedAt: number;
}

const EVAL_SUMMARY_FIELDS = Array.from(new Set([
  ...EVALUATION_SSOT_FIELDS,
  'questionId',
  'isFinal',
  'reviewedByActor',
]));

function pickEvalSummaryFields(data: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const field of EVAL_SUMMARY_FIELDS) {
    if (data[field] !== undefined) {
      const val = data[field];
      out[field] = (val && typeof val.toDate === 'function') ? val.toDate().toISOString() : val;
    }
  }
  return out;
}

export function buildEvalSnapshotFromMap(
  evals: Record<string, any>
): { docs: Array<{ id: string; data: () => any }>; empty: boolean; size: number } {
  const entries = Object.entries(evals || {});
  const docs = entries.map(([id, data]) => ({
    id,
    data: () => data,
  }));
  return {
    docs,
    empty: docs.length === 0,
    size: docs.length,
  };
}

/**
 * Reads `studentEvalSummaries/{studentCode}` (1 Firestore read instead of ~82+ reads).
 * If the summary document does not exist yet, backfills it once from `evaluations`
 * and persists it so all future dashboard loads cost 1 read.
 */
export async function getOrBackfillEvalSummarySnapshot(
  studentCode: string
): Promise<{ docs: Array<{ id: string; data: () => any }>; empty: boolean; size: number }> {
  if (!studentCode) {
    return { docs: [], empty: true, size: 0 };
  }

  const ref = adminDb.collection(STUDENT_EVAL_SUMMARIES_COLLECTION).doc(studentCode);
  try {
    const snap = await ref.get();
    if (snap.exists) {
      const data = snap.data() as StudentEvalSummaryDoc;
      return buildEvalSnapshotFromMap(data?.evals || {});
    }

    // @firestore-guard-allow: one-time per-student backfill for evaluations summary
    const evalsSnap = await adminDb
      .collection('evaluations')
      .where('studentCode', '==', studentCode)
      .select(...EVAL_SUMMARY_FIELDS)
      .get();

    const evals: Record<string, any> = {};
    evalsSnap.docs.forEach((doc) => {
      evals[doc.id] = pickEvalSummaryFields(doc.data() || {});
    });

    const summary: StudentEvalSummaryDoc = {
      studentCode,
      evals,
      updatedAt: Date.now(),
    };

    await ref.set(summary);
    return buildEvalSnapshotFromMap(evals);
  } catch (err) {
    console.warn(`[studentEvalSummary] Fallback to direct query for ${studentCode}:`, err);
    // @firestore-guard-allow: fallback when eval summary read fails
    const evalsSnap = await adminDb
      .collection('evaluations')
      .where('studentCode', '==', studentCode)
      .select(...EVAL_SUMMARY_FIELDS)
      .get();
    return evalsSnap;
  }
}

/**
 * Bulk-reads `studentEvalSummaries/{studentCode}` for multiple students using `getAll`
 * (1 read per student instead of ~82+ `evaluations` docs per student).
 */
export async function getBulkEvalSummaries(
  studentCodes: string[]
): Promise<Map<string, any[]>> {
  const result = new Map<string, any[]>();
  const uniqueCodes = Array.from(new Set((studentCodes || []).map((c) => String(c || '').trim()).filter(Boolean)));
  if (uniqueCodes.length === 0) return result;

  const missingCodes: string[] = [];
  for (let i = 0; i < uniqueCodes.length; i += 400) {
    const chunk = uniqueCodes.slice(i, i + 400);
    const refs = chunk.map((sc) => adminDb.collection(STUDENT_EVAL_SUMMARIES_COLLECTION).doc(sc));
    const snaps = await adminDb.getAll(...refs);
    snaps.forEach((snap, idx) => {
      const sc = chunk[idx];
      if (snap.exists) {
        const data = snap.data() as StudentEvalSummaryDoc;
        result.set(sc, Object.values(data?.evals || {}));
      } else {
        missingCodes.push(sc);
      }
    });
  }

  if (missingCodes.length > 0) {
    await Promise.all(
      missingCodes.map(async (sc) => {
        const snap = await getOrBackfillEvalSummarySnapshot(sc);
        result.set(sc, snap.docs.map((d) => d.data()));
      })
    );
  }

  return result;
}

/**
 * Incrementally patches `studentEvalSummaries/{studentCode}` when evaluation docs are added or deleted.
 * If the summary document does not exist yet, skips patching so the next dashboard read
 * performs an exact one-time backfill.
 */
export async function patchEvalSummaryEntries(
  studentCode: string,
  updates: Record<string, any>,
  deletedIds: string[] = []
): Promise<void> {
  if (!studentCode) return;
  const updateKeys = Object.keys(updates || {});
  if (updateKeys.length === 0 && deletedIds.length === 0) return;

  const ref = adminDb.collection(STUDENT_EVAL_SUMMARIES_COLLECTION).doc(studentCode);
  try {
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;

      const args: any[] = [];
      for (const id of updateKeys) {
        args.push(new admin.firestore.FieldPath('evals', id), pickEvalSummaryFields(updates[id] || {}));
      }
      for (const id of deletedIds) {
        if (!updates[id]) {
          args.push(new admin.firestore.FieldPath('evals', id), admin.firestore.FieldValue.delete());
        }
      }
      args.push('updatedAt', Date.now());

      if (args.length >= 2) {
        (tx.update as any)(ref, ...args);
      }
    });
  } catch (err) {
    console.warn(`[studentEvalSummary] Failed to patch summary for ${studentCode}:`, err);
  }
}

/**
 * Invalidates `studentEvalSummaries/{studentCode}` (e.g. on exam reset/deletion)
 * so the next read cleanly backfills from surviving `evaluations`.
 */
export async function invalidateEvalSummaryForStudents(studentCodes: string[]): Promise<void> {
  const uniqueCodes = Array.from(new Set((studentCodes || []).map((c) => String(c || '').trim()).filter(Boolean)));
  if (uniqueCodes.length === 0) return;

  for (let i = 0; i < uniqueCodes.length; i += 400) {
    const chunk = uniqueCodes.slice(i, i + 400);
    const batch = adminDb.batch();
    chunk.forEach((sc) => {
      batch.delete(adminDb.collection(STUDENT_EVAL_SUMMARIES_COLLECTION).doc(sc));
    });
    await batch.commit().catch(() => null);
  }
}
