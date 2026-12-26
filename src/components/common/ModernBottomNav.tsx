'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
}

const NAV_BY_ROLE: Record<'student' | 'parent', NavEntry[]> = {
  student: [
    { href: '/student', label: 'Home', Icon: Home },
    { href: '/student/learning', label: 'Learn', Icon: BookOpen, matchPrefix: '/student/learning' },
    { href: '/student/exams', label: 'Exams', Icon: FileText, matchPrefix: '/student/exams' },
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
  if (HIDDEN_PATTERN.test(pathname)) return null;

  const items = NAV_BY_ROLE[role];

  return (
    <nav className="yc-bottom-nav" aria-label={`${role} navigation`}>
      {items.map(({ href, label, Icon, matchPrefix }) => {
        const isActive = matchPrefix ? pathname.startsWith(matchPrefix) : pathname === href;
        return (
          <Link
            key={href}
            href={href}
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
