'use client';

import React from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowLeft, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export interface PageHeaderBarProps {
  role?: 'student' | 'parent' | 'admin';
  backHref?: string;
  background?: string;
  zIndex?: number;
  logoutIcon?: 'door' | 'svg';
  maxWidth?: string;
  children?: React.ReactNode;
}

export function PageHeaderBar({
  role = 'student',
  backHref,
  zIndex = 10,
  maxWidth = '1000px',
  children
}: PageHeaderBarProps) {
  const router = useRouter();
  const { logout } = useAuth();
  const targetBack = backHref || (role === 'parent' ? '/parent' : role === 'admin' ? '/admin' : '/student');

  return (
    <header
      className="page-header"
      style={{
        padding: '12px 16px 4px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        maxWidth,
        width: '100%',
        margin: '0 auto',
        borderBottom: 'none',
        background: 'transparent',
        zIndex
      }}
    >
      <div className="page-header-left" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <button
          type="button"
          onClick={() => router.push(targetBack)}
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            cursor: 'pointer',
            width: '38px',
            height: '38px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '50%',
            flexShrink: 0,
          }}
          title="Back to Dashboard"
          aria-label="Back to Dashboard"
        >
          <ArrowLeft size={17} />
        </button>
        <div
          onClick={() => router.push(targetBack)}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
        >
          <Image
            src="/logo.png"
            alt="YASHCOM"
            width={26}
            height={26}
            style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
          />
          <span style={{ fontWeight: 600, fontSize: '1.05rem', letterSpacing: '0.3px', color: 'var(--text-white)' }}>
            YASHCOM
          </span>
        </div>
      </div>

      <div className="page-header-right" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {children}
        <button
          type="button"
          onClick={() => logout()}
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            borderRadius: '50%',
            width: '38px',
            height: '38px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--danger)',
            cursor: 'pointer',
            flexShrink: 0,
          }}
          title="Logout"
          aria-label="Logout"
        >
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}

export interface PageShellProps {
  children: React.ReactNode;
  role?: 'student' | 'parent' | 'admin';
  maxWidth?: string;
  backHref?: string;
}

export function PageShell({
  children,
  role = 'student',
  maxWidth = '960px',
  backHref
}: PageShellProps) {
  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <PageHeaderBar role={role} backHref={backHref} maxWidth={maxWidth} />

      <main style={{ flex: 1, padding: '8px 12px 24px', maxWidth, width: '100%', margin: '0 auto' }}>
        {children}
      </main>
    </div>
  );
}
