'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  BookOpen,
  ClipboardCheck,
  FileText,
  Video,
  BarChart3,
  CreditCard,
  type LucideIcon,
} from 'lucide-react';

interface NavEntry {
  href: string;
  label: string;
  Icon: LucideIcon;
  matchPrefix?: string;
  hashTarget?: string;
}

const NAV_BY_ROLE: Record<'student' | 'parent', NavEntry[]> = {
  student: [
    { href: '/student', label: 'Home', Icon: Home },
    { href: '/student/learning', label: 'Learn', Icon: BookOpen, matchPrefix: '/student/learning' },
    { href: '/student#exams', label: 'Exams', Icon: FileText, hashTarget: 'exams' },
    { href: '/student/results', label: 'Results', Icon: ClipboardCheck, matchPrefix: '/student/results' },
  ],
  parent: [
    { href: '/parent', label: 'Home', Icon: Home },
    { href: '/parent/review', label: 'Review', Icon: Video, matchPrefix: '/parent/review' },
    { href: '/parent/learning', label: 'Progress', Icon: BarChart3, matchPrefix: '/parent/learning' },
    { href: '/parent/fees', label: 'Fees', Icon: CreditCard, matchPrefix: '/parent/fees' },
  ],
};

// Hide floating bottom nav on distraction-free exam, practice, and chat screens
const HIDDEN_PATTERN = /\/take-(subjective-)?exam|\/topic|\/chat/;

export default function ModernBottomNav({ role }: { role: 'student' | 'parent' }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const [examsFocused, setExamsFocused] = React.useState(false);

  React.useEffect(() => {
    const syncHash = () => {
      setExamsFocused(pathname === '/student' && window.location.hash === '#exams');
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [pathname]);

  if (HIDDEN_PATTERN.test(pathname)) return null;

  const items = NAV_BY_ROLE[role];

  const scrollToExams = () => {
    const el = document.getElementById('exams');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        window.history.replaceState(null, '', '/student#exams');
      } catch {}
      setExamsFocused(true);
      return true;
    }
    return false;
  };

  return (
    <nav className="yc-bottom-nav" aria-label={`${role} navigation`}>
      {items.map(({ href, label, Icon, matchPrefix, hashTarget }) => {
        const isActive = hashTarget
          ? examsFocused
          : matchPrefix
            ? pathname.startsWith(matchPrefix)
            : pathname === href && !examsFocused;

        const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
          if (hashTarget === 'exams') {
            if (pathname === '/student') {
              e.preventDefault();
              scrollToExams();
            } else {
              e.preventDefault();
              router.push('/student#exams');
              // Retry briefly after route transition mounts StudentDashboardClient
              let attempts = 0;
              const timer = window.setInterval(() => {
                attempts += 1;
                if (scrollToExams() || attempts >= 20) {
                  window.clearInterval(timer);
                }
              }, 100);
            }
          } else if (href === '/student' && pathname === '/student') {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            try {
              window.history.replaceState(null, '', '/student');
            } catch {}
            setExamsFocused(false);
          }
        };

        return (
          <Link
            key={href}
            href={href}
            onClick={handleClick}
            className="yc-bottom-nav-item"
            aria-label={label}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={19} />
            {isActive && <span>{label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
