'use client';

import React, { useEffect, useState } from 'react';
import useSWR from 'swr';
import { useAuth } from '@/context/AuthContext';
import { formatDurationHM } from '@/lib/dateUtils';
import { fetchWithToken } from '@/lib/swrFetcher';

interface TimeLogStats {
  todaySeconds: number;
  thisWeekSeconds: number;
  lastWeekSeconds: number;
  pctChange: number;
  trend: 'up' | 'down' | 'flat';
  todayTrend: 'up' | 'down' | 'flat';
  todayPct: number;
}

interface TopBarTimeTrackerProps {
  targetUid?: string;
}

export default function TopBarTimeTracker({ targetUid }: TopBarTimeTrackerProps) {
  const { firebaseUser } = useAuth();
  const [extraSeconds, setExtraSeconds] = useState(0);

  const url = targetUid ? `/api/user/time-log?uid=${encodeURIComponent(targetUid)}` : '/api/user/time-log';

  const { data: stats } = useSWR<TimeLogStats>(
    firebaseUser ? url : null,
    (fetchUrl: string) => fetchWithToken(fetchUrl, firebaseUser),
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
      dedupingInterval: 300000, // 5-minute dedupe period to prevent mount refetches
      keepPreviousData: true,
    }
  );

  useEffect(() => {
    setExtraSeconds(0);
  }, [stats]);

  useEffect(() => {
    if (targetUid) return;

    const IDLE_TIMEOUT_MS = 60000;
    let lastActivity = Date.now();
    const resetActivity = () => {
      lastActivity = Date.now();
    };
    const activityEvents = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    activityEvents.forEach(evt => window.addEventListener(evt, resetActivity, { passive: true }));

    const TICK_MS = 10000;
    const timer = setInterval(() => {
      const isVisibleAndFocused = document.hasFocus() && document.visibilityState === 'visible';
      const isInteracting = (Date.now() - lastActivity) < IDLE_TIMEOUT_MS;
      if (isVisibleAndFocused && isInteracting) {
        setExtraSeconds(prev => prev + 10);
      }
    }, TICK_MS);

    return () => {
      clearInterval(timer);
      activityEvents.forEach(evt => window.removeEventListener(evt, resetActivity));
    };
  }, [targetUid]);

  const formatTime = formatDurationHM;

  if (!stats) return null;

  const getWeekTrendIcon = () => {
    if (stats.trend === 'up') {
      return <span style={{ color: 'var(--success)', fontWeight: 800, marginLeft: '4px' }} title={`${stats.pctChange}% more than last week`}>▲</span>;
    }
    if (stats.trend === 'down') {
      return <span style={{ color: 'var(--danger)', fontWeight: 800, marginLeft: '4px' }} title={`${Math.abs(stats.pctChange)}% less than last week`}>▼</span>;
    }
    return <span style={{ color: 'var(--text-muted)', fontWeight: 800, marginLeft: '4px' }} title="About the same as last week">▪</span>;
  };

  const getTodayTrendIcon = () => {
    if (stats.todayTrend === 'up') {
      return <span style={{ color: 'var(--success)', fontWeight: 800, marginLeft: '4px' }} title={`${stats.todayPct}% more than yesterday`}>▲</span>;
    }
    if (stats.todayTrend === 'down') {
      return <span style={{ color: 'var(--danger)', fontWeight: 800, marginLeft: '4px' }} title={`${Math.abs(stats.todayPct)}% less than yesterday`}>▼</span>;
    }
    return <span style={{ color: 'var(--text-muted)', fontWeight: 800, marginLeft: '4px' }} title="About the same as yesterday">▪</span>;
  };

  return (
    <>
      <style>{`
        @media (max-width: 480px) {
          .topbar-time-tracker {
            padding: 3px 8px !important;
            font-size: 10px !important;
          }
          .topbar-time-tracker-week,
          .topbar-time-tracker-dot {
            display: none !important;
          }
        }
      `}</style>
      <div className="topbar-time-tracker" style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        fontSize: '11px',
        fontWeight: 600,
        background: 'var(--bg-soft)',
        color: 'var(--text)',
        padding: '4px 10px',
        borderRadius: '20px',
        border: '1px solid var(--border-light)',
        flexShrink: 0
      }}>
        <span>⏱️ <strong>{formatTime(stats.todaySeconds + extraSeconds)}</strong>{getTodayTrendIcon()}</span>
        <span className="topbar-time-tracker-dot" style={{ color: 'var(--text-muted)', opacity: 0.5 }}>•</span>
        <span className="topbar-time-tracker-week">W: <strong>{formatTime(stats.thisWeekSeconds + extraSeconds)}</strong>{getWeekTrendIcon()}</span>
      </div>
    </>
  );
}
