'use client';

import { getStudentMode } from '@/types/user.types';

import React, { useEffect, useState, useMemo, useDeferredValue } from 'react';
import { Search, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import useSWR from 'swr';
import { fetchWithToken, FetchError, createTokenFetcher } from '@/lib/swrFetcher';
import { getProgressColor } from '@/types/scorecard.types';
import { TabsSkeleton } from '@/components/common/Skeletons';
import { useToggleSet } from '@/hooks/useToggleSet';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

import { formatDateOrFallback } from '@/lib/dateUtils';
import { getCanonicalSubjectName } from '@/lib/questionTypes';
import { MASTERY_THRESHOLDS, PRACTICE_QUOTA_SSOT } from '@/lib/dashboardMetrics';
import { LearningTopicItem, StudentLearningTopicItem, LearningPathData } from '@/types/learning.types';
import {
  LearningStatusBar,
  LearningTabControls,
  LearningPracticeFilterBar,
  SQBadgeRing,
  ConcentricRings,
  getScoreBentoPalette,
  computePracticeBreakdown,
  getPracticeSubFilterBucket,
} from '@/components/learning';

const getMaxTopicPractices = (_topic?: any): number => {
  // Dynamic Grouped-Topic Practice Quota SSOT flows from syllabus (2x6=12, 2x7=14, 3x8=24, 3x9=27)
  return 2;
};

export default function StudentLearning({ initialData }: { initialData?: LearningPathData }) {
  const { firebaseUser, user } = useAuth();
  const router = useRouter();

  const [localCache, setLocalCache] = useState<LearningPathData | null>(null);

  useEffect(() => {
    if (getStudentMode(user) === 'limited') {
      router.replace('/student');
    }
  }, [user, router]);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('yc_student_learning_cache');
      if (cached) {
        setLocalCache(JSON.parse(cached));
      }
    } catch (e) {
      console.warn('Failed to load cached learning data:', e);
    }
  }, []);

  const fetcher = async (url: string) => {
    try {
      const data = await fetchWithToken(url, firebaseUser);
      if (data) {
        try {
          localStorage.setItem('yc_student_learning_cache', JSON.stringify(data));
        } catch (e) {
          console.warn('Failed to save learning cache:', e);
        }
      }
      return data;
    } catch (err: any) {
      if (err instanceof FetchError && err.status === 403) {
        throw new FetchError(
          '⛔ Permission Denied: Learning OS access is restricted for Autonomous Student accounts.',
          403,
          err.info
        );
      }
      throw err;
    }
  };

  const { data, error: swrError, isLoading } = useSWR<LearningPathData>(
    firebaseUser ? '/api/student/learning' : null,
    fetcher,
    {
      fallbackData: initialData || localCache || undefined,
      revalidateOnFocus: false,
      revalidateOnMount: !initialData,
      revalidateIfStale: false,
      dedupingInterval: 300000
    }
  );

  const error = swrError?.message || '';
  const loading = isLoading && !data;

  // All subjects & chapters start collapsed by default for a clean overview
  const [expandedSubjects, toggleSubject, isSubjectExpanded, setExpandedSubjects] = useToggleSet();
  const [expandedChapters, toggleChapterSet, isChapterExpanded, setExpandedChapters] = useToggleSet();

  const [activeTab, setActiveTab] = useState<'all' | 'needsAttention' | 'continuePractice' | 'practiceReady' | 'mastered'>('needsAttention');
  const [tabInitialized, setTabInitialized] = useState(false);

  // Lightweight cached read of live SQ (Student Quotient) for the Learn banner badge
  const { data: studentLoopData } = useSWR<any>(
    firebaseUser ? '/api/student/daily-loop' : null,
    async (url: string) => {
      try {
        const res = await fetchWithToken(url, firebaseUser!);
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    },
    { revalidateOnFocus: false, dedupingInterval: 180000 }
  );
  const sqTotal = typeof studentLoopData?.sq?.total === 'number' ? Math.round(studentLoopData.sq.total) : null;
  const sqBadgeColor = sqTotal !== null
    ? (sqTotal >= 75 ? '#5fa07b' : sqTotal >= 50 ? '#c29b57' : '#c47e6e')
    : '#7da5c4';
  const sqRingC = 2 * Math.PI * 17;
  const sqRingOffset = sqTotal !== null ? sqRingC * (1 - Math.max(0, Math.min(100, sqTotal)) / 100) : sqRingC;

  useEffect(() => {
    if (data && !tabInitialized) {
      setTabInitialized(true);
      // Smart tab defaulting: If focus (needsAttention) has 0 topics, switch to practice or all
      if ((data.needsAttention || []).length === 0) {
        if ((data.continuePractice || []).length > 0) {
          setActiveTab('continuePractice');
        } else if ((data.mastered || []).length > 0) {
          setActiveTab('all');
        }
      }
    }
  }, [data, tabInitialized]);
  const [practiceSubFilter, setPracticeSubFilter] = useState<'all' | 'zero' | 'in_progress' | 'locked'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [alertMsg, setAlertMsg] = useState<{ text: string; isError: boolean } | null>(null);

  // Sorting and PDF export states
  const [sortField, setSortField] = useState<'topicName' | 'mastery' | 'attempts' | 'lastAttempt'>('mastery');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [pdfSelectorOpen, setPdfSelectorOpen] = useState(false);

  const handleSort = (field: 'topicName' | 'mastery' | 'attempts' | 'lastAttempt') => {
    if (sortField === field) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const getSortedTopics = (list: StudentLearningTopicItem[]) => {
    return [...list].sort((a, b) => {
      let comparison = 0;
      if (sortField === 'topicName') {
        comparison = (a.topicName || '').localeCompare(b.topicName || '');
      } else if (sortField === 'mastery') {
        comparison = (a.mastery || 0) - (b.mastery || 0);
      } else if (sortField === 'attempts') {
        comparison = (a.attempts || 0) - (b.attempts || 0);
      } else {
        const timeA = a.lastAttempt ? new Date(a.lastAttempt).getTime() : 0;
        const timeB = b.lastAttempt ? new Date(b.lastAttempt).getTime() : 0;
        comparison = timeA - timeB;
      }
      return sortDir === 'asc' ? comparison : -comparison;
    });
  };

  const getActionText = (state: string) => {
    if (state === 'mastered') return 'Mastered';
    if (state === 'practiceReady') return 'Ready';
    return 'Practice';
  };

  const getMasteryClass = (mastery: number) => {
    if (mastery < MASTERY_THRESHOLDS.PRACTICING_MIN) return 'low';
    if (mastery < MASTERY_THRESHOLDS.MASTERED_MIN) return 'medium';
    return 'high';
  };

  const getProgressColor = (mastery: number) => {
    if (mastery < MASTERY_THRESHOLDS.PRACTICING_MIN) return 'var(--danger)';
    if (mastery < MASTERY_THRESHOLDS.MASTERED_MIN) return 'var(--warning)';
    return 'var(--success)';
  };

  const toggleChapter = (subjectName: string, chapterName: string) => {
    toggleChapterSet(`${subjectName}||${chapterName}`);
  };

  const practiceBreakdown = useMemo(
    () => computePracticeBreakdown(data?.continuePractice || [], getMaxTopicPractices()),
    [data?.continuePractice]
  );

  const focusBreakdown = useMemo(
    () => computePracticeBreakdown(data?.needsAttention || [], getMaxTopicPractices()),
    [data?.needsAttention]
  );

  const allTopicsList = useMemo(() => {
    if (!data) return [];
    return [
      ...(data.needsAttention || []),
      ...(data.continuePractice || []),
      ...(data.practiceReady || []),
      ...(data.mastered || [])
    ];
  }, [data]);

  const allBreakdown = useMemo(
    () => computePracticeBreakdown(allTopicsList, getMaxTopicPractices()),
    [allTopicsList]
  );

  const practicedCount = useMemo(() => {
    if (data?.counts?.uniqueTopicsPracticed !== undefined) {
      return data.counts.uniqueTopicsPracticed;
    }
    return allTopicsList.filter(t => (t.practiceCount || 0) > 0).length;
  }, [data, allTopicsList]);

  const totalConductedCount = data?.counts?.totalAssignedCount || allTopicsList.length;

  const deferredSearchTerm = useDeferredValue(searchTerm);

  // Filter topics based on active tab and search query
  const { grouped, sortedSubjects, topicsList } = useMemo(() => {
    let list: StudentLearningTopicItem[] = [];
    if (data) {
      if (activeTab === 'all') {
        list = allTopicsList;
      } else if (activeTab === 'needsAttention') {
        list = data.needsAttention || [];
      } else if (activeTab === 'continuePractice') {
        list = data.continuePractice || [];
      } else if (activeTab === 'practiceReady') {
        list = data.practiceReady || [];
      } else if (activeTab === 'mastered') {
        list = data.mastered || [];
      }

      if (activeTab !== 'mastered' && activeTab !== 'practiceReady' && practiceSubFilter !== 'all') {
        list = list.filter(
          t => getPracticeSubFilterBucket(t, getMaxTopicPractices(t)) === practiceSubFilter
        );
      }
    }

    const query = deferredSearchTerm.toLowerCase().trim();
    if (query) {
      list = list.filter(t =>
        (t.topicName || '').toLowerCase().includes(query) ||
        (t.subjectName || '').toLowerCase().includes(query) ||
        (t.chapterName || '').toLowerCase().includes(query)
      );
    }

    // Group filtered topics by subject, then by chapter
    const grp = new Map<string, Map<string, StudentLearningTopicItem[]>>();
    list.forEach(topic => {
      const sName = topic.subjectName || getCanonicalSubjectName(topic.subjectCode, topic.topicCode, topic.chapterName);
      const cName = topic.chapterName || 'General';

      if (!grp.has(sName)) {
        grp.set(sName, new Map());
      }
      const chapters = grp.get(sName)!;
      if (!chapters.has(cName)) {
        chapters.set(cName, []);
      }
      chapters.get(cName)!.push(topic);
    });

    const getSubjMastery = (subjName: string) => {
      const chapters = grp.get(subjName);
      if (!chapters) return 0;
      const allSubjTopics = Array.from(chapters.values()).flat();
      if (allSubjTopics.length === 0) return 0;
      return allSubjTopics.reduce((acc, t) => acc + t.mastery, 0) / allSubjTopics.length;
    };

    const sortedSubjs = Array.from(grp.keys()).sort((a, b) => getSubjMastery(a) - getSubjMastery(b));

    return { grouped: grp, sortedSubjects: sortedSubjs, topicsList: list };
  }, [data, activeTab, practiceSubFilter, deferredSearchTerm]);

  if (user && (user as any).autonomous) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', padding: '20px' }}>
        <div style={{ maxWidth: '480px', width: '100%', textAlign: 'center', padding: '32px 24px', background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--warning)', boxShadow: 'var(--shadow-glass)' }}>
          <div style={{ fontSize: '3rem', marginBottom: '12px' }}>🔒</div>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', marginBottom: '8px' }}>Access Restricted / पहुँच प्रतिबंधित</h3>
          <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '20px' }}>
            Autonomous mode is active on your account. Self-directed practice from Learning OS is disabled.
          </p>
          <button className="btn btn-primary" onClick={() => router.push('/student')}>
            🏠 Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const renderToolbarSkeleton = () => (
    <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }} className="skeleton-blink">
      <div style={{ flex: 1, minWidth: '240px', height: '36px', background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)' }}></div>
    </div>
  );

  const renderTabsSkeleton = () => (
    <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', overflowX: 'auto', paddingBottom: '4px' }} className="skeleton-blink">
      {[1, 2, 3, 4, 5].map(i => (
        <div key={i} style={{ width: '100px', height: '36px', background: 'var(--surface)', border: '1px solid var(--border-light)', borderRadius: '20px', flexShrink: 0 }}></div>
      ))}
    </div>
  );

  const renderSubjectListSkeleton = () => {
    const cachedData = initialData || localCache;
    let subjectCount = 2;
    if (cachedData) {
      const allTopics = [
        ...cachedData.needsAttention,
        ...cachedData.continuePractice,
        ...(cachedData.practiceReady || []),
        ...cachedData.mastered
      ];
      const subjects = new Set(allTopics.map(t => t.subjectName).filter(Boolean));
      subjectCount = subjects.size;
    }
    const count = Math.max(1, subjectCount);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} style={{ border: '1px solid var(--border-light)', borderRadius: 'var(--radius-lg)', background: 'var(--surface)', overflow: 'hidden' }} className="skeleton-blink">
            <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-soft)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '18px', height: '18px', background: 'var(--border-light)', borderRadius: '4px' }}></div>
                <div style={{ width: '140px', height: '14px', background: 'var(--border-light)', borderRadius: '4px' }}></div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '80px', height: '6px', background: 'var(--border-light)', borderRadius: '3px' }}></div>
                <div style={{ width: '30px', height: '14px', background: 'var(--border-light)', borderRadius: '4px' }}></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  if (error) {
    const isAutonomousBlock = error && error.includes('restricted');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)', padding: '20px' }}>
        <div className="alert-box alert-box-danger" style={{ display: 'block', maxWidth: '400px', textAlign: 'center' }}>
          {error || 'Could not load syllabus.'}
        </div>
        <button 
          className="btn btn-primary" 
          onClick={() => isAutonomousBlock ? router.push('/student') : window.location.reload()} 
          style={{ marginTop: '16px' }}
        >
          {isAutonomousBlock ? 'Back to Dashboard' : 'Retry'}
        </button>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      
      <style>{`
        .topic-row-hover {
          transition: background-color 0.15s ease;
        }
        .topic-row-hover:hover {
          background-color: var(--bg-soft) !important;
        }
        .topic-card-hover {
          transition: all 0.15s ease;
        }
        .topic-card-hover:hover {
          border-color: var(--accent) !important;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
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

      <div className="dashboard-container" style={{ maxWidth: '1000px', margin: '0 auto', padding: '10px 10px 30px' }}>
        <div className="yc-page-banner yc-page-banner--plum">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', minWidth: 0 }}>
            <h1>Learn</h1>
            <SQBadgeRing score={sqTotal} />
          </div>
          <button
            type="button"
            onClick={() => {
              if (searchOpen && searchTerm) {
                setSearchTerm('');
              }
              setSearchOpen((v) => !v);
            }}
            aria-label={searchOpen ? 'Close search' : 'Search topics'}
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: 'rgba(17, 19, 24, 0.55)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#d6dde8',
              display: 'grid',
              placeItems: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            {searchOpen ? <X size={17} /> : <Search size={17} />}
          </button>
        </div>
        {loading ? (
          <>
            {renderToolbarSkeleton()}
            <TabsSkeleton />
            {renderSubjectListSkeleton()}
          </>
        ) : (
          <>
            {/* Collapsible rounded search pill */}
            {(searchOpen || searchTerm) && (
              <div style={{ marginBottom: '10px' }}>
                <input
                  type="text"
                  autoFocus
                  placeholder="Search subject, chapter or topic..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 16px',
                    borderRadius: '999px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface)',
                    color: 'var(--text)',
                    fontSize: '13px',
                  }}
                />
              </div>
            )}

            {alertMsg && (
              <div className={`alert-box ${alertMsg.isError ? 'alert-box-danger' : 'alert-box-success'}`} style={{ display: 'block', marginBottom: '8px' }}>
                {alertMsg.text}
              </div>
            )}

            {/* Streamlined Active Syllabus Coverage Status */}
            {data && (
              <LearningStatusBar
                masteredCount={data.counts?.masteredCount ?? (data.mastered?.length || 0)}
                practiceReadyCount={data.counts?.practiceReadyCount ?? (data.practiceReady?.length || 0)}
                practicedCount={practicedCount}
                totalConducted={totalConductedCount}
              />
            )}

            {/* Tab Controls: Uniform 2-Line Symmetric Layout */}
            <LearningTabControls
              activeTab={activeTab}
              onSelectTab={(tab) => {
                setActiveTab(tab);
                setPracticeSubFilter('all');
              }}
              counts={{
                all: totalConductedCount,
                needsAttention: data ? data.needsAttention.length : 0,
                continuePractice: data ? data.continuePractice.length : 0,
                practiceReady: data ? (data.practiceReady?.length || 0) : 0,
                mastered: data ? data.mastered.length : 0
              }}
            />

            {/* Practice Sub-filters in ONE Line with Horizontal Touch Scroll */}
            {activeTab !== 'mastered' && activeTab !== 'practiceReady' && (
              <LearningPracticeFilterBar
                activeFilter={practiceSubFilter}
                onSelectFilter={setPracticeSubFilter}
                breakdown={
                  activeTab === 'all'
                    ? allBreakdown
                    : activeTab === 'needsAttention'
                    ? focusBreakdown
                    : practiceBreakdown
                }
              />
            )}

            {/* Unpracticed in Focus Cross-Navigation Banner */}
            {activeTab === 'continuePractice' && focusBreakdown.zero > 0 && (data?.continuePractice?.length || 0) > 0 && (
              <div style={{
                marginBottom: '10px',
                padding: '8px 12px',
                borderRadius: '8px',
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '11.5px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text)' }}>
                  <span>⚠️</span>
                  <span>
                    You also have <strong>{focusBreakdown.zero} unpracticed topic{focusBreakdown.zero > 1 ? 's' : ''}</strong> in Focus.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('needsAttention');
                    setPracticeSubFilter('zero');
                  }}
                  className="btn btn-sm"
                  style={{
                    padding: '3px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    background: '#e07070',
                    color: '#fff',
                    borderRadius: '16px',
                    border: 'none',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap'
                  }}
                >
                  View in Focus ({focusBreakdown.zero}) →
                </button>
              </div>
            )}
          </>
        )}

        {/* Syllabus Accordion Lists */}
        {!loading && (
          <>
            {/* Sleek 1-Row Matte Obsidian Recommended Next Step */}
            {activeTab === 'needsAttention' && data?.needsAttention && data.needsAttention.length > 0 && !searchTerm && (() => {
              const topTopic = data.needsAttention[0];
              const targetUrl = `/student/topic?topicCode=${encodeURIComponent(topTopic.topicCode)}&category=needsAttention`;
              const accuracy = Math.round(topTopic.mastery || 0);
              return (
                <div
                  onClick={() => router.push(targetUrl)}
                  style={{
                    marginBottom: '12px',
                    padding: '13px 16px',
                    background: 'var(--yc-terra-bg)',
                    border: '1px solid rgba(196, 126, 110, 0.22)',
                    borderRadius: '22px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '11px', fontWeight: 600, color: '#c47e6e', marginBottom: '2px' }}>
                      Next step{accuracy > 0 ? ` · ${accuracy}%` : ''}
                    </div>
                    <div style={{
                      fontSize: '14.5px',
                      fontWeight: 600,
                      color: '#dfd0cb',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {topTopic.topicName || topTopic.topicCode}
                    </div>
                  </div>
                  <span style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: '#c6cedb',
                    color: '#14171e',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '16px',
                    fontWeight: 600,
                    flexShrink: 0,
                  }}>
                    ↗
                  </span>
                </div>
              );
            })()}

          <div id="student-learning-pathway">
            {sortedSubjects.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 16px', background: 'var(--surface)', borderRadius: 'var(--radius)', border: '1px solid var(--border-light)', marginTop: '8px' }}>
                {searchTerm ? (
                  <div style={{ color: 'var(--text-muted)', fontSize: '13px' }}>🔍 No topics match "{searchTerm}".</div>
                ) : activeTab === 'needsAttention' ? (
                  <div>
                    <div style={{ fontSize: '28px', marginBottom: '6px' }}>🛡️</div>
                    <div style={{ fontWeight: 800, fontSize: '14px', color: 'var(--success)' }}>All Good — Zero Topics in Focus</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      No topics currently need urgent remediation. Everything tested is progressing solidly!
                    </div>
                    <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {(data?.continuePractice?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('continuePractice')}
                          className="btn btn-sm btn-primary"
                          style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '20px' }}
                        >
                          🔄 View {data?.continuePractice?.length} Practice Topics
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('all')}
                        className="btn btn-sm"
                        style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '20px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)' }}
                      >
                        📋 View All {totalConductedCount} Conducted Topics
                      </button>
                    </div>
                  </div>
                ) : activeTab === 'continuePractice' ? (
                  focusBreakdown.zero > 0 ? (
                    <div>
                      <div style={{ fontSize: '28px', marginBottom: '6px' }}>🎯</div>
                      <div style={{ fontWeight: 800, fontSize: '14px', color: 'var(--text)' }}>
                        {focusBreakdown.zero} Unpracticed Topic{focusBreakdown.zero > 1 ? 's' : ''} in Focus
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', maxWidth: '460px', margin: '4px auto 0 auto', lineHeight: 1.4 }}>
                        You have {focusBreakdown.zero} topic{focusBreakdown.zero > 1 ? 's' : ''} with 0 practice workouts yet waiting in your Focus tab to build foundation.
                      </div>
                      <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('needsAttention');
                            setPracticeSubFilter('zero');
                          }}
                          className="btn btn-sm btn-primary"
                          style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '20px' }}
                        >
                          🚨 Practice Focus Topics ({focusBreakdown.zero}) →
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('all');
                            setPracticeSubFilter('zero');
                          }}
                          className="btn btn-sm"
                          style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '20px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)' }}
                        >
                          📋 View All Unpracticed ({allBreakdown.zero}) →
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ fontSize: '28px', marginBottom: '6px' }}>🎉</div>
                      <div style={{ fontWeight: 800, fontSize: '14px', color: 'var(--text)' }}>All Assigned Practice Completed!</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', maxWidth: '460px', margin: '4px auto 0 auto', lineHeight: 1.4 }}>
                        You have completed all regular practice sets from exams conducted to date. Great work on completing all active practice workouts!
                      </div>
                      <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {(data?.mastered?.length || 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveTab('mastered')}
                            className="btn btn-sm btn-primary"
                            style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '20px' }}
                          >
                            🏆 View {data?.mastered?.length} Mastered Topics
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveTab('all')}
                          className="btn btn-sm"
                          style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '20px', border: '1px solid var(--border-light)', background: 'var(--bg-soft)' }}
                        >
                          📋 View All {totalConductedCount} Conducted Topics
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <div style={{ color: 'var(--text-muted)', fontSize: '13px' }}>📚 No topics found in this category.</div>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
              {sortedSubjects.filter(s => selectedSubject === 'all' || s === selectedSubject).map((subjName, subjIdx) => {
                const chapters = grouped.get(subjName)!;
                const allSubjTopics = Array.from(chapters.values()).flat();
                const subjMasteredCount = allSubjTopics.filter(t => t.state === 'mastered').length;
                const subjReadyOrMastCount = allSubjTopics.filter(t => t.state === 'mastered' || t.state === 'practiceReady').length;
                const subjMasteredPct = allSubjTopics.length > 0 ? Math.round((subjMasteredCount / allSubjTopics.length) * 100) : 0;
                const subjReadyPct = allSubjTopics.length > 0 ? Math.round((subjReadyOrMastCount / allSubjTopics.length) * 100) : 0;
                const subjectMastery = allSubjTopics.reduce((acc, t) => acc + t.mastery, 0) / allSubjTopics.length;
                const isSubjExpanded = expandedSubjects.has(subjName);
                const palette = getScoreBentoPalette(subjMasteredPct);

                // Helper to compute chapter average mastery
                const getChapterMastery = (topics: StudentLearningTopicItem[]) => {
                  if (topics.length === 0) return 0;
                  return topics.reduce((acc, t) => acc + t.mastery, 0) / topics.length;
                };

                // Sort chapters such that lowest mastery is on top
                const sortedChapters = Array.from(chapters.keys()).sort((a, b) => {
                  const aMast = getChapterMastery(chapters.get(a)!);
                  const bMast = getChapterMastery(chapters.get(b)!);
                  return aMast - bMast;
                });

                return (
                  <div
                    key={subjName}
                    style={{
                      gridColumn: isSubjExpanded ? '1 / -1' : undefined,
                      border: `1px solid ${palette.bd}`,
                      borderRadius: '24px',
                      background: isSubjExpanded ? 'var(--surface)' : palette.bg,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      onClick={() => toggleSubject(subjName)}
                      style={{
                        padding: isSubjExpanded ? '14px 16px' : '18px 16px',
                        minHeight: isSubjExpanded ? undefined : '160px',
                        display: 'flex',
                        flexDirection: isSubjExpanded ? 'row' : 'column',
                        justifyContent: 'space-between',
                        alignItems: isSubjExpanded ? 'center' : 'flex-start',
                        gap: '12px',
                        cursor: 'pointer',
                        borderBottom: isSubjExpanded ? '1px solid var(--border-light)' : 'none',
                      }}
                    >
                      <ConcentricRings
                        readyPct={subjReadyPct}
                        masteredPct={subjMasteredPct}
                        size={68}
                        textColor={palette.tx}
                      />
                      <div style={{ minWidth: 0, flex: isSubjExpanded ? 1 : undefined }}>
                        <div style={{ fontWeight: 600, fontSize: '15px', color: isSubjExpanded ? 'var(--text-white)' : palette.tx, lineHeight: 1.25 }}>
                          {subjName}
                        </div>
                        <div style={{ fontSize: '12px', color: isSubjExpanded ? 'var(--text-muted)' : palette.sub, marginTop: '3px' }}>
                          {sortedChapters.length} ch · {allSubjTopics.length} topics
                        </div>
                      </div>
                      {isSubjExpanded && (
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)', flexShrink: 0 }}>Close ▴</span>
                      )}
                    </div>

                    {isSubjExpanded && (
                      <div className="subject-content" style={{ padding: '6px 10px' }}>
                        {sortedChapters.map(chapterName => {
                          const topics = chapters.get(chapterName)!;
                          const chapterMastery = getChapterMastery(topics);
                          const chapterKey = `${subjName}||${chapterName}`;
                          const isChExpanded = expandedChapters.has(chapterKey);
                          const chProgressColor = getProgressColor(chapterMastery);

                          const sortedTopics = getSortedTopics(topics);

                          return (
                            <div key={chapterName} className="chapter-group" style={{ marginBottom: '6px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-soft)', overflow: 'hidden' }}>
                              <div 
                                className="chapter-header" 
                                onClick={() => toggleChapter(subjName, chapterName)}
                                style={{ padding: '6px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', borderBottom: isChExpanded ? '1px solid var(--border-light)' : 'none' }}
                              >
                                <div className="chapter-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <span className="expand-icon" style={{ fontSize: '8px', transform: isChExpanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}>▶</span>
                                  <span className="chapter-name" style={{ fontWeight: 600, fontSize: '12.5px' }}>📘 {chapterName}</span>
                                  <span className="chapter-stats" style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>({topics.length} topics)</span>
                                </div>
                                <div className="chapter-progress" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <div className="chapter-progress-bar" style={{ width: '50px', height: '4px', background: 'var(--border-light)', borderRadius: '2px', overflow: 'hidden' }}>
                                    <div className="chapter-progress-fill" style={{ width: `${chapterMastery}%`, height: '100%', background: chProgressColor }}></div>
                                  </div>
                                  <span className="chapter-percent" style={{ fontSize: '10.5px', fontWeight: 600 }}>{Math.round(chapterMastery)}%</span>
                                </div>
                              </div>

                              {isChExpanded && (
                                <div className="topics-list" style={{ padding: '6px 4px 10px' }}>
                                  {/* Compact Sort Toolbar */}
                                  <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: '4px 6px 8px',
                                    fontSize: '11px',
                                    color: 'var(--text-muted)',
                                    borderBottom: '1px solid var(--border-light)',
                                    marginBottom: '10px',
                                    flexWrap: 'wrap',
                                    gap: '6px'
                                  }}>
                                    <span style={{ fontWeight: 600 }}>{sortedTopics.length} Topic{sortedTopics.length !== 1 ? 's' : ''}</span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <span style={{ fontSize: '10.5px' }}>Sort:</span>
                                      <button
                                        type="button"
                                        onClick={() => handleSort('mastery')}
                                        style={{
                                          background: sortField === 'mastery' ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                                          color: sortField === 'mastery' ? 'var(--accent)' : 'var(--text-muted)',
                                          border: sortField === 'mastery' ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                                          padding: '2px 8px',
                                          borderRadius: '12px',
                                          fontSize: '10.5px',
                                          fontWeight: sortField === 'mastery' ? 700 : 500,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        Mastery {sortField === 'mastery' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSort('topicName')}
                                        style={{
                                          background: sortField === 'topicName' ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                                          color: sortField === 'topicName' ? 'var(--accent)' : 'var(--text-muted)',
                                          border: sortField === 'topicName' ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                                          padding: '2px 8px',
                                          borderRadius: '12px',
                                          fontSize: '10.5px',
                                          fontWeight: sortField === 'topicName' ? 700 : 500,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        Name {sortField === 'topicName' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSort('attempts')}
                                        style={{
                                          background: sortField === 'attempts' ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                                          color: sortField === 'attempts' ? 'var(--accent)' : 'var(--text-muted)',
                                          border: sortField === 'attempts' ? '1px solid var(--accent)' : '1px solid var(--border-light)',
                                          padding: '2px 8px',
                                          borderRadius: '12px',
                                          fontSize: '10.5px',
                                          fontWeight: sortField === 'attempts' ? 700 : 500,
                                          cursor: 'pointer'
                                        }}
                                      >
                                        Practiced {sortField === 'attempts' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                                      </button>
                                    </div>
                                  </div>

                                  {/* List of Unified Topic Cells (One cell per topic) */}
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    {sortedTopics.map(topic => {
                                      const mastery = Math.round(topic.mastery);
                                      const confidence = Math.round(topic.confidence);
                                      const attempts = Number(topic.attempts || topic.confidence || topic.questionsAttempted || 0);
                                      const isAbsent = !!topic.isAbsentExam;
                                      const state = topic.state;
                                      const practiceCount = topic.practiceCount || 0;
                                      const maxPractices = Number((topic as any).setsRequired || PRACTICE_QUOTA_SSOT.SETS_REQUIRED);
                                      const qPerSet = Number((topic as any).questionsPerSet || PRACTICE_QUOTA_SSOT.QUESTIONS_PER_SET);
                                      const reqMasteryQs = Number((topic as any).requiredConfidence || PRACTICE_QUOTA_SSOT.REQUIRED_CONFIDENCE);
                                      const isSprintEligible = Boolean((topic as any).isSprintEligible);
                                      const isMeritGrace = Boolean((topic as any).isExamMeritGrace);
                                      const isLimitReached = !isSprintEligible && practiceCount >= maxPractices;
                                      const isMasteredState = state === 'mastered';
                                      const targetUrl = `/student/topic?topicCode=${encodeURIComponent(topic.topicCode)}&category=${topic.state}`;

                                      // Status styling
                                      let statusBadgeColor = 'var(--text-muted)';
                                      let statusBadgeBg = 'rgba(148, 163, 184, 0.12)';
                                      let statusLabel = 'Needs Attention';
                                      let masteryBarColor = 'var(--danger)';

                                      const exAcc = (topic as any).examAccuracy;
                                      const exCorrect = Number((topic as any).examCorrect || 0);
                                      const exTotal = Number((topic as any).examTotal || 0);
                                      const isLowExamOverride = exTotal > 0 && typeof exAcc === 'number' && exAcc < MASTERY_THRESHOLDS.PRACTICING_MIN;

                                      if (isMasteredState) {
                                        statusBadgeColor = 'var(--success)';
                                        statusBadgeBg = 'rgba(16, 185, 129, 0.12)';
                                        statusLabel = isMeritGrace ? 'Mastered (Merit Grace)' : 'Mastered';
                                        masteryBarColor = 'var(--success)';
                                      } else if (state === 'practiceReady') {
                                        statusBadgeColor = '#4a8ec2';
                                        statusBadgeBg = 'rgba(74, 142, 194, 0.14)';
                                        statusLabel = 'Ready';
                                        masteryBarColor = '#4a8ec2';
                                      } else if (state === 'practicing' || state === 'continuePractice' || state === 'revision') {
                                        statusBadgeColor = isSprintEligible ? '#8a76b8' : 'var(--warning)';
                                        statusBadgeBg = isSprintEligible ? 'rgba(139, 92, 246, 0.12)' : 'rgba(245, 158, 11, 0.12)';
                                        statusLabel = isSprintEligible ? '🌟 Bonus Sprint Unlocked' : 'Practicing';
                                        masteryBarColor = mastery >= 80 ? 'var(--warning)' : 'var(--danger)';
                                      } else {
                                        statusBadgeColor = 'var(--danger)';
                                        statusBadgeBg = 'rgba(239, 68, 68, 0.12)';
                                        statusLabel = isLowExamOverride ? 'Focus (Exam <50%)' : 'Needs Attention';
                                        masteryBarColor = 'var(--danger)';
                                      }

                                      let expIcon = '⚪';
                                      let expColor = 'var(--text-muted)';
                                      let expText = '';

                                      if (state === 'needsAttention') {
                                        if (isLowExamOverride) {
                                          expIcon = '📉';
                                          expColor = 'var(--danger)';
                                          expText = `Practice accuracy is ${mastery}%, but Proctored Exam score is ${exAcc}% (${exCorrect}/${exTotal} Qs — below 50%). Score ≥ 50% in a proctored exam to move to Practice, or ≥ 80% for Mastered.`;
                                        } else if (isLimitReached) {
                                          expIcon = '🔒';
                                          expColor = 'var(--text-muted)';
                                          expText = `${practiceCount}/${maxPractices} practices done (${mastery}% accuracy). Quota reached. Consult teacher for further guidance.`;
                                        } else if (isAbsent) {
                                          expIcon = '⚠️';
                                          expColor = 'var(--danger)';
                                          expText = 'Missed scheduled exam. Complete practice questions to recover concept understanding.';
                                        } else if (attempts === 0 || practiceCount === 0) {
                                          expIcon = '⚪';
                                          expColor = 'var(--text-muted)';
                                          expText = mastery > 0
                                            ? `Exam Baseline (${mastery}%). Start Practice Set 1 (${qPerSet} Qs) to assess concept understanding.`
                                            : `Never practiced yet (0/${maxPractices} sets). Start 1st practice to assess concept baseline.`;
                                        } else {
                                          expIcon = '🚨';
                                          expColor = 'var(--danger)';
                                          expText = `${practiceCount}/${maxPractices} practices done (${mastery}% accuracy). ${Math.max(0, maxPractices - practiceCount)} practice set(s) left — focus on weak areas.`;
                                        }
                                      } else if (state === 'practicing' || state === 'continuePractice' || state === 'revision') {
                                        if (isSprintEligible) {
                                          expIcon = '🎯';
                                          expColor = '#8a76b8';
                                          expText = `🌟 MERIT BONUS UNLOCKED! Consistent effort (${mastery}% accuracy) earned a 3-Question Precision Sprint — score 3/3 (100%) to clinch Mastered!`;
                                        } else if (practiceCount === 0 && mastery >= 90) {
                                          expIcon = '📝';
                                          expColor = 'var(--accent)';
                                          expText = `Exam Baseline: ${mastery}% • Complete ${maxPractices} Practice Sets to certify Topic Mastery.`;
                                        } else if (mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && attempts < reqMasteryQs) {
                                          const needed = Math.max(1, reqMasteryQs - attempts);
                                          expIcon = '📖';
                                          expColor = 'var(--accent)';
                                          expText = `High accuracy (${mastery}%), but needs ${needed} more verified question(s) across ${maxPractices} sets for Certified Mastered.`;
                                        } else if (practiceCount === 1) {
                                          expIcon = '📈';
                                          expColor = 'var(--warning)';
                                          expText = `Set 1 complete (${mastery}% calibrated). Complete Set 2 (${qPerSet} Qs) with higher-order (Hard / Apply–Create) depth to reach Mastered (90%+).`;
                                        } else if (isLimitReached) {
                                          expIcon = '🔒';
                                          expColor = 'var(--text-muted)';
                                          expText = mastery >= 80
                                            ? `${practiceCount}/${maxPractices} practices done (${mastery}% accuracy). Mastered (90%+) requires higher-order (Hard / Apply–Create) depth or a 3/3 Precision Sprint.`
                                            : `${practiceCount}/${maxPractices} practices done (${mastery}% accuracy). Practice quota completed.`;
                                        } else {
                                          expIcon = '📈';
                                          expColor = 'var(--warning)';
                                          expText = `${practiceCount}/${maxPractices} practices done (${mastery}% accuracy). Complete Practice Set ${practiceCount + 1} (${qPerSet} Qs) to aim for 90%+ Mastered.`;
                                        }
                                      } else if (state === 'practiceReady') {
                                        expIcon = '🔵';
                                        expColor = '#4a8ec2';
                                        const exAcc = (topic as any).examAccuracy;
                                        const exTotal = (topic as any).examTotal || 0;
                                        expText = exTotal > 0 && typeof exAcc === 'number'
                                          ? `Practice complete (${mastery}%). Exam score: ${exAcc}% (${exTotal} Qs) — score ≥ 80% on your next proctored exam to unlock 🟢 Exam-Verified Mastered.`
                                          : `Practice complete (${mastery}%). Ready for proctored exam verification — score ≥ 80% in an exam to unlock 🟢 Mastered!`;
                                      } else if (state === 'mastered') {
                                        if (isMeritGrace) {
                                          expIcon = '🌟';
                                          expColor = 'var(--success)';
                                          expText = `Certified Mastered via Exam Merit Grace (Strong proctored exam performance + consistent practice).`;
                                        } else {
                                          expIcon = '⭐';
                                          expColor = 'var(--success)';
                                          expText = `Mastered (${mastery}% accuracy across ${attempts} verified questions). Concept complete.`;
                                        }
                                      } else {
                                        expIcon = '⚪';
                                        expColor = 'var(--text-muted)';
                                        expText = `${mastery}% accuracy across ${attempts} verified questions.`;
                                      }

                                      let btnLabel = isMasteredState
                                        ? '⭐ Mastered'
                                        : (isSprintEligible
                                            ? '⚡ Start 3-Question Precision Sprint (Set 3) →'
                                            : (isLimitReached
                                                ? `🔒 Quota Used (${practiceCount}/${maxPractices})`
                                                : (practiceCount === 0 ? 'Start 1st Practice →' : `Practice Set ${practiceCount + 1} →`)));

                                      return (
                                        <div
                                          key={topic.topicCode}
                                          onClick={() => {
                                            if (!isMasteredState && !isLimitReached) router.push(targetUrl);
                                          }}
                                          style={{
                                            background: isSprintEligible ? 'rgba(139, 92, 246, 0.04)' : 'var(--surface)',
                                            borderRadius: '8px',
                                            border: isSprintEligible ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid var(--border-light)',
                                            padding: '12px 14px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '8px',
                                            cursor: isMasteredState || isLimitReached ? 'default' : 'pointer'
                                          }}
                                          className={isMasteredState || isLimitReached ? '' : 'topic-card-hover'}
                                        >
                                          {/* Row 1: Topic Name & Status Badge */}
                                          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                                            <div style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--text)', lineHeight: 1.35, flex: 1 }}>
                                              📍 {topic.topicName || topic.topicCode}
                                            </div>
                                            <span style={{
                                              fontSize: '11px',
                                              fontWeight: 700,
                                              padding: '2px 8px',
                                              borderRadius: '12px',
                                              background: statusBadgeBg,
                                              color: statusBadgeColor,
                                              whiteSpace: 'nowrap',
                                              flexShrink: 0
                                            }}>
                                              {statusLabel} • {mastery}%
                                            </span>
                                          </div>

                                          {/* Row 2: Mastery Progress Bar */}
                                          <div style={{ width: '100%', height: '4px', background: 'rgba(148, 163, 184, 0.15)', borderRadius: '2px', overflow: 'hidden' }}>
                                            <div style={{ width: `${Math.min(100, Math.max(0, mastery))}%`, height: '100%', background: masteryBarColor, borderRadius: '2px' }} />
                                          </div>

                                          {/* Row 3: Metrics (Practiced, Confidence, Last Activity) */}
                                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', fontSize: '11.5px', color: 'var(--text-muted)' }}>
                                            <span style={{ fontWeight: 600, color: practiceCount === 0 ? '#e07070' : 'var(--text)' }}>
                                              🎯 {practiceCount === 0 ? `0/${maxPractices} Sets (Never Practiced)` : `${practiceCount}/${maxPractices} Practices Done`}
                                            </span>
                                            <span>•</span>
                                            <span>📊 {confidence}% Confidence ({attempts}/{reqMasteryQs} Qs)</span>
                                            {exTotal > 0 && typeof exAcc === 'number' && (
                                              <>
                                                <span>•</span>
                                                <span style={{
                                                  fontWeight: 700,
                                                  color: exAcc < MASTERY_THRESHOLDS.PRACTICING_MIN
                                                    ? 'var(--danger)'
                                                    : exAcc >= MASTERY_THRESHOLDS.EXAM_VERIFIED_MIN
                                                      ? 'var(--success)'
                                                      : 'var(--warning)'
                                                }}>
                                                  📝 Exam: {exAcc}% ({exCorrect}/{exTotal})
                                                </span>
                                              </>
                                            )}
                                            <span>•</span>
                                            <span>🕒 {formatDateOrFallback(topic.lastAttempt, 'Never')}</span>
                                          </div>

                                          {/* Row 4: Diagnostic Guidance Note */}
                                          <div style={{ fontSize: '11.5px', color: expColor, lineHeight: 1.4 }}>
                                            <span>{expIcon}</span> {expText}
                                          </div>

                                          {/* Row 5: Action Button / Completed Badge */}
                                          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', paddingTop: '6px', borderTop: '1px dashed var(--border-light)' }}>
                                            {isMasteredState ? (
                                              <span style={{
                                                fontSize: '11.5px',
                                                fontWeight: 700,
                                                color: 'var(--success)',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '4px',
                                                padding: '4px 8px'
                                              }}>
                                                ✓ Concept Certified Mastered
                                              </span>
                                            ) : isLimitReached ? (
                                              <span style={{
                                                padding: '4px 10px',
                                                borderRadius: '20px',
                                                fontSize: '10.5px',
                                                fontWeight: 600,
                                                background: 'rgba(148, 163, 184, 0.12)',
                                                color: 'var(--text-muted)',
                                                border: '1px solid var(--border-light)'
                                              }}>
                                                🔒 Locked ({practiceCount}/{maxPractices})
                                              </span>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  router.push(targetUrl);
                                                }}
                                                className="btn btn-sm btn-primary"
                                                style={{
                                                  padding: '5px 14px',
                                                  borderRadius: '20px',
                                                  fontSize: '11.5px',
                                                  fontWeight: 600,
                                                  background: practiceCount === 0 ? 'linear-gradient(135deg, #e07070 0%, #cf6666 100%)' : 'var(--accent-grad)',
                                                  color: '#fff',
                                                  cursor: 'pointer',
                                                  border: 'none',
                                                  display: 'inline-flex',
                                                  alignItems: 'center',
                                                  gap: '4px'
                                                }}
                                              >
                                                <span>{btnLabel}</span>
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              </div>
            )}
          </div>
          </>
        )}
      </div>
    </div>
  );
}