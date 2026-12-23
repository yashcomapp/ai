import { adminDb } from '@/lib/firebase/admin';
import { deriveScoreMetrics } from '@/lib/scoreUtils';

export const STUDENT_SUMMARIES_COLLECTION = 'studentSummaries';

export interface StudentSummaryDoc {
  studentCode: string;
  practicesCompletedCount: number;
  practiceScoreSum: number;
  totalQuestionsPracticed: number;
  practiceAvg: number;
  updatedAt: number;
}

/**
 * Reads `studentSummaries/{studentCode}` (1 Firestore read).
 * If the summary document does not exist yet for an existing student, computes it once
 * from their historical `parentReviews` (`type == 'practice'`) and persists it so all
 * future dashboard loads cost 1 read instead of scanning their entire practice history.
 */
export async function getOrBackfillStudentSummary(studentCode: string): Promise<StudentSummaryDoc | null> {
  if (!studentCode) return null;

  const ref = adminDb.collection(STUDENT_SUMMARIES_COLLECTION).doc(studentCode);
  try {
    const snap = await ref.get();
    if (snap.exists) {
      return snap.data() as StudentSummaryDoc;
    }

    // @firestore-guard-allow: one-time per-student backfill
    const reviewsSnap = await adminDb
      .collection('parentReviews')
      .where('studentCode', '==', studentCode)
      .where('type', '==', 'practice')
      .select('scorePercent', 'percentage', 'score', 'totalMarks', 'totalQuestions', 'questionsCount', 'correctCount')
      .get();

    let practicesCompletedCount = 0;
    let practiceScoreSum = 0;
    let totalQuestionsPracticed = 0;

    reviewsSnap.docs.forEach((doc) => {
      const data = doc.data();
      const { totalQuestions, scorePercent } = deriveScoreMetrics(data);
      practicesCompletedCount += 1;
      practiceScoreSum += scorePercent;
      totalQuestionsPracticed += totalQuestions;
    });

    const summary: StudentSummaryDoc = {
      studentCode,
      practicesCompletedCount,
      practiceScoreSum,
      totalQuestionsPracticed,
      practiceAvg: practicesCompletedCount > 0 ? Math.round(practiceScoreSum / practicesCompletedCount) : 0,
      updatedAt: Date.now(),
    };

    await ref.set(summary);
    return summary;
  } catch (err) {
    console.warn(`[studentSummary] Failed to load/backfill summary for ${studentCode}:`, err);
    return null;
  }
}

/**
 * Incrementally updates `studentSummaries/{studentCode}` when a valid practice session is submitted.
 * If the summary document does not exist yet, skips incremental write so the next dashboard read
 * performs an exact one-time backfill from `parentReviews` without double-counting.
 */
export async function incrementStudentSummaryPractice(
  studentCode: string,
  scorePercent: number,
  totalQuestions: number
): Promise<void> {
  if (!studentCode) return;
  const ref = adminDb.collection(STUDENT_SUMMARIES_COLLECTION).doc(studentCode);

  try {
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return;

      const prev = snap.data() as StudentSummaryDoc;
      const newCount = (Number(prev.practicesCompletedCount) || 0) + 1;
      const newSum = (Number(prev.practiceScoreSum) || 0) + (Number(scorePercent) || 0);
      const newQs = (Number(prev.totalQuestionsPracticed) || 0) + (Number(totalQuestions) || 0);

      tx.update(ref, {
        practicesCompletedCount: newCount,
        practiceScoreSum: newSum,
        totalQuestionsPracticed: newQs,
        practiceAvg: newCount > 0 ? Math.round(newSum / newCount) : 0,
        updatedAt: Date.now(),
      });
    });
  } catch (err) {
    console.warn(`[studentSummary] Failed to increment summary for ${studentCode}:`, err);
  }
}
