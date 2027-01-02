'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';

export const ADMIN_REPORT_TABS = [
  { href: '/admin/reports', label: '⚡ Classroom Remediation Hub', exact: true },
  { href: '/admin/reports/daily-practice', label: '📝 Practice Track Report', exact: false },
  { href: '/admin/reports/remediation', label: '🎯 Topic Remediation Tracker', exact: false },
  { href: '/admin/reports/learning-quotient', label: '📊 Student Quotient (SQ)', exact: false },
  { href: '/admin/reports/student-360', label: '📲 Student 360° & WA Loop', exact: false },
  { href: '/admin/reports/usage', label: '🛡️ System Health & Audit', exact: false },
] as const;

interface AdminReportsTabBarProps {
  maxWidth?: string;
  padding?: string;
  className?: string;
  noWrapper?: boolean;
}

export default function AdminReportsTabBar({
  maxWidth = '1400px',
  padding = '8px 16px 0 16px',
  className = '',
  noWrapper = false,
}: AdminReportsTabBarProps) {
  const router = useRouter();
  const pathname = usePathname() || '';

  const nav = (
    <nav
      aria-label="Admin reports navigation"
      style={{
        display: 'flex',
        gap: '14px',
        borderBottom: '1px solid var(--border-light)',
        paddingBottom: '6px',
        overflowX: 'auto',
      }}
    >
      {ADMIN_REPORT_TABS.map((tab) => {
        const isActive = tab.exact
          ? pathname === tab.href
          : pathname.startsWith(tab.href);

        return (
          <span
            key={tab.href}
            role="button"
            tabIndex={0}
            onClick={() => router.push(tab.href)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                router.push(tab.href);
              }
            }}
            style={{
              fontSize: '12px',
              fontWeight: isActive ? 700 : 600,
              color: isActive ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
              paddingBottom: '4px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {tab.label}
          </span>
        );
      })}
    </nav>
  );

  if (noWrapper) return nav;

  return (
    <div
      className={className || undefined}
      style={{ maxWidth, width: '100%', margin: '0 auto', padding }}
    >
      {nav}
    </div>
  );
}
