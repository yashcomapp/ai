'use client';

import React from 'react';

// ==============================================================================
// 1. Learning Status Bar (SSOT Single-Line Status)
// ==============================================================================
export interface LearningStatusBarProps {
  masteredCount: number;
  practicedCount?: number;
  totalConducted: number;
}

export const LearningStatusBar: React.FC<LearningStatusBarProps> = React.memo(({
  masteredCount,
  practicedCount,
  totalConducted
}) => {
  const completionPercent = totalConducted > 0 ? Math.round((masteredCount / totalConducted) * 100) : 0;
  const practicedPercent = totalConducted > 0 && practicedCount !== undefined ? Math.round((practicedCount / totalConducted) * 100) : 0;
  const segCount = 7;
  const masteredSegs = Math.round((completionPercent / 100) * segCount);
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
            Mastered · {masteredCount}/{totalConducted}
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
              {practicedPercent}%
            </div>
            <div style={{ fontSize: '12px', color: '#9bb0c9', marginTop: '3px', fontWeight: 500 }}>
              Practiced · {practicedCount}/{totalConducted}
            </div>
          </div>
        )}
      </div>

      {/* Segmented Matte Progress Track (matches ModernLearn preview) */}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${segCount}, 1fr)`, gap: '5px', padding: '0 2px' }}>
        {Array.from({ length: segCount }).map((_, idx) => (
          <div
            key={idx}
            style={{
              height: '7px',
              borderRadius: '999px',
              background: idx < masteredSegs
                ? '#5fa07b'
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
  activeTab: 'all' | 'needsAttention' | 'continuePractice' | 'mastered';
  onSelectTab: (tab: 'all' | 'needsAttention' | 'continuePractice' | 'mastered') => void;
  counts: {
    all?: number;
    needsAttention: number;
    continuePractice: number;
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
  if (topic.state === 'mastered') return null;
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
  return (
    <div style={{
      display: 'flex',
      gap: '6px',
      marginBottom: '12px',
      flexWrap: 'nowrap',
      overflowX: 'auto',
      alignItems: 'center',
      paddingBottom: '4px',
      WebkitOverflowScrolling: 'touch'
    }}>
      <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase', marginRight: '2px', whiteSpace: 'nowrap' }}>
        Filter:
      </span>
      <button
        type="button"
        onClick={() => onSelectFilter('all')}
        style={{
          padding: '3px 9px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 700,
          whiteSpace: 'nowrap',
          border: '1px solid ' + (activeFilter === 'all' ? 'var(--accent)' : 'var(--border-light)'),
          background: activeFilter === 'all' ? 'var(--accent)' : 'var(--bg-soft)',
          color: activeFilter === 'all' ? '#ffffff' : 'var(--text-muted)',
          cursor: 'pointer'
        }}
      >
        All Practice ({breakdown.total})
      </button>
      <button
        type="button"
        onClick={() => onSelectFilter('zero')}
        style={{
          padding: '3px 9px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 800,
          whiteSpace: 'nowrap',
          border: '1px solid ' + (activeFilter === 'zero' ? '#e07070' : 'var(--border-light)'),
          background: activeFilter === 'zero' ? 'rgba(239, 68, 68, 0.18)' : 'var(--bg-soft)',
          color: activeFilter === 'zero' ? '#e07070' : 'var(--text-muted)',
          cursor: 'pointer'
        }}
      >
        🔴 Zero Practice ({breakdown.zero})
      </button>
      <button
        type="button"
        onClick={() => onSelectFilter('in_progress')}
        style={{
          padding: '3px 9px',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 700,
          whiteSpace: 'nowrap',
          border: '1px solid ' + (activeFilter === 'in_progress' ? '#c98d28' : 'var(--border-light)'),
          background: activeFilter === 'in_progress' ? 'rgba(245, 158, 11, 0.18)' : 'var(--bg-soft)',
          color: activeFilter === 'in_progress' ? '#c98d28' : 'var(--text-muted)',
          cursor: 'pointer'
        }}
      >
        🟡 In Progress ({breakdown.inProgress})
      </button>
      {breakdown.locked > 0 && (
        <button
          type="button"
          onClick={() => onSelectFilter('locked')}
          style={{
            padding: '3px 9px',
            borderRadius: '20px',
            fontSize: '11px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            border: '1px solid ' + (activeFilter === 'locked' ? '#94a3b8' : 'var(--border-light)'),
            background: activeFilter === 'locked' ? 'rgba(148, 163, 184, 0.25)' : 'var(--bg-soft)',
            color: activeFilter === 'locked' ? 'var(--text)' : 'var(--text-muted)',
            cursor: 'pointer'
          }}
        >
          🔒 Quota Locked ({breakdown.locked})
        </button>
      )}
    </div>
  );
});

LearningPracticeFilterBar.displayName = 'LearningPracticeFilterBar';
