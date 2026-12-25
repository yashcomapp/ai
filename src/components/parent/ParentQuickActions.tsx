'use client';

import React from 'react';
import Link from 'next/link';
import { ParentDashboardData } from './types';

interface ParentQuickActionsProps {
  selectedChildCode: string;
  data?: ParentDashboardData | null;
  childData?: ParentDashboardData | null;
}

export const ParentQuickActions = React.memo(function ParentQuickActions({
  selectedChildCode,
  data,
  childData
}: ParentQuickActionsProps) {
  const attendanceRate = (data as any)?.stats?.attendanceRate !== undefined
    ? `${(data as any).stats.attendanceRate}%`
    : ((data as any)?.profile?.attendanceRate !== undefined
      ? `${(data as any).profile.attendanceRate}%`
      : '100%');

  const absentCount = childData?.snapshot?.absentExamsCount || data?.snapshot?.absentExamsCount || 0;
  const query = selectedChildCode ? `?studentCode=${encodeURIComponent(selectedChildCode)}` : '';

  return (
    <div className="yc-bento-tiles" style={{ marginTop: '10px', marginBottom: '10px' }}>
      <Link href={`/parent/attendance${query}`} className="yc-bento-tile yc-bento-tile--sage">
        <span className="yc-bento-tile-arrow">↗</span>
        <div>
          <div style={{ fontSize: '13.5px', fontWeight: 600 }}>Attendance</div>
          <div style={{ fontSize: '11.5px', opacity: 0.78, marginTop: '2px' }}>{attendanceRate} present</div>
        </div>
      </Link>

      <Link href={`/exam-register${query}`} className="yc-bento-tile yc-bento-tile--navy">
        <span className="yc-bento-tile-arrow">↗</span>
        <div>
          <div style={{ fontSize: '13.5px', fontWeight: 600 }}>Exam Register</div>
          <div style={{ fontSize: '11.5px', opacity: 0.78, marginTop: '2px', color: absentCount > 0 ? '#e6b8ad' : undefined }}>
            {absentCount > 0 ? `${absentCount} absent` : 'View history'}
          </div>
        </div>
      </Link>

      <Link href={`/parent/fees${query}`} className="yc-bento-tile yc-bento-tile--terra">
        <span className="yc-bento-tile-arrow">↗</span>
        <div>
          <div style={{ fontSize: '13.5px', fontWeight: 600 }}>Fees &amp; Dues</div>
          <div style={{ fontSize: '11.5px', opacity: 0.78, marginTop: '2px' }}>Receipts &amp; status</div>
        </div>
      </Link>

      <Link href="/parent/chat" className="yc-bento-tile yc-bento-tile--plum">
        <span className="yc-bento-tile-arrow">↗</span>
        <div>
          <div style={{ fontSize: '13.5px', fontWeight: 600 }}>Class Group</div>
          <div style={{ fontSize: '11.5px', opacity: 0.78, marginTop: '2px' }}>Use WhatsApp</div>
        </div>
      </Link>
    </div>
  );
});
