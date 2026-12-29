'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { PageHeaderBar } from '@/components/common/PageShell';
import { useAdminStudents } from '@/hooks/useAdminReferenceData';
import ParentWhatsAppLoopModal from '@/components/admin/ParentWhatsAppLoopModal';
import { Batch } from '@/types/batch.types';
import { Student } from '@/types/user.types';

export default function AdminReportsStudent360HubPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { students, batches, isLoading } = useAdminStudents<Student, Batch>();

  const [selectedBatchId, setSelectedBatchId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showWaLoopModal, setShowWaLoopModal] = useState(false);

  const batchNameById = useMemo(() => {
    const map = new Map<string, string>();
    (batches || []).forEach((b) => map.set(b.id, b.name || b.id));
    return map;
  }, [batches]);

  // Rule C: exclude deactivated accounts (status === 'inactive')
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (students || [])
      .filter((s) => (s.status || 'active').toLowerCase() !== 'inactive')
      .filter((s) => Boolean(s.studentCode))
      .filter((s) => {
        if (selectedBatchId === 'all') return true;
        const bIds: string[] = Array.isArray((s as any).batchIds) ? (s as any).batchIds : [];
        if ((s as any).batchId) bIds.push((s as any).batchId);
        return bIds.includes(selectedBatchId);
      })
      .filter((s) => {
        if (!q) return true;
        return String(s.name || '').toLowerCase().includes(q);
      })
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  }, [students, selectedBatchId, searchQuery]);

  const withParentPhoneCount = useMemo(
    () =>
      filteredStudents.filter((s) => {
        const phone = String((s as any).parentPhone || (s as any).parentMobile || (s as any).mobile || (s as any).phone || '').replace(/\D/g, '');
        return phone.length >= 10;
      }).length,
    [filteredStudents]
  );

  if (authLoading || !user) {
    return (
      <div style={{ padding: '48px 16px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg)', minHeight: '100vh' }}>
        Verifying admin access...
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <PageHeaderBar role="admin" backHref="/admin/reports" maxWidth="1200px" />

      <main style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '12px 16px 48px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Reports Navigation Tab Bar */}
        <div style={{ display: 'flex', gap: '18px', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px', overflowX: 'auto' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports')}>
            ⚡ Classroom Remediation Hub
          </span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/daily-practice')}>
            📝 Practice Track Report
          </span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/remediation')}>
            🎯 Topic Remediation Tracker
          </span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/learning-quotient')}>
            📊 Student Quotient (SQ)
          </span>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent)', borderBottom: '2px solid var(--accent)', paddingBottom: '4px', whiteSpace: 'nowrap' }}>
            📲 Student 360° & WA Loop
          </span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/usage')}>
            🛡️ System Health & Audit
          </span>
        </div>

        {/* Header Banner */}
        <div className="yc-page-banner yc-page-banner--navy" style={{ flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1 style={{ margin: 0 }}>Student 360° & Parent WhatsApp Loop</h1>
            <span style={{ fontSize: '12px', color: '#9bb0c9', fontWeight: 500 }}>
              Select a batch and send light bilingual 360° progress cards one by one to parents (no student WhatsApp).
            </span>
          </div>
          <button
            type="button"
            disabled={filteredStudents.length === 0}
            onClick={() => setShowWaLoopModal(true)}
            style={{
              padding: '9px 16px',
              borderRadius: '999px',
              background: 'rgba(37, 211, 102, 0.18)',
              border: '1.5px solid rgba(37, 211, 102, 0.5)',
              color: '#bbf7d0',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: filteredStudents.length === 0 ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            📲 Start Parent WA Loop ({filteredStudents.length})
          </button>
        </div>

        {/* Controls Bar: Real Batch Selector + Search + Stats */}
        <div className="card" style={{ padding: '12px 14px', borderRadius: '18px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>Batch:</span>
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                style={{
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  background: 'var(--surface-2)',
                  color: 'var(--text-white)',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <option value="all">🌐 All Active Batches</option>
                {(batches || []).map((b) => (
                  <option key={b.id} value={b.id}>{b.name || b.id}</option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Search student name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '7px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border)',
                background: 'var(--surface-2)',
                color: 'var(--text-white)',
                fontSize: '12.5px',
                width: '220px',
              }}
            />
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>
            Showing <strong style={{ color: 'var(--text-white)' }}>{filteredStudents.length}</strong> students ·{' '}
            <strong style={{ color: '#5fa07b' }}>{withParentPhoneCount}</strong> with parent phone
          </div>
        </div>

        {/* Active Student List */}
        <div className="card" style={{ padding: '6px 14px', borderRadius: '20px' }}>
          {isLoading ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
              Loading active students & batches...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
              No active students match this batch/filter.
            </div>
          ) : (
            filteredStudents.map((s, idx) => {
              const bIds: string[] = Array.isArray((s as any).batchIds) ? (s as any).batchIds : [];
              const batchLabel = bIds.map((id) => batchNameById.get(id)).filter(Boolean).join(', ') || (s as any).className || '—';
              const hasPhone = String((s as any).parentPhone || (s as any).parentMobile || (s as any).mobile || (s as any).phone || '').replace(/\D/g, '').length >= 10;
              return (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '12px 2px',
                    borderBottom: idx < filteredStudents.length - 1 ? '1px solid var(--border-light)' : 'none',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-white)' }}>{s.name}</div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <span>{batchLabel}</span>
                      <span style={{ color: hasPhone ? '#5fa07b' : '#c47e6e', fontWeight: 600 }}>
                        {hasPhone ? '• Parent WA Ready' : '• No Parent Phone'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push(`/admin/student-360?studentCode=${encodeURIComponent(s.studentCode)}`)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '999px',
                      background: 'var(--surface-2)',
                      border: '1px solid var(--border)',
                      color: 'var(--text-white)',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Open 360° →
                  </button>
                </div>
              );
            })
          )}
        </div>
      </main>

      <ParentWhatsAppLoopModal
        open={showWaLoopModal}
        onClose={() => setShowWaLoopModal(false)}
        students={filteredStudents}
      />
    </div>
  );
}
