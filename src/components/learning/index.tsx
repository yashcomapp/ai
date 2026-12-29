'use client';

import React from 'react';
import { getQuotientTier } from '@/lib/parentLoop';

// ==============================================================================
// 1. Learning Status Bar (SSOT Single-Line Status)
// ==============================================================================
export interface LearningStatusBarProps {
  masteredCount: number;
  practiceReadyCount?: number;
  practicedCount?: number;
  totalConducted: number;
}

export const LearningStatusBar: React.FC<LearningStatusBarProps> = React.memo(({
  masteredCount,
  practiceReadyCount = 0,
  practicedCount,
  totalConducted
}) => {
  const completionPercent = totalConducted > 0 ? Math.round((masteredCount / totalConducted) * 100) : 0;
  const readyOrMastered = masteredCount + practiceReadyCount;
  const practicedPercent = totalConducted > 0 && practicedCount !== undefined ? Math.round((practicedCount / totalConducted) * 100) : 0;
  const readyPercent = totalConducted > 0 ? Math.round((readyOrMastered / totalConducted) * 100) : 0;
  const segCount = 7;
  const masteredSegs = Math.round((completionPercent / 100) * segCount);
  const readySegs = Math.round((readyPercent / 100) * segCount);
  const practicedSegs = Math.round((practicedPercent / 100) * segCount);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${segCount}, 1fr)`, gap: '5px', padding: '0 2px', marginBottom: '14px' }}>
      {Array.from({ length: segCount }).map((_, idx) => (
        <div
          key={idx}
          style={{
            height: '7px',
            borderRadius: '999px',
            background: idx < masteredSegs
              ? '#5fa07b'
              : idx < readySegs
                ? '#4a8ec2'
                : idx < practicedSegs
                  ? '#5d8aa8'
                  : 'var(--surface-3)',
            transition: 'background-color 0.25s ease',
          }}
        />
      ))}
    </div>
  );
});

LearningStatusBar.displayName = 'LearningStatusBar';

// ==============================================================================
// 2. Learning Tab Controls — 4 Clean Matte 2×2 Status Cards (No Overflow Pills!)
//    Green = Exam Mastered · Blue = Ready · Amber = Practice · Soft Red = Focus
// ==============================================================================
export interface LearningTabControlsProps {
  activeTab: 'all' | 'needsAttention' | 'continuePractice' | 'practiceReady' | 'mastered';
  onSelectTab: (tab: 'all' | 'needsAttention' | 'continuePractice' | 'practiceReady' | 'mastered') => void;
  counts: {
    all?: number;
    needsAttention: number;
    continuePractice: number;
    practiceReady?: number;
    mastered: number;
  };
}

export const LearningTabControls: React.FC<LearningTabControlsProps> = React.memo(({
  activeTab,
  onSelectTab,
  counts
}) => {
  const total = counts.all && counts.all > 0
    ? counts.all
    : (counts.needsAttention + counts.continuePractice + (counts.practiceReady ?? 0) + counts.mastered);

  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  const cards: Array<{
    key: Exclude<LearningTabControlsProps['activeTab'], 'all'>;
    label: string;
    subtitle: string;
    count: number;
    bg: string;
    activeBg: string;
    border: string;
    activeBorder: string;
    text: string;
    subText: string;
    dot: string;
  }> = [
    {
      key: 'mastered',
      label: 'Mastered',
      subtitle: 'Exam verified',
      count: counts.mastered,
      bg: 'rgba(95, 160, 123, 0.11)',
      activeBg: 'rgba(95, 160, 123, 0.20)',
      border: 'rgba(95, 160, 123, 0.22)',
      activeBorder: 'rgba(116, 190, 148, 0.65)',
      text: '#cfe2d6',
      subText: '#8fb39c',
      dot: '#5fa07b',
    },
    {
      key: 'practiceReady',
      label: 'Ready',
      subtitle: 'Prove in exam',
      count: counts.practiceReady ?? 0,
      bg: 'rgba(74, 142, 194, 0.11)',
      activeBg: 'rgba(74, 142, 194, 0.20)',
      border: 'rgba(74, 142, 194, 0.22)',
      activeBorder: 'rgba(108, 174, 224, 0.65)',
      text: '#cfe0ee',
      subText: '#8fb0ca',
      dot: '#4a8ec2',
    },
    {
      key: 'continuePractice',
      label: 'Practice',
      subtitle: 'In progress',
      count: counts.continuePractice,
      bg: 'rgba(194, 155, 87, 0.10)',
      activeBg: 'rgba(194, 155, 87, 0.19)',
      border: 'rgba(194, 155, 87, 0.22)',
      activeBorder: 'rgba(218, 180, 112, 0.62)',
      text: '#e6d8bd',
      subText: '#b5a27e',
      dot: '#c29b57',
    },
    {
      key: 'needsAttention',
      label: 'Focus',
      subtitle: 'Needs review',
      count: counts.needsAttention,
      bg: 'rgba(196, 102, 92, 0.11)',
      activeBg: 'rgba(196, 102, 92, 0.21)',
      border: 'rgba(196, 102, 92, 0.24)',
      activeBorder: 'rgba(220, 130, 120, 0.65)',
      text: '#e8cbc7',
      subText: '#b88f8a',
      dot: '#c4665c',
    },
  ];

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '10px',
      marginBottom: '12px',
    }}>
      {cards.map((card) => {
        const isActive = activeTab === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectTab(card.key)}
            style={{
              textAlign: 'left',
              padding: '14px 15px',
              borderRadius: '20px',
              border: `1.5px solid ${isActive ? card.activeBorder : card.border}`,
              background: isActive ? card.activeBg : card.bg,
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              transition: 'background-color 0.15s ease, border-color 0.15s ease, transform 0.1s ease',
              boxShadow: isActive ? `0 0 0 1px ${card.border}` : 'none',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 600, color: card.text }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '999px', background: card.dot, flexShrink: 0 }} />
                {card.label}
              </span>
              <span style={{ fontSize: '18px', fontWeight: 800, color: card.dot, letterSpacing: '-0.02em', lineHeight: 1 }}>
                {pct(card.count)}%
              </span>
            </div>
            <div style={{ fontSize: '26px', fontWeight: 600, color: card.text, lineHeight: 1.08, letterSpacing: '-0.025em' }}>
              {card.count}
            </div>
            <div style={{ fontSize: '11px', fontWeight: 500, color: card.subText }}>
              {card.subtitle}
            </div>
          </button>
        );
      })}
    </div>
  );
});

LearningTabControls.displayName = 'LearningTabControls';

// ==============================================================================
// 3. Learning Practice Filter Bar (SSOT 1-Line Filter Controls)
// ==============================================================================
export type PracticeSubFilter = 'all' | 'zero' | 'in_progress' | 'locked';

export interface PracticeFilterTopicLike {
  state?: string;
  practiceCount?: number;
  isSprintEligible?: boolean;
}

/**
 * Classifies a topic into its practice sub-filter bucket.
 * Mastered topics return null so they never appear under Quota Locked, In Progress, or Zero Practice.
 */
export function getPracticeSubFilterBucket(
  topic: PracticeFilterTopicLike,
  maxPractices: number = 2
): Exclude<PracticeSubFilter, 'all'> | null {
  if (topic.state === 'mastered' || topic.state === 'practiceReady') return null;
  const pCount = topic.practiceCount || 0;
  const isSprint = Boolean(topic.isSprintEligible);
  if (pCount === 0) return 'zero';
  if (pCount >= maxPractices && !isSprint) return 'locked';
  return 'in_progress';
}

/** Computes practice sub-filter counts for a list of topics. */
export function computePracticeBreakdown(
  topics: readonly PracticeFilterTopicLike[],
  maxPractices: number = 2
): { total: number; zero: number; inProgress: number; locked: number } {
  let zero = 0;
  let inProgress = 0;
  let locked = 0;
  for (const t of topics) {
    const bucket = getPracticeSubFilterBucket(t, maxPractices);
    if (bucket === 'zero') zero++;
    else if (bucket === 'in_progress') inProgress++;
    else if (bucket === 'locked') locked++;
  }
  return { total: topics.length, zero, inProgress, locked };
}

export interface LearningPracticeFilterBarProps {
  activeFilter: 'all' | 'zero' | 'in_progress' | 'locked';
  onSelectFilter: (filter: 'all' | 'zero' | 'in_progress' | 'locked') => void;
  breakdown: {
    total: number;
    zero: number;
    inProgress: number;
    locked: number;
  };
}

export const LearningPracticeFilterBar: React.FC<LearningPracticeFilterBarProps> = React.memo(({
  activeFilter,
  onSelectFilter,
  breakdown
}) => {
  // Hide filter strip when there are fewer than 2 non-empty buckets (eliminates duplicate counts like "All 211 · Zero 211")
  const nonEmptyBuckets = [breakdown.zero > 0, breakdown.inProgress > 0, breakdown.locked > 0].filter(Boolean).length;
  if (nonEmptyBuckets < 2 && activeFilter === 'all') return null;

  const pills: { key: PracticeSubFilter; label: string; count: number; accent: string }[] = [
    { key: 'all', label: 'All', count: breakdown.total, accent: 'var(--text-white)' },
    ...(breakdown.zero > 0 ? [{ key: 'zero' as const, label: 'Not started', count: breakdown.zero, accent: '#c47e6e' }] : []),
    ...(breakdown.inProgress > 0 ? [{ key: 'in_progress' as const, label: 'In progress', count: breakdown.inProgress, accent: '#c29b57' }] : []),
    ...(breakdown.locked > 0 ? [{ key: 'locked' as const, label: 'Locked', count: breakdown.locked, accent: 'var(--text-2)' }] : []),
  ];

  return (
    <div style={{
      display: 'flex',
      gap: '6px',
      marginBottom: '10px',
      flexWrap: 'nowrap',
      overflowX: 'auto',
      alignItems: 'center',
      WebkitOverflowScrolling: 'touch',
    }}>
      {pills.map((pill) => {
        const on = activeFilter === pill.key;
        return (
          <button
            key={pill.key}
            type="button"
            onClick={() => onSelectFilter(pill.key)}
            style={{
              padding: '6px 12px',
              borderRadius: '999px',
              fontSize: '12px',
              fontWeight: 600,
              whiteSpace: 'nowrap',
              border: on ? '1px solid rgba(255,255,255,0.14)' : '1px solid var(--border)',
              background: on ? 'var(--yc-nav-active-bg)' : 'var(--surface)',
              color: on ? pill.accent : 'var(--text-muted)',
              cursor: 'pointer',
            }}
          >
            {pill.label} ({pill.count})
          </button>
        );
      })}
    </div>
  );
});

LearningPracticeFilterBar.displayName = 'LearningPracticeFilterBar';

// ==============================================================================
// 4. Shared LQ Ring Badge (SSOT — unified Learning Quotient, always visible beside Learn title)
// ==============================================================================
export const SQBadgeRing: React.FC<{ score: number | null }> = React.memo(({ score }) => {
  const hasScore = score !== null && score !== undefined && !isNaN(score);
  const val = hasScore ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const tier = hasScore ? getQuotientTier(val, 'sq') : null;
  const color = tier ? tier.color : '#7da5c4';
  const r = 14;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - val / 100);

  return (
    <span
      title={tier ? `Student Quotient (SQ): ${val}% — ${tier.label}` : 'Student Quotient (SQ)'}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '2px 10px 2px 3px',
        borderRadius: '999px',
        background: 'rgba(17, 19, 24, 0.55)',
        border: `1px solid ${tier ? `${tier.color}44` : 'rgba(255, 255, 255, 0.12)'}`,
        verticalAlign: 'middle',
        flexShrink: 0,
      }}
    >
      <svg width="34" height="34" viewBox="0 0 34 34" style={{ flexShrink: 0 }}>
        <circle cx="17" cy="17" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3.5" />
        <circle
          cx="17"
          cy="17"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="3.5"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 17 17)"
        />
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="#d6dde8" fontSize="10" fontWeight="600">
          {hasScore ? `${val}%` : '—'}
        </text>
      </svg>
      <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#d6dde8', letterSpacing: '0.2px' }}>SQ</span>
        {tier && (
          <span style={{ fontSize: '9.5px', fontWeight: 600, color: tier.color, whiteSpace: 'nowrap' }}>
            {tier.label}
          </span>
        )}
      </span>
    </span>
  );
});

SQBadgeRing.displayName = 'SQBadgeRing';

// ==============================================================================
// 4b. Concentric Progress Rings (Outer Blue = Ready+Mastered, Inner Green = Exam Mastered)
// ==============================================================================
export interface ConcentricRingsProps {
  readyPct: number;
  masteredPct: number;
  size?: number;
  textColor?: string;
}

export const ConcentricRings: React.FC<ConcentricRingsProps> = React.memo(({
  readyPct,
  masteredPct,
  size = 68,
  textColor = '#d6dde8',
}) => {
  const safeReady = Math.max(0, Math.min(100, Math.round(readyPct)));
  const safeMast = Math.max(0, Math.min(100, Math.round(masteredPct)));
  const half = size / 2;
  const strokeW = size >= 90 ? 7.5 : 5.5;
  const outerR = half - strokeW;
  const innerR = outerR - strokeW - (size >= 90 ? 4 : 2.5);
  const outerC = 2 * Math.PI * outerR;
  const innerC = 2 * Math.PI * innerR;
  const outerOff = outerC * (1 - safeReady / 100);
  const innerOff = innerC * (1 - safeMast / 100);
  const fontSize = size >= 90 ? 18 : 13;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ flexShrink: 0 }}
      role="img"
      aria-label={`Ready ${safeReady}%, Mastered ${safeMast}%`}
    >
      {/* Outer track + Blue arc (Ready + Mastered) */}
      <circle cx={half} cy={half} r={outerR} fill="none" stroke="rgba(74,142,194,0.18)" strokeWidth={strokeW} />
      <circle
        cx={half}
        cy={half}
        r={outerR}
        fill="none"
        stroke="#4a8ec2"
        strokeWidth={strokeW}
        strokeDasharray={outerC}
        strokeDashoffset={outerOff}
        strokeLinecap="round"
        transform={`rotate(-90 ${half} ${half})`}
      />
      {/* Inner track + Green arc (Exam-Verified Mastered) */}
      <circle cx={half} cy={half} r={innerR} fill="none" stroke="rgba(95,160,123,0.18)" strokeWidth={strokeW} />
      <circle
        cx={half}
        cy={half}
        r={innerR}
        fill="none"
        stroke="#5fa07b"
        strokeWidth={strokeW}
        strokeDasharray={innerC}
        strokeDashoffset={innerOff}
        strokeLinecap="round"
        transform={`rotate(-90 ${half} ${half})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill={textColor} fontSize={fontSize + 2} fontWeight="800">
        {safeMast}%
      </text>
    </svg>
  );
});

ConcentricRings.displayName = 'ConcentricRings';

// ==============================================================================
// 5. Shared Subject Bento Progress Ring Card (SSOT — Student & Parent Learn)
// ==============================================================================
export const SCORE_BENTO_PALETTES = {
  high:   { bg: 'var(--yc-sage-bg)', fg: '#5fa07b', tr: '#2b3d34', bd: 'rgba(95,160,123,0.28)', tx: '#cddbd2', sub: '#8fa698' },
  medium: { bg: 'rgba(194,155,87,0.12)', fg: '#c29b57', tr: '#3c3424', bd: 'rgba(194,155,87,0.32)', tx: '#e6d8bd', sub: '#b8a378' },
  low:    { bg: 'var(--yc-terra-bg)', fg: '#c47e6e', tr: '#40302b', bd: 'rgba(196,126,110,0.32)', tx: '#dfd0cb', sub: '#a8918a' },
} as const;

export function getScoreBentoPalette(scorePct: number) {
  const safe = Number(scorePct) || 0;
  if (safe >= 80) return SCORE_BENTO_PALETTES.high;
  if (safe >= 50) return SCORE_BENTO_PALETTES.medium;
  return SCORE_BENTO_PALETTES.low;
}

export interface SubjectBentoCardProps {
  name: string;
  mastery: number;
  chaptersCount?: number;
  topicsCount?: number;
  subtitle?: string;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}

export const SubjectBentoCard: React.FC<SubjectBentoCardProps> = React.memo(({
  name,
  mastery,
  chaptersCount = 0,
  topicsCount = 0,
  subtitle,
  index,
  expanded,
  onToggle,
  children,
}) => {
  const palette = getScoreBentoPalette(mastery);
  const r = 27;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, mastery)) / 100);

  return (
    <div
      style={{
        gridColumn: expanded ? '1 / -1' : undefined,
        border: `1px solid ${palette.bd}`,
        borderRadius: '24px',
        background: expanded ? 'var(--surface)' : palette.bg,
        overflow: 'hidden',
      }}
    >
      <div
        onClick={onToggle}
        style={{
          padding: expanded ? '14px 16px' : '18px 16px',
          minHeight: expanded ? undefined : '160px',
          display: 'flex',
          flexDirection: expanded ? 'row' : 'column',
          justifyContent: 'space-between',
          alignItems: expanded ? 'center' : 'flex-start',
          gap: '12px',
          cursor: 'pointer',
          borderBottom: expanded ? '1px solid var(--border-light)' : 'none',
        }}
      >
        <svg width="66" height="66" viewBox="0 0 66 66" style={{ flexShrink: 0 }}>
          <circle cx="33" cy="33" r={r} fill="none" stroke={palette.tr} strokeWidth="7" />
          <circle
            cx="33"
            cy="33"
            r={r}
            fill="none"
            stroke={palette.fg}
            strokeWidth="7"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
            transform="rotate(-90 33 33)"
          />
          <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill={palette.tx} fontSize="16.5" fontWeight="800">
            {Math.round(mastery)}%
          </text>
        </svg>
        <div style={{ minWidth: 0, flex: expanded ? 1 : undefined }}>
          <div style={{ fontWeight: 600, fontSize: '15px', color: expanded ? 'var(--text-white)' : palette.tx, lineHeight: 1.25 }}>
            {name}
          </div>
          <div style={{ fontSize: '12px', color: expanded ? 'var(--text-muted)' : palette.sub, marginTop: '3px' }}>
            {subtitle || `${chaptersCount} ch · ${topicsCount} topics`}
          </div>
        </div>
        {expanded && (
          <span style={{ fontSize: '12px', color: 'var(--text-muted)', flexShrink: 0 }}>Close ▴</span>
        )}
      </div>
      {expanded && children}
    </div>
  );
});

SubjectBentoCard.displayName = 'SubjectBentoCard';
