import { NextRequest, NextResponse } from 'next/server';
import { verifyRole } from '@/lib/auth';
import { adminDb } from '@/lib/firebase/admin';
import { generateFluencyQuestion } from '@/lib/fluencyLab/generators';
import {
  FLUENCY_COLLECTION,
  FluencyAnswerSubmission,
  FluencyLevel,
  FluencySessionSummary,
  FluencySkillId,
  StudentFluencyStatsDoc,
  createEmptyFluencyStats,
  getRequiredAccuracyForLevel,
} from '@/lib/fluencyLab/types';

export const dynamic = 'force-dynamic';

const VALID_SKILLS: FluencySkillId[] = ['fractions', 'percentages', 'terms', 'expansion'];
const MIN_SPRINT_QUESTIONS = 10;
const RAPID_GUESS_THRESHOLD_MS = 3000;
const MIN_AVG_MS_PER_QUESTION = 1500;

const clampLevel = (n: any): FluencyLevel => {
  const v = Number(n);
  if (v <= 1) return 1;
  if (v >= 4) return 4;
  return Math.round(v) as FluencyLevel;
};

function parseSeedNumber(seed: string, skill: FluencySkillId, level: FluencyLevel): number | null {
  const expectedPrefix = `${skill}-L${level}-`;
  if (!seed.startsWith(expectedPrefix)) return null;
  const rawNum = seed.slice(expectedPrefix.length);
  if (!/^\d{1,12}$/.test(rawNum)) return null;
  const parsed = Number(rawNum);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return null;
  return parsed;
}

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

    const levelStart = clampLevel(body?.level);
    const rawAnswers: FluencyAnswerSubmission[] = Array.isArray(body?.answers) ? body.answers : [];
    if (rawAnswers.length < MIN_SPRINT_QUESTIONS || rawAnswers.length > 30) {
      return NextResponse.json(
        { message: `Each drill sprint requires a minimum of ${MIN_SPRINT_QUESTIONS} questions (max 30).` },
        { status: 400 }
      );
    }

    // ============================================================
    // SERVER-SIDE DETERMINISTIC SEED RE-GRADING (Anti-Gaming Guard)
    // Replays each question purely in-memory from its seed — 0 DB reads
    // ============================================================
    const seenSeeds = new Set<string>();
    let correctCount = 0;
    let totalTimeMs = 0;
    let rapidGuessCount = 0;
    let curStreak = 0;
    let maxStreakInSession = 0;
    const cleanSessionMisconceptions: Record<string, number> = {};

    for (const ans of rawAnswers) {
      const seed = String(ans?.seed || '').trim();
      const seedNum = parseSeedNumber(seed, skill, levelStart);
      if (seedNum === null) {
        return NextResponse.json(
          { message: 'Invalid question seed detected. Sprint could not be verified.' },
          { status: 400 }
        );
      }
      if (seenSeeds.has(seed)) {
        return NextResponse.json(
          { message: 'Duplicate question seed detected in sprint.' },
          { status: 400 }
        );
      }
      seenSeeds.add(seed);

      const timeMs = Math.max(0, Math.min(600_000, Math.round(Number(ans?.timeMs) || 0)));
      totalTimeMs += timeMs;
      if (timeMs < RAPID_GUESS_THRESHOLD_MS) {
        rapidGuessCount += 1;
      }

      const replayed = generateFluencyQuestion(skill, levelStart, seedNum);
      let isCorrect = false;

      if (replayed.inputType === 'mcq' && Array.isArray(replayed.options)) {
        const picked = replayed.options.find((o) => o.id === String(ans?.pickedId || ''));
        isCorrect = Boolean(picked?.correct);
        if (!isCorrect && picked?.mistakeTag) {
          const tag = picked.mistakeTag.slice(0, 120);
          cleanSessionMisconceptions[tag] = (cleanSessionMisconceptions[tag] || 0) + 1;
        }
      } else if (replayed.inputType === 'chips' && Array.isArray(replayed.slots)) {
        const vals = Array.isArray(ans?.chipValues) ? ans.chipValues : [];
        isCorrect =
          vals.length === replayed.slots.length &&
          replayed.slots.every((sl, idx) => String(vals[idx] || '') === sl.correct);
        if (!isCorrect) {
          const tag = `Sign/combining error in ${replayed.tag}`.slice(0, 120);
          cleanSessionMisconceptions[tag] = (cleanSessionMisconceptions[tag] || 0) + 1;
        }
      }

      if (isCorrect) {
        correctCount += 1;
        curStreak += 1;
        if (curStreak > maxStreakInSession) maxStreakInSession = curStreak;
      } else {
        curStreak = 0;
      }
    }

    const totalQuestions = rawAnswers.length;
    const minRequiredMs = totalQuestions >= 5 ? totalQuestions * MIN_AVG_MS_PER_QUESTION : 0;
    if (totalTimeMs < minRequiredMs) {
      return NextResponse.json(
        { message: 'Sprint completed unrealistically fast. Please take a moment to solve each problem.' },
        { status: 422 }
      );
    }

    const durationSec = Math.max(1, Math.round(totalTimeMs / 1000));
    const sessionAccuracy = Math.round((correctCount / totalQuestions) * 100);
    const hasHeavyGuessing = totalQuestions >= 5 && rapidGuessCount > Math.floor(totalQuestions * 0.4);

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
      rapidGuessCount: 0,
    };

    // Level up requires 100% on L1-L2 and 90% on L3-L4 (on >= 10 Qs at current level), without heavy rapid-guessing
    const requiredAccuracy = getRequiredAccuracyForLevel(prevSkill.level);
    let levelEnd: FluencyLevel = prevSkill.level;
    if (
      levelStart >= prevSkill.level &&
      totalQuestions >= MIN_SPRINT_QUESTIONS &&
      sessionAccuracy >= requiredAccuracy &&
      !hasHeavyGuessing &&
      prevSkill.level < 4
    ) {
      levelEnd = (prevSkill.level + 1) as FluencyLevel;
    }

    const updatedMisconceptions: Record<string, number> = { ...(prevSkill.topMisconceptions || {}) };
    for (const [k, v] of Object.entries(cleanSessionMisconceptions)) {
      updatedMisconceptions[k] = (updatedMisconceptions[k] || 0) + v;
    }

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
      currentStreak: curStreak,
      bestStreak: Math.max(prevSkill.bestStreak || 0, maxStreakInSession, curStreak),
      totalTimeSec: (prevSkill.totalTimeSec || 0) + durationSec,
      lastPracticedAt: nowIso,
      topMisconceptions: trimmedMisconceptions,
      rapidGuessCount: (prevSkill.rapidGuessCount || 0) + rapidGuessCount,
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
      rapidGuessCount,
      serverVerified: true,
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
      rapidGuessCount,
      requiredAccuracy,
      level4Mastered: prevSkill.level === 4 && sessionAccuracy >= requiredAccuracy && !hasHeavyGuessing,
      heldBackForGuessing: hasHeavyGuessing && sessionAccuracy >= requiredAccuracy && prevSkill.level < 4,
    });
  } catch (err: any) {
    console.error('POST /api/student/fluency error:', err);
    return NextResponse.json({ message: err?.message || 'Internal Server Error' }, { status: 500 });
  }
}
