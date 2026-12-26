'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { PageShell, PageShellProps } from '@/components/common/PageShell';

export interface ParentPageShellProps extends Omit<PageShellProps, 'role'> {
  titleBeside?: React.ReactNode;
  bannerRight?: React.ReactNode;
}

const BANNER_META: Record<string, { title: string; tone: 'navy' | 'plum' | 'sage' | 'terra' }> = {
  '/parent/learning': { title: 'Progress · LOS', tone: 'navy' },
  '/parent/attendance': { title: 'Attendance', tone: 'sage' },
  '/parent/fees': { title: 'Fees', tone: 'terra' },
  '/parent/review': { title: 'Review', tone: 'plum' },
};

export function ParentPageShell({ children, titleBeside, bannerRight, ...rest }: ParentPageShellProps) {
  const pathname = usePathname() || '';
  const banner = BANNER_META[pathname];

  return (
    <PageShell role="parent" {...rest}>
      {banner && (
        <div className={`yc-page-banner yc-page-banner--${banner.tone}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
            <h1>{banner.title}</h1>
            {titleBeside}
          </div>
          {bannerRight && <div style={{ flexShrink: 0 }}>{bannerRight}</div>}
        </div>
      )}
      {children}
    </PageShell>
  );
}

export default ParentPageShell;
