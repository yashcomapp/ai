'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { PageShell, PageShellProps } from '@/components/common/PageShell';

export type ParentPageShellProps = Omit<PageShellProps, 'role'>;

const BANNER_META: Record<string, { title: string; tone: 'navy' | 'plum' | 'sage' | 'terra' }> = {
  '/parent/learning': { title: 'Progress', tone: 'navy' },
  '/parent/attendance': { title: 'Attendance', tone: 'sage' },
  '/parent/fees': { title: 'Fees', tone: 'terra' },
  '/parent/review': { title: 'Review', tone: 'plum' },
};

export function ParentPageShell({ children, ...rest }: ParentPageShellProps) {
  const pathname = usePathname() || '';
  const banner = BANNER_META[pathname];

  return (
    <PageShell role="parent" {...rest}>
      {banner && (
        <div className={`yc-page-banner yc-page-banner--${banner.tone}`}>
          <h1>{banner.title}</h1>
        </div>
      )}
      {children}
    </PageShell>
  );
}

export default ParentPageShell;
