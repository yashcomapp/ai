'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Bell, Settings, LogOut, Home } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import TopBarTimeTracker from '@/components/TopBarTimeTracker';
import TopBarChatButton from '@/components/chat/TopBarChatButton';
import { useUnreadChatCount } from '@/hooks/useUnreadChatCount';
import { triggerNavStart } from '@/components/NavigationProgressBar';

const formatDeployTimestampIST = (iso?: string): string => {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return '';
  }
};

const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || 'dev';
const DEPLOY_TIMESTAMP = formatDeployTimestampIST(process.env.NEXT_PUBLIC_DEPLOY_TIME);

const getAdminPageTitle = (pathname: string): string => {
  if (pathname === '/admin') return 'Dashboard';
  if (pathname.startsWith('/admin/exam-generator')) return 'Exam Generator';
  if (pathname.startsWith('/admin/exam-report')) return 'Exam Report';
  if (pathname.startsWith('/admin/classroom-test')) return 'Classroom Test & Suites';
  if (pathname.startsWith('/admin/live-exam-monitor')) return 'Live Monitor';
  if (pathname.startsWith('/admin/exams')) return 'Manage Exams';
  if (pathname.startsWith('/admin/create-qb')) return 'Create Question Bank';
  if (pathname.startsWith('/admin/question-mirror')) return 'Question Mirror';
  if (pathname.startsWith('/admin/question-bank')) return 'Question Bank';
  if (pathname.startsWith('/admin/syllabus')) return 'Syllabus Manager';
  if (pathname.startsWith('/admin/students')) return 'Students & Batches';
  if (pathname.startsWith('/admin/batches')) return 'Batches';
  if (pathname.startsWith('/admin/registrations')) return 'Student Registrations';
  if (pathname.startsWith('/admin/attendance')) return 'Daily Attendance Sheet';
  if (pathname.startsWith('/admin/fees')) return 'Fees Manager';
  if (pathname.startsWith('/admin/notices')) return 'Notices & Announcements';
  if (pathname.startsWith('/admin/chat')) return 'Live Chat Workspace';
  if (pathname === '/admin/reports') return 'Classroom Remediation Hub';
  if (pathname.startsWith('/admin/reports/remediation')) return 'Topic Remediation Tracker';
  if (pathname.startsWith('/admin/reports/learning-quotient')) return 'Student Quotient (SQ)';
  if (pathname.startsWith('/admin/reports/daily-practice')) return 'Daily Practice Summary';
  if (pathname.startsWith('/admin/reports/usage')) return 'System Health & Audit';
  if (pathname.startsWith('/admin/reports/login-register')) return 'Login Activity Register';
  if (pathname.startsWith('/admin/integrity-score-manager')) return 'Integrity Score Manager';
  if (pathname.startsWith('/admin/teacher-final-review')) return 'Teacher Final Review';
  if (pathname.startsWith('/admin/settings')) return 'System Settings';
  if (pathname.startsWith('/admin/fault-register')) return 'Fault Register';
  return 'Admin';
};

interface SubmenuItem {
  icon: string;
  en: string;
  url: string;
  action?: string;
}

const ADMIN_SUBMENUS: { [key: string]: SubmenuItem[] } = {
  exams: [
    { icon: '📝', en: 'Create Exam', url: '/admin/exam-generator' },
    { icon: '📚', en: 'All Exams', url: '/admin/exams' },
    { icon: '🔴', en: 'Live Monitor', url: '/admin/live-exam-monitor' },
    { icon: '🏫', en: 'Classroom Test', url: '/admin/classroom-test' }
  ],
  qb: [
    { icon: '📒', en: 'QB', url: '/admin/question-bank' },
    { icon: '🤖', en: 'Create QB (AI)', url: '/admin/create-qb' },
    { icon: '📖', en: 'Syllabus Manager', url: '/admin/syllabus' },
    { icon: '🪞', en: 'Question Mirror', url: '/admin/question-mirror' }
  ],
  manage: [
    { icon: '📢', en: 'Notices Manager', url: '/admin/notices' },
    { icon: '💬', en: 'Live Chat Workspace', url: '/admin/chat' },
    { icon: '📅', en: 'Attendance Sheet', url: '/admin/attendance' },
    { icon: '📣', en: 'Live Class Feedback', url: '/admin/class-feedback' },
    { icon: '📋', en: 'Fault Register', url: '/admin/fault-register' },
    { icon: '🪙', en: 'Fees Manager', url: '/admin/fees' },
    { icon: '👥', en: 'Students & Batches', url: '/admin/students' }
  ],
  reports: [
    { icon: '⚡', en: 'Intervention Queue', url: '/admin/reports' },
    { icon: '📝', en: 'Practice Track Report', url: '/admin/reports/daily-practice' },
    { icon: '🎯', en: 'Topic Remediation', url: '/admin/reports/remediation' },
    { icon: '📊', en: 'Student Quotient (SQ)', url: '/admin/reports/learning-quotient' },
    { icon: '🛡️', en: 'System Health & Audit', url: '/admin/reports/usage' }
  ],
  settings: [
    { icon: '🛡️', en: 'Integrity Scores', url: '/admin/integrity-score-manager' },
    { icon: '⚙️', en: 'Settings Dashboard', url: '/admin/settings' }
  ]
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() || '';
  const { logout } = useAuth();
  const unreadChatCount = useUnreadChatCount('admin', pathname);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const [panelOpen, setPanelOpen] = useState(false);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const hamburgerRef = useRef<HTMLButtonElement | null>(null);

  // Close menus when clicking outside
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        panelRef.current && 
        !panelRef.current.contains(e.target as Node) &&
        hamburgerRef.current &&
        !hamburgerRef.current.contains(e.target as Node)
      ) {
        setPanelOpen(false);
        setActiveSubmenu(null);
      }
    }
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  // Dynamically position flyout submenu neatly beside the active chip
  useEffect(() => {
    const updatePosition = () => {
      if (activeSubmenu && dropdownRef.current && panelOpen && panelRef.current) {
        const btn = document.querySelector(`[data-chip-id="${activeSubmenu}"]`);
        if (btn) {
          const btnRect = btn.getBoundingClientRect();
          const panelRect = panelRef.current.getBoundingClientRect();

          // Place neatly to the left of the main panel (beside it)
          const rightVal = window.innerWidth - panelRect.left + 8;

          // Align the top of the submenu with the top of the clicked chip
          let topVal = btnRect.top;
          const dropdownHeight = dropdownRef.current.offsetHeight || 220;
          const maxTop = window.innerHeight - dropdownHeight - 16;
          
          if (topVal > maxTop) {
            topVal = Math.max(16, maxTop);
          }

          dropdownRef.current.style.right = `${rightVal}px`;
          dropdownRef.current.style.top = `${topVal}px`;
          dropdownRef.current.style.bottom = 'auto';
          dropdownRef.current.style.left = 'auto';
          dropdownRef.current.style.visibility = 'visible';
        }
      }
    };

    // Run immediately and in the next animation frame to ensure accurate DOM dimensions
    updatePosition();
    const frameId = requestAnimationFrame(updatePosition);

    window.addEventListener('resize', updatePosition);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', updatePosition);
    };
  }, [activeSubmenu, panelOpen]);

  useEffect(() => {
    if (panelOpen) {
      // Warm up admin routes in the background
      Object.values(ADMIN_SUBMENUS).flat().forEach(item => {
        if (item.url && item.url !== '#') {
          router.prefetch(item.url);
        }
      });
    }
  }, [panelOpen, router]);

  const handleChipClick = (e: React.MouseEvent, chipId: string) => {
    e.stopPropagation();

    const matchedChip = chips.find(c => c.id === chipId);
    if (matchedChip?.url) {
      triggerNavStart();
      router.push(matchedChip.url);
      setPanelOpen(false);
      setActiveSubmenu(null);
      return;
    }

    if (activeSubmenu === chipId) {
      setActiveSubmenu(null);
      return;
    }
    
    setActiveSubmenu(chipId);
  };

  const handleSubmenuItemClick = (item: SubmenuItem) => {
    if (item.url && item.url !== '#') {
      triggerNavStart();
      router.push(item.url);
    } else {
      alert(`Feature "${item.en}" is legacy or placeholder.`);
    }
    setPanelOpen(false);
    setActiveSubmenu(null);
  };

  const chips: Array<{ id: string; icon: string; en: string; url?: string }> = [
    { id: 'exams', icon: '📚', en: 'Exams' },
    { id: 'qb', icon: '📒', en: 'QB' },
    { id: 'manage', icon: '👥', en: 'Manage' },
    { id: 'faults', icon: '📋', en: 'Faults', url: '/admin/fault-register' },
    { id: 'reports', icon: '📈', en: 'Reports' },
    { id: 'settings', icon: '⚙️', en: 'Settings' }
  ];

  return (
    <div className="page-wrapper admin-shell-layout" style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg)', transform: 'none' }}>
      <style>{`
        /* Laptop-first Permanent Left Sidebar (≥ 1024px) */
        .admin-sidebar {
          width: 232px;
          flex-shrink: 0;
          background: #151820;
          border-right: 1px solid var(--border);
          display: flex;
          flex-direction: column;
          position: sticky;
          top: 0;
          height: 100vh;
          overflow-y: auto;
          padding: 14px 10px 24px;
          gap: 2px;
          z-index: 60;
        }
        .admin-sidebar-section {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.6px;
          text-transform: uppercase;
          color: var(--text-faint);
          padding: 12px 10px 4px;
        }
        .admin-sidebar-link {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 7px 10px;
          border-radius: 999px;
          font-size: 12.5px;
          font-weight: 500;
          color: var(--text-2);
          text-decoration: none;
          border: 1px solid transparent;
          transition: background-color 0.14s ease, color 0.14s ease;
          white-space: nowrap;
        }
        .admin-sidebar-link:hover {
          background: rgba(255, 255, 255, 0.04);
          color: var(--text-white);
        }
        .admin-sidebar-link.active {
          background: var(--yc-nav-active-bg);
          color: var(--text-white);
          font-weight: 600;
          border-color: rgba(255, 255, 255, 0.08);
        }
        .admin-main-col {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          min-height: 100vh;
        }
        .admin-mobile-only {
          display: none;
        }
        @media (max-width: 1023px) {
          .admin-sidebar {
            display: none !important;
          }
          .admin-mobile-only {
            display: inline-flex;
          }
        }
        @media (min-width: 1024px) {
          .nav-hamburger-btn,
          .nav-chip-panel,
          .dropdown-menu-flyout {
            display: none !important;
          }
        }

        /* Floating Hamburger (Mobile < 1024px) */
        .nav-hamburger-btn {
          position: fixed;
          bottom: 16px;
          right: 16px;
          width: 48px;
          height: 48px;
          border-radius: 50%;
          background: var(--surface-popover);
          color: var(--text);
          border: 1.5px solid var(--border-glass);
          box-shadow: var(--shadow-lg);
          font-size: 20px;
          z-index: 10000;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
        }
        .nav-hamburger-btn:hover {
          background: var(--surface-3);
          border-color: var(--border-popover);
          color: var(--primary);
          transform: scale(1.05);
        }
        .nav-hamburger-btn .hb-icon {
          display: inline-block;
          transition: transform .2s ease;
        }
        .nav-hamburger-btn.open .hb-icon {
          transform: rotate(90deg);
        }

        /* Panel layout */
        .nav-chip-panel {
          position: fixed;
          bottom: 74px;
          right: 16px;
          left: auto;
          width: max-content;
          min-width: 150px;
          max-width: 200px;
          display: none;
          flex-direction: column;
          gap: 2px;
          padding: 5px;
          z-index: 10000;
          background: var(--surface-popover);
          border: 1px solid var(--border-popover);
          border-radius: var(--radius);
          box-shadow: var(--shadow-lg);
        }
        .nav-chip-panel.show {
          display: flex;
        }

        /* Nav Item Styles */
        .nav-item {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 8px;
          padding: 7px 10px;
          border-radius: 4px;
          cursor: pointer;
          color: var(--text);
          background: transparent;
          border: none;
          white-space: nowrap;
          width: 100%;
          text-align: left;
          font-family: inherit;
        }
        .nav-item:hover {
          background: var(--bg-soft);
          color: var(--accent);
        }
        .nav-item.active {
          background: var(--accent);
          color: var(--text-white);
        }
        .nav-icon {
          font-size: 16px;
          width: 18px;
          text-align: center;
        }
        .nav-label {
          font-size: 13px;
          font-weight: 500;
        }

        /* Flyout Dropdown Menu */
        .dropdown-menu-flyout {
          position: fixed;
          z-index: 10001;
          background: var(--surface-popover);
          border: 1px solid var(--border-popover);
          border-radius: var(--radius-sm);
          box-shadow: var(--shadow-lg);
          padding: 4px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 140px;
          visibility: hidden;
        }
        .dropdown-item-flyout {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          border-radius: 3px;
          color: var(--text);
        }
        .dropdown-item-flyout:hover {
          background: var(--bg-soft);
          color: var(--accent);
        }

        @media (max-width: 580px) {
          .hide-mobile {
            display: none !important;
          }
        }

      `}</style>

      {/* Laptop-First Matte Obsidian Left Sidebar (all 5 real groups, 1 click to any page) */}
      <aside className="admin-sidebar" aria-label="Admin navigation">
        <Link
          href="/admin"
          onClick={() => triggerNavStart()}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
            padding: '4px 10px 14px',
            textDecoration: 'none',
            borderBottom: '1px solid var(--border-light)',
            marginBottom: '6px',
          }}
        >
          <Image
            src="/logo.png"
            alt="YASHCOM Logo"
            width={28}
            height={28}
            style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
            priority
          />
          <span style={{ fontWeight: 600, fontSize: '1.05rem', letterSpacing: '0.4px', color: 'var(--text-white)' }}>
            YASHCOM
          </span>
        </Link>

        <Link
          href="/admin"
          onClick={() => triggerNavStart()}
          className={`admin-sidebar-link ${pathname === '/admin' ? 'active' : ''}`}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Home size={14} />
            <span>Dashboard</span>
          </span>
        </Link>

        {([
          ['exams', 'Exams'],
          ['qb', 'Question Bank'],
          ['manage', 'Manage'],
          ['reports', 'Reports'],
          ['settings', 'Settings'],
        ] as const).map(([groupId, groupTitle]) => (
          <React.Fragment key={groupId}>
            <div className="admin-sidebar-section">{groupTitle}</div>
            {ADMIN_SUBMENUS[groupId]?.map((item) => {
              const isActive = item.url !== '#' && (pathname === item.url || (item.url !== '/admin/reports' && pathname.startsWith(item.url + '/')));
              return (
                <Link
                  key={item.url}
                  href={item.url}
                  onClick={() => triggerNavStart()}
                  className={`admin-sidebar-link ${isActive ? 'active' : ''}`}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <span style={{ fontSize: '13px', flexShrink: 0 }}>{item.icon}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.en}</span>
                  </span>
                  {item.url === '/admin/chat' && unreadChatCount > 0 && (
                    <span style={{
                      background: '#c47e6e',
                      color: '#111318',
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: '999px',
                      lineHeight: 1.2,
                      flexShrink: 0,
                    }}>
                      {unreadChatCount > 99 ? '99+' : unreadChatCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </React.Fragment>
        ))}
      </aside>

      {/* Main Column (Slim Top Header + Workspace) */}
      <div className="admin-main-col">
      {/* Slim Universal Top Header Bar for all Admin Pages */}
      <header className="page-header" style={{ 
        padding: '10px 18px', 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        borderRadius: '0',
        borderBottom: '1px solid var(--border-light)',
        background: 'rgba(17, 19, 24, 0.94)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        position: 'sticky',
        top: 0,
        zIndex: 50
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0, minWidth: 0 }}>
          <div 
            className="admin-mobile-only"
            onClick={() => { triggerNavStart(); router.push('/admin'); }}
            onMouseEnter={() => router.prefetch('/admin')}
            style={{ alignItems: 'center', gap: '8px', cursor: 'pointer', flexShrink: 0 }}
          >
            <Image 
              src="/logo.png" 
              alt="YASHCOM Logo" 
              width={24} 
              height={24} 
              style={{ borderRadius: '50%', objectFit: 'cover' }} 
              priority
            />
            <span style={{ fontWeight: 600, fontSize: '1.05rem', letterSpacing: '0.3px', color: 'var(--text-white)' }}>
              YASHCOM
            </span>
          </div>

          <span 
            className="hide-mobile"
            style={{ 
              fontWeight: 600, 
              fontSize: '0.98rem', 
              color: 'var(--text-white)', 
              whiteSpace: 'nowrap', 
              overflow: 'hidden', 
              textOverflow: 'ellipsis',
              letterSpacing: '-0.01em'
            }}
          >
            {getAdminPageTitle(pathname)}
          </span>

          <span
            className="hide-mobile"
            title={`Build ${APP_VERSION}${DEPLOY_TIMESTAMP ? ` • Deployed ${DEPLOY_TIMESTAMP} IST` : ''}`}
            style={{
              fontSize: '10.5px',
              fontWeight: 600,
              color: 'var(--text-muted)',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              padding: '2px 7px',
              whiteSpace: 'nowrap',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              letterSpacing: '0.2px',
              flexShrink: 0
            }}
          >
            {APP_VERSION}{DEPLOY_TIMESTAMP ? ` · ${DEPLOY_TIMESTAMP}` : ''}
          </span>
        </div>

        <div className="page-header-actions" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <TopBarTimeTracker />

          {/* Notices */}
          <button 
            className="page-header-btn" 
            onClick={() => { triggerNavStart(); router.push('/admin/notices'); }}
            onMouseEnter={() => router.prefetch('/admin/notices')}
            title="Notices & Announcements"
            style={{ 
              background: pathname === '/admin/notices' ? 'var(--warning-bg)' : 'rgba(255,255,255,0.05)', 
              border: pathname === '/admin/notices' ? '1px solid var(--warning)' : '1px solid var(--border)', 
              borderRadius: '50%', 
              width: '36px', 
              height: '36px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              cursor: 'pointer',
              color: 'var(--text)',
              flexShrink: 0
            }}
          >
            <Bell size={16} color="var(--warning)" />
          </button>

          {/* Live Chat with Unread Badge Counter */}
          <TopBarChatButton role="admin" chatUrl="/admin/chat" count={unreadChatCount} />

          {/* Settings */}
          <button 
            className="page-header-btn" 
            onClick={() => { triggerNavStart(); router.push('/admin/settings'); }}
            onMouseEnter={() => router.prefetch('/admin/settings')}
            title="Admin Settings"
            style={{ 
              background: pathname === '/admin/settings' ? 'var(--surface-3)' : 'rgba(255,255,255,0.05)', 
              border: pathname === '/admin/settings' ? '1px solid var(--accent)' : '1px solid var(--border)', 
              borderRadius: '50%', 
              width: '36px', 
              height: '36px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              cursor: 'pointer',
              color: 'var(--text)',
              flexShrink: 0
            }}
          >
            <Settings size={16} color="var(--text-muted)" />
          </button>

          {/* Logout Button */}
          <button 
            className="page-header-btn"
            onClick={logout} 
            style={{ 
              background: 'rgba(255,255,255,0.05)', 
              border: '1px solid var(--border)', 
              borderRadius: '50%', 
              width: '36px', 
              height: '36px', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              color: 'var(--danger)', 
              cursor: 'pointer',
              flexShrink: 0
            }} 
            title="Logout"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Main Administrative Pages Workspace */}
      <div style={{ 
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        paddingBottom: pathname === '/admin/chat' ? '0' : '40px',
        overflow: pathname === '/admin/chat' ? 'hidden' : undefined
      }}>
        {children}
      </div>
      </div>

      {/* Floating Hamburger Menu & Overlay Panels (Rendered directly in document.body via Portal) */}
      {mounted && pathname !== '/admin/chat' && createPortal(
        <>
          <button 
            ref={hamburgerRef}
            className={`nav-hamburger-btn ${panelOpen ? 'open' : ''}`}
            onClick={() => { setPanelOpen(!panelOpen); setActiveSubmenu(null); }}
            aria-label="Toggle Menu"
          >
            <span className="hb-icon">☰</span>
          </button>

          {/* Menu Panel */}
          <div 
            ref={panelRef}
            className={`nav-chip-panel ${panelOpen ? 'show' : ''}`}
          >
            {chips.map(c => {
              const isCurrentActive = activeSubmenu === c.id;
              const hasChatUnread = c.id === 'manage' && unreadChatCount > 0;
              return (
                <button 
                  key={c.id}
                  data-chip-id={c.id}
                  className={`nav-item ${isCurrentActive ? 'active' : ''}`}
                  onClick={(e) => handleChipClick(e, c.id)}
                  onMouseEnter={() => {
                    if (c.url) router.prefetch(c.url);
                    ADMIN_SUBMENUS[c.id]?.forEach(s => {
                      if (s.url && s.url !== '#') router.prefetch(s.url);
                    });
                  }}
                  style={{ position: 'relative' }}
                >
                  <span className="nav-icon">{c.icon}</span>
                  <span className="nav-label">{c.en}</span>
                  {hasChatUnread && (
                    <span 
                      style={{
                        position: 'absolute',
                        top: '4px',
                        right: '6px',
                        background: '#e07070',
                        color: '#fff',
                        fontSize: '9px',
                        fontWeight: 800,
                        padding: '1px 5px',
                        borderRadius: '8px',
                        lineHeight: 1
                      }}
                    >
                      {unreadChatCount > 99 ? '99+' : unreadChatCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Flyout Submenu Dropdown */}
          {panelOpen && activeSubmenu && (
            <div 
              ref={dropdownRef}
              className="dropdown-menu-flyout"
            >
              {ADMIN_SUBMENUS[activeSubmenu]?.map((item, idx) => (
                <div 
                  key={idx}
                  className="dropdown-item-flyout"
                  onClick={() => handleSubmenuItemClick(item)}
                  onMouseEnter={() => {
                    if (item.url && item.url !== '#') router.prefetch(item.url);
                  }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>{item.icon}</span>
                    <span>{item.en}</span>
                  </div>
                  {item.url === '/admin/chat' && unreadChatCount > 0 && (
                    <span 
                      style={{
                        background: '#e07070',
                        color: '#ffffff',
                        fontSize: '10px',
                        fontWeight: 800,
                        padding: '2px 6px',
                        borderRadius: '8px',
                        lineHeight: 1,
                        marginLeft: '8px'
                      }}
                    >
                      {unreadChatCount > 99 ? '99+' : unreadChatCount}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </>,
        document.body
      )}
    </div>
  );
}
