import { adminDb } from '@/lib/firebase/admin';
import * as admin from 'firebase-admin';

export const STUDENT_MASTERY_SUMMARIES_COLLECTION = 'studentMasterySummaries';

export interface StudentMasterySummaryDoc {
  studentCode: string;
  topics: Record<string, any>;
  updatedAt: number;
}

/**
 * Converts a `Record<string, any>` topics map into a Firestore-QuerySnapshot-compatible
 * `{ docs, empty, size }` object so existing callers (`studentDb`, `parentDb`, `dashboardMetrics`)
 * work with zero downstream changes.
 */
export function buildMasterySnapshotFromTopics(
  studentCode: string,
  topics: Record<string, any>
): { docs: Array<{ id: string; data: () => any }>; empty: boolean; size: number } {
  const entries = Object.entries(topics || {});
  const docs = entries.map(([topicCode, data]) => ({
    id: `${studentCode}_${topicCode}`,
    data: () => data,
  }));
  return {
    docs,
    empty: docs.length === 0,
    size: docs.length,
  };
}

/**
 * Reads `studentMasterySummaries/{studentCode}` (1 Firestore read instead of ~138+ reads).
 * If the summary document does not exist yet, backfills it once from `studentTopicMastery`
 * and persists it so all future dashboard loads cost 1 read.
 */
export async function getOrBackfillMasterySummarySnapshot(
  studentCode: string
): Promise<{ docs: Array<{ id: string; data: () => any }>; empty: boolean; size: number }> {
  if (!studentCode) {
    return { docs: [], empty: true, size: 0 };
  }

  const ref = adminDb.collection(STUDENT_MASTERY_SUMMARIES_COLLECTION).doc(studentCode);
  try {
    const snap = await ref.get();
    if (snap.exists) {
      const data = snap.data() as StudentMasterySummaryDoc;
      return buildMasterySnapshotFromTopics(studentCode, data?.topics || {});
    }

    // @firestore-guard-allow: one-time per-student backfill
    // @firestore-guard-allow: fallback when summary read fails
    const masterySnap = await adminDb
      .collection('studentTopicMastery')
      .where('studentCode', '==', studentCode)
      .get();

    const topics: Record<string, any> = {};
    masterySnap.docs.forEach((doc) => {
      const d = doc.data();
      const tCode = String(d?.topicCode || '').trim() || doc.id.replace(`${studentCode}_`, '');
      if (tCode) {
        topics[tCode] = d;
      }
    });

    const summary: StudentMasterySummaryDoc = {
      studentCode,
      topics,
      updatedAt: Date.now(),
    };

    await ref.set(summary);
    return buildMasterySnapshotFromTopics(studentCode, topics);
  } catch (err) {
    console.warn(`[studentMasterySummary] Fallback to direct query for ${studentCode}:`, err);
    // @firestore-guard-allow: one-time per-student backfill
    // @firestore-guard-allow: fallback when summary read fails
    const masterySnap = await adminDb
      .collection('studentTopicMastery')
      .where('studentCode', '==', studentCode)
      .get();
    return masterySnap;
  }
}

/**
 * Incrementally patches `studentMasterySummaries/{studentCode}` for touched or deleted topics.
 * Uses `FieldPath('topics', topicCode)` so dots in topicCodes (e.g. `CBSE-8-MGP1-3-3.1`)
 * are stored as literal map keys rather than nested maps.
 * If the summary document does not exist yet, skips patching so the next dashboard read
 * performs a clean one-time backfill from `studentTopicMastery`.
 */
export async function patchMasterySummaryTopics(
  studentCode: string,
  topicUpdates: Record<string, any>,
  deletedTopicCodes: string[] = []
): Promise<void> {
  if (!studentCode) return;
  const updateKeys = Object.keys(topicUpdates || {});
  if (updateKeys.length === 0 && deletedTopicCodes.length === 0) return;

  const ref = adminDb.collection(STUDENT_MASTERY_SUMMARIES_COLLECTION).doc(studentCode);
  try {
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;

      const args: any[] = [];
      for (const tCode of updateKeys) {
        args.push(new admin.firestore.FieldPath('topics', tCode), topicUpdates[tCode]);
      }
      for (const tCode of deletedTopicCodes) {
        if (!topicUpdates[tCode]) {
          args.push(new admin.firestore.FieldPath('topics', tCode), admin.firestore.FieldValue.delete());
        }
      }
      args.push('updatedAt', Date.now());

      if (args.length >= 2) {
        (tx.update as any)(ref, ...args);
      }
    });
  } catch (err) {
    console.warn(`[studentMasterySummary] Failed to patch summary for ${studentCode}:`, err);
  }
}

/**
 * Bulk-reads `studentMasterySummaries/{studentCode}` for a list of students using `getAll`
 * (1 read per student instead of ~138+ `studentTopicMastery` docs per student).
 * Automatically backfills any missing student summary once.
 */
export async function getBulkMasterySummaries(
  studentCodes: string[]
): Promise<Map<string, any[]>> {
  const result = new Map<string, any[]>();
  const uniqueCodes = Array.from(new Set((studentCodes || []).map((c) => String(c || '').trim()).filter(Boolean)));
  if (uniqueCodes.length === 0) return result;

  const missingCodes: string[] = [];
  for (let i = 0; i < uniqueCodes.length; i += 400) {
    const chunk = uniqueCodes.slice(i, i + 400);
    const refs = chunk.map((sc) => adminDb.collection(STUDENT_MASTERY_SUMMARIES_COLLECTION).doc(sc));
    const snaps = await adminDb.getAll(...refs);
    snaps.forEach((snap, idx) => {
      const sc = chunk[idx];
      if (snap.exists) {
        const data = snap.data() as StudentMasterySummaryDoc;
        result.set(sc, Object.values(data?.topics || {}));
      } else {
        missingCodes.push(sc);
      }
    });
  }

  if (missingCodes.length > 0) {
    await Promise.all(
      missingCodes.map(async (sc) => {
        const snap = await getOrBackfillMasterySummarySnapshot(sc);
        result.set(sc, snap.docs.map((d) => d.data()));
      })
    );
  }

  return result;
}
