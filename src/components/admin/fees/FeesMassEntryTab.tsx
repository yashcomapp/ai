'use client';

import React, { useState, useMemo, useEffect } from 'react';
import DateInputDMY from '@/components/DateInputDMY';
import { renderSortHeader, getStatusWeight, FeeRosterRow } from '@/lib/feesUtils';
import { formatDateDMY as formatDateStr, getDateKeyIST } from '@/lib/dateUtils';
import { FeeTemplate } from './FeesTemplatesTab';

interface BulkPaymentItem {
  checked: boolean;
  amount: number;
  method: string;
  ref: string;
  component: string;
}

export interface SinglePaymentPayload {
  studentCode: string;
  installmentId: string;
  amountPaid: number;
  paymentMethod: string;
  referenceNumber: string;
  paymentDate: string;
}

interface FeesMassEntryTabProps {
  students: FeeRosterRow[];
  templates: FeeTemplate[];
  uniqueClasses: string[];
  bulkClass: string;
  setBulkClass: (cls: string) => void;
  bulkPayments: Record<string, BulkPaymentItem>;
  setBulkPayments: React.Dispatch<React.SetStateAction<Record<string, BulkPaymentItem>>>;
  bulkSelectedInstallment: string;
  setBulkSelectedInstallment: (instId: string) => void;
  bulkPaymentDate: string;
  setBulkPaymentDate: (d: string) => void;
  bulkSortField: string;
  bulkSortDir: 'asc' | 'desc';
  handleBulkSort: (field: any) => void;
  handleSaveBulkPayments: () => void | Promise<void>;
  savingBulk: boolean;
  onRecordSinglePayment?: (payload: SinglePaymentPayload) => Promise<void>;
  initialStudentCode?: string;
}

export default function FeesMassEntryTab({
  students,
  templates,
  uniqueClasses,
  bulkClass,
  setBulkClass,
  bulkPayments,
  setBulkPayments,
  bulkSelectedInstallment,
  setBulkSelectedInstallment,
  bulkPaymentDate,
  setBulkPaymentDate,
  bulkSortField,
  bulkSortDir,
  handleBulkSort,
  handleSaveBulkPayments,
  savingBulk,
  onRecordSinglePayment,
  initialStudentCode
}: FeesMassEntryTabProps) {
  const [entryMode, setEntryMode] = useState<'single' | 'bulk'>('single');
  const [singleSearch, setSingleSearch] = useState('');
  const [singleStudentCode, setSingleStudentCode] = useState(initialStudentCode || '');
  const [singleInstallmentId, setSingleInstallmentId] = useState('');
  const [singleAmount, setSingleAmount] = useState<string>('');
  const [singleMethod, setSingleMethod] = useState('Cash');
  const [singleRef, setSingleRef] = useState('');
  const [singleDate, setSingleDate] = useState<string>(() => getDateKeyIST());
  const [savingSingle, setSavingSingle] = useState(false);

  useEffect(() => {
    if (initialStudentCode) {
      setEntryMode('single');
      setSingleStudentCode(initialStudentCode);
    }
  }, [initialStudentCode]);

  const sortedAllStudents = useMemo(() => {
    return [...students].sort((a, b) => {
      const clsDiff = (Number(a.classNum) || 0) - (Number(b.classNum) || 0);
      if (clsDiff !== 0) return clsDiff;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [students]);

  const matchingSingleStudents = useMemo(() => {
    const q = singleSearch.trim().toLowerCase();
    if (!q) return sortedAllStudents;
    return sortedAllStudents.filter(s =>
      (s.name || '').toLowerCase().includes(q) ||
      `class ${s.classNum || ''}`.toLowerCase().includes(q)
    );
  }, [sortedAllStudents, singleSearch]);

  const selectedSingleStudent = useMemo(
    () => students.find(s => s.studentCode === singleStudentCode) || null,
    [students, singleStudentCode]
  );

  // When student changes, auto-select their first unpaid/overdue installment & remaining amount
  useEffect(() => {
    if (!selectedSingleStudent) {
      setSingleInstallmentId('');
      setSingleAmount('');
      return;
    }
    const insts = selectedSingleStudent.fee?.installments || [];
    const firstUnpaid = insts.find((i: any) => i.status !== 'paid');
    if (firstUnpaid) {
      const id = firstUnpaid.installmentId || `inst_${firstUnpaid.installmentNo}`;
      const rem = Math.max(0, Number(firstUnpaid.amount || 0) - Number(firstUnpaid.paidAmount || 0));
      setSingleInstallmentId(id);
      setSingleAmount(rem > 0 ? String(rem) : '');
    } else {
      setSingleInstallmentId('');
      const out = Number(selectedSingleStudent.fee?.outstandingAmount || 0);
      setSingleAmount(out > 0 ? String(out) : '');
    }
  }, [selectedSingleStudent?.studentCode]);

  const handleSubmitSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRecordSinglePayment || !selectedSingleStudent) return;
    const amt = Number(singleAmount);
    if (!isFinite(amt) || amt <= 0) {
      alert('Please enter a valid payment amount greater than 0.');
      return;
    }
    const instLabel = singleInstallmentId
      ? singleInstallmentId.replace('inst_', 'Installment #')
      : 'Auto-allocate (FIFO)';
    if (!confirm(`Record ₹${amt.toLocaleString('en-IN')} payment for ${selectedSingleStudent.name} (${instLabel}, ${singleMethod}, ${formatDateStr(singleDate)})?`)) {
      return;
    }
    setSavingSingle(true);
    try {
      await onRecordSinglePayment({
        studentCode: selectedSingleStudent.studentCode,
        installmentId: singleInstallmentId,
        amountPaid: amt,
        paymentMethod: singleMethod,
        referenceNumber: singleRef.trim(),
        paymentDate: singleDate
      });
      setSingleRef('');
    } finally {
      setSavingSingle(false);
    }
  };

  const filteredStudents = students.filter(s => String(s.classNum).trim() === String(bulkClass).trim());

  // Resolve template for this class to populate selectable installment amount/dates
  const classTemplate = templates.find(t => t.classNum === bulkClass);
  const bulkInstallmentOptions: { id: string; label: string; amount: number; dueDate?: string }[] = [];
  if (classTemplate && classTemplate.installments) {
    classTemplate.installments.forEach((inst) => {
      bulkInstallmentOptions.push({
        id: `inst_${inst.installmentNo}`,
        label: `#${inst.installmentNo} (₹${inst.amount}${inst.dueDate ? ` - Due: ${formatDateStr(inst.dueDate)}` : ''})`,
        amount: inst.amount,
        dueDate: inst.dueDate
      });
    });
  }
  if (bulkInstallmentOptions.length === 0) {
    bulkInstallmentOptions.push({
      id: 'inst_1',
      label: '#1 (₹0 - Unconfigured)',
      amount: 0
    });
  }

  // Helper to resolve specific installment amount for a student (supporting custom fee matrix)
  const getStudentInstallmentAmount = (s: FeeRosterRow, installmentId: string, defaultAmount: number): number => {
    if (s.fee?.installments && s.fee.installments.length > 0) {
      const instNo = parseInt(installmentId.replace('inst_', ''), 10);
      const matched = s.fee.installments.find(i => 
        (i.installmentId && i.installmentId === installmentId) ||
        (i.installmentNo && i.installmentNo === instNo) ||
        (`inst_${i.installmentNo}` === installmentId)
      );
      if (matched && typeof matched.amount === 'number') {
        return matched.amount;
      }
    }
    return defaultAmount;
  };

  const selectedOpt = bulkInstallmentOptions.find(o => o.id === bulkSelectedInstallment) || bulkInstallmentOptions[0];

  const sortedFilteredStudents = [...filteredStudents].sort((a, b) => {
    let valA: any = '';
    let valB: any = '';
    if (bulkSortField === 'name') {
      valA = (a.name || '').toLowerCase();
      valB = (b.name || '').toLowerCase();
    } else if (bulkSortField === 'status') {
      valA = getStatusWeight(a);
      valB = getStatusWeight(b);
    }
    if (valA < valB) return bulkSortDir === 'asc' ? -1 : 1;
    if (valA > valB) return bulkSortDir === 'asc' ? 1 : -1;
    return 0;
  });

  return (
    <div className="card" style={{ background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 'bold' }}>💰 Record Fees (Single Source of Truth)</h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
            One place to record payments — either for a single student or an entire class batch.
          </p>
        </div>

        {/* Unified Mode Switch */}
        <div style={{ display: 'flex', gap: '6px', background: 'var(--bg-soft)', padding: '4px', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
          <button
            type="button"
            onClick={() => setEntryMode('single')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
              background: entryMode === 'single' ? 'var(--accent)' : 'transparent',
              color: entryMode === 'single' ? '#fff' : 'var(--text-muted)'
            }}
          >
            Single Student
          </button>
          <button
            type="button"
            onClick={() => setEntryMode('bulk')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 700,
              background: entryMode === 'bulk' ? 'var(--accent)' : 'transparent',
              color: entryMode === 'bulk' ? '#fff' : 'var(--text-muted)'
            }}
          >
            Entire Class (Bulk)
          </button>
        </div>
      </div>

      {entryMode === 'single' ? (
        <form onSubmit={handleSubmitSingle} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Search Student</label>
              <input
                type="text"
                placeholder="Type student name or class..."
                value={singleSearch}
                onChange={(e) => setSingleSearch(e.target.value)}
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)', color: 'var(--text)', fontSize: '12.5px' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Select Student *</label>
              <select
                value={singleStudentCode}
                onChange={(e) => setSingleStudentCode(e.target.value)}
                required
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)', color: 'var(--text)', fontSize: '12.5px', fontWeight: 600 }}
              >
                <option value="">-- Choose a student --</option>
                {matchingSingleStudents.map(s => (
                  <option key={s.studentCode} value={s.studentCode}>
                    {s.name} — Class {s.classNum}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedSingleStudent && (
            <div style={{ background: 'var(--bg-soft)', border: '1px solid var(--border-light)', borderRadius: '8px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                <div>
                  <strong style={{ fontSize: '14px' }}>{selectedSingleStudent.name}</strong>
                  <span style={{ marginLeft: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>Class {selectedSingleStudent.classNum}</span>
                </div>
                {selectedSingleStudent.fee ? (
                  <div style={{ display: 'flex', gap: '16px', fontSize: '12.5px', flexWrap: 'wrap' }}>
                    <span>Net: <strong>₹{Number(selectedSingleStudent.fee.netPayableAmount || 0).toLocaleString('en-IN')}</strong></span>
                    <span>Paid: <strong style={{ color: 'var(--success)' }}>₹{Number(selectedSingleStudent.fee.totalPaidAmount || 0).toLocaleString('en-IN')}</strong></span>
                    <span>Outstanding: <strong style={{ color: Number(selectedSingleStudent.fee.outstandingAmount || 0) > 0 ? 'var(--danger)' : 'var(--success)' }}>₹{Number(selectedSingleStudent.fee.outstandingAmount || 0).toLocaleString('en-IN')}</strong></span>
                  </div>
                ) : (
                  <span style={{ fontSize: '12px', color: 'var(--danger)', fontWeight: 600 }}>No fee package configured yet — configure installments first.</span>
                )}
              </div>

              {selectedSingleStudent.fee?.installments && selectedSingleStudent.fee.installments.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {selectedSingleStudent.fee.installments.map((inst: any) => {
                    const id = inst.installmentId || `inst_${inst.installmentNo}`;
                    const rem = Math.max(0, Number(inst.amount || 0) - Number(inst.paidAmount || 0));
                    const isSelected = singleInstallmentId === id;
                    return (
                      <button
                        type="button"
                        key={id}
                        onClick={() => {
                          setSingleInstallmentId(id);
                          setSingleAmount(rem > 0 ? String(rem) : String(inst.amount || ''));
                        }}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          fontSize: '11.5px',
                          textAlign: 'left',
                          border: isSelected ? '1.5px solid var(--accent)' : '1px solid var(--border-light)',
                          background: inst.status === 'paid' ? 'rgba(16, 185, 129, 0.08)' : inst.status === 'overdue' ? 'rgba(239, 68, 68, 0.08)' : 'var(--surface)',
                          color: 'var(--text)'
                        }}
                      >
                        <div style={{ fontWeight: 700 }}>#{inst.installmentNo} · ₹{inst.amount}</div>
                        <div style={{ fontSize: '10px', color: inst.status === 'paid' ? 'var(--success)' : inst.status === 'overdue' ? 'var(--danger)' : 'var(--text-muted)' }}>
                          {inst.status === 'paid' ? '✓ Paid' : `${inst.status.toUpperCase()} · Due ₹${rem}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Installment</label>
              <select
                value={singleInstallmentId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSingleInstallmentId(val);
                  const matched = selectedSingleStudent?.fee?.installments?.find((i: any) => (i.installmentId || `inst_${i.installmentNo}`) === val);
                  if (matched) {
                    const rem = Math.max(0, Number(matched.amount || 0) - Number(matched.paidAmount || 0));
                    setSingleAmount(rem > 0 ? String(rem) : String(matched.amount || ''));
                  }
                }}
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)', color: 'var(--text)', fontSize: '12.5px' }}
              >
                <option value="">Auto-allocate (oldest unpaid)</option>
                {(selectedSingleStudent?.fee?.installments || []).map((inst: any) => {
                  const id = inst.installmentId || `inst_${inst.installmentNo}`;
                  return (
                    <option key={id} value={id}>
                      Installment #{inst.installmentNo} (₹{inst.amount} — {inst.status.toUpperCase()})
                    </option>
                  );
                })}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Amount Paid (₹) *</label>
              <input
                type="number"
                min="1"
                step="any"
                required
                placeholder="e.g. 200"
                value={singleAmount}
                onChange={(e) => setSingleAmount(e.target.value)}
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)', fontSize: '13px', fontWeight: 700 }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Payment Date *</label>
              <DateInputDMY
                value={singleDate}
                onChange={(val) => setSingleDate(val)}
                style={{ width: '100%' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Method *</label>
              <select
                value={singleMethod}
                onChange={(e) => setSingleMethod(e.target.value)}
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)', color: 'var(--text)', fontSize: '12.5px' }}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Cheque">Cheque</option>
                <option value="NetBanking">NetBanking</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Reference / Remarks</label>
              <input
                type="text"
                placeholder="Optional note or UPI ref"
                value={singleRef}
                onChange={(e) => setSingleRef(e.target.value)}
                style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)', color: 'var(--text)', fontSize: '12.5px' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingSingle || !selectedSingleStudent || !singleAmount}
            >
              {savingSingle ? 'Recording payment...' : '💾 Record Payment'}
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Class Filter Selection */}
          <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-light)', display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--surface)' }}>
            <span style={{ fontSize: '12px', fontWeight: 'bold' }}>Filter by Class:</span>
            <select
              value={bulkClass}
              onChange={(e) => {
                setBulkClass(e.target.value);
                setBulkPayments({});
              }}
              style={{ padding: '6px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', background: 'var(--bg-soft)', color: 'var(--text)', fontWeight: 600 }}
            >
              {(uniqueClasses.length > 0 ? uniqueClasses : ['8', '9', '10', '11', '12']).map(cls => (
                <option key={cls} value={cls}>Class {cls}</option>
              ))}
            </select>
          </div>

      {filteredStudents.length === 0 ? (
        <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No active student records found for Class {bulkClass}.
        </div>
      ) : (
        <div>
          {/* Sourced Template Config bar */}
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', background: 'var(--bg-soft)', padding: '16px 20px', borderBottom: '1px solid var(--border-light)', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 'bold' }}>Select:</span>
              <select
                value={bulkSelectedInstallment}
                onChange={(e) => {
                  const val = e.target.value;
                  setBulkSelectedInstallment(val);
                  const matchingOpt = bulkInstallmentOptions.find(o => o.id === val);
                  const defAmt = matchingOpt?.amount || 0;
                  setBulkPayments(prev => {
                    const next = { ...prev };
                    filteredStudents.forEach(s => {
                      const sCode = s.studentCode;
                      if (next[sCode]) {
                        const studentAmt = getStudentInstallmentAmount(s, val, defAmt);
                        next[sCode] = {
                          ...next[sCode],
                          amount: next[sCode].checked ? studentAmt : 0,
                          component: val
                        };
                      }
                    });
                    return next;
                  });
                }}
                style={{ padding: '6px 12px', borderRadius: '4px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px', fontWeight: 600 }}
              >
                {bulkInstallmentOptions.map(opt => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: 'bold' }}>Payment Date:</span>
              <DateInputDMY
                value={bulkPaymentDate}
                onChange={(val) => {
                  setBulkPaymentDate(val);
                }}
                style={{ width: '135px' }}
              />
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Standard Template Rate: <strong style={{ color: 'var(--accent)', fontSize: '13px' }}>₹{selectedOpt.amount}</strong>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '8px' }}>(Students with custom matrices auto-populate their individual rate)</span>
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'var(--bg-soft)', borderBottom: '1px solid var(--border-light)' }}>
                  <th style={{ padding: '12px 16px', width: '40px' }}>
                    <input
                      type="checkbox"
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const next = { ...bulkPayments };
                        filteredStudents.forEach(s => {
                          const sCode = s.studentCode;
                          const matchingInst = s.fee?.installments?.find((inst: any) => inst.installmentId === selectedOpt.id || (inst.installmentNo && `inst_${inst.installmentNo}` === selectedOpt.id));
                          const isInstPaid = matchingInst?.status === 'paid';
                          
                          // Do not auto-select students who have already paid this installment
                          if (checked && isInstPaid) {
                            return;
                          }

                          const studentAmt = getStudentInstallmentAmount(s, selectedOpt.id, selectedOpt.amount);
                          next[sCode] = {
                            checked,
                            amount: checked ? (next[sCode]?.amount > 0 ? next[sCode].amount : studentAmt) : 0,
                            method: next[sCode]?.method || 'Cash',
                            ref: next[sCode]?.ref || '',
                            component: selectedOpt.id
                          };
                        });
                        setBulkPayments(next);
                      }}
                    />
                  </th>
                  {renderSortHeader('Student', 'name', bulkSortField, bulkSortDir, handleBulkSort)}
                  {renderSortHeader('Ledger Status', 'status', bulkSortField, bulkSortDir, handleBulkSort)}
                  <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Amount to Pay (₹)</th>
                  <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Method</th>
                  <th style={{ padding: '12px 16px', fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Reference / Remarks</th>
                </tr>
              </thead>
              <tbody>
                {sortedFilteredStudents.map(s => {
                  const sCode = s.studentCode;
                  const studentInstAmt = getStudentInstallmentAmount(s, selectedOpt.id, selectedOpt.amount);
                  const matchingInst = s.fee?.installments?.find((inst: any) => inst.installmentId === selectedOpt.id || (inst.installmentNo && `inst_${inst.installmentNo}` === selectedOpt.id));
                  const isInstPaid = matchingInst?.status === 'paid';

                  const payment = bulkPayments[sCode] || {
                    checked: false,
                    amount: 0,
                    method: 'Cash',
                    ref: '',
                    component: selectedOpt.id
                  };

                  const updateField = (field: string, value: any) => {
                    setBulkPayments(prev => ({
                      ...prev,
                      [sCode]: {
                        ...(prev[sCode] || { checked: false, amount: 0, method: 'Cash', ref: '', component: selectedOpt.id }),
                        [field]: value
                      }
                    }));
                  };

                  const isCustomized = s.fee?.installments && studentInstAmt !== selectedOpt.amount;

                  return (
                    <tr key={sCode} style={{ borderBottom: '1px solid var(--border-light)', background: isInstPaid ? 'rgba(16, 185, 129, 0.04)' : (payment.checked ? 'var(--bg-soft)' : 'transparent') }}>
                      <td style={{ padding: '14px 16px' }}>
                        <input
                          type="checkbox"
                          checked={payment.checked}
                          disabled={isInstPaid}
                          title={isInstPaid ? 'This installment is already settled' : undefined}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            updateField('checked', checked);
                            updateField('amount', checked ? (payment.amount > 0 ? payment.amount : studentInstAmt) : 0);
                            updateField('component', selectedOpt.id);
                          }}
                        />
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '13px' }}>
                        <div><strong>{s.name}</strong></div>
                      </td>
                      <td style={{ padding: '14px 16px', fontSize: '12px' }}>
                        {s.fee ? (
                          <div>
                            <div>Outstanding: <strong style={{ color: 'var(--danger)' }}>₹{s.fee.outstandingAmount}</strong></div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Net: ₹{s.fee.netPayableAmount} | Paid: ₹{s.fee.totalPaidAmount}</div>
                            {isInstPaid && (
                              <div style={{ marginTop: '3px' }}>
                                <span style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--success)', padding: '2px 8px', borderRadius: '10px', fontSize: '10px', fontWeight: 700 }}>
                                  ✓ {selectedOpt.label} Paid
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontStyle: 'italic', color: 'var(--text-faint)' }}>Not Configured</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <input
                            type="number"
                            min="0"
                            disabled={!payment.checked}
                            value={payment.checked ? (payment.amount ?? '') : ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw === '' ? 0 : Number(raw);
                              updateField('amount', val);
                            }}
                            placeholder={payment.checked ? '0' : '--'}
                            style={{
                              padding: '6px 8px',
                              borderRadius: '4px',
                              border: '1px solid var(--border-light)',
                              background: payment.checked ? 'var(--surface)' : 'var(--bg-soft)',
                              color: payment.checked ? 'var(--text)' : 'var(--text-muted)',
                              width: '90px',
                              fontSize: '12px',
                              fontWeight: 600
                            }}
                          />
                          {isCustomized && (
                            <span 
                              title={`Custom installment amount for ${s.name}: ₹${studentInstAmt} (Standard template rate is ₹{selectedOpt.amount})`}
                              style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '4px', background: 'rgba(168, 85, 247, 0.15)', color: 'var(--purple)', fontWeight: 700, whiteSpace: 'nowrap' }}
                            >
                              Custom ₹{studentInstAmt}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <select
                          value={payment.method}
                          onChange={(e) => updateField('method', e.target.value)}
                          disabled={!payment.checked}
                          style={{ padding: '6px 8px', borderRadius: '4px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)', fontSize: '12px' }}
                        >
                          <option value="UPI">UPI</option>
                          <option value="Cash">Cash</option>
                          <option value="Cheque">Cheque</option>
                        </select>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <input
                          type="text"
                          placeholder="Transaction ref / notes"
                          value={payment.ref}
                          onChange={(e) => updateField('ref', e.target.value)}
                          disabled={!payment.checked}
                          style={{ padding: '6px 8px', borderRadius: '4px', border: '1px solid var(--border-light)', background: 'var(--surface)', color: 'var(--text)', width: '100%', fontSize: '12px' }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button
              className="btn btn-primary"
              onClick={handleSaveBulkPayments}
              disabled={savingBulk}
            >
              {savingBulk ? 'Posting payments...' : '💾 Post Mass Payments'}
            </button>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
