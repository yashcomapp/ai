'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { MessageCircle, ArrowLeft, Info } from 'lucide-react';
import { PageHeaderBar } from '@/components/common/PageShell';

interface ChatDisabledNoticeProps {
  role: 'student' | 'parent';
}

export default function ChatDisabledNotice({ role }: ChatDisabledNoticeProps) {
  const router = useRouter();
  const dashboardPath = role === 'parent' ? '/parent' : '/student';

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        color: 'var(--text)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <PageHeaderBar role={role} backHref={dashboardPath}>
        <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)' }}>
          Class Communication
        </span>
      </PageHeaderBar>

      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px 16px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '480px',
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '28px 24px',
            boxShadow: 'var(--shadow-md, 0 10px 30px rgba(0,0,0,0.15))',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              background: 'rgba(34, 197, 94, 0.14)',
              border: '1px solid rgba(34, 197, 94, 0.35)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
            }}
          >
            <MessageCircle size={30} color="#22c55e" />
          </div>

          <h1
            style={{
              margin: '0 0 10px',
              fontSize: '20px',
              fontWeight: 800,
              color: 'var(--text)',
              lineHeight: 1.3,
            }}
          >
            In-App Chat Temporarily Disabled
          </h1>

          <p
            style={{
              margin: '0 0 14px',
              fontSize: '14px',
              color: 'var(--text-secondary, var(--text-muted))',
              lineHeight: 1.6,
            }}
          >
            The in-app chat feature is currently disabled for students and parents. Please use your
            official <strong style={{ color: '#22c55e' }}>Class WhatsApp Group</strong> for all
            class updates, doubts, and communication with teachers.
          </p>

          {role === 'parent' && (
            <p
              style={{
                margin: '0 0 16px',
                fontSize: '13px',
                color: 'var(--text-muted)',
                lineHeight: 1.5,
              }}
            >
              कृपया सभी कक्षा सूचनाओं और शिक्षकों से संवाद के लिए अपने{' '}
              <strong style={{ color: '#22c55e' }}>क्लास व्हाट्सएप ग्रुप (Class WhatsApp Group)</strong>{' '}
              का उपयोग करें।
            </p>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '10px',
              textAlign: 'left',
              background: 'rgba(34, 197, 94, 0.08)',
              border: '1px solid rgba(34, 197, 94, 0.25)',
              borderRadius: 'var(--radius-sm)',
              padding: '12px 14px',
              marginBottom: '20px',
              fontSize: '12.5px',
              color: 'var(--text)',
              lineHeight: 1.5,
            }}
          >
            <Info size={16} color="#22c55e" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>
              If you are not yet added to your Class WhatsApp Group, please contact the academy
              office or your batch coordinator.
            </span>
          </div>

          <button
            type="button"
            onClick={() => router.push(dashboardPath)}
            style={{
              width: '100%',
              padding: '11px 16px',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: 'var(--primary)',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
