import { NextRequest, NextResponse } from 'next/server';
import { verifyRole } from '@/lib/auth';
import { adminDb } from '@/lib/firebase/admin';
import {
  FLUENCY_COLLECTION,
  FluencyLevel,
  FluencySessionSummary,
  FluencySkillId,
  StudentFluencyStatsDoc,
  createEmptyFluencyStats,
} from '@/lib/fluencyLab/types';

export const dynamic = 'force-dynamic';

const VALID_SKILLS: FluencySkillId[] = ['fractions', 'percentages', 'terms', 'expansion'];
const clampLevel = (n: any): FluencyLevel => {
  const v = Number(n);
  if (v <= 1) return 1;
  if (v >= 4) return 4;
  return Math.round(v) as FluencyLevel;
};

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyRole(req, 'student');
    if (!auth) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    const userData = auth.userData || {};
    const studentCode = String(userData.studentCode || '').trim();
    if (!studentCode) {
      return NextResponse.json({ message: 'Student profile missing studentCode.' }, { status: 400 });
    }

    const docSnap = await adminDb.collection(FLUENCY_COLLECTION).doc(studentCode).get();
    if (!docSnap.exists) {
      return NextResponse.json(
        createEmptyFluencyStats(
          studentCode,
          String(userData.name || userData.displayName || ''),
          String(userData.className || userData.class || '')
        )
      );
    }

    return NextResponse.json(docSnap.data());
  } catch (err: any) {
    console.error('GET /api/student/fluency error:', err);
    return NextResponse.json({ message: err?.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyRole(req, 'student');
    if (!auth) {
      return NextResponse.json({ message: 'Unauthorized. Student role required.' }, { status: 403 });
    }

    const userData = auth.userData || {};
    const studentCode = String(userData.studentCode || '').trim();
    if (!studentCode) {
      return NextResponse.json({ message: 'Student profile missing studentCode.' }, { status: 400 });
    }

    const body = await req.json();
    const skill = String(body?.skill || '') as FluencySkillId;
    if (!VALID_SKILLS.includes(skill)) {
      return NextResponse.json({ message: 'Invalid skill id.' }, { status: 400 });
    }

    const totalQuestions = Math.max(1, Math.min(30, Number(body?.totalQuestions) || 0));
    const correctCount = Math.max(0, Math.min(totalQuestions, Number(body?.correctCount) || 0));
    const durationSec = Math.max(1, Math.min(3600, Math.round(Number(body?.durationSec) || 1)));
    const levelStart = clampLevel(body?.level);
    const maxStreakInSession = Math.max(0, Number(body?.maxStreak) || 0);
    const endedWithStreak = Math.max(0, Number(body?.endingStreak) || 0);
    const rawMisconceptions: Record<string, number> =
      body?.misconceptions && typeof body.misconceptions === 'object' ? body.misconceptions : {};

    const docRef = adminDb.collection(FLUENCY_COLLECTION).doc(studentCode);
    const snap = await docRef.get();
    const base: StudentFluencyStatsDoc = snap.exists
      ? (snap.data() as StudentFluencyStatsDoc)
      : createEmptyFluencyStats(
          studentCode,
          String(userData.name || userData.displayName || ''),
          String(userData.className || userData.class || '')
        );

    const prevSkill = base.skills?.[skill] || {
      level: 1 as FluencyLevel,
      attempts: 0,
      correct: 0,
      accuracy: 0,
      currentStreak: 0,
      bestStreak: 0,
      totalTimeSec: 0,
      lastPracticedAt: null,
      topMisconceptions: {},
    };

    const sessionAccuracy = Math.round((correctCount / totalQuestions) * 100);
    // Auto-level up when student hits >= 80% on at least 5 Qs at their current level
    let levelEnd: FluencyLevel = prevSkill.level;
    if (levelStart >= prevSkill.level && totalQuestions >= 5 && sessionAccuracy >= 80 && prevSkill.level < 4) {
      levelEnd = (prevSkill.level + 1) as FluencyLevel;
    }

    const updatedMisconceptions: Record<string, number> = { ...(prevSkill.topMisconceptions || {}) };
    const cleanSessionMisconceptions: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawMisconceptions)) {
      const label = String(k || '').trim().slice(0, 120);
      const count = Math.max(0, Math.min(30, Number(v) || 0));
      if (label && count > 0) {
        cleanSessionMisconceptions[label] = count;
        updatedMisconceptions[label] = (updatedMisconceptions[label] || 0) + count;
      }
    }

    // Keep top 8 misconceptions per skill so document stays tiny (Rule U)
    const trimmedMisconceptions = Object.fromEntries(
      Object.entries(updatedMisconceptions)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
    );

    const newAttempts = prevSkill.attempts + totalQuestions;
    const newCorrect = prevSkill.correct + correctCount;
    const nowIso = new Date().toISOString();

    const updatedSkill = {
      level: levelEnd,
      attempts: newAttempts,
      correct: newCorrect,
      accuracy: newAttempts > 0 ? Math.round((newCorrect / newAttempts) * 100) : 0,
      currentStreak: endedWithStreak,
      bestStreak: Math.max(prevSkill.bestStreak || 0, maxStreakInSession, endedWithStreak),
      totalTimeSec: (prevSkill.totalTimeSec || 0) + durationSec,
      lastPracticedAt: nowIso,
      topMisconceptions: trimmedMisconceptions,
    };

    const sessionSummary: FluencySessionSummary = {
      id: `${skill}-${Date.now()}`,
      skill,
      levelStart,
      levelEnd,
      totalQuestions,
      correctCount,
      accuracy: sessionAccuracy,
      durationSec,
      completedAt: nowIso,
      misconceptions: cleanSessionMisconceptions,
    };

    const updatedDoc: StudentFluencyStatsDoc = {
      studentCode,
      studentName: String(userData.name || userData.displayName || base.studentName || ''),
      className: String(userData.className || userData.class || base.className || ''),
      updatedAt: nowIso,
      totalAttempts: (base.totalAttempts || 0) + totalQuestions,
      totalCorrect: (base.totalCorrect || 0) + correctCount,
      skills: {
        ...base.skills,
        [skill]: updatedSkill,
      },
      recentSessions: [sessionSummary, ...(Array.isArray(base.recentSessions) ? base.recentSessions : [])].slice(0, 15),
    };

    await docRef.set(updatedDoc);

    return NextResponse.json({
      stats: updatedDoc,
      leveledUp: levelEnd > prevSkill.level,
      previousLevel: prevSkill.level,
      newLevel: levelEnd,
      session: sessionSummary,
    });
  } catch (err: any) {
    console.error('POST /api/student/fluency error:', err);
    return NextResponse.json({ message: err?.message || 'Internal Server Error' }, { status: 500 });
  }
}
