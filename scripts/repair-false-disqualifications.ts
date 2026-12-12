/**
 * Snapshot-backed Global Repair for Falsely Disqualified Practice Sessions
 *
 * Restores sessions that had clean proctoring integrity AND met the SVG-stripped
 * minimum deliberation threshold (`!isSolvedTooFast`), but were falsely voided by
 * the old SVG-inflated timer or pacing-into-integrity coupling.
 */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { evaluateSessionSincerity } from '@/lib/practiceTimeUtils';

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function run() {
  loadEnvLocal();
  const { adminDb } = await import('@/lib/firebase/admin');
  const require = createRequire(path.join(process.cwd(), 'package.json'));
  const admin = require('firebase-admin');

  const [snap1, snap2] = await Promise.all([
    adminDb.collection('parentReviews').where('isIntegrityDisqualified', '==', true).get(),
    adminDb.collection('parentReviews').where('isRushedDisqualified', '==', true).get(),
  ]);

  const candidates = new Map<string, any>();
  snap1.forEach((d) => candidates.set(d.id, d.data()));
  snap2.forEach((d) => candidates.set(d.id, d.data()));

  const toRestore: Array<{ prId: string; pr: any; sincerity: any; proctoringHonesty: number }> = [];

  for (const [prId, d] of candidates.entries()) {
    const v = d.violations || {};
    const tabOut = Number(v.tabOutCount ?? d.tabViolations ?? 0);
    const cellPhone = Number(v.cellPhoneCount || 0);
    const noFace = Number(v.noFaceCount || 0);
    const lookingAway = Number(v.lookingAwayCount || 0);
    const multiFace = Number(v.multipleFacesCount || 0);
    const headMove = Number(v.headMovementCount || 0);
    const otherViolations = noFace + lookingAway + multiFace + headMove;

    const isRedProctoring =
      cellPhone > 0 ||
      tabOut > 1 ||
      noFace > 2 ||
      lookingAway > 3 ||
      tabOut + otherViolations > 4 ||
      Boolean(d.proctoringViolationTriggered);

    const awaySeconds = Math.max(0, Number(d.awayTimeSeconds || 0));
    const awayPenalty = awaySeconds > 10 ? Math.min(40, Math.ceil((awaySeconds - 10) / 15) * 10) : 0;
    const baseIntegrity = Number(d.integrityScore ?? 100);
    let proctoringHonesty = Math.max(0, baseIntegrity - awayPenalty);
    if (d.cameraActive === false) proctoringHonesty = Math.min(proctoringHonesty, 60);

    if (isRedProctoring || proctoringHonesty < 75) continue;

    const qDetails = d.questionDetails || d.questions || [];
    const sincerity = evaluateSessionSincerity({
      questions: qDetails,
      durationSpent: Number(d.durationSpent || 0),
      scorePercent: Number(d.scorePercent || d.percentage || 0),
      isIntegrityGreen: !isRedProctoring && proctoringHonesty >= 90,
    });

    if (sincerity.isSolvedTooFast) continue;

    toRestore.push({ prId, pr: d, sincerity, proctoringHonesty });
  }

  console.log(`Candidates: ${candidates.size}, Verified false-positive disqualifications to restore: ${toRestore.length}`);
  if (toRestore.length === 0) return;

  // Group by studentTopicMastery doc so multiple restored sessions on same topic accumulate cleanly
  const masteryRefCache = new Map<string, any>();
  const snapshot: Record<string, any> = { parentReviews: {}, studentTopicMastery: {} };

  for (const item of toRestore) {
    snapshot.parentReviews[item.prId] = item.pr;
    const mId = `${item.pr.studentCode}_${item.pr.topicCode}`;
    if (!masteryRefCache.has(mId)) {
      const mSnap = await adminDb.collection('studentTopicMastery').doc(mId).get();
      if (mSnap.exists) {
        masteryRefCache.set(mId, mSnap.data());
        snapshot.studentTopicMastery[mId] = mSnap.data();
      }
    }
  }

  // Mandatory Pre-Mutation Snapshot
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const snapDir = path.join(process.cwd(), 'backups', 'snapshots', `false-disq-restore_${ts}`);
  fs.mkdirSync(snapDir, { recursive: true });
  fs.writeFileSync(path.join(snapDir, 'snapshot.json'), JSON.stringify(snapshot, null, 2));
  await adminDb.collection('_systemBackups').add({
    reason: 'Global restore of practice sessions falsely disqualified by SVG inflation & pacing-into-integrity coupling',
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
    snapshotPath: snapDir,
    collections: {
      parentReviews: Object.keys(snapshot.parentReviews).length,
      studentTopicMastery: Object.keys(snapshot.studentTopicMastery).length,
    },
  });

  // Apply restorations
  const masteryUpdates = new Map<string, { addedPractice: number; bestScorePct: number; lastBefore: number; isSprint: boolean }>();

  const batch = adminDb.batch();
  let ops = 0;

  for (const { prId, pr, sincerity, proctoringHonesty } of toRestore) {
    const mId = `${pr.studentCode}_${pr.topicCode}`;
    const mData = masteryRefCache.get(mId);
    const totalQ = Number(pr.total || pr.totalQuestions || (pr.questionDetails || []).length || 6);
    const correctQ = Number(pr.correctCount ?? pr.score ?? 0);
    const scorePct = totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : 0;

    const prev = masteryUpdates.get(mId) || { addedPractice: 0, bestScorePct: 0, lastBefore: Number(mData?.mastery || 0), isSprint: false };
    prev.addedPractice += 1;
    prev.bestScorePct = Math.max(prev.bestScorePct, scorePct);
    if (totalQ === 3 && correctQ === 3) prev.isSprint = true;
    masteryUpdates.set(mId, prev);

    let newMastery = Number(mData?.mastery || 0);
    if (mData && mData.weightedPointsPossible > 0) {
      newMastery = Math.max(newMastery, Math.round((mData.weightedPointsEarned / mData.weightedPointsPossible) * 100));
    }
    if (scorePct >= 100) {
      const existingM = Number(pr.masteryBefore ?? mData?.mastery ?? 0);
      const gain = Math.max(12, Math.round((100 - existingM) * 0.5));
      newMastery = Math.max(newMastery, Math.min(100, existingM + gain));
      if ((Number(mData?.practiceCount || 0) + prev.addedPractice) >= 2 && existingM >= 75) {
        newMastery = Math.max(newMastery, 90);
      }
    } else if (scorePct >= 80) {
      const existingM = Number(pr.masteryBefore ?? mData?.mastery ?? 0);
      const gain = Math.max(5, Math.round((scorePct - existingM) * 0.35));
      newMastery = Math.max(newMastery, Math.min(88, existingM + gain));
    }
    if (prev.isSprint) newMastery = Math.max(newMastery, 90);

    batch.update(adminDb.collection('parentReviews').doc(prId), {
      type: 'practice',
      minRealisticTimeSeconds: sincerity.minRealisticTimeSeconds,
      idealTimeSeconds: sincerity.idealTimeSeconds,
      sincerityPacingScore: sincerity.sincerityPacingScore,
      isSolvedTooFast: false,
      feedbackBadge: sincerity.feedbackBadge || null,
      parentAdvisory: sincerity.parentAdvisory || null,
      parentAdvisoryMr: sincerity.parentAdvisoryMr || null,
      effectiveHonestyScore: proctoringHonesty,
      suspiciousLevel: proctoringHonesty >= 90 ? 'green' : 'yellow',
      isRushedDisqualified: false,
      isIntegrityDisqualified: false,
      disqualificationReason: null,
      masteryAfter: newMastery,
      finalMastery: newMastery,
      masteryChange: newMastery - Number(pr.masteryBefore || 0),
    });
    ops++;
  }

  for (const [mId, agg] of masteryUpdates.entries()) {
    const mData = masteryRefCache.get(mId);
    if (!mData) continue;
    const newPracticeCount = Number(mData.practiceCount || 0) + agg.addedPractice;
    let finalM = Number(mData.mastery || 0);
    if (mData.weightedPointsPossible > 0) {
      finalM = Math.max(finalM, Math.round((mData.weightedPointsEarned / mData.weightedPointsPossible) * 100));
    }
    if (agg.bestScorePct >= 100) {
      const gain = Math.max(12, Math.round((100 - finalM) * 0.5));
      finalM = Math.min(100, Math.max(finalM, agg.lastBefore + gain));
      if (newPracticeCount >= 2 && agg.lastBefore >= 75) finalM = Math.max(finalM, 90);
    } else if (agg.bestScorePct >= 80) {
      const gain = Math.max(5, Math.round((agg.bestScorePct - finalM) * 0.35));
      finalM = Math.max(finalM, Math.min(88, agg.lastBefore + gain));
    }
    if (agg.isSprint) finalM = Math.max(finalM, 90);
    if (newPracticeCount < 2 && Number(mData.practiceQuestionsAttempted || 0) < 12 && finalM < 90) {
      finalM = Math.min(finalM, 85);
    }

    const newConf = Math.max(Number(mData.confidence || 0), Number(mData.practiceQuestionsAttempted || 0));
    batch.update(adminDb.collection('studentTopicMastery').doc(mId), {
      mastery: finalM,
      confidence: newConf,
      practiceCount: newPracticeCount,
      isRushedDisqualified: false,
      isIntegrityDisqualified: false,
      cooldownUntil: admin.firestore.FieldValue.delete(),
    });
    ops++;
  }

  await batch.commit();
  console.log(`Successfully restored ${toRestore.length} parentReviews and ${masteryUpdates.size} studentTopicMastery docs (${ops} Firestore ops).`);
}

run().catch((e) => { console.error(e); process.exit(1); });
