'use client';

import React, { useState, useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import TopBarTimeTracker from '@/components/TopBarTimeTracker';
import { db } from '@/lib/firebase/firestore';
import { doc, getDoc } from 'firebase/firestore';

import { Bell, Settings, LogOut } from 'lucide-react';
import Image from 'next/image';
import { isStudentBlockedByCurfew, isCurfewBypassed } from '@/lib/curfew';
import { triggerNavStart } from '@/components/NavigationProgressBar';
import ModernBottomNav from '@/components/common/ModernBottomNav';

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const { user, logout } = useAuth();
  const [curfewActive, setCurfewActive] = useState(false);
  const [maintenance, setMaintenance] = useState<{ active: boolean; message: string } | null>(null);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    const CACHE_KEY = 'yc_systemAccess_cache';
    const CACHE_TTL_MS = 180000; // 3 minutes

    const applySystemAccess = (data: any | null) => {
      if (cancelled) return;
      const currentUser = userRef.current;
      const isBypassed = isCurfewBypassed(currentUser?.email, currentUser);

      if (data && !isBypassed && data.maintenanceMode && data.blockedRoles?.includes('student')) {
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
  }, []);

  useEffect(() => {
    const getOfficialTime = () => {
      const serverTimeStr = sessionStorage.getItem('yc_serverTime');
      const loadPerfStr = sessionStorage.getItem('yc_loadPerformanceTime');
      if (serverTimeStr && loadPerfStr) {
        const serverTime = parseInt(serverTimeStr);
        const loadPerf = parseFloat(loadPerfStr);
        const elapsed = performance.now() - loadPerf;
        return serverTime + elapsed;
      }
      return Date.now();
    };

    const checkCurfew = () => {
      const actualTime = getOfficialTime();
      setCurfewActive(isStudentBlockedByCurfew(user?.email, user, actualTime));
    };

    checkCurfew();
    const interval = setInterval(checkCurfew, 60000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkCurfew();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user]);

  // Hide the menu entirely during active exam taking or proctored practice sessions
  const isTakingExam = pathname.includes('/take-exam') || pathname.includes('/take-subjective-exam') || pathname.includes('/student/topic');

  if (isTakingExam) {
    return <>{children}</>;
  }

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

  if (curfewActive) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)', padding: '24px' }}>
        <div className="card glass" style={{ maxWidth: '480px', width: '100%', padding: '32px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '20px', background: 'var(--surface)' }}>
          <span style={{ fontSize: '3rem' }}>🌙</span>
          <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: 'var(--accent)' }}>Night Curfew Active</h2>
          <p style={{ margin: 0, fontSize: '14px', lineHeight: '1.6', color: 'var(--text)' }}>
            The platform is closed for students between <strong>10:30 PM</strong> and <strong>5:00 AM IST</strong> to promote healthy sleep habits. Please rest well and return tomorrow!
          </p>
          <button className="btn btn-secondary" onClick={logout} style={{ marginTop: '10px', height: '40px', fontWeight: 700 }}>
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <style>{`
        @media (max-width: 580px) {
          .hide-mobile {
            display: none !important;
          }
          .page-header-logo-text {
            display: none !important;
          }
        }
      `}</style>

      {/* Seamless Borderless Floating Header (matches modern bento language) */}
      <header className="page-header" style={{ 
        padding: '12px 16px 4px', 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        maxWidth: '1000px',
        width: '100%',
        margin: '0 auto',
        borderBottom: 'none',
        background: 'transparent',
        zIndex: 100
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, minWidth: 0 }}>
          <div 
            onClick={() => { triggerNavStart(); router.push('/student'); }} 
            onMouseEnter={() => router.prefetch('/student')}
            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', minWidth: 0 }}
          >
            <Image 
              src="/logo.png" 
              alt="YASHCOM Logo" 
              width={pathname === '/student' ? 38 : 26}
              height={pathname === '/student' ? 38 : 26}
              style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} 
              priority
            />
            {pathname === '/student' ? (
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <span style={{ fontWeight: 600, fontSize: '1.15rem', letterSpacing: '-0.02em', color: 'var(--text-white)', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  Hi, {(user?.name || 'Student').split(' ')[0]}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {(user as any)?.className || 'Student Portal'}
                </span>
              </div>
            ) : (
              <span className="page-header-logo-text" style={{ fontWeight: 600, fontSize: '1.05rem', letterSpacing: '0.3px', color: 'var(--text-white)' }}>
                YASHCOM
              </span>
            )}
          </div>
        </div>

        <div className="page-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <TopBarTimeTracker />

          {/* Notifications Button */}
          <button 
            className="page-header-btn" 
            onClick={() => { triggerNavStart(); router.push('/student/notifications'); }} 
            onMouseEnter={() => router.prefetch('/student/notifications')}
            title="Notifications"
            style={{ 
              background: pathname === '/student/notifications' ? 'var(--accent-soft)' : 'var(--surface-2)', 
              border: '1px solid var(--border)', 
              borderRadius: '50%', 
              width: '38px', 
              height: '38px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              cursor: 'pointer',
              color: pathname === '/student/notifications' ? 'var(--accent)' : 'var(--text)',
              flexShrink: 0
            }}
          >
            <Bell size={17} />
          </button>

          {/* Profile & Settings (includes Fees & Sign Out) */}
          <button 
            className="page-header-btn" 
            onClick={() => { triggerNavStart(); router.push('/student/settings'); }} 
            onMouseEnter={() => router.prefetch('/student/settings')}
            title="Profile, Fees & Settings"
            style={{ 
              background: pathname === '/student/settings' ? 'var(--accent-soft)' : 'var(--surface-2)', 
              border: '1px solid var(--border)', 
              borderRadius: '50%', 
              width: '38px', 
              height: '38px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              cursor: 'pointer',
              color: pathname === '/student/settings' ? 'var(--accent)' : 'var(--text)',
              flexShrink: 0
            }}
          >
            <Settings size={17} />
          </button>

          {/* Logout */}
          <button 
            className="page-header-btn"
            onClick={logout}
            title="Logout"
            style={{ 
              background: 'var(--surface-2)', 
              border: '1px solid var(--border)', 
              borderRadius: '50%', 
              width: '38px', 
              height: '38px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              cursor: 'pointer',
              color: 'var(--danger)',
              flexShrink: 0
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>

      {/* Children workspace content */}
      <div className={/\/take-(subjective-)?exam|\/topic|\/chat/.test(pathname) ? undefined : 'yc-has-bottom-nav'} style={{ flex: 1, display: 'flex', flexDirection: 'column', paddingBottom: '40px' }}>
        {children}
      </div>
      <ModernBottomNav role="student" />
    </div>
  );
}
