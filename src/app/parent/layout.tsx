'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase/firestore';
import { doc, getDoc } from 'firebase/firestore';
import { isCurfewBypassed } from '@/lib/curfew';
import ModernBottomNav from '@/components/common/ModernBottomNav';

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname() || '';
  const hideNav = /\/chat/.test(pathname);
  const [maintenance, setMaintenance] = useState<{ active: boolean; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const CACHE_KEY = 'yc_systemAccess_cache';
    const CACHE_TTL_MS = 180000; // 3 minutes

    const applySystemAccess = (data: any | null) => {
      if (cancelled) return;
      const isBypassed = isCurfewBypassed(user?.email, user);

      if (data && !isBypassed && data.maintenanceMode && data.blockedRoles?.includes('parent')) {
        setMaintenance({
          active: true,
          message: data.message || 'The system is undergoing scheduled maintenance. Access will be restored shortly.'
        });
      } else {
        setMaintenance(null);
      }
    };

    const loadSystemAccess = async () => {
      try {
        const cachedRaw = sessionStorage.getItem(CACHE_KEY);
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw);
          if (cached && typeof cached.ts === 'number' && (Date.now() - cached.ts) < CACHE_TTL_MS) {
            applySystemAccess(cached.data);
            return;
          }
        }
      } catch {}

      try {
        const snapshot = await getDoc(doc(db, 'config', 'systemAccess'));
        const data = snapshot.exists() ? snapshot.data() : null;
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
        } catch {}
        applySystemAccess(data);
      } catch {}
    };

    loadSystemAccess();

    return () => {
      cancelled = true;
    };
  }, [user]);

  if (maintenance?.active) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)', padding: '24px' }}>
        <div className="card glass" style={{ maxWidth: '480px', width: '100%', padding: '32px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '20px', background: 'var(--surface)' }}>
          <span style={{ fontSize: '3rem' }}>🛠️</span>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: 'var(--accent)' }}>System Under Maintenance</h2>
          <p style={{ margin: 0, fontSize: '14px', lineHeight: '1.6', color: 'var(--text)' }}>
            {maintenance.message}
          </p>
          <button className="btn btn-secondary" onClick={logout} style={{ marginTop: '10px', height: '40px', fontWeight: 700 }}>
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={hideNav ? undefined : 'yc-has-bottom-nav'} style={{ minHeight: '100vh' }}>
        {children}
      </div>
      <ModernBottomNav role="parent" />
    </>
  );
}
