'use client';

import React from 'react';
import useSWR from 'swr';
import { useAuth } from '@/context/AuthContext';
import { createTokenFetcher } from '@/lib/swrFetcher';
import { StudentPageShell } from '@/components/student/StudentPageShell';
import UnifiedFeesView from '@/components/fees/UnifiedFeesView';

export default function StudentFeesPage() {
  const { firebaseUser } = useAuth();
  const fetcher = createTokenFetcher(firebaseUser);

  const { data, error, isLoading } = useSWR<any>(
    firebaseUser ? '/api/student/fees' : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );

  return (
    <StudentPageShell maxWidth="900px">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="yc-page-banner yc-page-banner--terra">
          <h1>Fees</h1>
        </div>

        <UnifiedFeesView
          fee={data?.feeRecord || null}
          transactions={data?.transactions || []}
          isLoading={isLoading}
          error={error}
          emptyMessage="No active fee package configured for your account yet."
        />
      </div>
    </StudentPageShell>
  );
}
