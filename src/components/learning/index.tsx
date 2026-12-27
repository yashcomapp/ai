'use client';

import React from 'react';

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
      <div style={{ display: 'grid', gridTemplateColumns: practicedCount !== undefined ? '1fr 1fr' : '1fr', gap: '10px' }}>
        <div style={{
          background: 'var(--yc-sage-bg)',
          border: '1px solid rgba(95, 160, 123, 0.18)',
          borderRadius: '22px',
          padding: '14px 16px',
        }}>
          <div style={{ fontSize: '26px', fontWeight: 600, color: '#cddbd2', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
            {completionPercent}%
          </div>
          <div style={{ fontSize: '12px', color: '#8fa698', marginTop: '3px', fontWeight: 500 }}>
            Exam Mastered · {masteredCount}/{totalConducted}
          </div>
        </div>

        {practicedCount !== undefined && (
          <div style={{
            background: 'var(--yc-hero-bg)',
            border: '1px solid rgba(125, 165, 196, 0.18)',
            borderRadius: '22px',
            padding: '14px 16px',
          }}>
            <div style={{ fontSize: '26px', fontWeight: 600, color: '#d2dce8', lineHeight: 1.05, letterSpacing: '-0.025em' }}>
              {practiceReadyCount > 0 ? readyPercent : practicedPercent}%
            </div>
            <div style={{ fontSize: '12px', color: '#9bb0c9', marginTop: '3px', fontWeight: 500 }}>
              {practiceReadyCount > 0
                ? `Ready + Mastered · ${readyOrMastered}/${totalConducted}`
                : `Practiced · ${practicedCount}/${totalConducted}`}
            </div>
          </div>
        )}
      </div>

      {/* Segmented Matte Progress Track (Green=Exam Mastered, Blue=Practice Ready, Slate=Practiced) */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${segCount}, 1fr)`, gap: '5px', padding: '0 2px' }}>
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
    </div>
  );
});

LearningStatusBar.displayName = 'LearningStatusBar';

// ==============================================================================
// 2. Learning Tab Controls (SSOT Symmetric 2-Line Tab Layout)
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
  const tabs: { key: LearningTabControlsProps['activeTab']; label: string; count?: number }[] = [
    ...(counts.all !== undefined ? [{ key: 'all' as const, label: 'All', count: counts.all }] : []),
    { key: 'needsAttention', label: 'Focus', count: counts.needsAttention },
    { key: 'continuePractice', label: 'Practice', count: counts.continuePractice },
    ...(counts.practiceReady !== undefined ? [{ key: 'practiceReady' as const, label: 'Ready', count: counts.practiceReady }] : []),
    { key: 'mastered', label: 'Mastered', count: counts.mastered },
  ];

  return (
    <div style={{
      display: 'flex',
      gap: '6px',
      marginBottom: '12px',
      overflowX: 'auto',
      padding: '4px',
      borderRadius: '999px',
      background: 'var(--surface)',
      border: '1px solid var(--border)',
    }}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelectTab(tab.key)}
            style={{
              flex: 1,
              minWidth: '72px',
              padding: '9px 10px',
              borderRadius: '999px',
              border: isActive ? '1px solid rgba(255,255,255,0.09)' : '1px solid transparent',
              background: isActive ? 'var(--yc-nav-active-bg)' : 'transparent',
              color: isActive ? 'var(--text-white)' : 'var(--text-muted)',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              transition: 'background-color 0.15s ease, color 0.15s ease',
            }}
          >
            <span>{tab.label}</span>
            <span style={{
              fontSize: '11px',
              padding: '1px 6px',
              borderRadius: '999px',
              background: isActive ? 'rgba(255,255,255,0.12)' : 'var(--surface-2)',
              color: isActive ? 'var(--text-white)' : 'var(--text-muted)',
            }}>
              {tab.count}
            </span>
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
// 4. Shared LQ Ring Badge (SSOT — unified Learning Quotient, replacing separate SQ/LQ)
// ==============================================================================
export const SQBadgeRing: React.FC<{ score: number | null }> = React.memo(({ score }) => {
  if (score === null || score === undefined || isNaN(score)) return null;
  const val = Math.max(0, Math.min(100, Math.round(score)));
  const color = val >= 75 ? '#5fa07b' : val >= 50 ? '#c29b57' : '#c47e6e';
  const r = 14;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - val / 100);

  return (
    <span
      title="Learning Quotient (Unified: Exam Performance + Exam-Verified Mastery + Practice Effort + Sincerity)"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '2px 9px 2px 3px',
        borderRadius: '999px',
        background: 'rgba(17, 19, 24, 0.55)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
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
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="#d6dde8" fontSize="11" fontWeight="600">
          {val}
        </text>
      </svg>
      <span style={{ fontSize: '11px', fontWeight: 600, color: '#d6dde8', letterSpacing: '0.2px' }}>LQ</span>
    </span>
  );
});

SQBadgeRing.displayName = 'SQBadgeRing';

// ==============================================================================
// 5. Shared Subject Bento Progress Ring Card (SSOT — Student & Parent Learn)
// ==============================================================================
const SUBJECT_BENTO_PALETTES = [
  { bg: 'var(--yc-sage-bg)', fg: '#5fa07b', tr: '#2b3d34', bd: 'rgba(95,160,123,0.18)', tx: '#cddbd2', sub: '#8fa698' },
  { bg: 'var(--yc-plum-bg)', fg: '#9a86ba', tr: '#342f44', bd: 'rgba(154,134,186,0.18)', tx: '#d2cde0', sub: '#9f96b3' },
  { bg: 'var(--yc-terra-bg)', fg: '#c47e6e', tr: '#40302b', bd: 'rgba(196,126,110,0.18)', tx: '#dfd0cb', sub: '#a8918a' },
  { bg: 'var(--yc-hero-bg)', fg: '#7da5c4', tr: '#283d59', bd: 'rgba(125,165,196,0.18)', tx: '#d2dce8', sub: '#9bb0c9' },
] as const;

export interface SubjectBentoCardProps {
  name: string;
  mastery: number;
  chaptersCount: number;
  topicsCount: number;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}

export const SubjectBentoCard: React.FC<SubjectBentoCardProps> = React.memo(({
  name,
  mastery,
  chaptersCount,
  topicsCount,
  index,
  expanded,
  onToggle,
  children,
}) => {
  const palette = SUBJECT_BENTO_PALETTES[index % SUBJECT_BENTO_PALETTES.length];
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
          <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill={palette.tx} fontSize="14.5" fontWeight="600">
            {Math.round(mastery)}%
          </text>
        </svg>
        <div style={{ minWidth: 0, flex: expanded ? 1 : undefined }}>
          <div style={{ fontWeight: 600, fontSize: '15px', color: expanded ? 'var(--text-white)' : palette.tx, lineHeight: 1.25 }}>
            {name}
          </div>
          <div style={{ fontSize: '12px', color: expanded ? 'var(--text-muted)' : palette.sub, marginTop: '3px' }}>
            {chaptersCount} ch · {topicsCount} topics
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
