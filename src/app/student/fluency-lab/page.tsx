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
  getRequiredAccuracyForLevel,
} from '@/lib/fluencyLab/types';
import { ArrowLeft, CheckCircle2, Flame, RefreshCw, Sparkles, Trophy, XCircle } from 'lucide-react';

const FIXED_SPRINT_SIZE = 10;

const SKILL_TONES: Record<FluencySkillId, { card: string; accent: string; soft: string; border: string; text: string }> = {
  fractions: {
    card: 'var(--yc-hero-bg)',
    accent: '#7da5c4',
    soft: 'rgba(125, 165, 196, 0.14)',
    border: 'rgba(125, 165, 196, 0.24)',
    text: '#d2dce8',
  },
  percentages: {
    card: 'var(--yc-sage-bg)',
    accent: '#5fa07b',
    soft: 'rgba(95, 160, 123, 0.14)',
    border: 'rgba(95, 160, 123, 0.24)',
    text: '#c9d6cd',
  },
  terms: {
    card: 'var(--yc-plum-bg)',
    accent: '#9a86ba',
    soft: 'rgba(154, 134, 186, 0.14)',
    border: 'rgba(154, 134, 186, 0.24)',
    text: '#d2cde0',
  },
  expansion: {
    card: 'var(--yc-terra-bg)',
    accent: '#c47e6e',
    soft: 'rgba(196, 126, 110, 0.14)',
    border: 'rgba(196, 126, 110, 0.24)',
    text: '#d6c6c1',
  },
};

function StackedFraction({ frac }: { frac: FluencyFraction }) {
  const neg = frac.num < 0;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', verticalAlign: 'middle' }}>
      {neg && <span style={{ fontWeight: 700 }}>−</span>}
      <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.05 }}>
        <span style={{ padding: '0 6px 3px', borderBottom: '2px solid currentColor' }}>{Math.abs(frac.num)}</span>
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

  // Running sprint counters + anti-gaming timing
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
    const generated = generateFluencySprint(skillId, lvl, FIXED_SPRINT_SIZE);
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
  const activeTone = activeSkill ? SKILL_TONES[activeSkill] : SKILL_TONES.fractions;

  const isMcqAnswered = currentQ?.inputType === 'mcq' && selectedOptId !== null;
  const isAnswered = currentQ?.inputType === 'mcq' ? isMcqAnswered : chipChecked;

  const handleMcqPick = (optId: string) => {
    if (!currentQ || selectedOptId !== null || !optionsUnlocked) return;
    const opt = currentQ.options?.find((o) => o.id === optId);
    if (!opt) return;
    const elapsedMs = Math.max(0, Date.now() - questionStartRef.current);
    setSelectedOptId(optId);
    setAnswerLog((prev) => [...prev, { seed: currentQ.seed, pickedId: optId, timeMs: elapsedMs }]);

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
      { seed: currentQ.seed, chipValues: chipValues.map((v) => v || ''), timeMs: elapsedMs },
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

  // Overall stats for bento ring & summary stack
  const totalSolved = stats?.totalAttempts || 0;
  const totalCorrect = stats?.totalCorrect || 0;
  const overallAccuracy = totalSolved > 0 ? Math.round((totalCorrect / totalSolved) * 100) : 0;
  const totalLevelsUnlocked = FLUENCY_SKILLS.reduce(
    (sum, s) => sum + ((stats?.skills?.[s.id]?.level || 1) as number),
    0
  );
  const maxLevels = FLUENCY_SKILLS.length * 4;
  const bestOverallStreak = FLUENCY_SKILLS.reduce(
    (best, s) => Math.max(best, stats?.skills?.[s.id]?.bestStreak || 0),
    0
  );

  // ==========================================================
  // LOBBY VIEW — Modern Obsidian Bento Layout
  // ==========================================================
  if (phase === 'lobby') {
    return (
      <div style={{ maxWidth: '820px', margin: '0 auto', padding: '12px 14px 104px' }}>
        {/* Matte Obsidian Page Banner */}
        <div className="yc-page-banner yc-page-banner--navy">
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: '#8fb0ca', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
              Foundation Fluency
            </div>
            <h1>Drill Lab</h1>
          </div>
          <button
            onClick={() => router.push('/student')}
            className="btn btn-secondary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 14px', fontSize: '12px', fontWeight: 600 }}
          >
            <ArrowLeft size={14} />
            Home
          </button>
        </div>

        {/* Hero Bento Summary Row (Ring + Dual Stat Stack) */}
        <div className="yc-bento-grid" style={{ marginBottom: '10px' }}>
          <div
            className="yc-bento-ring-card"
            style={{ background: 'var(--yc-sage-bg)', borderColor: 'rgba(95, 160, 123, 0.2)', cursor: 'default' }}
          >
            <div
              className="yc-bento-ring"
              style={{ ['--p' as any]: overallAccuracy }}
            >
              <div className="yc-bento-ring-inner">
                {totalSolved > 0 ? `${overallAccuracy}%` : '—'}
              </div>
            </div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#b6c7bc' }}>
              Drill accuracy
            </div>
            <div style={{ fontSize: '11px', color: '#8fa698' }}>
              Fixed {FIXED_SPRINT_SIZE} Qs per sprint
            </div>
          </div>

          <div className="yc-bento-stack">
            <div className="yc-bento-stat yc-bento-stat--plum" style={{ cursor: 'default' }}>
              <div className="yc-bento-stat-value" style={{ color: '#d2cde0' }}>
                {totalLevelsUnlocked}/{maxLevels}
              </div>
              <div className="yc-bento-stat-label" style={{ color: '#9f96b3' }}>
                Levels unlocked
              </div>
            </div>
            <div
              className="yc-bento-stat"
              style={{ background: 'rgba(74, 142, 194, 0.11)', borderColor: 'rgba(74, 142, 194, 0.22)', cursor: 'default' }}
            >
              <div className="yc-bento-stat-value" style={{ color: '#cfe0ee' }}>
                {totalSolved}
              </div>
              <div className="yc-bento-stat-label" style={{ color: '#8fb0ca' }}>
                Solved · Best streak {bestOverallStreak}
              </div>
            </div>
          </div>
        </div>

        {/* 2×2 Skill Bento Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '10px',
          }}
        >
          {FLUENCY_SKILLS.map((skill) => {
            const tone = SKILL_TONES[skill.id];
            const rec = stats?.skills?.[skill.id];
            const level = (rec?.level || 1) as FluencyLevel;
            const attempts = rec?.attempts || 0;
            const accuracy = rec?.accuracy || 0;
            const bestStreak = rec?.bestStreak || 0;

            return (
              <div
                key={skill.id}
                style={{
                  background: tone.card,
                  border: `1px solid ${tone.border}`,
                  borderRadius: '24px',
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '14px',
                        background: tone.soft,
                        border: `1px solid ${tone.border}`,
                        color: tone.text,
                        display: 'grid',
                        placeItems: 'center',
                        fontWeight: 700,
                        fontSize: '18px',
                        flexShrink: 0,
                      }}
                    >
                      {skill.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '16px', fontWeight: 600, color: tone.text, letterSpacing: '-0.02em' }}>
                        {skill.title}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {skill.subtitle}
                      </div>
                    </div>
                  </div>
                  <span
                    className="yc-bento-chip"
                    style={{ background: tone.soft, borderColor: tone.border, color: tone.text, whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    L{level}/4
                  </span>
                </div>

                {/* Inner matte stat strip */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '6px',
                    background: 'rgba(0, 0, 0, 0.18)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: '16px',
                    padding: '10px 8px',
                    textAlign: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-white)' }}>{attempts}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Solved</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 600, color: attempts > 0 ? tone.text : 'var(--text-muted)' }}>
                      {attempts > 0 ? `${accuracy}%` : '—'}
                    </div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Accuracy</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-white)' }}>{bestStreak}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>Streak</div>
                  </div>
                </div>

                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {skill.levelDescriptions[level]} ·{' '}
                  <strong style={{ color: tone.text }}>
                    {getRequiredAccuracyForLevel(level)}% needed
                  </strong>
                </div>

                {/* Level selector + Start 10 Qs CTA */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '5px' }}>
                    {([1, 2, 3, 4] as FluencyLevel[]).map((l) => {
                      const unlocked = l <= level;
                      return (
                        <button
                          key={l}
                          disabled={!unlocked || loading}
                          onClick={() => startSprint(skill.id, l)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '999px',
                            border: `1px solid ${l === level ? tone.accent : 'rgba(255,255,255,0.08)'}`,
                            background: unlocked ? 'rgba(255,255,255,0.06)' : 'transparent',
                            color: unlocked ? tone.text : 'var(--text-faint)',
                            fontSize: '11px',
                            fontWeight: 600,
                            opacity: unlocked ? 1 : 0.4,
                            cursor: unlocked ? 'pointer' : 'not-allowed',
                          }}
                        >
                          L{l}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    disabled={loading}
                    onClick={() => startSprint(skill.id, level)}
                    className="yc-bento-cta"
                    style={{
                      padding: '8px 14px',
                      fontSize: '12.5px',
                      background: 'rgba(255,255,255,0.1)',
                      border: '1px solid rgba(255,255,255,0.12)',
                      color: tone.text,
                      cursor: 'pointer',
                    }}
                  >
                    Start {FIXED_SPRINT_SIZE} Qs ↗
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Calm Footer Info Bento Row */}
        <div
          style={{
            marginTop: '10px',
            borderRadius: '20px',
            padding: '12px 16px',
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          Every sprint has <strong style={{ color: 'var(--text)' }}>{FIXED_SPRINT_SIZE} fixed questions</strong>.
          Unlock rule: <strong style={{ color: 'var(--text)' }}>100%</strong> on Levels 1–2 and <strong style={{ color: 'var(--text)' }}>90%</strong> on Levels 3–4.
          Completely separate from Exam Average, LQ Score &amp; Topic Mastery.
        </div>
      </div>
    );
  }

  // ==========================================================
  // SUMMARY VIEW — Modern Obsidian Bento Card
  // ==========================================================
  if (phase === 'summary' && summaryResult) {
    const miscEntries = Object.entries(summaryResult.misconceptions).sort((a, b) => b[1] - a[1]);
    return (
      <div style={{ maxWidth: '620px', margin: '0 auto', padding: '16px 14px 104px' }}>
        <div
          style={{
            background: activeTone.card,
            border: `1px solid ${activeTone.border}`,
            borderRadius: '26px',
            padding: '26px 20px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '20px',
                background: 'rgba(255,255,255,0.07)',
                border: `1px solid ${activeTone.border}`,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {summaryResult.leveledUp ? <Sparkles size={28} color="var(--success)" /> : <Trophy size={28} color={activeTone.accent} />}
            </div>
          </div>

          <div>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 600, color: 'var(--text-white)', letterSpacing: '-0.03em' }}>
              {summaryResult.leveledUp
                ? `Level Up! Level ${summaryResult.newLevel}`
                : `${activeSkillMeta?.title || 'Sprint'} Complete`}
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
              {saving ? 'Verifying & saving sprint...' : saveError ? saveError : 'Verified & saved to your Fluency Lab record.'}
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '8px',
            }}
          >
            <div className="yc-bento-stat" style={{ background: 'rgba(0,0,0,0.2)', cursor: 'default', padding: '14px 10px' }}>
              <div className="yc-bento-stat-value" style={{ fontSize: '1.5rem' }}>
                {summaryResult.correctCount}/{summaryResult.totalQuestions}
              </div>
              <div className="yc-bento-stat-label">Score</div>
            </div>
            <div className="yc-bento-stat" style={{ background: 'rgba(0,0,0,0.2)', cursor: 'default', padding: '14px 10px' }}>
              <div
                className="yc-bento-stat-value"
                style={{
                  fontSize: '1.5rem',
                  color:
                    summaryResult.accuracy >= getRequiredAccuracyForLevel(activeLevel)
                      ? 'var(--success)'
                      : summaryResult.accuracy >= 60
                      ? 'var(--warning)'
                      : 'var(--danger)',
                }}
              >
                {summaryResult.accuracy}%
              </div>
              <div className="yc-bento-stat-label">
                Accuracy (Goal {getRequiredAccuracyForLevel(activeLevel)}%)
              </div>
            </div>
            <div className="yc-bento-stat" style={{ background: 'rgba(0,0,0,0.2)', cursor: 'default', padding: '14px 10px' }}>
              <div className="yc-bento-stat-value" style={{ fontSize: '1.5rem' }}>
                {summaryResult.durationSec}s
              </div>
              <div className="yc-bento-stat-label">Time</div>
            </div>
          </div>

          {summaryResult.heldBackForGuessing && (
            <div
              style={{
                textAlign: 'left',
                fontSize: '12px',
                padding: '12px 14px',
                borderRadius: '16px',
                background: 'var(--warning-bg)',
                border: '1px solid rgba(194, 155, 87, 0.28)',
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
                background: 'rgba(0,0,0,0.2)',
                border: '1px solid rgba(255,255,255,0.06)',
                borderRadius: '18px',
                padding: '14px 16px',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-white)', marginBottom: '8px' }}>
                Traps to watch out for
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {miscEntries.map(([tag, cnt]) => (
                  <div key={tag} style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>• {tag}</span>
                    <span style={{ fontWeight: 700, color: 'var(--danger)', flexShrink: 0 }}>{cnt}×</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
            <button onClick={() => setPhase('lobby')} className="btn btn-secondary" style={{ padding: '10px 20px', fontWeight: 600 }}>
              Back to Lab
            </button>
            {activeSkill && (
              <button
                onClick={() => startSprint(activeSkill, summaryResult.newLevel)}
                className="btn btn-primary"
                style={{ padding: '10px 20px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={14} />
                {summaryResult.leveledUp ? `Try Level ${summaryResult.newLevel}` : 'Practice Again'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================
  // ACTIVE DRILL VIEW — Calm Matte Obsidian Bento Experience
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
    <div style={{ maxWidth: '680px', margin: '0 auto', padding: '12px 12px 104px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {/* Top Compact Bento Header Bar */}
      <div
        style={{
          background: activeTone.card,
          border: `1px solid ${activeTone.border}`,
          borderRadius: '22px',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <button
              onClick={() => setPhase('lobby')}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '999px',
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.09)',
                color: 'var(--text-white)',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
              aria-label="Exit sprint"
            >
              <ArrowLeft size={15} />
            </button>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '14px', fontWeight: 600, color: activeTone.text, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {activeSkillMeta?.title} · L{activeLevel}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {currentQ.tag}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="yc-bento-chip" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-white)' }}>
              Q {qIndex + 1}/{questions.length}
            </span>
            <span className="yc-bento-chip" style={{ background: 'rgba(255,255,255,0.07)', color: 'var(--text-white)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Flame size={12} color={streak > 0 ? '#c29b57' : 'var(--text-muted)'} />
              {streak}
            </span>
          </div>
        </div>

        <div style={{ width: '100%', height: '5px', borderRadius: '999px', background: 'rgba(0,0,0,0.28)', overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', borderRadius: '999px', background: activeTone.accent, transition: 'width 0.25s ease' }} />
        </div>
      </div>

      {/* Question Bento Card */}
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: '24px',
          padding: '20px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{currentQ.prompt}</div>

        <div
          style={{
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: '20px',
            padding: '26px 14px',
            textAlign: 'center',
            fontSize: 'clamp(22px, 6vw, 32px)',
            fontWeight: 600,
            color: 'var(--text-white)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '10px',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {currentQ.displayFractions ? (
            <>
              <StackedFraction frac={currentQ.displayFractions.left} />
              <span>{currentQ.displayFractions.op}</span>
              <StackedFraction frac={currentQ.displayFractions.right} />
              <span>=</span>
              <span>?</span>
            </>
          ) : (
            <span>{currentQ.displayText}</span>
          )}
        </div>

        {/* MCQ Options Grid */}
        {currentQ.inputType === 'mcq' && currentQ.options && (
          <>
            {!optionsUnlocked && !isAnswered && (
              <div style={{ fontSize: '11.5px', textAlign: 'center', color: 'var(--text-muted)' }}>
                Read carefully — options unlock in a moment…
              </div>
            )}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '10px',
                opacity: optionsUnlocked || isAnswered ? 1 : 0.58,
                transition: 'opacity 0.2s ease',
              }}
            >
              {currentQ.options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                let borderColor = 'var(--border)';
                let bg = 'var(--surface-2)';
                let opacity = 1;
                if (isAnswered) {
                  if (opt.correct) {
                    borderColor = 'var(--success)';
                    bg = 'var(--success-bg)';
                  } else if (opt.id === selectedOptId) {
                    borderColor = 'var(--danger)';
                    bg = 'var(--danger-bg)';
                  } else {
                    opacity = 0.52;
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
                      padding: '15px 14px',
                      borderRadius: '18px',
                      border: `1.5px solid ${borderColor}`,
                      background: bg,
                      color: 'var(--text-white)',
                      opacity,
                      cursor: isAnswered || !optionsUnlocked ? 'default' : 'pointer',
                      textAlign: 'left',
                      minHeight: '60px',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                      <span
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '999px',
                          background: 'rgba(255,255,255,0.06)',
                          border: '1px solid rgba(255,255,255,0.08)',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: 'var(--text-secondary)',
                          flexShrink: 0,
                        }}
                      >
                        {letter}
                      </span>
                      <span style={{ fontSize: '19px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                        {renderOptionContent(opt)}
                      </span>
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
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <span style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-muted)' }}>=</span>
              {currentQ.slots.map((sl, i) => {
                const val = chipValues[i];
                const isActive = !chipChecked && activeSlot === i;
                const slotBorder = chipChecked
                  ? val === sl.correct
                    ? 'var(--success)'
                    : 'var(--danger)'
                  : isActive
                  ? activeTone.accent
                  : 'var(--border)';
                return (
                  <React.Fragment key={sl.key}>
                    {i > 0 && (
                      <span
                        aria-hidden="true"
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '999px',
                          background: 'rgba(255,255,255,0.06)',
                          border: '1px solid rgba(255,255,255,0.09)',
                          color: 'var(--text-secondary)',
                          display: 'inline-grid',
                          placeItems: 'center',
                          fontSize: '16px',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        +
                      </span>
                    )}
                    <button
                      disabled={chipChecked}
                      onClick={() => setActiveSlot(i)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 12px',
                        borderRadius: '18px',
                        border: `1.5px solid ${slotBorder}`,
                        background: isActive ? activeTone.soft : 'var(--bg)',
                        color: 'var(--text-white)',
                        cursor: chipChecked ? 'default' : 'pointer',
                      }}
                    >
                      <span
                        style={{
                          minWidth: '48px',
                          height: '40px',
                          borderRadius: '12px',
                          background: 'var(--surface-2)',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '18px',
                          fontWeight: 600,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {val === null ? '?' : val}
                      </span>
                      {sl.suffix && <span style={{ fontSize: '20px', fontWeight: 600 }}>{sl.suffix}</span>}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>

            {/* Live formatted expression preview so signs are crystal clear */}
            <div style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
              {chipValues.some((v) => v !== null) ? (
                <>
                  Expression:{' '}
                  <strong style={{ color: 'var(--text-white)', fontSize: '13.5px' }}>
                    {currentQ.slots
                      .map((sl, i) => {
                        const raw = chipValues[i];
                        if (raw === null) return `?${sl.suffix}`;
                        const cleaned = raw.replace('+', '');
                        if (i === 0) return `${cleaned}${sl.suffix}`;
                        return raw.startsWith('−') || raw.startsWith('-')
                          ? `− ${raw.slice(1)}${sl.suffix}`
                          : `+ ${cleaned}${sl.suffix}`;
                      })
                      .join(' ')}
                  </strong>
                </>
              ) : (
                'Pick a signed number chip (+ or −) for each term'
              )}
            </div>

            {/* Balanced 3-column grid so zero orphan chip wraps onto a lone row */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '8px',
                maxWidth: '340px',
                width: '100%',
                margin: '0 auto',
              }}
            >
              {currentQ.chips.map((ch) => (
                <button
                  key={ch}
                  disabled={chipChecked || !optionsUnlocked}
                  onClick={() => handleChipTap(ch)}
                  style={{
                    minHeight: '48px',
                    padding: '8px 12px',
                    borderRadius: '14px',
                    border: `1px solid ${activeTone.border}`,
                    background: activeTone.soft,
                    color: activeTone.text,
                    fontSize: '17px',
                    fontWeight: 600,
                    fontVariantNumeric: 'tabular-nums',
                    cursor: chipChecked || !optionsUnlocked ? 'default' : 'pointer',
                    opacity: chipChecked || !optionsUnlocked ? 0.5 : 1,
                  }}
                >
                  {ch}
                </button>
              ))}
            </div>

            {!chipChecked && (
              <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '2px' }}>
                <button
                  className="btn btn-primary"
                  disabled={chipValues.some((v) => v === null) || !optionsUnlocked}
                  onClick={handleCheckChips}
                  style={{ padding: '11px 28px', fontWeight: 600 }}
                >
                  Check Answer
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Feedback & Worked Steps Bento Card */}
      {isAnswered && (
        <div
          style={{
            borderRadius: '22px',
            border: `1px solid ${wasCorrect ? 'rgba(95, 160, 123, 0.3)' : 'rgba(196, 126, 110, 0.3)'}`,
            background: wasCorrect ? 'var(--yc-sage-bg)' : 'var(--yc-terra-bg)',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ fontSize: '14px', fontWeight: 600, color: wasCorrect ? 'var(--success)' : 'var(--danger)' }}>
            {wasCorrect ? '✓ Spot on!' : '✗ Not quite — let’s fix it'}
          </div>
          {!wasCorrect && mistakeTag && (
            <div style={{ fontSize: '12.5px', color: 'var(--text)' }}>
              Trap spotted: {mistakeTag}
            </div>
          )}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', paddingTop: '10px' }}>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '5px' }}>
              Worked steps
            </div>
            <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', lineHeight: 1.6, color: 'var(--text)' }}>
              {currentQ.steps.map((st, idx) => (
                <li key={idx}>{st}</li>
              ))}
            </ol>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
            <button onClick={handleNext} className="btn btn-primary" style={{ padding: '9px 20px', fontWeight: 600 }}>
              {qIndex + 1 >= questions.length ? 'Finish & Save Sprint →' : 'Next Question →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
