import { NextRequest, NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase/admin';
import { verifyRole } from '@/lib/auth';
import { fetchTopicIndexByCodes } from '@/lib/syllabusServerUtils';
import { QuestionRepository } from '@/repositories/question.repository';
import { ReportCacheManager } from '@/lib/reportCache';
import { getOrBackfillMasterySummarySnapshot } from '@/lib/studentMasterySummary';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const adminAuth = await verifyRole(req, 'admin');
    if (!adminAuth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const studentCode = String(searchParams.get('studentCode') || '').trim();
    if (!studentCode) {
      return NextResponse.json({ message: 'studentCode is required.' }, { status: 400 });
    }

    const now = new Date();
    const [masterySnap, assignedSnap] = await Promise.all([
      getOrBackfillMasterySummarySnapshot(studentCode),
      adminDb.collection('assignedPractices').where('studentCode', '==', studentCode).get(),
    ]);

    const assignedMap = new Map<string, any>();
    assignedSnap.docs.forEach((d) => {
      const data = d.data() as any;
      if (data.topicCode) assignedMap.set(String(data.topicCode), data);
    });

    const candidateCodes: string[] = [];
    const masteryByTopic = new Map<string, any>();
    masterySnap.docs.forEach((d) => {
      const data = d.data() as any;
      const tc = String(data.topicCode || '').trim();
      if (!tc) return;
      masteryByTopic.set(tc, data);
      candidateCodes.push(tc);
    });

    const topicMetaMap = await fetchTopicIndexByCodes(candidateCodes).catch(() => new Map<string, any>());

    const lockedEntries: any[] = [];
    const unlockedEntries: any[] = [];

    const lockedCandidates: Array<{ tc: string; mData: any; sMeta: any; lockType: 'daily' | 'cooldown' | 'quota'; lockLabel: string; maxPractices: number; qPerSet: number; reqConf: number; pCount: number; masteryVal: number }> = [];

    masteryByTopic.forEach((mData, tc) => {
      const sMeta = topicMetaMap.get(tc) || null;
      const masteryVal = Number(mData.mastery ?? mData.masteryScore ?? 0);
      const confidence = Number(mData.confidence || 0);
      const maxPractices = Number(sMeta?.setsRequired || mData.setsRequired || 2);
      const qPerSet = Number(sMeta?.questionsPerSet || mData.questionsPerSet || 6);
      const reqConf = Number(sMeta?.requiredConfidence || mData.requiredConfidence || maxPractices * qPerSet);
      const pCount = Number(mData.practiceSessionsCount || mData.practiceCount || 0);

      // Skip certified-mastered topics (SSOT parity with report.service.ts)
      if (masteryVal >= 90 && (confidence >= reqConf || pCount >= maxPractices)) return;

      const existingAssign = assignedMap.get(tc);
      const pendingUnlockedSets = existingAssign && existingAssign.status === 'pending'
        ? Math.max(0, (Number(existingAssign.setsCount) || 0) - (Number(existingAssign.setsCompleted) || 0))
        : 0;

      // Topics with an active teacher unlock are NO LONGER locked — move them cleanly to unlockedTopics!
      if (pendingUnlockedSets > 0) {
        unlockedEntries.push({
          topicCode: tc,
          topicName: String(sMeta?.topicName || mData.topicName || tc),
          subjectName: String(sMeta?.subjectName || mData.subjectName || ''),
          chapterName: String(sMeta?.chapterName || mData.chapterName || ''),
          mastery: Math.round(masteryVal),
          practiceCount: pCount,
          setsRequired: maxPractices,
          questionsPerSet: qPerSet,
          pendingUnlockedSets,
        });
        return;
      }

      const dailyLockedUntil = mData.dailyLockedUntil?.toDate
        ? mData.dailyLockedUntil.toDate()
        : (mData.dailyLockedUntil ? new Date(mData.dailyLockedUntil) : null);
      const cooldownUntil = mData.cooldownUntil?.toDate
        ? mData.cooldownUntil.toDate()
        : (mData.cooldownUntil ? new Date(mData.cooldownUntil) : null);

      if (dailyLockedUntil && dailyLockedUntil > now) {
        lockedCandidates.push({ tc, mData, sMeta, lockType: 'daily', lockLabel: 'Daily Lock', maxPractices, qPerSet, reqConf, pCount, masteryVal });
      } else if (cooldownUntil && cooldownUntil > now) {
        lockedCandidates.push({ tc, mData, sMeta, lockType: 'cooldown', lockLabel: 'Cooldown Lock', maxPractices, qPerSet, reqConf, pCount, masteryVal });
      } else if (pCount >= maxPractices && masteryVal < 90) {
        lockedCandidates.push({ tc, mData, sMeta, lockType: 'quota', lockLabel: `Quota Locked (${pCount}/${maxPractices})`, maxPractices, qPerSet, reqConf, pCount, masteryVal });
      }
    });

    // Compute exact Practice Vault unseen question counts for each locked topic in parallel
    await Promise.all(
      lockedCandidates.map(async (c) => {
        let totalPracticeQuestions = 0;
        let unseenPracticeQuestions = 0;
        try {
          const allQs = await QuestionRepository.getQuestionsByTopic(c.tc);
          const practicePool = allQs.filter((q: any) => {
            if (q.isQuarantined === true || q.status === 'quarantined' || q.status === 'archived') return false;
            const v = String(q.vault || q.source || '').toLowerCase();
            return v === 'practice' || v === '';
          });
          totalPracticeQuestions = practicePool.length;
          const seenIds = new Set<string>(
            (Array.isArray(c.mData.questionHistory) ? c.mData.questionHistory : [])
              .map((h: any) => String(h?.questionId || h?.id || h?.questionCode || ''))
              .filter(Boolean)
          );
          unseenPracticeQuestions = practicePool.filter((q: any) => !seenIds.has(String(q.id || '')) && !seenIds.has(String(q.questionCode || ''))).length;
        } catch {
          const fallbackTotal = Number(c.sMeta?.practiceQuota || 30);
          totalPracticeQuestions = fallbackTotal;
          unseenPracticeQuestions = Math.max(0, fallbackTotal - Number(c.mData.practiceQuestionsAttempted || 0));
        }

        const existingAssign = assignedMap.get(c.tc);
        const pendingUnlockedSets = existingAssign && existingAssign.status === 'pending'
          ? Math.max(0, (Number(existingAssign.setsCount) || 0) - (Number(existingAssign.setsCompleted) || 0))
          : 0;

        lockedEntries.push({
          topicCode: c.tc,
          topicName: String(c.sMeta?.topicName || c.mData.topicName || c.tc),
          subjectName: String(c.sMeta?.subjectName || c.mData.subjectName || ''),
          chapterName: String(c.sMeta?.chapterName || c.mData.chapterName || ''),
          mastery: Math.round(c.masteryVal),
          confidence: Number(c.mData.confidence || 0),
          requiredConfidence: c.reqConf,
          practiceCount: c.pCount,
          setsRequired: c.maxPractices,
          questionsPerSet: c.qPerSet,
          lockType: c.lockType,
          lockLabel: c.lockLabel,
          unseenPracticeQuestions,
          totalPracticeQuestions,
          maxFreshSets: Math.floor(unseenPracticeQuestions / Math.max(1, c.qPerSet)),
          pendingUnlockedSets,
        });
      })
    );

    lockedEntries.sort((a, b) => a.mastery - b.mastery);
    unlockedEntries.sort((a, b) => a.mastery - b.mastery);

    return NextResponse.json({
      studentCode,
      lockedTopics: lockedEntries,
      unlockedTopics: unlockedEntries,
    });
  } catch (error: any) {
    console.error('GET /api/admin/reports/locked-topics error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await verifyRole(req, 'admin');
    if (!adminAuth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const body = await req.json();
    const studentCode = String(body?.studentCode || '').trim();
    const topicCode = String(body?.topicCode || '').trim();
    const setsToUnlock = Math.min(5, Math.max(1, Number(body?.setsToUnlock || 1)));
    const clearCooldownOnly = Boolean(body?.clearCooldownOnly);

    if (!studentCode || !topicCode) {
      return NextResponse.json({ message: 'studentCode and topicCode are required.' }, { status: 400 });
    }

    const docId = `${studentCode}_${topicCode}`;

    // Always clear any active daily/cooldown lock on studentTopicMastery
    const masteryRef = adminDb.collection('studentTopicMastery').doc(docId);
    const masterySnap = await masteryRef.get();
    if (masterySnap.exists) {
      await masteryRef.update({
        dailyLockedUntil: FieldValue.delete(),
        cooldownUntil: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    if (clearCooldownOnly) {
      await ReportCacheManager.invalidatePattern('daily_practice_wa_').catch(() => {});
      return NextResponse.json({
        ok: true,
        studentCode,
        topicCode,
        message: 'Daily / cooldown lock cleared.',
      });
    }

    // Use the exact canonical SSOT `assignedPractices` doc read by /api/student/handlers/practice.ts
    const assignRef = adminDb.collection('assignedPractices').doc(docId);
    const assignSnap = await assignRef.get();
    const existing = assignSnap.exists ? (assignSnap.data() as any) : null;
    const prevRemaining = existing && existing.status === 'pending'
      ? Math.max(0, (Number(existing.setsCount) || 0) - (Number(existing.setsCompleted) || 0))
      : 0;
    const prevCompleted = existing && existing.status === 'pending' ? (Number(existing.setsCompleted) || 0) : 0;
    const newSetsCount = prevCompleted + prevRemaining + setsToUnlock;

    await assignRef.set(
      {
        studentCode,
        topicCode,
        status: 'pending',
        setsCount: newSetsCount,
        setsCompleted: prevCompleted,
        source: 'admin_unlock',
        assignedBy: adminAuth.userData?.name || adminAuth.userData?.email || 'Admin',
        assignedAt: existing?.assignedAt || FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await ReportCacheManager.invalidatePattern('daily_practice_wa_').catch(() => {});

    return NextResponse.json({
      ok: true,
      studentCode,
      topicCode,
      unlockedSetsRemaining: prevRemaining + setsToUnlock,
      message: `Unlocked +${setsToUnlock} practice set${setsToUnlock > 1 ? 's' : ''} for ${topicCode}.`,
    });
  } catch (error: any) {
    console.error('POST /api/admin/reports/locked-topics error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const adminAuth = await verifyRole(req, 'admin');
    if (!adminAuth) {
      return NextResponse.json({ message: 'Unauthorized. Admin role required.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const studentCode = String(searchParams.get('studentCode') || '').trim();
    const topicCode = String(searchParams.get('topicCode') || '').trim();
    if (!studentCode || !topicCode) {
      return NextResponse.json({ message: 'studentCode and topicCode are required.' }, { status: 400 });
    }

    const docId = `${studentCode}_${topicCode}`;
    await adminDb.collection('assignedPractices').doc(docId).delete();
    await ReportCacheManager.invalidatePattern('daily_practice_wa_').catch(() => {});

    return NextResponse.json({
      ok: true,
      studentCode,
      topicCode,
      message: `Re-locked ${topicCode}.`,
    });
  } catch (error: any) {
    console.error('DELETE /api/admin/reports/locked-topics error:', error);
    return NextResponse.json({ message: error?.message || 'Internal Server Error' }, { status: 500 });
  }
}
