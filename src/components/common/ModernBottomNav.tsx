'use client';

import React, { useEffect, useRef } from 'react';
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

// Hide floating bottom nav & disable swipe navigation on distraction-free exam, practice, and chat screens
const HIDDEN_PATTERN = /\/take-(subjective-)?exam|\/topic|\/chat/;

function isSwipeIgnoredTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('input, textarea, select, table, [data-no-swipe], [role="dialog"]')) {
    return true;
  }
  // Ignore gestures starting inside a horizontally scrollable strip/container
  let node: HTMLElement | null = target;
  while (node && node !== document.body) {
    if (node.scrollWidth > node.clientWidth + 4) {
      const ovX = window.getComputedStyle(node).overflowX;
      if (ovX === 'auto' || ovX === 'scroll') return true;
    }
    node = node.parentElement;
  }
  return false;
}

export default function ModernBottomNav({ role }: { role: 'student' | 'parent' }) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const touchStartRef = useRef<{ x: number; y: number; ignored: boolean } | null>(null);
  const disabled = HIDDEN_PATTERN.test(pathname);
  const items = NAV_BY_ROLE[role];

  const activeIndex = items.findIndex(({ href, matchPrefix }) =>
    matchPrefix ? pathname.startsWith(matchPrefix) : pathname === href
  );

  // Horizontal swipe navigation between bottom-nav tabs
  useEffect(() => {
    if (disabled || activeIndex === -1) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        touchStartRef.current = null;
        return;
      }
      const t = e.touches[0];
      touchStartRef.current = {
        x: t.clientX,
        y: t.clientY,
        ignored: isSwipeIgnoredTarget(e.target),
      };
    };

    const onTouchEnd = (e: TouchEvent) => {
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (!start || start.ignored || e.changedTouches.length !== 1) return;

      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;

      // Require clear, intentional horizontal swipe
      if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 1.8) return;

      const nextIndex = dx < 0 ? activeIndex + 1 : activeIndex - 1;
      if (nextIndex >= 0 && nextIndex < items.length) {
        router.push(items[nextIndex].href);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [disabled, activeIndex, items, router]);

  if (disabled) return null;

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
