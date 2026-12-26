'use client';

import React, { useState } from 'react';
import { Check, Clock, AlertCircle } from 'lucide-react';
import { formatDateDMY as formatDateStr } from '@/lib/dateUtils';

export interface UnifiedFeesViewProps {
  fee: any | null;
  transactions: any[];
  isLoading: boolean;
  error?: any;
  emptyMessage?: string;
  errorMessage?: string;
}

export default function UnifiedFeesView({
  fee,
  transactions,
  isLoading,
  error,
  emptyMessage = 'No active fee package configured yet.',
  errorMessage = 'Failed to load fee details.',
}: UnifiedFeesViewProps) {
  const [activeTab, setActiveTab] = useState<'installments' | 'receipts'>('installments');

  if (error) {
    return (
      <div className="alert-box alert-box-danger" style={{ borderRadius: '18px' }}>
        {errorMessage}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div style={{ padding: '40px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
        Loading fees statement...
      </div>
    );
  }

  if (!fee) {
    return (
      <div className="card" style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
        {emptyMessage}
      </div>
    );
  }

  const installments = Array.isArray(fee.installments) ? fee.installments : [];
  const netPayable = Number(fee.netPayableAmount || 0);
  const totalPaid = Number(fee.totalPaidAmount || 0);
  const outstanding = Number(fee.outstandingAmount || 0);
  const paidPct = netPayable > 0 ? Math.min(100, Math.round((totalPaid / netPayable) * 100)) : 100;
  const hasOverdue = Boolean(fee.hasOverdueInstallment);
  const paidInstCount = installments.filter((i: any) => i.status === 'paid').length;

  return (
    <>
      {/* Unified Fee Hero Card */}
      <div
        style={{
          background: hasOverdue
            ? 'var(--yc-terra-bg)'
            : outstanding === 0
              ? 'var(--yc-sage-bg)'
              : 'var(--surface)',
          border: `1px solid ${
            hasOverdue
              ? 'rgba(196, 126, 110, 0.24)'
              : outstanding === 0
                ? 'rgba(95, 160, 123, 0.22)'
                : 'var(--border)'
          }`,
          borderRadius: '26px',
          padding: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
          <div>
            <div
              style={{
                fontSize: '12.5px',
                fontWeight: 500,
                color: hasOverdue ? '#b5948a' : outstanding === 0 ? '#8fa698' : 'var(--text-muted)',
              }}
            >
              {hasOverdue ? 'Overdue balance' : outstanding === 0 ? 'All fees paid' : 'Outstanding balance'}
            </div>
            <div
              style={{
                fontSize: '36px',
                fontWeight: 600,
                color: hasOverdue ? '#dfd0cb' : outstanding === 0 ? '#cddbd2' : 'var(--text-white)',
                letterSpacing: '-0.03em',
                lineHeight: 1.05,
                marginTop: '4px',
              }}
            >
              ₹{outstanding.toLocaleString('en-IN')}
            </div>
          </div>

          <span
            style={{
              fontSize: '11.5px',
              fontWeight: 600,
              padding: '5px 12px',
              borderRadius: '999px',
              background: 'rgba(17, 19, 24, 0.45)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              color: hasOverdue ? '#e2bdb4' : outstanding === 0 ? '#a9d4bb' : 'var(--text-2)',
              whiteSpace: 'nowrap',
            }}
          >
            {paidPct}% paid
          </span>
        </div>

        {/* Segmented Installment Progress Track */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '12.5px', marginBottom: '8px' }}>
            <span style={{ color: 'var(--text-white)', fontWeight: 600 }}>
              Paid ₹{totalPaid.toLocaleString('en-IN')}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              of ₹{netPayable.toLocaleString('en-IN')}
              {Number(fee.discountAmount || 0) > 0 ? ` (₹${Number(fee.discountAmount).toLocaleString('en-IN')} disc.)` : ''}
            </span>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.max(1, installments.length || 1)}, 1fr)`,
              gap: '4px',
            }}
          >
            {installments.length > 0 ? (
              installments.map((inst: any, idx: number) => (
                <div
                  key={idx}
                  style={{
                    height: '8px',
                    borderRadius: '999px',
                    background:
                      inst.status === 'paid'
                        ? '#5fa07b'
                        : inst.status === 'overdue'
                          ? '#c47e6e'
                          : 'rgba(255,255,255,0.12)',
                  }}
                />
              ))
            ) : (
              <div style={{ height: '8px', borderRadius: '999px', background: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
                <div style={{ width: `${paidPct}%`, height: '100%', background: '#5fa07b' }} />
              </div>
            )}
          </div>
          {installments.length > 0 && (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
              {paidInstCount} of {installments.length} installments paid
            </div>
          )}
        </div>
      </div>

      {/* Unified Installments & Receipts Card */}
      <div className="card" style={{ padding: '14px', borderRadius: '24px' }}>
        <div
          style={{
            display: 'flex',
            gap: '6px',
            padding: '4px',
            borderRadius: '999px',
            background: 'var(--surface-2)',
            border: '1px solid var(--border-light)',
            marginBottom: '10px',
          }}
        >
          {([
            ['installments', 'Installments', installments.length],
            ['receipts', 'Receipts', transactions.length],
          ] as const).map(([key, label, count]) => {
            const on = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                style={{
                  flex: 1,
                  padding: '9px 10px',
                  borderRadius: '999px',
                  border: on ? '1px solid rgba(255,255,255,0.09)' : '1px solid transparent',
                  background: on ? 'var(--yc-nav-active-bg)' : 'transparent',
                  color: on ? 'var(--text-white)' : 'var(--text-muted)',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <span>{label}</span>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    background: on ? 'rgba(255,255,255,0.12)' : 'var(--surface-3)',
                    color: on ? 'var(--text-white)' : 'var(--text-muted)',
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {activeTab === 'installments' ? (
          installments.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
              No installments scheduled yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {installments.map((inst: any, idx: number) => {
                const isPaid = inst.status === 'paid';
                const isOverdue = inst.status === 'overdue';
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '12px 4px',
                      borderBottom: idx < installments.length - 1 ? '1px solid var(--border-light)' : 'none',
                    }}
                  >
                    <span
                      style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        flexShrink: 0,
                        display: 'grid',
                        placeItems: 'center',
                        background: isPaid ? 'var(--yc-sage-bg)' : isOverdue ? 'var(--yc-terra-bg)' : 'var(--surface-2)',
                        color: isPaid ? '#5fa07b' : isOverdue ? '#c47e6e' : 'var(--text-muted)',
                      }}
                    >
                      {isPaid ? <Check size={16} /> : isOverdue ? <AlertCircle size={16} /> : <Clock size={16} />}
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-white)' }}>
                        Installment {inst.installmentNo}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Due {formatDateStr(inst.dueDate)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '14.5px', fontWeight: 600, color: 'var(--text-white)' }}>
                        ₹{Number(inst.amount || 0).toLocaleString('en-IN')}
                      </div>
                      <div
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          marginTop: '2px',
                          color: isPaid ? '#5fa07b' : isOverdue ? '#c47e6e' : 'var(--text-muted)',
                          textTransform: 'capitalize',
                        }}
                      >
                        {inst.status || 'pending'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : transactions.length === 0 ? (
          <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
            No payments logged yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {transactions.map((tx: any, idx: number) => (
              <div
                key={tx.transactionId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 4px',
                  borderBottom: idx < transactions.length - 1 ? '1px solid var(--border-light)' : 'none',
                }}
              >
                <span
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    background: 'var(--yc-sage-bg)',
                    color: '#5fa07b',
                  }}
                >
                  <Check size={16} />
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-white)' }}>
                    {tx.installmentId?.startsWith('inst_')
                      ? `Installment ${tx.installmentId.replace('inst_', '')}`
                      : tx.installmentId === 'registration'
                        ? 'Installment 1'
                        : tx.installmentId || 'Payment'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {tx.paymentMethod} · {formatDateStr(tx.timestamp)}
                    {tx.referenceNumber ? ` · ${tx.referenceNumber}` : ''}
                  </div>
                </div>
                <div style={{ fontSize: '14.5px', fontWeight: 600, color: '#5fa07b', whiteSpace: 'nowrap' }}>
                  ₹{Number(tx.amountPaid || 0).toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
