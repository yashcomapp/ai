'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { fetchWithToken } from '@/lib/swrFetcher';
import { ParentPageShell } from '@/components/parent';
import { TabsSkeleton } from '@/components/common/Skeletons';
import { useToggleSet } from '@/hooks/useToggleSet';
import { formatDateOrFallback } from '@/lib/dateUtils';
import { getProgressColor } from '@/types/scorecard.types';
import { MASTERY_THRESHOLDS, PRACTICE_QUOTA_SSOT } from '@/lib/dashboardMetrics';
import { getCanonicalSubjectName } from '@/lib/questionTypes';
import { LearningTopicItem, LearningPathData } from '@/types/learning.types';
import {
  LearningStatusBar,
  LearningTabControls,
  LearningPracticeFilterBar,
  computePracticeBreakdown,
  getPracticeSubFilterBucket,
} from '@/components/learning';

export default function ParentLearningClient() {
  const { firebaseUser } = useAuth();
  const router = useRouter();

  // Child selection state
  const [children, setChildren] = useState<{ code: string; name: string }[]>([]);
  const [selectedChildCode, setSelectedChildCode] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('studentCode') || params.get('child') || '';
    }
    return '';
  });

  // Fetch parent dashboard to get children list
  useEffect(() => {
    let isMounted = true;
    async function loadParentProfile() {
      if (!firebaseUser) return;
      try {
        const idToken = await firebaseUser.getIdToken();
        const res = await fetch('/api/parent/dashboard', {
          headers: { 'Authorization': `Bearer ${idToken}` }
        });
        if (res.ok && isMounted) {
          const data = await res.json();
          const mapped = (data.children || []).map((c: any) => ({
            code: c.studentCode,
            name: c.name || c.studentCode
          }));
          setChildren(mapped);
          if (mapped.length > 0 && !selectedChildCode) {
            setSelectedChildCode(mapped[0].code);
          }
        }
      } catch (err) {
        console.warn('Failed to load children profiles:', err);
      }
    }
    loadParentProfile();
    return () => { isMounted = false; };
  }, [firebaseUser, selectedChildCode]);

  // Sync selectedChildCode with URL
  const handleSelectChild = (code: string) => {
    setSelectedChildCode(code);
    router.replace(`/parent/learning?studentCode=${encodeURIComponent(code)}`);
  };

  // Learning data fetcher
  const swrKey = firebaseUser && selectedChildCode 
    ? `/api/parent/learning?studentCode=${encodeURIComponent(selectedChildCode)}` 
    : null;

  const { data, error: swrError, isLoading } = useSWR<LearningPathData>(
    swrKey,
    async (url: string) => {
      const res = await fetchWithToken(url, firebaseUser);
      return res;
    },
    { revalidateOnFocus: false, dedupingInterval: 60000 }
  );

  const [activeTab, setActiveTab] = useState<'all' | 'needsAttention' | 'continuePractice' | 'mastered'>('needsAttention');
  const [practiceSubFilter, setPracticeSubFilter] = useState<'all' | 'zero' | 'in_progress' | 'locked'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // All subjects & chapters start collapsed by default for a clean overview
  const [expandedSubjects, toggleSubject, isSubjectExpanded] = useToggleSet();
  const [expandedChapters, toggleChapterSet, isChapterExpanded, setExpandedChapters] = useToggleSet();
  const [tabInitialized, setTabInitialized] = useState(false);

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

  const toggleChapter = (subjName: string, chapterName: string) => {
    toggleChapterSet(`${subjName}||${chapterName}`);
  };

  // Sub-filter counts
  const allTopicsList = useMemo(() => {
    if (!data) return [];
    return [
      ...(data.needsAttention || []),
      ...(data.continuePractice || []),
      ...(data.mastered || [])
    ];
  }, [data]);

  const practiceBreakdown = useMemo(
    () => computePracticeBreakdown(data?.continuePractice || []),
    [data?.continuePractice]
  );

  const focusBreakdown = useMemo(
    () => computePracticeBreakdown(data?.needsAttention || []),
    [data?.needsAttention]
  );

  const allBreakdown = useMemo(
    () => computePracticeBreakdown(allTopicsList),
    [allTopicsList]
  );

  const practicedCount = useMemo(() => {
    if (data?.counts?.uniqueTopicsPracticed !== undefined) {
      return data.counts.uniqueTopicsPracticed;
    }
    return allTopicsList.filter(t => (t.practiceCount || 0) > 0).length;
  }, [data, allTopicsList]);

  const totalConductedCount = data?.counts?.totalAssignedCount || allTopicsList.length;

  // Group topics for current tab
  const currentTabTopics = useMemo(() => {
    if (!data) return [];
    let list: LearningTopicItem[] = [];
    if (activeTab === 'all') {
      list = allTopicsList;
    } else if (activeTab === 'needsAttention') {
      list = data.needsAttention || [];
    } else if (activeTab === 'continuePractice') {
      list = data.continuePractice || [];
    } else if (activeTab === 'mastered') {
      list = data.mastered || [];
    }

    if (activeTab !== 'mastered' && practiceSubFilter !== 'all') {
      list = list.filter(t => getPracticeSubFilterBucket(t) === practiceSubFilter);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter(t => 
        (t.topicName || '').toLowerCase().includes(q) ||
        (t.chapterName || '').toLowerCase().includes(q) ||
        (t.subjectName || '').toLowerCase().includes(q) ||
        (t.topicCode || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [data, activeTab, practiceSubFilter, searchTerm, allTopicsList]);

  // Group by Subject -> Chapter
  const groupedData = useMemo(() => {
    const map = new Map<string, Map<string, LearningTopicItem[]>>();
    for (const t of currentTabTopics) {
      const subj = t.subjectName || getCanonicalSubjectName(t.subjectCode) || 'General';
      const chap = t.chapterName || `Chapter ${t.chapterNumber || 'General'}`;
      if (!map.has(subj)) map.set(subj, new Map());
      const subMap = map.get(subj)!;
      if (!subMap.has(chap)) subMap.set(chap, []);
      subMap.get(chap)!.push(t);
    }
    return map;
  }, [currentTabTopics]);

  const activeChildName = children.find(c => c.code === selectedChildCode)?.name || selectedChildCode;

  // Lightweight read of SQ (Student Quotient) for the Progress · LOS title badge
  const { data: loopData } = useSWR<any>(
    firebaseUser && selectedChildCode ? `/api/parent/daily-loop?studentCode=${encodeURIComponent(selectedChildCode)}` : null,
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
  const sqTotal = typeof loopData?.sq?.total === 'number' ? Math.round(loopData.sq.total) : null;
  const sqBadgeColor = sqTotal !== null
    ? (sqTotal >= 75 ? '#5fa07b' : sqTotal >= 50 ? '#c29b57' : '#c47e6e')
    : '#7da5c4';
  const sqRingCircumference = 2 * Math.PI * 19;
  const sqRingOffset = sqTotal !== null ? sqRingCircumference * (1 - Math.max(0, Math.min(100, sqTotal)) / 100) : sqRingCircumference;

  return (
    <ParentPageShell
      maxWidth="960px"
      backHref="/parent"
      bannerRight={
        sqTotal !== null ? (
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '5px 12px 5px 6px',
            borderRadius: '999px',
            background: 'rgba(17, 19, 24, 0.55)',
            border: '1px solid rgba(255, 255, 255, 0.10)',
          }}>
            <svg width="46" height="46" viewBox="0 0 46 46" style={{ flexShrink: 0 }}>
              <circle cx="23" cy="23" r="19" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
              <circle
                cx="23"
                cy="23"
                r="19"
                fill="none"
                stroke={sqBadgeColor}
                strokeWidth="4"
                strokeDasharray={sqRingCircumference}
                strokeDashoffset={sqRingOffset}
                strokeLinecap="round"
                transform="rotate(-90 23 23)"
              />
              <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="#d6dde8" fontSize="13" fontWeight="600">
                {sqTotal}
              </text>
            </svg>
            <div style={{ lineHeight: 1.15 }}>
              <div style={{ fontSize: '11px', fontWeight: 600, color: '#d6dde8' }}>SQ</div>
              <div style={{ fontSize: '10px', color: '#9bb0c9' }}>/ 100</div>
            </div>
          </div>
        ) : undefined
      }
    >
      <div style={{ maxWidth: '960px', margin: '0 auto', padding: '4px 2px 32px' }}>
        
        {/* Children Selector Pills (if multiple children linked) */}
        {children.length > 1 && (
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', overflowX: 'auto', paddingBottom: '4px' }}>
            {children.map(child => (
              <button
                key={child.code}
                onClick={() => handleSelectChild(child.code)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  border: selectedChildCode === child.code ? '1px solid rgba(255,255,255,0.16)' : '1px solid var(--border)',
                  background: selectedChildCode === child.code ? 'var(--yc-nav-active-bg)' : 'var(--surface)',
                  color: selectedChildCode === child.code ? 'var(--text-white)' : 'var(--text-muted)'
                }}
              >
                {child.name}
              </button>
            ))}
          </div>
        )}

        {/* Search Input */}
        <div style={{ marginBottom: '10px' }}>
          <input
            type="text"
            placeholder="Search subject, chapter or topic..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--text)',
              fontSize: '13px'
            }}
          />
        </div>

        {/* Loading State */}
        {isLoading && (
          <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)' }}>
            <TabsSkeleton />
            <div style={{ marginTop: '12px', fontSize: '13px' }}>Loading topic mastery data...</div>
          </div>
        )}

        {/* Error State */}
        {swrError && (
          <div className="card" style={{ padding: '20px', textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--danger)', borderRadius: 'var(--radius)' }}>
            <div style={{ fontSize: '28px', marginBottom: '8px' }}>⚠️</div>
            <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--danger)', marginBottom: '4px' }}>
              Unable to load Learning OS
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {swrError.message || 'Access restricted or network issue.'}
            </div>
          </div>
        )}

        {!isLoading && !swrError && data && (
          <>
            {/* Streamlined Active Syllabus Coverage Status */}
            <LearningStatusBar
              masteredCount={data.counts?.masteredCount ?? (data.mastered?.length || 0)}
              practicedCount={practicedCount}
              totalConducted={totalConductedCount}
            />

            {/* Tab Controls: Uniform 2-Line Symmetric Layout */}
            <LearningTabControls
              activeTab={activeTab}
              onSelectTab={(tab) => {
                setActiveTab(tab);
                setPracticeSubFilter('all');
              }}
              counts={{
                all: totalConductedCount,
                needsAttention: data.needsAttention?.length || 0,
                continuePractice: data.continuePractice?.length || 0,
                mastered: data.mastered?.length || 0
              }}
            />

            {/* Practice Sub-filters in ONE Line with Horizontal Touch Scroll */}
            {activeTab !== 'mastered' && (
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
                    <strong>${focusBreakdown.zero} unpracticed topic${focusBreakdown.zero > 1 ? 's' : ''}</strong> are currently in Focus.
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
                  View in Focus (${focusBreakdown.zero}) →
                </button>
              </div>
            )}

            {/* Empty state */}
            {currentTabTopics.length === 0 && (
              <div style={{ textAlign: 'center', padding: '40px 16px', background: 'var(--surface)', borderRadius: 'var(--radius)', border: '1px solid var(--border-light)' }}>
                <div style={{ fontSize: '28px', marginBottom: '8px' }}>
                  {activeTab === 'mastered' ? '🏆' : (activeTab === 'needsAttention' ? '🎉' : (activeTab === 'continuePractice' && focusBreakdown.zero > 0 ? '🎯' : '📖'))}
                </div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text)', marginBottom: '4px' }}>
                  {activeTab === 'needsAttention'
                    ? 'No topics currently in Focus. Everything tested is progressing solidly!'
                    : (activeTab === 'mastered'
                      ? 'No topics fully mastered yet. Ongoing practice will certify topics.'
                      : (activeTab === 'continuePractice' && focusBreakdown.zero > 0
                        ? `${focusBreakdown.zero} Unpracticed Topic${focusBreakdown.zero > 1 ? 's' : ''} in Focus`
                        : 'No topics currently in this practice filter.'))}
                </div>
                {activeTab === 'continuePractice' && focusBreakdown.zero > 0 && (
                  <div style={{ marginTop: '14px', display: 'flex', justifyContent: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('needsAttention');
                        setPracticeSubFilter('zero');
                      }}
                      className="btn btn-sm btn-primary"
                      style={{ fontSize: '12px', padding: '6px 14px', borderRadius: '20px' }}
                    >
                      🚨 View Focus Topics (${focusBreakdown.zero}) →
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
                      📋 View All Unpracticed (${allBreakdown.zero}) →
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Modern 2×2 Bento Progress Ring Grid (tap any subject to expand details) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            {Array.from(groupedData.entries()).map(([subjName, chapters], subjIdx) => {
              const isSubjExpanded = isSubjectExpanded(subjName);
              const allSubjTopics = Array.from(chapters.values()).flat();
              const subjectMastery = allSubjTopics.length > 0
                ? allSubjTopics.reduce((acc, t) => acc + (t.mastery || 0), 0) / allSubjTopics.length
                : 0;
              const palette = [
                { bg: 'var(--yc-sage-bg)', fg: '#5fa07b', tr: '#2b3d34', bd: 'rgba(95,160,123,0.18)', tx: '#cddbd2', sub: '#8fa698' },
                { bg: 'var(--yc-plum-bg)', fg: '#9a86ba', tr: '#342f44', bd: 'rgba(154,134,186,0.18)', tx: '#d2cde0', sub: '#9f96b3' },
                { bg: 'var(--yc-terra-bg)', fg: '#c47e6e', tr: '#40302b', bd: 'rgba(196,126,110,0.18)', tx: '#dfd0cb', sub: '#a8918a' },
                { bg: 'var(--yc-hero-bg)', fg: '#7da5c4', tr: '#283d59', bd: 'rgba(125,165,196,0.18)', tx: '#d2dce8', sub: '#9bb0c9' },
              ][subjIdx % 4];
              const ringR = 27;
              const ringC = 2 * Math.PI * ringR;
              const ringOffset = ringC * (1 - Math.max(0, Math.min(100, subjectMastery)) / 100);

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
                    <svg width="66" height="66" viewBox="0 0 66 66" style={{ flexShrink: 0 }}>
                      <circle cx="33" cy="33" r={ringR} fill="none" stroke={palette.tr} strokeWidth="7" />
                      <circle
                        cx="33"
                        cy="33"
                        r={ringR}
                        fill="none"
                        stroke={palette.fg}
                        strokeWidth="7"
                        strokeDasharray={ringC}
                        strokeDashoffset={ringOffset}
                        strokeLinecap="round"
                        transform="rotate(-90 33 33)"
                      />
                      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill={palette.tx} fontSize="14.5" fontWeight="600">
                        {Math.round(subjectMastery)}%
                      </text>
                    </svg>
                    <div style={{ minWidth: 0, flex: isSubjExpanded ? 1 : undefined }}>
                      <div style={{ fontWeight: 600, fontSize: '15px', color: isSubjExpanded ? 'var(--text-white)' : palette.tx, lineHeight: 1.25 }}>
                        {subjName}
                      </div>
                      <div style={{ fontSize: '12px', color: isSubjExpanded ? 'var(--text-muted)' : palette.sub, marginTop: '3px' }}>
                        {chapters.size} ch · {allSubjTopics.length} topics
                      </div>
                    </div>
                    {isSubjExpanded && (
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', flexShrink: 0 }}>Close ▴</span>
                    )}
                  </div>

                  {isSubjExpanded && (
                    <div style={{ padding: '8px 10px' }}>
                      {Array.from(chapters.entries()).map(([chapterName, topics]) => {
                        const chapterKey = `${subjName}||${chapterName}`;
                        const isChExpanded = expandedChapters.has(chapterKey);
                        const chMastery = topics.length > 0
                          ? topics.reduce((acc, t) => acc + (t.mastery || 0), 0) / topics.length
                          : 0;

                        return (
                          <div key={chapterName} style={{ marginBottom: '8px', border: '1px solid var(--border-light)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-soft)', overflow: 'hidden' }}>
                            <div
                              onClick={() => toggleChapter(subjName, chapterName)}
                              style={{
                                padding: '8px 12px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                cursor: 'pointer',
                                borderBottom: isChExpanded ? '1px solid var(--border-light)' : 'none'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '9px', transform: isChExpanded ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s' }}>▶</span>
                                <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--text)' }}>📘 {chapterName}</span>
                                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>({topics.length})</span>
                              </div>
                              <span style={{ fontSize: '11.5px', fontWeight: 700, color: getProgressColor(chMastery) }}>{Math.round(chMastery)}%</span>
                            </div>

                            {isChExpanded && (
                              <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {topics.map(topic => {
                                  const mastery = Math.round(topic.mastery);
                                  const confidence = Math.round(topic.confidence);
                                  const attempts = Number(topic.attempts || topic.confidence || 0);
                                  const isAbsent = !!topic.isAbsentExam;
                                  const state = topic.state;
                                  const practiceCount = topic.practiceCount || 0;
                                  const isMasteredState = state === 'mastered';

                                  let statusBadgeColor = 'var(--text-muted)';
                                  let statusBadgeBg = 'rgba(148, 163, 184, 0.12)';
                                  let statusLabel = 'Needs Attention';
                                  let masteryBarColor = 'var(--danger)';

                                  if (isMasteredState) {
                                    statusBadgeColor = 'var(--success)';
                                    statusBadgeBg = 'rgba(16, 185, 129, 0.12)';
                                    statusLabel = 'Mastered';
                                    masteryBarColor = 'var(--success)';
                                  } else if (state === 'practicing' || state === 'continuePractice' || state === 'revision') {
                                    statusBadgeColor = 'var(--warning)';
                                    statusBadgeBg = 'rgba(245, 158, 11, 0.12)';
                                    statusLabel = 'Practicing';
                                    masteryBarColor = mastery >= 80 ? 'var(--warning)' : 'var(--danger)';
                                  } else {
                                    statusBadgeColor = 'var(--danger)';
                                    statusBadgeBg = 'rgba(239, 68, 68, 0.12)';
                                    statusLabel = 'Needs Attention';
                                    masteryBarColor = 'var(--danger)';
                                  }

                                  const reqConf = Number((topic as any).requiredConfidence || PRACTICE_QUOTA_SSOT.REQUIRED_CONFIDENCE);
                                  const setsReq = Number((topic as any).setsRequired || PRACTICE_QUOTA_SSOT.SETS_REQUIRED);
                                  const qPerSet = Number((topic as any).questionsPerSet || PRACTICE_QUOTA_SSOT.QUESTIONS_PER_SET);
                                  let expIcon = '⚪';
                                  let expColor = 'var(--text-muted)';
                                  let expText = '';

                                  if (state === 'needsAttention') {
                                    if (practiceCount >= setsReq) {
                                      expIcon = '🔒';
                                      expColor = 'var(--text-muted)';
                                      expText = `${practiceCount}/${setsReq} practices done (${mastery}% accuracy). Quota reached.`;
                                    } else if (isAbsent) {
                                      expIcon = '⚠️';
                                      expColor = 'var(--danger)';
                                      expText = 'Missed scheduled exam. Practice required to assess baseline.';
                                    } else if (attempts === 0) {
                                      expIcon = '⚪';
                                      expColor = 'var(--text-muted)';
                                      expText = `Never practiced yet (0/${setsReq} sets). Pending 1st practice.`;
                                    } else {
                                      expIcon = '🚨';
                                      expColor = 'var(--danger)';
                                      expText = `${practiceCount}/${setsReq} practices done (${mastery}% accuracy). Needs attention in weak concepts.`;
                                    }
                                  } else if (state === 'practicing' || state === 'continuePractice' || state === 'revision') {
                                    const isSprintEligible = Boolean((topic as any).isSprintEligible);
                                    if (isSprintEligible) {
                                      expIcon = '🎯';
                                      expColor = '#8a76b8';
                                      expText = `🌟 Bonus 3-Question Precision Sprint unlocked (${mastery}% accuracy) — needs 3/3 (100%) to clinch Mastered.`;
                                    } else if (mastery >= MASTERY_THRESHOLDS.MASTERED_MIN && attempts < reqConf) {
                                      const needed = Math.max(1, reqConf - attempts);
                                      expIcon = '📖';
                                      expColor = 'var(--accent)';
                                      expText = `High accuracy (${mastery}%), but needs ${needed} more verified question(s) across ${setsReq} sets for Certified Mastered.`;
                                    } else if (practiceCount >= 1 && practiceCount < setsReq) {
                                      expIcon = '📈';
                                      expColor = 'var(--warning)';
                                      expText = `Set ${practiceCount} complete (${mastery}% calibrated). Complete next set (${qPerSet} Qs) to reach Mastered (90%+).`;
                                    } else if (practiceCount >= setsReq) {
                                      expIcon = '🔒';
                                      expColor = 'var(--text-muted)';
                                      expText = mastery >= 80
                                        ? `${setsReq}/${setsReq} practices done (${mastery}% accuracy). Mastered (90%+) requires higher-order (Hard / Apply–Create) depth or a 3/3 Precision Sprint.`
                                        : `${setsReq}/${setsReq} practices done (${mastery}% accuracy). Practice quota completed.`;
                                    } else {
                                      expIcon = '📈';
                                      expColor = 'var(--warning)';
                                      expText = `${practiceCount}/${setsReq} practices done (${mastery}% accuracy). On track toward Mastered.`;
                                    }
                                  } else if (state === 'mastered') {
                                    expIcon = '⭐';
                                    expColor = 'var(--success)';
                                    expText = `Mastered (${mastery}% accuracy across ${attempts} verified questions). Concept complete.`;
                                  } else {
                                    expIcon = '⚪';
                                    expColor = 'var(--text-muted)';
                                    expText = `${mastery}% accuracy across ${attempts} verified questions.`;
                                  }

                                  return (
                                    <div
                                      key={topic.topicCode}
                                      style={{
                                        background: 'var(--surface)',
                                        borderRadius: '8px',
                                        border: '1px solid var(--border-light)',
                                        padding: '10px 12px',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '6px'
                                      }}
                                    >
                                      {/* Row 1: Topic Name & Status Badge */}
                                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                                        <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text)', lineHeight: 1.35, flex: 1 }}>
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

                                      {/* Row 3: Metrics */}
                                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '11px', color: 'var(--text-muted)' }}>
                                        <span style={{ fontWeight: 600, color: practiceCount === 0 ? '#e07070' : 'var(--text)' }}>
                                          🎯 {practiceCount}/{setsReq} Practices Done
                                        </span>
                                        <span>•</span>
                                        <span>📊 {confidence}% Confidence ({attempts}/{reqConf} Qs)</span>
                                        <span>•</span>
                                        <span>🕒 {formatDateOrFallback(topic.lastAttempt, 'Never')}</span>
                                      </div>

                                      {/* Row 4: Diagnostic Note (Rule 2F Parity) */}
                                      <div style={{ fontSize: '11.5px', color: expColor, lineHeight: 1.35 }}>
                                        <span>{expIcon}</span> {expText}
                                      </div>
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
              );
            })}
            </div>
          </>
        )}
      </div>
    </ParentPageShell>
  );
}
