'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { PageShell, PageShellProps } from '@/components/common/PageShell';

export type ParentPageShellProps = Omit<PageShellProps, 'role'>;

const BANNER_META: Record<string, { title: string; subtitle: string; tone: 'navy' | 'plum' | 'sage' | 'terra' }> = {
  '/parent/learning': {
    title: 'Progress',
    subtitle: 'Subject mastery, chapter strength, and practice activity',
    tone: 'navy',
  },
  '/parent/attendance': {
    title: 'Attendance',
    subtitle: 'Daily class presence, leave records, and monthly summary',
    tone: 'sage',
  },
  '/parent/fees': {
    title: 'Fees',
    subtitle: 'Fee package, installments, dues, and payment receipts',
    tone: 'terra',
  },
  '/parent/review': {
    title: 'Review & Check-in',
    subtitle: 'Pending exam sign-offs, reflections, and acknowledgments',
    tone: 'plum',
  },
};

export function ParentPageShell({ children, ...rest }: ParentPageShellProps) {
  const pathname = usePathname() || '';
  const banner = BANNER_META[pathname];

  return (
    <PageShell role="parent" {...rest}>
      {banner && (
        <div className={`yc-page-banner yc-page-banner--${banner.tone}`}>
          <h1>{banner.title}</h1>
          <p>{banner.subtitle}</p>
        </div>
      )}
      {children}
    </PageShell>
  );
}

export default ParentPageShell;
