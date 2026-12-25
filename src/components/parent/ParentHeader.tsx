'use client';

import React from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Bell, LogOut } from 'lucide-react';
import { triggerNavStart } from '@/components/NavigationProgressBar';

interface ParentHeaderProps {
  pendingReviewsCount: number;
  onOpenNotifications: () => void;
  onLogout: () => void;
  count?: number;
}

export const ParentHeader = React.memo(function ParentHeader({
  pendingReviewsCount,
  onOpenNotifications,
  onLogout,
  count
}: ParentHeaderProps) {
  const router = useRouter();

  return (
    <div className="page-header" style={{ 
      padding: '12px 16px 4px', 
      display: 'flex', 
      justifyContent: 'space-between', 
      alignItems: 'center', 
      maxWidth: '1000px',
      width: '100%',
      margin: '0 auto',
      borderBottom: 'none',
      background: 'transparent'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div 
          onClick={() => { triggerNavStart(); router.push('/parent'); }} 
          onMouseEnter={() => router.prefetch('/parent')}
          style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
        >
          <Image 
            src="/logo.png" 
            alt="YASHCOM Logo" 
            width={28}
            height={28}
            style={{ borderRadius: '50%', objectFit: 'cover' }} 
            priority
          />
          <span style={{ fontWeight: 900, fontSize: '1.2rem', letterSpacing: '0.5px', color: 'var(--text)' }}>
            YASHCOM
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Notifications Bell Icon Button */}
        <button 
          onClick={onOpenNotifications}
          style={{ 
            position: 'relative', 
            background: 'var(--surface-2)', 
            border: '1px solid var(--border)', 
            borderRadius: '50%', 
            width: '38px', 
            height: '38px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            color: 'var(--text)', 
            cursor: 'pointer'
          }}
          title="Notifications"
        >
          <Bell size={17} />
          {pendingReviewsCount > 0 && (
            <span style={{
              position: 'absolute',
              top: '-2px',
              right: '-2px',
              background: 'var(--danger)',
              color: 'white',
              fontSize: '10px',
              fontWeight: 700,
              width: '18px',
              height: '18px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid var(--bg)'
            }}>
              {pendingReviewsCount}
            </span>
          )}
        </button>

        {/* Logout */}
        <button 
          onClick={onLogout} 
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
            cursor: 'pointer'
          }}
          title="Logout"
        >
          <LogOut size={17} />
        </button>
      </div>
    </div>
  );
});
