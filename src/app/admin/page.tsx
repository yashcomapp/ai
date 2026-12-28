'use client';

import React, { useEffect, useState } from 'react';
import { StatsSkeleton, TableSkeleton } from '@/components/common/Skeletons';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import StudentActivityTable from '@/components/StudentActivityTable';
import { ArrowUpRight, Users, BookOpen, MessageSquare, CreditCard } from 'lucide-react';

import useSWR from 'swr';
import { fetchWithToken } from '@/lib/swrFetcher';

interface AdminStats {
  totalStudents: number;
  totalBatches: number;
  cumulativePractice: number;
  activeExams: number;
  todayAttendanceRate: number | null;
  overdueFeesCount: number;
  unreadChatsCount: number;
}

interface RecentRegistration {
  id: string;
  studentName: string;
  studentEmail: string;
  batchName: string;
  createdAt: string;
}

interface AdminDashboardData {
  stats: AdminStats;
  recentRegistrations: RecentRegistration[];
}

export default function AdminDashboard() {
  const { firebaseUser, logout, user } = useAuth();
  const router = useRouter();

  const renderQuickActionsSkeleton = () => (
    <div className="card skeleton-blink" style={{ background: 'var(--surface)', padding: '20px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', marginBottom: '32px' }}>
      <div style={{ width: '120px', height: '14px', background: 'var(--bg-soft)', borderRadius: '4px', marginBottom: '16px' }}></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
          <div key={i} style={{ width: '100%', height: '36px', background: 'var(--bg-soft)', borderRadius: 'var(--radius-sm)' }}></div>
        ))}
        <div style={{ width: '100%', height: '36px', background: 'var(--bg-soft)', borderRadius: 'var(--radius-sm)', gridColumn: 'span 2' }}></div>
      </div>
    </div>
  );

  const [localCache, setLocalCache] = useState<AdminDashboardData | undefined>(undefined);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('yc_admin_dashboard_cache');
      if (cached) {
        setLocalCache(JSON.parse(cached));
      }
    } catch (e) {
      console.warn('Failed to load cached admin dashboard data:', e);
    }
  }, []);

  // Trigger opportunistic daily maintenance in the background (non-blocking, claims day via transaction)
  useEffect(() => {
    if (firebaseUser) {
      fetchWithToken('/api/admin/maintenance/daily', firebaseUser).catch(err => {
        console.warn('[Admin] Daily maintenance trigger error:', err);
      });
    }
  }, [firebaseUser]);

  const fetcher = async (url: string) => {
    const resData = await fetchWithToken(url, firebaseUser);
    if (resData) {
      try {
        localStorage.setItem('yc_admin_dashboard_cache', JSON.stringify(resData));
      } catch (e) {}
    }
    return resData;
  };

  const { data, error, isLoading } = useSWR<AdminDashboardData>(
    firebaseUser ? '/api/admin/dashboard' : null,
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000,
      keepPreviousData: true,
      fallbackData: localCache
    }
  );

  const loading = isLoading && !data;

  if (error && !data) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)', padding: '20px' }}>
        <div className="alert-box alert-box-danger" style={{ display: 'block', maxWidth: '400px', textAlign: 'center' }}>
          {error?.message || 'Could not load admin dashboard profile.'}
        </div>
        <button className="btn btn-primary" onClick={() => window.location.reload()} style={{ marginTop: '16px' }}>Retry</button>
      </div>
    );
  }

  const stats = data?.stats || { totalStudents: 0, totalBatches: 0, cumulativePractice: 0, activeExams: 0, todayAttendanceRate: null, overdueFeesCount: 0, unreadChatsCount: 0 };

  return (
    <div style={{ background: 'var(--bg)', flex: 1 }}>
      <style>{`
        .admin-kpi-strip {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
          margin-bottom: 12px;
        }
        .admin-kpi-card {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 8px;
          padding: 14px 16px;
          border-radius: var(--radius-md);
          border: 1px solid var(--border-light);
          cursor: pointer;
          transition: transform 0.14s ease, border-color 0.14s ease, background-color 0.14s ease;
          text-align: left;
          min-width: 0;
        }
        .admin-kpi-card:hover {
          transform: translateY(-1px);
          border-color: var(--border-popover);
        }
        .admin-qa-panel {
          background: var(--surface);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 12px 14px;
          margin-bottom: 12px;
        }
        .admin-qa-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 8px;
        }
        .admin-qa-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          padding: 7px 10px;
          border-radius: 999px;
          border: 1px solid var(--border-light);
          background: var(--surface-2);
          color: var(--text);
          font-size: 11.5px;
          font-weight: 500;
          white-space: nowrap;
          cursor: pointer;
          transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
        }
        .admin-qa-btn:hover {
          background: var(--surface-3);
          border-color: var(--border-popover);
          color: var(--text-white);
        }
        @media (max-width: 1023px) {
          .admin-qa-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }
        @media (max-width: 768px) {
          .admin-kpi-strip {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
          }
          .admin-kpi-card {
            padding: 12px 13px;
          }
          .admin-qa-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 580px) {
          .hide-mobile {
            display: none !important;
          }
        }
        @keyframes skeleton-blink {
          0% { opacity: 0.6; }
          50% { opacity: 1; }
          100% { opacity: 0.6; }
        }
        .skeleton-blink {
          animation: skeleton-blink 1.5s infinite ease-in-out;
        }
      `}</style>
      <div className="dashboard-container" style={{ maxWidth: '1360px', margin: '0 auto', padding: '14px 16px 32px' }}>

        {loading ? (
          <>
            <StatsSkeleton />
            {renderQuickActionsSkeleton()}
            <TableSkeleton />
          </>
        ) : (
          <>
            {/* Matte Obsidian Horizontal KPI Strip */}
            <div className="admin-kpi-strip">
              <button
                type="button"
                className="admin-kpi-card"
                onClick={() => router.push('/admin/batches')}
                style={{ background: 'var(--yc-plum-bg)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                    <Users size={13} style={{ color: 'var(--purple)' }} />
                    Batches
                  </span>
                  <ArrowUpRight size={13} style={{ color: 'var(--text-faint)' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                  <span className="stat-value" style={{ fontSize: '26px', fontWeight: 600, color: 'var(--text-white)', lineHeight: 1.1 }}>
                    {stats.totalBatches}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--purple)', fontWeight: 500 }}>
                    {stats.totalStudents} students
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="admin-kpi-card"
                onClick={() => router.push('/admin/exams')}
                style={{ background: 'var(--yc-sage-bg)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                    <BookOpen size={13} style={{ color: 'var(--success)' }} />
                    Active Exams
                  </span>
                  <ArrowUpRight size={13} style={{ color: 'var(--text-faint)' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                  <span className="stat-value" style={{ fontSize: '26px', fontWeight: 600, color: 'var(--text-white)', lineHeight: 1.1 }}>
                    {stats.activeExams}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--success)', fontWeight: 500 }}>
                    {stats.cumulativePractice} practice sets
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="admin-kpi-card"
                onClick={() => router.push('/admin/chat')}
                style={{ background: stats.unreadChatsCount > 0 ? 'var(--yc-terra-bg)' : 'var(--surface)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                    <MessageSquare size={13} style={{ color: stats.unreadChatsCount > 0 ? 'var(--danger)' : 'var(--text-muted)' }} />
                    Unread Chat
                  </span>
                  <ArrowUpRight size={13} style={{ color: 'var(--text-faint)' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                  <span className="stat-value" style={{ fontSize: '26px', fontWeight: 600, color: stats.unreadChatsCount > 0 ? 'var(--danger)' : 'var(--text-white)', lineHeight: 1.1 }}>
                    {stats.unreadChatsCount}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 500 }}>
                    {stats.unreadChatsCount === 1 ? 'room' : 'rooms'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="admin-kpi-card"
                onClick={() => router.push('/admin/fees')}
                style={{ background: stats.overdueFeesCount > 0 ? 'var(--yc-terra-bg)' : 'var(--yc-sage-bg)' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                    <CreditCard size={13} style={{ color: stats.overdueFeesCount > 0 ? 'var(--danger)' : 'var(--success)' }} />
                    Fees Pending
                  </span>
                  <ArrowUpRight size={13} style={{ color: 'var(--text-faint)' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                  <span className="stat-value" style={{ fontSize: '26px', fontWeight: 600, color: stats.overdueFeesCount > 0 ? 'var(--danger)' : 'var(--text-white)', lineHeight: 1.1 }}>
                    {stats.overdueFeesCount}
                  </span>
                  <span style={{ fontSize: '12px', color: stats.overdueFeesCount > 0 ? 'var(--danger)' : 'var(--success)', fontWeight: 500 }}>
                    {stats.overdueFeesCount === 1 ? 'account' : 'accounts'}
                  </span>
                </div>
              </button>
            </div>

            {/* Quick Actions Panel (all 10 actions intact, calm Matte Obsidian pills) */}
            <div className="admin-qa-panel">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '9px' }}>
                <h3 style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', margin: 0, color: 'var(--text-muted)' }}>
                  Quick Actions
                </h3>
              </div>
              <div className="admin-qa-grid">
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/exams')}>Exams Scheduler</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/exam-generator')}>Exam Generator</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/question-bank')}>Question Bank</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/syllabus')}>Syllabus Manager</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/live-exam-monitor')}>Live Monitor</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/notices')}>Notices Manager</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/attendance')}>Attendance Sheet</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/fault-register')}>Fault Register</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/fees')}>Fees Manager</button>
                <button type="button" className="admin-qa-btn" onClick={() => router.push('/admin/class-feedback')}>Live Feedback</button>
              </div>
            </div>

            {/* Student Live Activity presence table */}
            <StudentActivityTable />
          </>
        )}
      </div>
    </div>
  );
}
