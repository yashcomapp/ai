'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { fetchWithToken } from '@/lib/swrFetcher';
import { generateFluencySprint } from '@/lib/fluencyLab/generators';
import {
  FLUENCY_SKILLS,
  FluencyAnswerSubmission,
  FluencyFraction,
  FluencyLevel,
  FluencyQuestion,
  FluencySkillId,
  StudentFluencyStatsDoc,
} from '@/lib/fluencyLab/types';
import { ArrowLeft, CheckCircle2, Flame, RefreshCw, Sparkles, Trophy, XCircle, Zap } from 'lucide-react';

function StackedFraction({ frac }: { frac: FluencyFraction }) {
  const neg = frac.num < 0;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        verticalAlign: 'middle',
      }}
    >
      {neg && <span style={{ fontWeight: 800 }}>−</span>}
      <span
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1.05,
        }}
      >
        <span
          style={{
            padding: '0 6px 3px',
            borderBottom: '2px solid currentColor',
          }}
        >
          {Math.abs(frac.num)}
        </span>
        <span style={{ padding: '3px 6px 0' }}>{frac.den}</span>
      </span>
    </span>
  );
}

function renderOptionContent(opt: { label: string; fraction?: FluencyFraction }) {
  if (opt.fraction && opt.fraction.den !== 1) {
    return <StackedFraction frac={opt.fraction} />;
  }
  return <span>{opt.label}</span>;
}

export default function StudentFluencyLabPage() {
  const router = useRouter();
  const { firebaseUser } = useAuth();

  const [stats, setStats] = useState<StudentFluencyStatsDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [sprintSize, setSprintSize] = useState<5 | 10 | 15>(10);

  // Active sprint state
  const [phase, setPhase] = useState<'lobby' | 'drill' | 'summary'>('lobby');
  const [activeSkill, setActiveSkill] = useState<FluencySkillId | null>(null);
  const [activeLevel, setActiveLevel] = useState<FluencyLevel>(1);
  const [questions, setQuestions] = useState<FluencyQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);

  // Per-question interaction state
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [chipValues, setChipValues] = useState<Array<string | null>>([]);
  const [activeSlot, setActiveSlot] = useState(0);
  const [chipChecked, setChipChecked] = useState(false);

  // Running sprint counters
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [misconceptions, setMisconceptions] = useState<Record<string, number>>({});
  const [answerLog, setAnswerLog] = useState<FluencyAnswerSubmission[]>([]);
  const [optionsUnlocked, setOptionsUnlocked] = useState(false);
  const sprintStartRef = useRef<number>(0);
  const questionStartRef = useRef<number>(0);

  // Summary state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [summaryResult, setSummaryResult] = useState<{
    correctCount: number;
    totalQuestions: number;
    accuracy: number;
    durationSec: number;
    leveledUp: boolean;
    newLevel: FluencyLevel;
    previousLevel: FluencyLevel;
    misconceptions: Record<string, number>;
    rapidGuessCount?: number;
    heldBackForGuessing?: boolean;
  } | null>(null);

  // Gentle 2-second thinking lock per question to discourage blind tap-spamming
  useEffect(() => {
    if (phase !== 'drill') return;
    setOptionsUnlocked(false);
    questionStartRef.current = Date.now();
    const timer = setTimeout(() => setOptionsUnlocked(true), 2000);
    return () => clearTimeout(timer);
  }, [phase, qIndex]);

  useEffect(() => {
    if (!firebaseUser) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const data = await fetchWithToken('/api/student/fluency', firebaseUser);
        if (!cancelled) setStats(data);
      } catch (e) {
        console.warn('Could not load fluency stats:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser]);

  const startSprint = (skillId: FluencySkillId, levelOverride?: FluencyLevel) => {
    const unlockedLevel = (stats?.skills?.[skillId]?.level || 1) as FluencyLevel;
    const lvl = (levelOverride || unlockedLevel) as FluencyLevel;
    const generated = generateFluencySprint(skillId, lvl, sprintSize);
    setActiveSkill(skillId);
    setActiveLevel(lvl);
    setQuestions(generated);
    setQIndex(0);
    setSelectedOptId(null);
    setChipValues(generated[0]?.slots ? generated[0].slots.map(() => null) : []);
    setActiveSlot(0);
    setChipChecked(false);
    setCorrectCount(0);
    setStreak(0);
    setMisconceptions({});
    setAnswerLog([]);
    setSaveError('');
    setSummaryResult(null);
    sprintStartRef.current = Date.now();
    questionStartRef.current = Date.now();
    setPhase('drill');
  };

  const currentQ = questions[qIndex] || null;
  const activeSkillMeta = FLUENCY_SKILLS.find((s) => s.id === activeSkill) || null;

  const isMcqAnswered = currentQ?.inputType === 'mcq' && selectedOptId !== null;
  const isAnswered = currentQ?.inputType === 'mcq' ? isMcqAnswered : chipChecked;

  const handleMcqPick = (optId: string) => {
    if (!currentQ || selectedOptId !== null || !optionsUnlocked) return;
    const opt = currentQ.options?.find((o) => o.id === optId);
    if (!opt) return;
    const elapsedMs = Math.max(0, Date.now() - questionStartRef.current);
    setSelectedOptId(optId);
    setAnswerLog((prev) => [
      ...prev,
      { seed: currentQ.seed, pickedId: optId, timeMs: elapsedMs },
    ]);

    if (opt.correct) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
      if (opt.mistakeTag) {
        setMisconceptions((prev) => ({
          ...prev,
          [opt.mistakeTag!]: (prev[opt.mistakeTag!] || 0) + 1,
        }));
      }
    }
  };

  const handleChipTap = (chip: string) => {
    if (!currentQ || chipChecked || !currentQ.slots || !optionsUnlocked) return;
    const next = [...chipValues];
    next[activeSlot] = chip;
    setChipValues(next);
    const nextEmpty = next.findIndex((v, i) => i > activeSlot && v === null);
    if (nextEmpty !== -1) setActiveSlot(nextEmpty);
  };

  const handleCheckChips = () => {
    if (!currentQ || !currentQ.slots || chipChecked || !optionsUnlocked) return;
    if (chipValues.some((v) => v === null)) return;
    const elapsedMs = Math.max(0, Date.now() - questionStartRef.current);
    setChipChecked(true);
    setAnswerLog((prev) => [
      ...prev,
      {
        seed: currentQ.seed,
        chipValues: chipValues.map((v) => v || ''),
        timeMs: elapsedMs,
      },
    ]);
    const ok = currentQ.slots.every((sl, i) => chipValues[i] === sl.correct);
    if (ok) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
      const tag = `Sign/combining error in ${currentQ.tag}`;
      setMisconceptions((prev) => ({ ...prev, [tag]: (prev[tag] || 0) + 1 }));
    }
  };

  const finishSprint = async () => {
    if (!activeSkill) return;
    const totalQuestions = questions.length;
    const durationSec = Math.max(1, Math.round((Date.now() - sprintStartRef.current) / 1000));
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    setPhase('summary');
    setSummaryResult({
      correctCount,
      totalQuestions,
      accuracy,
      durationSec,
      leveledUp: false,
      newLevel: activeLevel,
      previousLevel: activeLevel,
      misconceptions,
    });

    if (!firebaseUser) return;
    try {
      setSaving(true);
      setSaveError('');
      // Send only seeds + selected answers + timings; server re-grades deterministically
      const resp = await fetchWithToken('/api/student/fluency', firebaseUser, {
        method: 'POST',
        body: JSON.stringify({
          skill: activeSkill,
          level: activeLevel,
          answers: answerLog,
        }),
      });
      if (resp?.stats) setStats(resp.stats);
      setSummaryResult({
        correctCount: resp?.session?.correctCount ?? correctCount,
        totalQuestions: resp?.session?.totalQuestions ?? totalQuestions,
        accuracy: resp?.session?.accuracy ?? accuracy,
        durationSec: resp?.session?.durationSec ?? durationSec,
        leveledUp: Boolean(resp?.leveledUp),
        newLevel: (resp?.newLevel || activeLevel) as FluencyLevel,
        previousLevel: (resp?.previousLevel || activeLevel) as FluencyLevel,
        misconceptions: resp?.session?.misconceptions || misconceptions,
        rapidGuessCount: resp?.rapidGuessCount || 0,
        heldBackForGuessing: Boolean(resp?.heldBackForGuessing),
      });
    } catch (e: any) {
      setSaveError(e?.message || 'Could not save sprint summary.');
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= questions.length) {
      finishSprint();
      return;
    }
    const nextIdx = qIndex + 1;
    const nextQ = questions[nextIdx];
    setQIndex(nextIdx);
    setSelectedOptId(null);
    setChipValues(nextQ?.slots ? nextQ.slots.map(() => null) : []);
    setActiveSlot(0);
    setChipChecked(false);
  };

  // ==========================================================
  // LOBBY VIEW
  // ==========================================================
  if (phase === 'lobby') {
    return (
      <div style={{ maxWidth: '860px', margin: '0 auto', padding: '16px 14px 100px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '18px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={() => router.push('/student')}
              className="btn btn-secondary btn-sm"
              style={{ borderRadius: '10px', padding: '8px 10px', display: 'flex', alignItems: 'center' }}
              aria-label="Back to Home"
            >
              <ArrowLeft size={16} />
            </button>
            <div>
              <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Zap size={20} color="var(--accent)" />
                Maths Drill Lab
              </h1>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Zero-typing practice sprints · Separate from Syllabus & Exam Avg
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderRadius: '12px',
              padding: '4px',
            }}
          >
            {([5, 10, 15] as const).map((sz) => (
              <button
                key={sz}
                onClick={() => setSprintSize(sz)}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  background: sprintSize === sz ? 'var(--accent)' : 'transparent',
                  color: sprintSize === sz ? '#fff' : 'var(--text-muted)',
                }}
              >
                {sz} Qs
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '14px',
          }}
        >
          {FLUENCY_SKILLS.map((skill) => {
            const rec = stats?.skills?.[skill.id];
            const level = (rec?.level || 1) as FluencyLevel;
            const attempts = rec?.attempts || 0;
            const accuracy = rec?.accuracy || 0;
            const bestStreak = rec?.bestStreak || 0;

            return (
              <div
                key={skill.id}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: '18px',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '12px',
                        background: 'rgba(99, 102, 241, 0.14)',
                        color: 'var(--accent)',
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 900,
                        fontSize: '17px',
                        flexShrink: 0,
                      }}
                    >
                      {skill.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: '15px', fontWeight: 800 }}>{skill.title}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{skill.subtitle}</div>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '4px 9px',
                      borderRadius: '999px',
                      background: 'var(--surface-2)',
                      color: 'var(--text)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Level {level}/4
                  </span>
                </div>

                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  Next: {skill.levelDescriptions[level]}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '8px',
                    fontSize: '11.5px',
                    textAlign: 'center',
                    background: 'var(--bg)',
                    borderRadius: '12px',
                    padding: '8px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '14px' }}>{attempts}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Solved</div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '14px', color: attempts > 0 ? (accuracy >= 80 ? 'var(--success)' : accuracy >= 50 ? 'var(--warning)' : 'var(--danger)') : 'var(--text)' }}>
                      {attempts > 0 ? `${accuracy}%` : '—'}
                    </div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Accuracy</div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '14px' }}>{bestStreak}</div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Best Streak</div>
                  </div>
                </div>

                {/* Level chips to replay lower unlocked levels */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  {([1, 2, 3, 4] as FluencyLevel[]).map((l) => {
                    const unlocked = l <= level;
                    return (
                      <button
                        key={l}
                        disabled={!unlocked || loading}
                        onClick={() => startSprint(skill.id, l)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '8px',
                          border: `1px solid ${l === level ? 'var(--accent)' : 'var(--border)'}`,
                          background: unlocked ? 'var(--surface-2)' : 'transparent',
                          color: unlocked ? 'var(--text)' : 'var(--text-muted)',
                          fontSize: '11px',
                          fontWeight: 700,
                          opacity: unlocked ? 1 : 0.45,
                          cursor: unlocked ? 'pointer' : 'not-allowed',
                        }}
                      >
                        L{l}
                      </button>
                    );
                  })}
                  <button
                    disabled={loading}
                    onClick={() => startSprint(skill.id, level)}
                    className="btn btn-primary btn-sm"
                    style={{ marginLeft: 'auto', borderRadius: '10px', fontWeight: 800, padding: '7px 14px' }}
                  >
                    Start {sprintSize} Qs →
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div
          style={{
            marginTop: '16px',
            padding: '12px 14px',
            borderRadius: '12px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          Score <strong>80% or higher</strong> on a 5+ question sprint to automatically unlock the next level (up to Level 4).
          Your regular Exam Average, LQ Score, and Topic Mastery are never affected by drills here.
        </div>
      </div>
    );
  }

  // ==========================================================
  // SUMMARY VIEW
  // ==========================================================
  if (phase === 'summary' && summaryResult) {
    const miscEntries = Object.entries(summaryResult.misconceptions).sort((a, b) => b[1] - a[1]);
    return (
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px 14px 100px' }}>
        <div
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: '20px',
            padding: '24px 20px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '16px',
                background: summaryResult.accuracy >= 80 ? 'var(--success-bg, rgba(16,185,129,0.15))' : 'var(--surface-2)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {summaryResult.leveledUp ? <Sparkles size={28} color="var(--success)" /> : <Trophy size={28} color="var(--accent)" />}
            </div>
          </div>

          <div>
            <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800 }}>
              {summaryResult.leveledUp
                ? `Level Up! Unlocked Level ${summaryResult.newLevel}`
                : `${activeSkillMeta?.title || 'Sprint'} Complete!`}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              {saving ? 'Saving progress...' : saveError ? saveError : 'Progress saved to your Fluency Lab record.'}
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '10px',
              background: 'var(--bg)',
              borderRadius: '14px',
              padding: '14px',
            }}
          >
            <div>
              <div style={{ fontSize: '22px', fontWeight: 800 }}>
                {summaryResult.correctCount}/{summaryResult.totalQuestions}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Score</div>
            </div>
            <div>
              <div
                style={{
                  fontSize: '22px',
                  fontWeight: 800,
                  color: summaryResult.accuracy >= 80 ? 'var(--success)' : summaryResult.accuracy >= 50 ? 'var(--warning)' : 'var(--danger)',
                }}
              >
                {summaryResult.accuracy}%
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Accuracy</div>
            </div>
            <div>
              <div style={{ fontSize: '22px', fontWeight: 800 }}>{summaryResult.durationSec}s</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Time</div>
            </div>
          </div>

          {summaryResult.heldBackForGuessing && (
            <div
              style={{
                textAlign: 'left',
                fontSize: '12px',
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'rgba(245, 158, 11, 0.14)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: 'var(--warning)',
              }}
            >
              <strong>Take your time!</strong> Several answers were tapped in under 3 seconds. Slow down on the next sprint to unlock the next level.
            </div>
          )}

          {miscEntries.length > 0 && (
            <div
              style={{
                textAlign: 'left',
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: '14px',
                padding: '12px 14px',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 800, marginBottom: '6px' }}>Watch out for these traps:</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {miscEntries.map(([tag, cnt]) => (
                  <div key={tag} style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>• {tag}</span>
                    <span style={{ fontWeight: 800, color: 'var(--danger)', flexShrink: 0 }}>{cnt}×</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
            <button
              onClick={() => setPhase('lobby')}
              className="btn btn-secondary"
              style={{ borderRadius: '12px', padding: '10px 18px', fontWeight: 700 }}
            >
              Back to Lab
            </button>
            {activeSkill && (
              <button
                onClick={() => startSprint(activeSkill, summaryResult.newLevel)}
                className="btn btn-primary"
                style={{ borderRadius: '12px', padding: '10px 18px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={15} />
                {summaryResult.leveledUp ? `Try Level ${summaryResult.newLevel}` : 'Practice Again'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================
  // ACTIVE DRILL VIEW (Mobile-First, Zero Keyboard!)
  // ==========================================================
  if (!currentQ) return null;

  const pct = Math.round(((qIndex + (isAnswered ? 1 : 0)) / Math.max(1, questions.length)) * 100);
  const pickedOption = currentQ.options?.find((o) => o.id === selectedOptId) || null;
  const chipIsCorrect =
    currentQ.inputType === 'chips' &&
    chipChecked &&
    Boolean(currentQ.slots?.every((sl, i) => chipValues[i] === sl.correct));
  const wasCorrect = currentQ.inputType === 'mcq' ? Boolean(pickedOption?.correct) : chipIsCorrect;
  const mistakeTag =
    currentQ.inputType === 'mcq'
      ? pickedOption?.mistakeTag
      : chipChecked && !chipIsCorrect
      ? `Check your signs — correct answer is ${currentQ.correctLabel}.`
      : undefined;

  return (
    <div style={{ maxWidth: '680px', margin: '0 auto', padding: '12px 12px 100px' }}>
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '20px',
          overflow: 'hidden',
        }}
      >
        {/* Top bar */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <button
              onClick={() => setPhase('lobby')}
              className="btn btn-secondary btn-sm"
              style={{ padding: '6px 8px', borderRadius: '8px' }}
              aria-label="Exit sprint"
            >
              <ArrowLeft size={15} />
            </button>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13.5px', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeSkillMeta?.title} · Level {activeLevel}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {currentQ.tag} · Separate from Exam Avg
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 700 }}>
            <span style={{ padding: '4px 10px', borderRadius: '999px', background: 'var(--surface-2)' }}>
              Q {qIndex + 1} / {questions.length}
            </span>
            <span style={{ padding: '4px 10px', borderRadius: '999px', background: 'var(--surface-2)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Flame size={13} color={streak > 0 ? '#f97316' : 'var(--text-muted)'} />
              {streak}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div style={{ width: '100%', height: '5px', background: 'var(--surface-2)' }}>
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: 'var(--accent)',
              transition: 'width 0.25s ease',
            }}
          />
        </div>

        {/* Body */}
        <div style={{ padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{currentQ.prompt}</div>

          {/* Problem display */}
          <div
            style={{
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              borderRadius: '16px',
              padding: '22px 14px',
              textAlign: 'center',
              fontSize: 'clamp(22px, 6vw, 30px)',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            {currentQ.displayFractions ? (
              <>
                <StackedFraction frac={currentQ.displayFractions.left} />
                <span style={{ fontWeight: 800 }}>{currentQ.displayFractions.op}</span>
                <StackedFraction frac={currentQ.displayFractions.right} />
                <span>=</span>
                <span>?</span>
              </>
            ) : (
              <span>{currentQ.displayText}</span>
            )}
          </div>

          {/* MCQ Mode */}
          {currentQ.inputType === 'mcq' && currentQ.options && (
            <>
              {!optionsUnlocked && !isAnswered && (
                <div style={{ fontSize: '11.5px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Read carefully — options unlock in a moment...
                </div>
              )}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '10px',
                  opacity: optionsUnlocked || isAnswered ? 1 : 0.6,
                  transition: 'opacity 0.2s ease',
                }}
              >
                {currentQ.options.map((opt, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  let borderColor = 'var(--border)';
                  let bg = 'var(--bg)';
                  let opacity = 1;
                  if (isAnswered) {
                    if (opt.correct) {
                      borderColor = 'var(--success)';
                      bg = 'rgba(16, 185, 129, 0.1)';
                    } else if (opt.id === selectedOptId) {
                      borderColor = 'var(--danger)';
                      bg = 'rgba(239, 68, 68, 0.1)';
                    } else {
                      opacity = 0.55;
                    }
                  }
                  return (
                    <button
                      key={opt.id}
                      disabled={isAnswered || !optionsUnlocked}
                      onClick={() => handleMcqPick(opt.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '16px 14px',
                        borderRadius: '14px',
                        border: `2px solid ${borderColor}`,
                        background: bg,
                        color: 'var(--text)',
                        opacity,
                        cursor: isAnswered || !optionsUnlocked ? 'default' : 'pointer',
                        textAlign: 'left',
                        minHeight: '58px',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '8px',
                            background: 'var(--surface-2)',
                            display: 'grid',
                            placeItems: 'center',
                            fontSize: '12px',
                            fontWeight: 800,
                            flexShrink: 0,
                          }}
                        >
                          {letter}
                        </span>
                        <span style={{ fontSize: '19px', fontWeight: 800 }}>{renderOptionContent(opt)}</span>
                      </span>
                      {isAnswered && opt.correct && <CheckCircle2 size={18} color="var(--success)" />}
                      {isAnswered && !opt.correct && opt.id === selectedOptId && <XCircle size={18} color="var(--danger)" />}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Tap-to-Fill Chips Mode */}
          {currentQ.inputType === 'chips' && currentQ.slots && currentQ.chips && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-muted)' }}>=</span>
                {currentQ.slots.map((sl, i) => {
                  const val = chipValues[i];
                  const isActive = !chipChecked && activeSlot === i;
                  const slotBorder = chipChecked
                    ? val === sl.correct
                      ? 'var(--success)'
                      : 'var(--danger)'
                    : isActive
                    ? 'var(--accent)'
                    : 'var(--border)';
                  return (
                    <button
                      key={sl.key}
                      disabled={chipChecked}
                      onClick={() => setActiveSlot(i)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 12px',
                        borderRadius: '14px',
                        border: `2px solid ${slotBorder}`,
                        background: 'var(--bg)',
                        color: 'var(--text)',
                        cursor: chipChecked ? 'default' : 'pointer',
                      }}
                    >
                      <span
                        style={{
                          minWidth: '46px',
                          height: '38px',
                          borderRadius: '10px',
                          background: 'var(--surface-2)',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '18px',
                          fontWeight: 800,
                        }}
                      >
                        {val === null ? '?' : val}
                      </span>
                      {sl.suffix && <span style={{ fontSize: '20px', fontWeight: 800 }}>{sl.suffix}</span>}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px' }}>
                {currentQ.chips.map((ch) => (
                  <button
                    key={ch}
                    disabled={chipChecked}
                    onClick={() => handleChipTap(ch)}
                    style={{
                      minWidth: '58px',
                      minHeight: '46px',
                      padding: '8px 14px',
                      borderRadius: '12px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-2)',
                      color: 'var(--text)',
                      fontSize: '17px',
                      fontWeight: 800,
                      cursor: chipChecked ? 'default' : 'pointer',
                      opacity: chipChecked ? 0.5 : 1,
                    }}
                  >
                    {ch}
                  </button>
                ))}
              </div>

              {!chipChecked && (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    className="btn btn-primary"
                    disabled={chipValues.some((v) => v === null)}
                    onClick={handleCheckChips}
                    style={{ borderRadius: '12px', padding: '10px 26px', fontWeight: 800 }}
                  >
                    Check Answer
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Worked Steps Feedback */}
          {isAnswered && (
            <div
              style={{
                borderRadius: '14px',
                border: `2px solid ${wasCorrect ? 'var(--success)' : 'var(--danger)'}`,
                background: 'var(--bg)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: 800, color: wasCorrect ? 'var(--success)' : 'var(--danger)' }}>
                {wasCorrect ? '✓ Spot on!' : '✗ Not quite — let’s fix it'}
              </div>
              {!wasCorrect && mistakeTag && (
                <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text)' }}>
                  Trap spotted: {mistakeTag}
                </div>
              )}
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '8px' }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
                  Worked Steps
                </div>
                <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                  {currentQ.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
                <button
                  onClick={handleNext}
                  className="btn btn-primary"
                  style={{ borderRadius: '10px', padding: '9px 18px', fontWeight: 800 }}
                >
                  {qIndex + 1 >= questions.length ? 'Finish & Save Sprint →' : 'Next Question →'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
