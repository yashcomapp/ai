'use client';

import { getStudentMode } from '@/types/user.types';

import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { formatToDDMMYYYY, formatToYYYYMMDD, formatLastActiveIST as formatLastActive } from '@/lib/dateUtils';
import { useAdminStudents, invalidateAdminReferenceData } from '@/hooks/useAdminReferenceData';
import { Batch } from '@/types/batch.types';
import { Student } from '@/types/user.types';

export default function StudentsManager() {
  const { firebaseUser } = useAuth();
  const router = useRouter();

  const { students, batches, isLoading: loading, error: swrError, mutate: fetchStudents } = useAdminStudents<Student, Batch>();
  const [error, setError] = useState('');

  // Filtering / Sorting State
  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [sortColumn, setSortColumn] = useState<keyof Student>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modals state
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    name: '',
    dob: '',
    parentEmail: '',
    batchIds: [] as string[],
    studentMode: 'regular' as 'regular' | 'autonomous' | 'limited',
    autonomous: false,
    curfewBypass: false,
    srsEnabled: false
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [honestyAlerts, setHonestyAlerts] = useState<any[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);

  // Password Reset Modal states
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetTargetStudent, setResetTargetStudent] = useState<Student | null>(null);
  const [resetSelection, setResetSelection] = useState<'student' | 'parent' | 'both'>('student');
  const [togglingAutonomousId, setTogglingAutonomousId] = useState<string | null>(null);
  const [sweepingAutonomous, setSweepingAutonomous] = useState(false);

  const handleCycleStudentMode = async (studentId: string, studentName: string, currentModeStr?: string, currentAutonomous?: boolean) => {
    const currentMode = currentModeStr || (currentAutonomous ? 'autonomous' : 'regular');
    let nextMode: 'regular' | 'autonomous' | 'limited' = 'regular';
    let nextTitle = '';
    let nextBulletPoints = '';

    if (currentMode === 'regular') {
      nextMode = 'autonomous';
      nextTitle = 'Autonomous Mode (A)';
      nextBulletPoints = '• Access to all student features\n• Parent login disabled (parental things removed)\n• Automatic review approvals';
    } else if (currentMode === 'autonomous') {
      nextMode = 'limited';
      nextTitle = 'Limited Mode (L)';
      nextBulletPoints = '• Student has limited access: Attendance, Fees & assigned Online Tests only\n• Performance matrix, LQ, Mastery & LOS cards removed\n• Parent login disabled';
    } else {
      nextMode = 'regular';
      nextTitle = 'Regular Mode (R)';
      nextBulletPoints = '• Access to all student features\n• Parent login enabled & active';
    }

    if (!confirm(`Switch "${studentName}" to ${nextTitle}?\n\n${nextBulletPoints}`)) {
      return;
    }

    try {
      setTogglingAutonomousId(studentId);
      const idToken = await firebaseUser!.getIdToken();
      const res = await fetch('/api/admin/students', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          studentId,
          updateData: { 
            studentMode: nextMode,
            autonomous: nextMode !== 'regular'
          }
        })
      });
      if (!res.ok) throw new Error('Failed to update student mode.');
      await fetchStudents();
    } catch (err: any) {
      alert(err.message || 'Mode toggle failed.');
    } finally {
      setTogglingAutonomousId(null);
    }
  };

  const handleSweepAutonomous = async () => {
    if (!confirm('Run Autonomous Review Sweep across all autonomous students?\n\nThis will auto-approve any lingering pending exam reviews, attempts, and parentReviews for students registered in Autonomous Mode.')) {
      return;
    }
    setSweepingAutonomous(true);
    try {
      const idToken = await firebaseUser!.getIdToken();
      const res = await fetch('/api/admin/students/sweep-autonomous', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to sweep autonomous reviews.');
      alert(`✅ Autonomous Sweep Complete:\n\n${data.message || 'Auto-approval completed successfully.'}`);
      await fetchStudents();
    } catch (err: any) {
      alert(err.message || 'Error executing autonomous sweep.');
    } finally {
      setSweepingAutonomous(false);
    }
  };

  const handleToggleStatus = async (studentId: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    if (!confirm(`Are you sure you want to change student status to ${nextStatus}?`)) return;

    try {
      const idToken = await firebaseUser!.getIdToken();
      const res = await fetch('/api/admin/students', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          studentId,
          updateData: { status: nextStatus }
        })
      });
      if (!res.ok) throw new Error('Failed to update status.');
      await fetchStudents();
    } catch (err: any) {
      alert(err.message || 'Status update failed.');
    }
  };

  const handleOpenResetModal = (student: Student) => {
    setResetTargetStudent(student);
    setResetSelection('student');
    setResetModalOpen(true);
  };

  const handleSendResetEmail = async () => {
    if (!resetTargetStudent) return;
    
    const targets: string[] = [];
    if (resetSelection === 'student' || resetSelection === 'both') {
      if (resetTargetStudent.email) targets.push(resetTargetStudent.email);
    }
    if (resetSelection === 'parent' || resetSelection === 'both') {
      if (resetTargetStudent.parentEmail) {
        targets.push(resetTargetStudent.parentEmail);
      }
    }

    if (targets.length === 0) {
      alert('No valid email address selected.');
      return;
    }

    try {
      const { auth } = await import('@/lib/firebase/client');
      const { sendPasswordResetEmail } = await import('firebase/auth');
      
      for (const email of targets) {
        await sendPasswordResetEmail(auth, email);
      }
      
      alert(`Password reset link successfully sent to: ${targets.join(', ')}`);
      setResetModalOpen(false);
      setResetTargetStudent(null);
    } catch (err: any) {
      alert(`Reset failed: ${err.message}`);
    }
  };

  const handleDeleteStudent = async (studentId: string, name: string, studentCode?: string) => {
    if (!confirm(`Delete student "${name}"? This cannot be undone.\nThis cascade deletes their dashboard metrics, mastery tracks, and exam attempts.`)) return;

    try {
      const idToken = await firebaseUser!.getIdToken();
      const res = await fetch(`/api/admin/students?studentId=${studentId}&studentCode=${studentCode || ''}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });
      if (!res.ok) throw new Error('Failed to execute deletion.');
      alert('Student record successfully deleted.');
      await fetchStudents();
    } catch (err: any) {
      alert(err.message || 'Deletion failed.');
    }
  };

  const handleOpenViewModal = async (student: Student) => {
    setSelectedStudent(student);
    setViewModalOpen(true);
    setHonestyAlerts([]);
    if (student.studentCode && firebaseUser) {
      setLoadingAlerts(true);
      try {
        const idToken = await firebaseUser.getIdToken();
        const res = await fetch(`/api/admin/students?studentCode=${student.studentCode}`, {
          headers: {
            'Authorization': `Bearer ${idToken}`
          }
        });
        const data = await res.json();
        setHonestyAlerts(data.alerts || []);
      } catch (err) {
        console.error("Failed to load honesty alerts:", err);
      } finally {
        setLoadingAlerts(false);
      }
    }
  };

  const handleOpenEditModal = (student: Student) => {
    setSelectedStudent(student);
    const sMode = getStudentMode(student);
    setEditFormData({
      name: student.name || '',
      dob: formatToDDMMYYYY(student.dob) || '',
      parentEmail: student.parentEmail || '',
      batchIds: student.batchIds || [],
      studentMode: sMode,
      autonomous: sMode !== 'regular',
      curfewBypass: student.curfewBypass || false,
      srsEnabled: student.srsEnabled || false
    });
    setEditModalOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || savingEdit) return;
    setSavingEdit(true);

    try {
      const idToken = await firebaseUser!.getIdToken();
      const res = await fetch('/api/admin/students', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          studentId: selectedStudent.id,
          updateData: {
            ...editFormData,
            autonomous: editFormData.studentMode !== 'regular'
          }
        })
      });
      if (!res.ok) throw new Error('Save edits failed.');
      alert('Student profile updated successfully.');
      setEditModalOpen(false);
      await fetchStudents();
    } catch (err: any) {
      alert(err.message || 'Error saving changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  // Sort and filter logic
  const handleSort = (col: keyof Student) => {
    if (sortColumn === col) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(col);
      setSortDirection('asc');
    }
  };

  const getSortVal = (s: Student, col: keyof Student) => {
    const val = s[col];
    if (typeof val === 'string') return val.toLowerCase();
    if (Array.isArray(val)) return val.length;
    return val || '';
  };

  const filtered = useMemo(() => {
    return students
      .filter(s => {
        if (batchFilter !== 'all' && !(s.batchIds || []).includes(batchFilter)) return false;
        const studentStatus = s.status || 'active';
        if (statusFilter !== 'all' && studentStatus !== statusFilter) return false;
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          const code = s.studentCode || s.rollNumber || s.tempId || '';
          return (
            (s.name || '').toLowerCase().includes(query) ||
            (s.email || '').toLowerCase().includes(query) ||
            code.toLowerCase().includes(query)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const aVal = getSortVal(a, sortColumn);
        const bVal = getSortVal(b, sortColumn);
        if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
  }, [students, batchFilter, statusFilter, searchQuery, sortColumn, sortDirection]);

  if (error) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="alert-box alert-box-danger" style={{ display: 'block', maxWidth: '400px', textAlign: 'center' }}>
          {error}
        </div>
        <button className="btn btn-primary" onClick={() => fetchStudents()} style={{ marginTop: '16px' }}>Retry</button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Toolbar / Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-muted)' }}>
          Total: {filtered.length} Students
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            className="btn btn-secondary" 
            style={{ padding: '6px 14px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' }} 
            onClick={handleSweepAutonomous}
            disabled={sweepingAutonomous}
            title="Auto-approve any legacy pending parent reviews for all students in Autonomous Mode"
          >
            {sweepingAutonomous ? '⏳ Sweeping...' : '⚡ Sweep Autonomous'}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ background: 'var(--surface)', padding: '15px 20px', borderRadius: 'var(--radius)', border: '1px solid var(--border-light)', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input 
          type="text" 
          className="form-input" 
          placeholder="Search name, email, roll number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ flex: 1, minWidth: '200px' }}
        />

        <select 
          className="form-input" 
          value={batchFilter} 
          onChange={(e) => setBatchFilter(e.target.value)}
          style={{ width: '160px' }}
        >
          <option value="all">All Batches</option>
          {batches.map(b => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>

        <select 
          className="form-input" 
          value={statusFilter} 
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ width: '140px' }}
        >
          <option value="active">Active Only</option>
          <option value="all">All Statuses</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Student Grid */}
      <div id="students-roster-section" className="card" style={{ background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="reviews-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: 'var(--bg-soft)', borderBottom: '1px solid var(--border-light)', color: 'var(--text-muted)' }}>
                <th onClick={() => handleSort('name')} style={{ padding: '12px 16px', cursor: 'pointer', userSelect: 'none' }}>
                  Name {sortColumn === 'name' ? (sortDirection === 'asc' ? '▲' : '▼') : '⇅'}
                </th>
                <th onClick={() => handleSort('email')} style={{ padding: '12px 16px', cursor: 'pointer', userSelect: 'none' }}>
                  Email {sortColumn === 'email' ? (sortDirection === 'asc' ? '▲' : '▼') : '⇅'}
                </th>
                <th style={{ padding: '12px 16px' }}>Batches</th>
                <th onClick={() => handleSort('status')} style={{ padding: '12px 16px', cursor: 'pointer', userSelect: 'none' }}>
                  Status {sortColumn === 'status' ? (sortDirection === 'asc' ? '▲' : '▼') : '⇅'}
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading students...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>No students found matching filters.</td>
                </tr>
              ) : (
                filtered.map(s => {
                  const isActive = s.status === 'active';
                  return (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border-light)' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        <button 
                          onClick={() => router.push(`/exam-register?studentCode=${s.studentCode}`)}
                          style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 700, padding: 0, cursor: 'pointer', textAlign: 'left' }}
                        >
                          {(() => {
                            const mode = getStudentMode(s);
                            if (mode === 'autonomous') return '* ';
                            if (mode === 'limited') return '◇ ';
                            return '';
                          })()}{s.name || '—'}
                        </button>
                      </td>
                      <td style={{ padding: '12px 16px', maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.email || ''}>
                        {s.email || '—'}
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          {(s.batchIds || []).map(bId => {
                            const bName = batches.find(b => b.id === bId)?.name;
                            if (!bName) return null;
                            return (
                              <span key={bId} style={{ fontSize: '10px', padding: '1px 6px', background: 'var(--bg-soft)', borderRadius: '4px', border: '1px solid var(--border-light)', whiteSpace: 'nowrap' }}>
                                {bName}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <span style={{ fontSize: '10px', padding: '2px 8px', borderRadius: '10px', background: isActive ? 'var(--success-bg)' : 'var(--surface-3)', color: isActive ? 'var(--success)' : 'var(--text-muted)', fontWeight: 700 }}>
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '5px', justifyContent: 'flex-end', alignItems: 'center' }}>
                          {(() => {
                            const mode = getStudentMode(s);
                            const isA = mode === 'autonomous';
                            const isL = mode === 'limited';
                            const letter = isA ? 'A' : (isL ? 'L' : 'R');
                            const title = isA 
                              ? 'Autonomous Mode (A) - Click to switch to Limited Mode (L)' 
                              : (isL 
                                ? 'Limited Mode (L) - Click to switch to Regular Mode (R)' 
                                : 'Regular Mode (R) - Click to switch to Autonomous Mode (A)');

                            return (
                              <button 
                                className="btn btn-sm" 
                                style={{ 
                                  padding: '3px 8px', 
                                  fontSize: '11px', 
                                  fontWeight: 800, 
                                  borderRadius: '4px',
                                  background: isA ? 'rgba(168, 85, 247, 0.16)' : (isL ? 'rgba(245, 158, 11, 0.16)' : 'var(--bg-soft)'),
                                  color: isA ? 'var(--purple, #c084fc)' : (isL ? 'var(--warning, #c98d28)' : 'var(--text-muted)'),
                                  border: isA ? '1px solid rgba(168, 85, 247, 0.45)' : (isL ? '1px solid rgba(245, 158, 11, 0.45)' : '1px solid var(--border-light)'),
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap'
                                }} 
                                onClick={() => handleCycleStudentMode(s.id, s.name, s.studentMode, s.autonomous)} 
                                disabled={togglingAutonomousId === s.id}
                                title={title}
                              >
                                {togglingAutonomousId === s.id ? '...' : letter}
                              </button>
                            );
                          })()}
                          {s.studentCode && (
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '3px 8px', fontSize: '11px' }}
                              onClick={() => router.push(`/admin/student-360?studentCode=${encodeURIComponent(s.studentCode)}`)}
                              title="Open Cumulative Student 360° Report (Exams, LQ, Feedback, Attendance & WhatsApp Export)"
                            >
                              360°
                            </button>
                          )}
                          <button className="btn btn-secondary btn-sm" style={{ padding: '3px 8px', fontSize: '11px' }} onClick={() => handleOpenViewModal(s)} title="View Student Info">View</button>
                          <button className="btn btn-secondary btn-sm" style={{ padding: '3px 8px', fontSize: '11px' }} onClick={() => handleOpenEditModal(s)} title="Edit Student Profile">Edit</button>
                          <button className="btn btn-secondary btn-sm" style={{ padding: '3px 8px', fontSize: '11px' }} onClick={() => handleOpenResetModal(s)} title="Send Password Reset Link">Reset Key</button>
                          <button className="btn btn-secondary btn-sm" style={{ padding: '3px 8px', fontSize: '11px' }} onClick={() => handleToggleStatus(s.id, s.status || 'inactive')} title={isActive ? 'Deactivate' : 'Activate'}>
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button className="btn btn-secondary btn-sm" style={{ padding: '3px 8px', fontSize: '11px', color: 'var(--danger)' }} onClick={() => handleDeleteStudent(s.id, s.name, s.studentCode)} title="Delete Student Record">Delete</button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Student Modal */}
      {viewModalOpen && selectedStudent && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.45)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20000, padding: '20px' }}>
          <div className="card" style={{ background: 'var(--surface-popover)', border: '1px solid var(--border-popover)', padding: '24px', borderRadius: 'var(--radius-lg)', maxWidth: '460px', width: '90%', boxShadow: 'var(--shadow-lg)' }}>
            <h3 style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '8px', marginBottom: '15px' }}>Student Information</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
              <div><strong>Full Name:</strong> {selectedStudent.name}</div>
              <div><strong>Email Address:</strong> {selectedStudent.email}</div>
              <div><strong>Date of Birth:</strong> {formatToDDMMYYYY(selectedStudent.dob) || '—'}</div>
              <div><strong>Parent Email:</strong> {selectedStudent.parentEmail || '—'}</div>
              <div><strong>Fee Status:</strong> <span className="badge badge-info">{selectedStudent.feeStatus || 'pending'}</span></div>
              <div><strong>Overall Mastery Index:</strong> {selectedStudent.overallMastery !== undefined ? `${Math.round(selectedStudent.overallMastery)}%` : '—'}</div>
              <div>
                <strong>Student Mode:</strong>{' '}
                {(() => {
                  const mode = getStudentMode(selectedStudent);
                  if (mode === 'autonomous') return '* Autonomous (Mode 2 - Parent login disabled)';
                  if (mode === 'limited') return '◇ Limited (Mode 3 - Tests, Attendance & Fees only)';
                  return 'Regular (Mode 1 - Full features + Parent login enabled)';
                })()}
              </div>
              <div><strong>Sleep Curfew Bypass:</strong> {selectedStudent.curfewBypass ? 'Bypassed' : 'Normal Curfew (Default)'}</div>
              <div><strong>Presence State:</strong> {selectedStudent.presenceState ? (selectedStudent.presenceState === 'active' ? 'Active' : 'Idle/Away') : '—'}</div>
              <div><strong>Last Activity Time:</strong> {selectedStudent.lastActiveAt ? new Date(selectedStudent.lastActiveAt.seconds ? selectedStudent.lastActiveAt.seconds * 1000 : selectedStudent.lastActiveAt).toLocaleString() : '—'}</div>
              <div><strong>Current Active Page:</strong> {selectedStudent.currentPage ? `${selectedStudent.currentPage} (${selectedStudent.currentPagePath})` : '—'}</div>
            </div>
            
            {/* Practice Guard / Curfew Alerts Section */}
            <div style={{ marginTop: '16px', borderTop: '1px solid var(--border-light)', paddingTop: '16px' }}>
              <h4 style={{ fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text)', marginBottom: '8px' }}>
                Practice Honesty Alerts
              </h4>
              {loadingAlerts ? (
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Loading safety alerts...</div>
              ) : honestyAlerts.length === 0 ? (
                <div style={{ fontSize: '11px', color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  No suspected grinding or curfew issues logged.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '150px', overflowY: 'auto', paddingRight: '4px' }}>
                  {honestyAlerts.map((topicAlert: any, idx: number) => (
                    <div key={idx} style={{ background: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.2)', borderRadius: '6px', padding: '8px 10px', fontSize: '11px' }}>
                      <div style={{ fontWeight: 700, color: 'var(--danger)', marginBottom: '3px' }}>
                        {topicAlert.chapterName || 'General'} - {topicAlert.topicName}
                      </div>
                      {topicAlert.alerts.map((al: any, aIdx: number) => (
                        <div key={aIdx} style={{ marginTop: '4px', borderTop: '1px dashed rgba(239, 68, 68, 0.15)', paddingTop: '4px', color: 'var(--text-muted)' }}>
                          • <strong>Suspected Grinding Alert</strong> (Confirm study clicked but no improvement)
                          <div style={{ fontSize: '10px', marginTop: '2px' }}>
                            Time: {new Date(al.timestamp).toLocaleString()} | Attempt Qs: {al.questionsAttempted} | Mastery: {Math.round(al.masteryBefore || 0)}% → {Math.round(al.masteryAfter || 0)}%
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px' }}>
              <button className="btn btn-secondary" onClick={() => setViewModalOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {editModalOpen && selectedStudent && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.45)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20000, padding: '12px' }}>
          <form onSubmit={handleSaveEdit} className="card" style={{ background: 'var(--surface-popover)', border: '1px solid var(--border-popover)', padding: '16px 20px', borderRadius: 'var(--radius-lg)', maxWidth: '560px', width: '95%', maxHeight: '92vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px', boxShadow: 'var(--shadow-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px', margin: 0 }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800 }}>Edit Profile: {selectedStudent.name}</h3>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Class {selectedStudent.classNum || selectedStudent.class || ''}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Student Name</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={editFormData.name} 
                  onChange={(e) => setEditFormData(prev => ({ ...prev, name: e.target.value }))}
                  style={{ padding: '6px 10px', fontSize: '13px' }}
                  required
                />
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Date of Birth (DD/MM/YYYY)</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="DD/MM/YYYY (e.g. 05/03/2012)"
                    value={editFormData.dob} 
                    onChange={(e) => setEditFormData(prev => ({ ...prev, dob: e.target.value }))}
                    style={{ padding: '6px 32px 6px 10px', fontSize: '13px', width: '100%' }}
                  />
                  <input 
                    type="date"
                    tabIndex={-1}
                    value={formatToYYYYMMDD(editFormData.dob)}
                    onChange={(e) => {
                      if (e.target.value) {
                        setEditFormData(prev => ({ ...prev, dob: formatToDDMMYYYY(e.target.value) }));
                      }
                    }}
                    style={{
                      position: 'absolute',
                      right: '6px',
                      width: '24px',
                      height: '24px',
                      opacity: 0,
                      cursor: 'pointer',
                      zIndex: 2
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Parent Email Address</label>
              <input 
                type="email" 
                className="form-input" 
                value={editFormData.parentEmail} 
                onChange={(e) => setEditFormData(prev => ({ ...prev, parentEmail: e.target.value }))}
                style={{ padding: '6px 10px', fontSize: '13px' }}
              />
            </div>

            <div className="form-group" style={{ margin: 0 }}>
              <label style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>Batches (Select Multiple)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', border: '1px solid var(--border-light)', padding: '6px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-soft)', maxHeight: '90px', overflowY: 'auto' }}>
                {batches.map(b => {
                  const checked = editFormData.batchIds.includes(b.id);
                  return (
                    <label key={b.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '4px', background: checked ? 'var(--accent-bg)' : 'transparent', border: checked ? '1px solid var(--accent)' : '1px solid transparent', color: checked ? 'var(--accent)' : 'var(--text)', cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={checked}
                        onChange={() => {
                          setEditFormData(prev => {
                            const nextIds = checked 
                              ? prev.batchIds.filter(id => id !== b.id)
                              : [...prev.batchIds, b.id];
                            return { ...prev, batchIds: nextIds };
                          });
                        }}
                      />
                      {b.name}
                    </label>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', background: 'var(--bg-soft)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)' }}>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 800, color: 'var(--text)' }}>
                Student Mode / विद्यार्थी प्रकार:
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer', fontWeight: editFormData.studentMode === 'regular' ? 700 : 500 }}>
                  <input 
                    type="radio" 
                    name="editStudentModeRadio"
                    value="regular"
                    checked={editFormData.studentMode === 'regular'}
                    onChange={() => setEditFormData(prev => ({ ...prev, studentMode: 'regular', autonomous: false }))}
                  />
                  <span>🔵 <strong>Regular (R)</strong> — Full features with Parent login enabled</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer', fontWeight: editFormData.studentMode === 'autonomous' ? 700 : 500 }}>
                  <input 
                    type="radio" 
                    name="editStudentModeRadio"
                    value="autonomous"
                    checked={editFormData.studentMode === 'autonomous'}
                    onChange={() => setEditFormData(prev => ({ ...prev, studentMode: 'autonomous', autonomous: true }))}
                  />
                  <span>🟣 <strong>* Autonomous (A)</strong> — Full features with Parent login disabled (auto-approved)</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer', fontWeight: editFormData.studentMode === 'limited' ? 700 : 500 }}>
                  <input 
                    type="radio" 
                    name="editStudentModeRadio"
                    value="limited"
                    checked={editFormData.studentMode === 'limited'}
                    onChange={() => setEditFormData(prev => ({ ...prev, studentMode: 'limited', autonomous: true }))}
                  />
                  <span>🟠 <strong>◇ Limited (L)</strong> — Attendance, Fees & Online Tests only (performance cards removed)</span>
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', background: 'var(--bg-soft)', padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)' }}>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={editFormData.curfewBypass}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, curfewBypass: e.target.checked }))}
                  />
                  Bypass Sleep Curfew
                </label>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '18px', lineHeight: 1.2 }}>
                  Allows login during curfew (10:30 PM - 5:00 AM).
                </div>
              </div>

              <div className="form-group" style={{ margin: 0 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={editFormData.srsEnabled || false}
                    onChange={(e) => setEditFormData(prev => ({ ...prev, srsEnabled: e.target.checked }))}
                  />
                  Enable Spaced Repetition (SRS)
                </label>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '18px', lineHeight: 1.2 }}>
                  Off by default. When enabled, schedules Ebbinghaus recall intervals. When disabled, mastered topics remain permanently mastered without decay.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
              <button type="button" className="btn btn-secondary" style={{ padding: '6px 14px', fontSize: '12px' }} onClick={() => setEditModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" style={{ padding: '6px 16px', fontSize: '12px', fontWeight: 700 }} disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Password Reset Email Target Modal */}
      {resetModalOpen && resetTargetStudent && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0, 0, 0, 0.45)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 20000, padding: '20px' }}>
          <div className="card" style={{ background: 'var(--surface-popover)', border: '1px solid var(--border-popover)', padding: '24px', borderRadius: 'var(--radius-lg)', maxWidth: '440px', width: '90%', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: 'var(--shadow-lg)' }}>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 'bold', color: 'var(--text)', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px' }}>
              Send Reset Password Link
            </h3>
            
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Choose recipient(s) to receive the password reset link for student <strong>{resetTargetStudent.name}</strong>:
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '4px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px', background: 'var(--bg-soft)', borderRadius: 'var(--radius-sm)', cursor: 'pointer', border: resetSelection === 'student' ? '2px solid var(--accent)' : '2px solid transparent' }}>
                <input 
                  type="radio" 
                  name="resetTarget" 
                  value="student" 
                  checked={resetSelection === 'student'} 
                  onChange={() => setResetSelection('student')}
                />
                <div>
                  <strong style={{ display: 'block', fontSize: '13px' }}>Student Email</strong>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{resetTargetStudent.email}</span>
                </div>
              </label>

              <label 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '10px', 
                  padding: '10px', 
                  background: resetTargetStudent.parentEmail ? 'var(--bg-soft)' : 'var(--danger-bg)', 
                  borderRadius: 'var(--radius-sm)', 
                  cursor: resetTargetStudent.parentEmail ? 'pointer' : 'not-allowed', 
                  border: resetSelection === 'parent' ? '2px solid var(--accent)' : '2px solid transparent',
                  opacity: resetTargetStudent.parentEmail ? 1 : 0.6
                }}
              >
                <input 
                  type="radio" 
                  name="resetTarget" 
                  value="parent" 
                  disabled={!resetTargetStudent.parentEmail}
                  checked={resetSelection === 'parent'} 
                  onChange={() => setResetSelection('parent')}
                />
                <div>
                  <strong style={{ display: 'block', fontSize: '13px' }}>Parent Email</strong>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {resetTargetStudent.parentEmail || 'Not registered'}
                  </span>
                </div>
              </label>

              <label 
                style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '10px', 
                  padding: '10px', 
                  background: resetTargetStudent.parentEmail ? 'var(--bg-soft)' : 'var(--danger-bg)', 
                  borderRadius: 'var(--radius-sm)', 
                  cursor: resetTargetStudent.parentEmail ? 'pointer' : 'not-allowed', 
                  border: resetSelection === 'both' ? '2px solid var(--accent)' : '2px solid transparent',
                  opacity: resetTargetStudent.parentEmail ? 1 : 0.6
                }}
              >
                <input 
                  type="radio" 
                  name="resetTarget" 
                  value="both" 
                  disabled={!resetTargetStudent.parentEmail}
                  checked={resetSelection === 'both'} 
                  onChange={() => setResetSelection('both')}
                />
                <div>
                  <strong style={{ display: 'block', fontSize: '13px' }}>Both Emails</strong>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {resetTargetStudent.parentEmail ? `${resetTargetStudent.email} & ${resetTargetStudent.parentEmail}` : 'Parent email not registered'}
                  </span>
                </div>
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => {
                  setResetModalOpen(false);
                  setResetTargetStudent(null);
                }}
              >
                Cancel
              </button>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={handleSendResetEmail}
                style={{ background: 'var(--accent-grad)', color: 'var(--text-white)', border: 'none', fontWeight: 'bold' }}
              >
                Send Reset Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}