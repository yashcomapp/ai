'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import { createTokenFetcher } from '@/lib/swrFetcher';
import { ParentPageShell } from '@/components/parent';
import UnifiedFeesView from '@/components/fees/UnifiedFeesView';

function ParentFeesContent() {
  const { firebaseUser, user } = useAuth();
  const searchParams = useSearchParams();

  const parentCodes: string[] = Array.isArray((user as any)?.studentCodes)
    ? (user as any).studentCodes
    : (user as any)?.studentCode
      ? [(user as any).studentCode]
      : [];
  const defaultCode = searchParams.get('studentCode') || parentCodes[0] || '';
  const [selectedChildCode, setSelectedChildCode] = useState(defaultCode);

  useEffect(() => {
    if (defaultCode && defaultCode !== selectedChildCode) {
      setSelectedChildCode(defaultCode);
    }
  }, [defaultCode, selectedChildCode]);

  const fetcher = createTokenFetcher(firebaseUser);

  const { data: parentDashboardData } = useSWR<any>(
    firebaseUser ? '/api/parent/dashboard' : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );
  const childrenList = parentDashboardData?.children || [];

  const childNameMap: Record<string, string> = {};
  childrenList.forEach((c: any) => {
    if (c.studentCode) {
      childNameMap[c.studentCode.toUpperCase()] = c.name || c.studentCode;
    }
  });
  const getChildName = (code: string) => childNameMap[String(code).trim().toUpperCase()] || code;
  const displayName = getChildName(selectedChildCode);

  const { data, error, isLoading } = useSWR<any>(
    firebaseUser && selectedChildCode ? `/api/student/fees?studentCode=${encodeURIComponent(selectedChildCode)}` : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );

  return (
    <ParentPageShell maxWidth="900px">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {parentCodes.length > 1 && (
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
            {parentCodes.map((code: string) => {
              const on = code === selectedChildCode;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setSelectedChildCode(code)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: '999px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    border: on ? '1px solid rgba(255,255,255,0.16)' : '1px solid var(--border)',
                    background: on ? 'var(--yc-nav-active-bg)' : 'var(--surface)',
                    color: on ? 'var(--text-white)' : 'var(--text-muted)',
                  }}
                >
                  {getChildName(code)}
                </button>
              );
            })}
          </div>
        )}

        <UnifiedFeesView
          fee={data?.feeRecord || null}
          transactions={data?.transactions || []}
          isLoading={isLoading}
          error={error}
          emptyMessage={`No active fee package configured for ${displayName} yet.`}
        />
      </div>
    </ParentPageShell>
  );
}

export default function ParentFeesPage() {
  return (
    <Suspense fallback={<div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>Loading fees register...</div>}>
      <ParentFeesContent />
    </Suspense>
  );
}
