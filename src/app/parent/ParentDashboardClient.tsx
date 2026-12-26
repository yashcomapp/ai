'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import useSWR from 'swr';
import { fetchWithToken, createTokenFetcher } from '@/lib/swrFetcher';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useUnreadChatCount } from '@/hooks/useUnreadChatCount';
import {
  ParentDashboardData,
  ReviewItem,
  ParentNotice,
  ParentHeader,
  ParentChildBar,
  ParentGlanceCard,
  ParentSrsCard,
  ParentActionLedger,
  ParentQuickActions,
  ParentSnapshotModals,
  ParentNoticeModals,
  ParentDailyLoopCard
} from '@/components/parent';
import { useNotices } from '@/hooks/useNotices';
import { getGreeting } from '@/lib/dateUtils';

export default function ParentDashboardClient({ initialData: serverInitialData }: { initialData?: ParentDashboardData }) {
  const { user, firebaseUser, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const unreadChatCount = useUnreadChatCount('parent', pathname);
  const { initFCM } = usePushNotifications();

  const defaultChildCode = serverInitialData?.childInfo?.studentCode || serverInitialData?.children?.[0]?.studentCode || '';
  const [selectedChildCode, setSelectedChildCode] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const key = user?.email ? `yc_parent_selected_child_${user.email}` : 'yc_parent_selected_child';
        return localStorage.getItem(key) || defaultChildCode;
      } catch (e) {
        return defaultChildCode;
      }
    }
    return defaultChildCode;
  });

  useEffect(() => {
    if (selectedChildCode && typeof window !== 'undefined') {
      try {
        const key = user?.email ? `yc_parent_selected_child_${user.email}` : 'yc_parent_selected_child';
        localStorage.setItem(key, selectedChildCode);
      } catch (e) {}
    }
  }, [selectedChildCode, user?.email]);

  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<any | null>(null);
  const [dismissedOverdue, setDismissedOverdue] = useState(false);
  const [showMoreDetails, setShowMoreDetails] = useState(false);

  // Themed Custom Dialogs
  const [showAlert, setShowAlert] = useState(false);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMsg, setAlertMsg] = useState('');
  
  const triggerAlert = (title: string, msg: string) => {
    setAlertTitle(title);
    setAlertMsg(msg);
    setShowAlert(true);
  };

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [notificationHistory, setNotificationHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchNotificationHistory = async () => {
    setLoadingHistory(true);
    setActiveModal('notificationHistory');
    try {
      const idToken = firebaseUser ? await firebaseUser.getIdToken() : null;
      if (!idToken) return;
      const res = await fetch('/api/parent/notification-history', {
        headers: {
          'Authorization': `Bearer ${idToken}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setNotificationHistory(data.history || []);
      }
    } catch (err) {
      console.error('Error fetching notification history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Modals & Notices extra state
  const [isNoticesModalOpen, setIsNoticesModalOpen] = useState(false);
  const [absenceReason, setAbsenceReason] = useState('');
  const [absenceRemarks, setAbsenceRemarks] = useState('');

  const {
    notices: rawNotices,
    seenNoticeIds,
    visibleNotices: rawVisibleNotices,
    showSeenNotices,
    setShowSeenNotices,
    activeOverlayNotice: rawActiveOverlayNotice,
    handleDismissOverlayNotice: dismissOverlayHook,
    handleMarkNoticeAsSeen
  } = useNotices({ role: 'parent', firebaseUser });

  const notices = rawNotices as ParentNotice[];
  const visibleNotices = rawVisibleNotices as ParentNotice[];
  const activeOverlayNotice = rawActiveOverlayNotice as ParentNotice | null;

  const handleDismissOverlayNotice = async (noticeId: string, reason?: string, remarks?: string) => {
    await dismissOverlayHook(noticeId, reason || absenceReason, remarks || absenceRemarks);
    setAbsenceReason('');
    setAbsenceRemarks('');
  };

  const fetcher = createTokenFetcher(firebaseUser);

  const [localCache, setLocalCache] = useState<ParentDashboardData | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const code = defaultChildCode;
      if (code) {
        const cached = localStorage.getItem(`yc_parent_dashboard_cache_${code}`);
        if (cached) return JSON.parse(cached);
      }
    } catch (e) {}
    return null;
  });
  const [localReviewsCache, setLocalReviewsCache] = useState<{
    objectiveReviews: ReviewItem[];
    practiceReviews: ReviewItem[];
    subjectiveReviews: ReviewItem[];
    entranceReviews: ReviewItem[];
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const code = defaultChildCode;
      if (code) {
        const cachedReviews = localStorage.getItem(`yc_parent_reviews_cache_${code}`);
        if (cachedReviews) return JSON.parse(cachedReviews);
      }
    } catch (e) {}
    return null;
  });

  useEffect(() => {
    if (!selectedChildCode) return;
    try {
      const cached = localStorage.getItem(`yc_parent_dashboard_cache_${selectedChildCode}`);
      if (cached) {
        setLocalCache(JSON.parse(cached));
      } else {
        setLocalCache(null);
      }
      const cachedReviews = localStorage.getItem(`yc_parent_reviews_cache_${selectedChildCode}`);
      if (cachedReviews) {
        setLocalReviewsCache(JSON.parse(cachedReviews));
      } else {
        setLocalReviewsCache(null);
      }
    } catch (e) {
      console.warn('Failed to load parent dashboard cache:', e);
    }
  }, [selectedChildCode]);

  // 1. Single unified SWR hook for parent dashboard (fetches active child + children list)
  const dashboardSwrKey = firebaseUser 
    ? (selectedChildCode ? `/api/parent/dashboard?studentCode=${encodeURIComponent(selectedChildCode)}` : '/api/parent/dashboard')
    : null;

  const { data: dashboardData, error: dashboardError, isLoading: dashboardLoading } = useSWR<ParentDashboardData>(
    dashboardSwrKey,
    async (url: string) => {
      const resData = await fetcher(url);
      if (resData && selectedChildCode) {
        try {
          localStorage.setItem(`yc_parent_dashboard_cache_${selectedChildCode}`, JSON.stringify(resData));
        } catch (e) {
          console.warn('Failed to save parent dashboard cache:', e);
        }
      }
      return resData;
    },
    { 
      fallbackData: selectedChildCode === defaultChildCode ? (serverInitialData || localCache || undefined) : (localCache || undefined),
      revalidateOnFocus: false,
      revalidateOnMount: !serverInitialData && !localCache,
      revalidateIfStale: false,
      keepPreviousData: true,
      dedupingInterval: 120000 
    }
  );

  // Auto-select valid child on load
  useEffect(() => {
    if (dashboardData?.children && dashboardData.children.length > 0) {
      const validCodes = dashboardData.children.map((c: any) => c.studentCode);
      if (!selectedChildCode || !validCodes.includes(selectedChildCode)) {
        setSelectedChildCode(dashboardData.children[0].studentCode);
      }
    }
  }, [dashboardData, selectedChildCode]);

  const reviewsFetcher = async (url: string) => {
    if (!firebaseUser) return null;
    const idToken = await firebaseUser.getIdToken();
    const res = await fetch(url, {
      cache: 'no-store',
      headers: {
        'Authorization': `Bearer ${idToken}`
      }
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch reviews');
    }
    const resData = await res.json();
    if (resData && selectedChildCode) {
      try {
        localStorage.setItem(`yc_parent_reviews_cache_${selectedChildCode}`, JSON.stringify(resData));
      } catch (e) {
        console.warn('Failed to save parent reviews cache:', e);
      }
    }
    return resData;
  };

  // 2. Fetch reviews for selected child
  const { data: reviewsData } = useSWR<{
    objectiveReviews: ReviewItem[];
    practiceReviews: ReviewItem[];
    subjectiveReviews: ReviewItem[];
    entranceReviews: ReviewItem[];
  }>(
    firebaseUser && selectedChildCode ? `/api/parent/review?studentCode=${selectedChildCode}` : null,
    reviewsFetcher,
    {
      fallbackData: localReviewsCache || undefined,
      revalidateOnFocus: false,
      revalidateOnMount: !localReviewsCache,
      revalidateIfStale: false,
      keepPreviousData: true,
      dedupingInterval: 300000
    }
  );

  // 3. Lightweight cached fee summary for the Parent Home inline Fees card
  const { data: feeSummaryData } = useSWR<any>(
    firebaseUser && selectedChildCode ? `/api/student/fees?studentCode=${encodeURIComponent(selectedChildCode)}` : null,
    createTokenFetcher(firebaseUser),
    {
      revalidateOnFocus: false,
      dedupingInterval: 300000,
    }
  );

  const children = dashboardData?.children || serverInitialData?.children || [];
  const data = dashboardData || serverInitialData || localCache;
  const resolvedFeeRecord = feeSummaryData?.feeRecord || (data as any)?.feeRecord || null;

  const objectiveReviews = reviewsData?.objectiveReviews || (selectedChildCode === defaultChildCode ? localReviewsCache?.objectiveReviews : []) || [];
  const practiceReviews = reviewsData?.practiceReviews || (selectedChildCode === defaultChildCode ? localReviewsCache?.practiceReviews : []) || [];
  const subjectiveReviews = reviewsData?.subjectiveReviews || (selectedChildCode === defaultChildCode ? localReviewsCache?.subjectiveReviews : []) || [];

  const isGlobalLoading = authLoading || (dashboardLoading && !data && !localCache) || (!dashboardData && !dashboardError && !serverInitialData && !localCache);
  const isChildDataLoading = isGlobalLoading || (dashboardLoading && !data && !localCache);

  const fatalError = (dashboardError?.message && (dashboardError.message.toLowerCase().includes('autonomous') || dashboardError.message.toLowerCase().includes('disabled') || dashboardError.message.toLowerCase().includes('unauthorized') || dashboardError.message.toLowerCase().includes('access denied'))) 
    ? dashboardError.message 
    : (!dashboardData && !localCache && dashboardError?.message ? dashboardError.message : '');

  if (fatalError) {
    const isAutonomousError = fatalError.toLowerCase().includes('autonomous') || fatalError.toLowerCase().includes('disabled');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)', padding: '20px' }}>
        <div style={{ maxWidth: '480px', width: '100%', textAlign: 'center', padding: '32px 24px', background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: `1px solid ${isAutonomousError ? 'var(--danger)' : 'var(--border-light)'}`, boxShadow: 'var(--shadow-glass)' }}>
          <div style={{ fontSize: '3rem', marginBottom: '12px' }}>🔒</div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--danger)', marginBottom: '8px' }}>
            {isAutonomousError ? 'Login Denied / Access Restricted • प्रवेश प्रतिबंधित' : 'Notice • सूचना'}
          </h3>
          <p style={{ fontSize: '13.5px', color: 'var(--text)', lineHeight: '1.5', marginBottom: '20px' }}>
            {fatalError}
          </p>
          <button 
            className="btn btn-primary" 
            onClick={logout} 
            style={{ background: 'var(--danger)', color: 'var(--text-white)', border: 'none', padding: '10px 20px', borderRadius: 'var(--radius-md)', fontWeight: 'bold', cursor: 'pointer' }}
          >
            Back to Login • वापस लॉगिन पर जाएं
          </button>
        </div>
      </div>
    );
  }

  const allReviews = [
    ...objectiveReviews,
    ...subjectiveReviews
  ];

  const sortedReviews = allReviews.sort((a, b) => {
    const da = a.date ? new Date(a.date).getTime() : 0;
    const db = b.date ? new Date(b.date).getTime() : 0;
    return db - da;
  });

  const pendingReviews = sortedReviews.filter(r => r.status === 'pending');

  return (
    <div className="page-wrapper" style={{
      background: 'var(--bg)',
      minHeight: '100vh'
    }}>
      {/* Single Unified Floating Header: [Logo] Child, Class ▾  ...  [Bell] [Logout] */}
      <ParentHeader 
        pendingReviewsCount={pendingReviews.length}
        onOpenNotifications={fetchNotificationHistory}
        onLogout={logout}
        count={unreadChatCount}
        leftSlot={
          <ParentChildBar
            isLoading={isGlobalLoading}
            userName={user?.name}
            userDisplayName={user?.displayName}
            greeting={getGreeting(mounted)}
            childrenList={children}
            selectedChildCode={selectedChildCode}
            onSelectChild={setSelectedChildCode}
          />
        }
      />

      {/* Main Dashboard Container */}
      <div className="dashboard-container" style={{ maxWidth: '1000px', width: '100%', margin: '0 auto', padding: '6px 12px 30px 12px' }}>

        {/* Dynamic 2-Line Headline (strictly academic — zero fee mentions) */}
        {(() => {
          const activeChild = children.find(c => c.studentCode === selectedChildCode) || children[0];
          const childFirst = (activeChild?.name || 'Student').split(' ')[0];
          const snap = data?.snapshot;
          const today = data?.todayStats;
          const diag = data?.topicDiagnostics;
          const lqVal = Math.round(snap?.lqScore ?? snap?.overallMastery ?? 0);
          const avgVal = Math.round(snap?.avgScore || 0);
          const absentCount = snap?.absentExamsCount || 0;
          const todaySessions = today?.todaySessionsCount || 0;
          const todayAvg = Math.round(today?.todayAverageScore || 0);
          const weakTopic = diag?.needsAttentionRemainingTopics?.[0];

          const headlineMain =
            todaySessions > 0 && todayAvg >= 70
              ? `${childFirst} had a good day.`
              : todaySessions > 0
                ? `${childFirst} practiced today.`
                : lqVal >= 80 && avgVal >= 75
                  ? `${childFirst} is doing great.`
                  : `${childFirst}'s daily snapshot.`;

          const headlineSub =
            absentCount > 0
              ? `${absentCount} missed exam${absentCount === 1 ? '' : 's'} need review.`
              : pendingReviews.length > 0
                ? `${pendingReviews.length} review${pendingReviews.length === 1 ? '' : 's'} need attention.`
                : weakTopic
                  ? `${weakTopic} needs extra focus.`
                  : lqVal >= 80
                    ? 'Progress is strong & steady.'
                    : todaySessions === 0
                      ? 'No practice logged yet today.'
                      : 'Keep daily practice going.';

          return (
            <h1 style={{
              margin: '2px 0 12px',
              fontSize: 'clamp(1.45rem, 5vw, 1.8rem)',
              fontWeight: 600,
              lineHeight: 1.18,
              color: 'var(--text-white)',
              letterSpacing: '-0.025em',
            }}>
              {headlineMain}<br />
              <span style={{ color: 'var(--text-2)' }}>{headlineSub}</span>
            </h1>
          );
        })()}

        {/* Illustrated Plum Check-in Hero Card (matches ui-preview; opens real Daily Loop below) */}
        <div style={{
          position: 'relative',
          overflow: 'hidden',
          borderRadius: '26px',
          padding: '20px',
          minHeight: '176px',
          marginBottom: '12px',
          background: 'var(--yc-plum-bg)',
          border: '1px solid rgba(154,134,186,0.18)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '14px',
        }}>
          <svg
            width="180"
            height="190"
            viewBox="0 0 180 190"
            aria-hidden="true"
            style={{ position: 'absolute', right: 0, bottom: 0, pointerEvents: 'none' }}
          >
            <circle cx="140" cy="130" r="105" fill="rgba(154,134,186,0.08)" />
            <circle cx="90" cy="96" r="22" fill="#6d5d91" />
            <path d="M48 190a42 42 0 0 1 84 0" fill="#5e507e" />
            <circle cx="144" cy="122" r="18" fill="#b47b6c" />
            <path d="M108 190a36 36 0 0 1 72 0" fill="#9c6a5d" />
          </svg>
          <div style={{ position: 'relative' }}>
            <div style={{ fontSize: '13.5px', color: '#aca2c2', fontWeight: 500 }}>Tonight&apos;s check-in</div>
            <div style={{ fontSize: '36px', fontWeight: 600, color: '#d6d0e3', letterSpacing: '-0.03em', marginTop: '4px', lineHeight: 1.05 }}>
              9:20 PM
            </div>
            <div style={{ fontSize: '13px', color: '#9b91b0', marginTop: '4px' }}>Closes at 10:20 PM IST</div>
          </div>
          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('parent-daily-loop');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            style={{
              position: 'relative',
              background: '#2f3545',
              color: '#cfd5df',
              border: '1px solid rgba(255,255,255,0.09)',
              borderRadius: '999px',
              padding: '10px 20px',
              width: 'fit-content',
              fontSize: '13.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Get ready
          </button>
        </div>

        {/* 2-Column Balanced Bento Metrics (matches ui-preview: Sage Attendance + Charcoal Mastery) */}
        {(() => {
          const snap = data?.snapshot;
          const attRate = (data as any)?.stats?.attendanceRate !== undefined
            ? Math.round((data as any).stats.attendanceRate)
            : ((data as any)?.profile?.attendanceRate !== undefined
              ? Math.round((data as any).profile.attendanceRate)
              : 100);
          const lqScore = snap ? Math.round(snap.lqScore ?? snap.overallMastery ?? 0) : 0;
          const avgExamScore = snap ? Math.round(snap.avgScore || 0) : 0;
          const childQuery = selectedChildCode ? `?studentCode=${encodeURIComponent(selectedChildCode)}` : '';
          const filledSegs = Math.max(0, Math.min(6, Math.round((lqScore / 100) * 6)));
          return (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
              <div
                onClick={() => router.push(`/parent/attendance${childQuery}`)}
                style={{
                  background: 'var(--yc-sage-bg)',
                  border: '1px solid rgba(95,160,123,0.18)',
                  borderRadius: '24px',
                  padding: '16px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '30px', fontWeight: 600, color: '#cddbd2', letterSpacing: '-0.03em', lineHeight: 1.05 }}>{attRate}%</div>
                <div style={{ fontSize: '13px', color: '#8fa698', marginTop: '3px' }}>Attendance</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14px' }}>
                  {['S', 'M', 'T', 'W', 'T', 'F'].map((d, idx) => (
                    <div key={idx} style={{ textAlign: 'center' }}>
                      <div style={{ width: '8px', height: '28px', borderRadius: '99px', background: idx === 5 ? '#3a5245' : '#5fa07b' }} />
                      <div style={{ fontSize: '10.5px', color: '#8fa698', marginTop: '4px' }}>{d}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                onClick={() => router.push(`/parent/learning${childQuery}`)}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: '24px',
                  padding: '16px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '30px', fontWeight: 600, color: 'var(--text-white)', letterSpacing: '-0.03em', lineHeight: 1.05 }}>{lqScore}%</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '3px' }}>Topic mastery</div>
                </div>
                <div>
                  <div style={{ display: 'flex', gap: '5px', marginTop: '18px' }}>
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <span key={i} style={{ flex: 1, height: '9px', borderRadius: '99px', background: i < filledSegs ? 'var(--info)' : 'var(--surface-3)' }} />
                    ))}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '10px' }}>
                    Avg marks: {avgExamScore}%
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* HERO: Real Live SQ/PQ + Today's Live Class Notes + 9:20-10:20 PM IST Camera Check-In */}
        <div id="parent-daily-loop" style={{ scrollMarginTop: '20px' }}>
          {selectedChildCode && firebaseUser && (
            <ParentDailyLoopCard
              studentCode={selectedChildCode}
              firebaseUser={firebaseUser}
            />
          )}
        </div>

        {/* Inline Fee Summary Card (always visible once resolved; 100% live fee data) */}
        {(() => {
          const fee = resolvedFeeRecord;
          const outstanding = typeof fee?.outstandingAmount === 'number' ? fee.outstandingAmount : null;
          const hasOverdue = Boolean(fee?.hasOverdueInstallment);
          const childQuery = selectedChildCode ? `?studentCode=${encodeURIComponent(selectedChildCode)}` : '';
          return (
            <div
              style={{
                background: hasOverdue ? 'var(--yc-terra-bg)' : 'var(--surface)',
                border: `1px solid ${hasOverdue ? 'rgba(196, 126, 110, 0.24)' : 'var(--border)'}`,
                borderRadius: '22px',
                padding: '15px 18px',
                marginTop: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div>
                <div style={{ fontSize: '22px', fontWeight: 600, color: hasOverdue ? '#dfd0cb' : 'var(--text-white)', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                  {outstanding !== null ? `₹${outstanding.toLocaleString('en-IN')}` : 'Fees'}
                </div>
                <div style={{ fontSize: '12px', color: hasOverdue ? '#b5948a' : 'var(--text-muted)', marginTop: '3px' }}>
                  {outstanding === null
                    ? 'View package & receipts'
                    : outstanding === 0
                      ? 'All fees paid'
                      : hasOverdue
                        ? 'Overdue fee balance'
                        : 'Outstanding balance'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => router.push(`/parent/fees${childQuery}`)}
                style={{
                  background: '#263c5a',
                  color: '#cfdbe8',
                  border: '1px solid rgba(125,165,196,0.22)',
                  borderRadius: '999px',
                  padding: '9px 18px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                View fee
              </button>
            </div>
          );
        })()}

        {/* Collapsible Secondary Details (SRS & Pending Reviews Ledger) */}
        <div style={{ marginTop: '10px', textAlign: 'center' }}>
          <button
            type="button"
            onClick={() => setShowMoreDetails((v) => !v)}
            style={{
              padding: '8px 18px',
              borderRadius: '999px',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {showMoreDetails ? '▲ Hide Pending Reviews & Refresher' : `▼ Pending Reviews${pendingReviews.length > 0 ? ` (${pendingReviews.length})` : ''} & Refresher`}
          </button>
        </div>

        {showMoreDetails && (
          <div style={{ marginTop: '10px' }}>
            {/* SRS Memory Refresher Alert Card */}
            <ParentSrsCard data={data} />

            {/* Pending Reviews / Action Ledger */}
            <ParentActionLedger
              selectedChildCode={selectedChildCode}
              pendingReviews={pendingReviews}
            />
          </div>
        )}
      </div>

      {/* Snapshot Details & Custom Dialog Modals */}
      <ParentSnapshotModals
        activeModal={activeModal}
        onCloseModal={() => { setActiveModal(null); setSelectedActivity(null); }}
        snapshot={data?.snapshot}
        childInfo={data?.childInfo}
        selectedActivity={selectedActivity}
        showAlert={showAlert}
        alertTitle={alertTitle}
        alertMsg={alertMsg}
        onCloseAlert={() => setShowAlert(false)}
        hasOverdueInstallment={resolvedFeeRecord?.hasOverdueInstallment}
        outstandingAmount={resolvedFeeRecord?.outstandingAmount}
        dismissedOverdue={dismissedOverdue}
        onDismissOverdue={() => setDismissedOverdue(true)}
        selectedChildCode={selectedChildCode}
      />

      {/* Notifications & Announcements Modals */}
      <ParentNoticeModals
        isNotificationHistoryOpen={activeModal === 'notificationHistory'}
        onCloseNotificationHistory={() => setActiveModal(null)}
        notificationHistory={notificationHistory}
        loadingHistory={loadingHistory}
        isNoticesModalOpen={isNoticesModalOpen}
        onCloseNoticesModal={() => setIsNoticesModalOpen(false)}
        notices={notices}
        visibleNotices={visibleNotices}
        seenNoticeIds={seenNoticeIds}
        showSeenNotices={showSeenNotices}
        onToggleShowSeenNotices={() => setShowSeenNotices(!showSeenNotices)}
        onMarkNoticeAsSeen={handleMarkNoticeAsSeen}
        activeOverlayNotice={activeOverlayNotice}
        onDismissOverlayNotice={handleDismissOverlayNotice}
        absenceReason={absenceReason}
        setAbsenceReason={setAbsenceReason}
        absenceRemarks={absenceRemarks}
        setAbsenceRemarks={setAbsenceRemarks}
      />
    </div>
  );
}
