'use client';

import React from 'react';
import Image from 'next/image';
import { ChevronDown } from 'lucide-react';
import { Child } from './types';

interface ParentChildBarProps {
  isLoading: boolean;
  userName?: string | null;
  userDisplayName?: string | null;
  greeting: string;
  childrenList: Child[];
  selectedChildCode: string;
  onSelectChild: (studentCode: string) => void;
}

export const ParentChildBar = React.memo(function ParentChildBar({
  isLoading,
  childrenList,
  selectedChildCode,
  onSelectChild
}: ParentChildBarProps) {
  if (isLoading) {
    return (
      <div className="skeleton-blink" style={{
        width: '190px',
        height: '42px',
        borderRadius: '999px',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        marginBottom: '12px'
      }} />
    );
  }

  if (!childrenList || childrenList.length === 0) return null;

  const active = childrenList.find(c => c.studentCode === selectedChildCode) || childrenList[0];
  const classLabel = (() => {
    if (active?.className && active.className.trim()) {
      return active.className.startsWith('Class') ? active.className : `Class ${active.className}`;
    }
    if ((active as any)?.class) {
      return String((active as any).class).startsWith('Class') ? String((active as any).class) : `Class ${(active as any).class}`;
    }
    return 'Student';
  })();
  const firstName = (active?.name || 'Student').split(' ')[0];

  return (
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '10px' }}>
      <div style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '9px',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '999px',
        padding: '5px 14px 5px 5px',
      }}>
        <Image
          src="/logo.png"
          alt="YASHCOM"
          width={32}
          height={32}
          style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
        />
        <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-white)', whiteSpace: 'nowrap' }}>
          {firstName}, {classLabel}
        </span>
        {childrenList.length > 1 && (
          <ChevronDown size={15} color="var(--text-muted)" />
        )}
        {childrenList.length > 1 && (
          <select
            value={selectedChildCode}
            onChange={(e) => onSelectChild(e.target.value)}
            aria-label="Select child"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0,
              cursor: 'pointer',
            }}
          >
            {childrenList.map((child) => {
              const cls = child.className || ((child as any).class ? `Class ${(child as any).class}` : '');
              return (
                <option key={child.studentCode} value={child.studentCode} style={{ background: 'var(--surface)', color: 'var(--text)' }}>
                  {child.name}{cls ? ` (${cls})` : ''}
                </option>
              );
            })}
          </select>
        )}
      </div>
    </div>
  );
});
