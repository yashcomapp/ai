'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useReports } from '@/hooks/useReports';
import { getScoreColor } from '@/lib/dashboardMetrics';
import { exportStudentLqCardImage, exportBatchLqCardImage, formatReportStudentName } from '@/lib/lqCardExport';
import { sortBatchesAscending } from '@/lib/batchUtils';
import WhatsAppFieldSelectModal, { WhatsAppFieldOption } from '@/components/common/WhatsAppFieldSelectModal';
import ParentWhatsAppLoopModal from '@/components/admin/ParentWhatsAppLoopModal';

const BATCH_LQ_FIELDS: WhatsAppFieldOption[] = [
  { key: 'kpiSummary', label: 'KPI Summary Cards', description: 'Students count, Batch Avg SQ, Highest SQ, Exam Avg, Practice Avg' },
  { key: 'rank', label: 'Rank', description: 'Student rank in batch' },
  { key: 'lqScore', label: 'SQ Score', description: 'Overall Student Quotient %' },
  { key: 'examAvg', label: 'Exam Avg', description: 'Objective & subjective exam average' },
  { key: 'mastery', label: 'Mastery %', description: 'Topic mastery & retention score' },
  { key: 'efforts', label: 'Efforts %', description: 'Practice efforts & coverage' },
  { key: 'quality', label: 'Quality %', description: 'Practice accuracy & pacing' },
  { key: 'insight', label: 'Academic Insight', description: 'Pedagogical status badge' },
];

const STUDENT_LQ_BROADCAST_FIELDS: WhatsAppFieldOption[] = [
  { key: 'overallLq', label: 'Overall Student Quotient (SQ)', description: 'Composite score & performance tier' },
  { key: 'examAvg', label: '1. Exam Average & Attendance', description: 'Exam score, attendance rate, missed tests' },
  { key: 'practiceEfforts', label: '2. Practice Efforts & Topic Mastery', description: 'Assigned/mastered topics & questions solved' },
  { key: 'practiceQuality', label: '3. Practice Quality & Accuracy', description: 'Solution accuracy & pacing sincerity' },
  { key: 'conceptHealth', label: '4. Concept Health & Retention', description: 'Memory retention index & due revisions' },
  { key: 'educatorFeedback', label: "Educator's Diagnostic Feedback", description: '5-point personalized guidance for parents' },
];

interface StudentLQ {
  id: string;
  name: string;
  studentCode?: string;
  email?: string;
  parentEmail?: string;
  batchName?: string;
  batchIds?: string[];
  overallQuotient: number | null;
  examScore: number;
  practiceScore: number;
  qualityScore: number;
  healthScore: number;
  integrityScore: number;
  parentName?: string;
  parentMobile?: string;
  quotientData?: any;
}

export default function LearningQuotientReportPage() {
  const { firebaseUser, user } = useAuth();
  const router = useRouter();
  const { 
    getQuotientReport,
    error: reportError
  } = useReports();

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<StudentLQ[]>([]);
  const [batches, setBatches] = useState<{ id: string; name: string }[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefreshCaches = async () => {
    if (!firebaseUser) return;
    setRefreshing(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      await fetch('/api/admin/reports/learning-quotient', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ action: 'refresh' })
      });
      await loadRoster(duration);
    } catch (e) {
      console.error('Error refreshing LQ cache:', e);
    } finally {
      setRefreshing(false);
    }
  };

  // Sorting state
  const [sortField, setSortField] = useState<string>('overallQuotient');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const filteredStudents = useMemo(() => {
    return selectedBatchId === 'all'
      ? students
      : students.filter(s => s.batchIds?.includes(selectedBatchId));
  }, [students, selectedBatchId]);

  const sortedStudents = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      let aVal: any = a[sortField as keyof StudentLQ];
      let bVal: any = b[sortField as keyof StudentLQ];

      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }

      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredStudents, sortField, sortDirection]);

  // Selection and details state
  const [selectedCode, setSelectedCode] = useState('');
  const [quotientDetails, setQuotientDetails] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Search & details modal state
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedStudentInfo, setSelectedStudentInfo] = useState<{ name: string; email?: string } | null>(null);
  
  // Parent & report state
  const [parentMobile, setParentMobile] = useState('');
  const [parentName, setParentName] = useState('');
  const [studentMobile, setStudentMobile] = useState('');
  const [commentsText, setCommentsText] = useState('');
  const [isCommentsEdited, setIsCommentsEdited] = useState(false);

  // WhatsApp Broadcast Queue Wizard state
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [showWaLoopModal, setShowWaLoopModal] = useState(false);
  const [broadcastQueue, setBroadcastQueue] = useState<any[]>([]);
  const [broadcastIndex, setBroadcastIndex] = useState(0);
  const [broadcastActiveDetails, setBroadcastActiveDetails] = useState<any>(null);
  const [loadingBroadcastDetails, setLoadingBroadcastDetails] = useState(false);
  const [broadcastSelectedFields, setBroadcastSelectedFields] = useState<string[] | undefined>(undefined);
  const [fieldModalConfig, setFieldModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    subtitle: string;
    fields: WhatsAppFieldOption[];
    storageKey: string;
    confirmLabel: string;
    onConfirm: (selectedFields: string[]) => void;
  } | null>(null);
  const [duration, setDuration] = useState<'weekly' | 'monthly'>('monthly');
  const [whatsAppMode, setWhatsAppMode] = useState<'app' | 'web'>('app');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('los_whatsapp_mode');
      if (saved === 'app' || saved === 'web') {
        setWhatsAppMode(saved as 'app' | 'web');
      }
    } catch (_) {}
  }, []);

  // Load initial student roster based on duration
  const loadRoster = async (selectedDuration: string = duration) => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const resData = await getQuotientReport(idToken, undefined, selectedDuration);
      if (resData && resData.success) {
        setStudents(resData.students || []);
        setBatches(sortBatchesAscending(resData.batches || []));
      }
    } catch (e) {
      console.error('Error loading quotient roster:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseUser) {
      loadRoster(duration);
    }
  }, [firebaseUser, duration]);

  const generateStudentComments = (studentInfo: any, details: any): string => {
    if (!details || !details.components) return '';

    const name = studentInfo?.name || 'Student';
    const examComp = details.components.find((c: any) => c.parameterId === 'exam') || { score: 0, details: {} };
    const practiceComp = details.components.find((c: any) => c.parameterId === 'practice') || { score: 0, details: {} };
    const qualityComp = details.components.find((c: any) => c.parameterId === 'quality') || { score: 0, details: {} };
    const healthComp = details.components.find((c: any) => c.parameterId === 'topicHealth') || { score: 0, details: {} };

    const totalAssigned = healthComp.details?.totalTopics ?? practiceComp.details?.totalAssignedTopics ?? 0;
    const masteredTopics = healthComp.details?.masteredCount ?? 0;
    const practiceReadyTopics = healthComp.details?.practiceReadyCount ?? 0;
    const unmasteredTopics = Math.max(0, totalAssigned - masteredTopics - practiceReadyTopics);
    const practicedTopics = practiceComp.details?.topicsAttemptedCount ?? 0;
    const totalQuestions = practiceComp.details?.totalQuestionsAttempted ?? 0;

    // Point 1: Exam Performance Feedback
    let examText = '';
    if (examComp.score >= 85) {
      examText = `${name} is demonstrating consistent excellence in examinations with very strong conceptual foundations.`;
    } else if (examComp.score >= 60) {
      examText = `${name} shows satisfactory examination performance. Focusing on precision in minor conceptual nuances and structured revision will help achieve top-tier marks.`;
    } else {
      examText = `${name} requires targeted academic support and structured fundamental revision to reinforce core subject concepts.`;
    }
    if (examComp.details?.absent > 0) {
      examText += ` (Note: ${examComp.details.absent} missed examination(s) have been factored into the schedule.)`;
    }

    // Point 2: Pre-reading and Post-reading Feedback
    let readingText = '';
    const examScore = examComp.score ?? 0;
    const practiceScore = practiceComp.score ?? 0;
    if (examScore < 60 || practiceScore < 50) {
      readingText = `Pre-class preparation and post-class review are currently limited. Reading chapters beforehand and revising immediately after class is essential for concept retention.`;
    } else if (examScore < 80 || practiceScore < 75) {
      readingText = `Pre-reading and post-reading routines are moderate. Enhancing consistency in daily text reading will elevate comprehension and exam scores.`;
    } else {
      readingText = `Pre-reading and post-reading habits are commendable. Maintain this proactive learning discipline.`;
    }

    // Point 3: Assigned Practice Topics & Mastery Breakdown
    let practiceText = '';
    if (totalAssigned > 0) {
      if (unmasteredTopics > 0) {
        practiceText = `Out of ${totalAssigned} assigned topics, ${masteredTopics} topics are fully Mastered (🟢), while ${unmasteredTopics} topics require continued practice and revision (🟡🔴). `;
      } else {
        practiceText = `All ${totalAssigned} assigned curriculum topics have been successfully Mastered (🟢). `;
      }
    }
    if (practiceComp.score >= 80) {
      practiceText += `Self-practice dedication is outstanding (${totalQuestions} questions solved across ${practicedTopics} topics).`;
    } else if (practiceComp.score >= 50) {
      practiceText += `Self-practice is regular (${practicedTopics} topics attempted), but increasing question volume on remaining topics will strengthen mastery.`;
    } else {
      practiceText += `Practice efforts require immediate acceleration (${totalQuestions} questions solved across ${practicedTopics} topics). Daily self-practice sessions must be prioritized.`;
    }
    if (healthComp.details?.srsDueCount > 0) {
      practiceText += ` (${healthComp.details.srsDueCount} topic(s) are currently due for spaced memory revision.)`;
    }

    // Point 4: Practice Quality & Accuracy Analysis
    let qualityText = '';
    const qScore = qualityComp.score ?? 0;
    const accuracy = qualityComp.details?.accuracyScore ?? qScore;
    const pacing = qualityComp.details?.pacingScore ?? 100;
    if (qScore >= 80) {
      qualityText = `Practice accuracy is high (${accuracy}%) with sincere pacing (${pacing}%), demonstrating solid conceptual absorption.`;
    } else if (qScore >= 50) {
      qualityText = `Practice accuracy is moderate (${accuracy}%). Avoiding rushing through questions and reviewing step-by-step solutions will elevate problem-solving precision.`;
    } else {
      qualityText = `Practice quality indicates need for greater deliberation (${accuracy}% accuracy). Students should thoroughly read question options and avoid guessing.`;
    }

    // Point 5: Overall LQ & Parent Guidance
    const lq = details.overallQuotient ?? 0;
    let adviceText = '';
    if (lq >= 85) {
      adviceText = `Parents are requested to appreciate ${name}'s commendable effort and encourage continued momentum in daily self-practice workouts.`;
    } else if (lq >= 60) {
      adviceText = `Parents are requested to monitor daily self-study hours and ensure regular practice on unmastered topics to facilitate movement into the Top Tier.`;
    } else {
      adviceText = `Parents are strongly urged to establish a daily study timetable and ensure completion of assigned practice sets on unmastered topics.`;
    }

    const points = [
      `1. Examination Performance: ${examText}`,
      `2. Study & Reading Habits: ${readingText}`,
      `3. Practice & Concept Mastery: ${practiceText}`,
      `4. Practice Quality & Precision: ${qualityText}\n\n   👉 *Overall Student Quotient (SQ): ${lq}%*`,
      `5. Educator's Guidance for Parents: ${adviceText}`
    ];

    return points.join('\n\n');
  };

  const buildWhatsAppMessage = (
    student: { name: string; studentCode?: string; email?: string },
    details: any,
    currentDuration: 'weekly' | 'monthly',
    customComments?: string,
    selectedFields?: string[]
  ): string => {
    if (!details) return '';
    const hasField = (key: string) => !selectedFields || selectedFields.includes(key);

    const isWeekly = currentDuration === 'weekly';
    const durationLabel = isWeekly ? 'Weekly' : 'Monthly';
    const reportPeriod = isWeekly 
      ? `Week ending ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`
      : new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' });

    const studentName = student.name || 'Student';
    const examComp = details.components?.find((c: any) => c.parameterId === 'exam') || { score: 0, details: {} };
    const practiceComp = details.components?.find((c: any) => c.parameterId === 'practice') || { score: 0, details: {} };
    const qualityComp = details.components?.find((c: any) => c.parameterId === 'quality') || { score: 0, details: {} };
    const healthComp = details.components?.find((c: any) => c.parameterId === 'topicHealth') || { score: 0, details: {} };

    const totalAssigned = healthComp.details?.totalTopics ?? practiceComp.details?.totalAssignedTopics ?? 0;
    const masteredTopics = healthComp.details?.masteredCount ?? 0;
    const practiceReadyTopics = healthComp.details?.practiceReadyCount ?? 0;
    const unmasteredTopics = Math.max(0, totalAssigned - masteredTopics - practiceReadyTopics);
    const practicedTopics = practiceComp.details?.topicsAttemptedCount ?? 0;
    const totalQuestions = practiceComp.details?.totalQuestionsAttempted ?? 0;

    const lq = details.overallQuotient ?? 0;
    const tierName = lq >= 85 ? 'Excellent Tier 🌟' : lq >= 60 ? 'Standard Tier 👍' : 'Needs Attention ⚠️';

    const examScore = examComp.score !== null ? `${examComp.score}%` : 'N/A';
    const attendanceRate = examComp.details?.attendanceRate ?? 100;
    const absentCount = examComp.details?.absent ?? 0;

    const practiceScore = practiceComp.score !== null ? `${practiceComp.score}%` : '0%';
    const qualityScore = qualityComp.score !== null ? `${qualityComp.score}%` : '0%';
    const healthScore = healthComp.score !== null ? `${healthComp.score}%` : '0%';
    const averageRetention = healthComp.details?.averageRetention ?? 0;
    const srsDueCount = healthComp.details?.srsDueCount ?? 0;

    const comments = customComments || generateStudentComments(
      { name: studentName, studentCode: student.studentCode, email: student.email },
      details
    );

    const sections: string[] = [
      `*📚 YASHCOM FOUNDATION 📚*`,
      `*🌟 ${durationLabel} Academic Review & Student Quotient (SQ) 🌟*`,
      `=========================`,
      `Dear Parents,\n\nAcademic & Student Quotient (SQ) summary for *${studentName}* (*${reportPeriod}*):`
    ];

    if (hasField('overallLq')) {
      sections.push(`\n📈 *OVERALL STUDENT QUOTIENT (SQ)*\n👉 *${lq}%* (${tierName})`);
    }

    const pillarLines: string[] = [];
    if (hasField('examAvg')) {
      pillarLines.push(`🎯 *1. Exam Average:* *${examScore}*\n   └ Attendance Rate: ${attendanceRate}%, Missed Tests: ${absentCount}`);
    }
    if (hasField('practiceEfforts')) {
      pillarLines.push(`🏋️ *2. Practice Efforts & Consistency:* *${practiceScore}*\n   └ Total Topics Assigned: *${totalAssigned}*\n   └ Exam-Verified Mastered (🟢): *${masteredTopics}*\n   └ Practice Ready (🔵): *${practiceReadyTopics}*\n   └ Need Practice / Focus (🟡🔴): *${unmasteredTopics}*\n   └ Practice Volume: *${totalQuestions}* questions solved across *${practicedTopics}* topics`);
    }
    if (hasField('practiceQuality')) {
      pillarLines.push(`🎯 *3. Practice Quality & Accuracy:* *${qualityScore}*\n   └ Solution Accuracy: ${qualityComp.details?.accuracyScore ?? qualityComp.score}%\n   └ Pacing Sincerity: ${qualityComp.details?.pacingScore ?? 100}%`);
    }
    if (hasField('conceptHealth')) {
      pillarLines.push(`🩺 *4. Concept Health & Retention:* *${healthScore}*\n   └ Memory Retention Index: ${averageRetention}% (${srsDueCount > 0 ? `${srsDueCount} topic(s) due for revision` : averageRetention > 0 ? 'Retention is stable' : 'Practice pending'})`);
    }
    if (pillarLines.length > 0) {
      sections.push(`\n📊 *ACADEMIC PERFORMANCE PILLARS*\n` + pillarLines.join('\n\n'));
    }

    if (hasField('educatorFeedback')) {
      sections.push(`\n📝 *EDUCATOR'S DIAGNOSTIC FEEDBACK & GUIDANCE:*\n${comments}`);
    }

    sections.push(`\n=========================\nThank you for your continuous support and partnership! 🙏\nTogether, we empower students toward conceptual clarity and academic excellence.\n\n_Yashcom Foundation_\n_Empowering Conceptual Excellence_`);
    return sections.join('\n');
  };

  // Open student quotient details modal
  const handleOpenDetailsModal = async (student: StudentLQ) => {
    setSelectedCode(student.studentCode || '');
    setSelectedStudentInfo({ name: student.name, email: student.email });
    setShowDetailsModal(true);
    setCommentsText('');
    setIsCommentsEdited(false);

    if (student.quotientData) {
      setQuotientDetails(student.quotientData);
      setParentMobile(student.parentMobile || '');
      setParentName(student.parentName || '');
      setStudentMobile('');
      const autoComments = generateStudentComments(
        { name: student.name, studentCode: student.studentCode, email: student.email },
        student.quotientData
      );
      setCommentsText(autoComments);
      setLoadingDetails(false);
      return;
    }

    setLoadingDetails(true);
    setQuotientDetails(null);
    setParentMobile('');
    setParentName('');
    setStudentMobile('');

    try {
      const idToken = await firebaseUser!.getIdToken();
      const res = await getQuotientReport(idToken, student.studentCode, duration);
      if (res && res.success) {
        setQuotientDetails(res.quotientData);
        setParentMobile(res.parentMobile || '');
        setParentName(res.parentName || '');
        setStudentMobile(res.studentMobile || '');
        
        const autoComments = generateStudentComments(
          { name: student.name, studentCode: student.studentCode, email: student.email },
          res.quotientData
        );
        setCommentsText(autoComments);
      }
    } catch (err) {
      console.error('Error fetching student LQ details:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const dispatchWhatsApp = (phoneStr: string, message: string) => {
    const encodedMessage = encodeURIComponent(message);
    if (whatsAppMode === 'app') {
      // Direct OS Protocol URI: Launches WhatsApp Desktop app directly without opening any browser tabs
      const link = document.createElement('a');
      link.href = `whatsapp://send?phone=${phoneStr}&text=${encodedMessage}`;
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        try { document.body.removeChild(link); } catch (_) {}
      }, 100);
    } else {
      // WhatsApp Web Direct: Opens directly in 1 single reused tab without the intermediate landing page
      const url = `https://web.whatsapp.com/send?phone=${phoneStr}&text=${encodedMessage}`;
      window.open(url, 'whatsapp_web_broadcast_tab');
    }
  };

  const [exportingCardImage, setExportingCardImage] = useState(false);

  const runExportWhatsAppImage = async (onlyDownload: boolean = false, selectedFields?: string[]) => {
    if (!quotientDetails) return;
    setExportingCardImage(true);
    try {
      const studentObj = students.find(s => s.studentCode === selectedCode);
      await exportStudentLqCardImage({
        student: {
          name: selectedStudentInfo?.name || studentObj?.name || 'Student',
          studentCode: selectedCode,
          batchName: studentObj?.batchName || '',
          parentMobile
        },
        quotientDetails,
        duration,
        commentsText,
        parentMobile,
        whatsAppMode,
        triggerWhatsApp: !onlyDownload,
        selectedFields
      });
    } catch (err: any) {
      console.error('Error exporting WhatsApp image card:', err);
      alert(`❌ Failed to export WhatsApp image card: ${err.message || err}`);
    } finally {
      setExportingCardImage(false);
    }
  };

  const handleExportWhatsAppImage = (onlyDownload: boolean = false) => {
    if (!quotientDetails) return;
    setFieldModalConfig({
      isOpen: true,
      title: onlyDownload ? 'Select Fields for PNG Card' : 'Select Fields for WhatsApp Card',
      subtitle: 'Choose which sections to include on the student Student Quotient card.',
      fields: STUDENT_LQ_BROADCAST_FIELDS,
      storageKey: 'los_wa_fields_student_lq',
      confirmLabel: onlyDownload ? 'Download PNG Card' : 'Export WhatsApp Card',
      onConfirm: (fields) => {
        setFieldModalConfig(null);
        runExportWhatsAppImage(onlyDownload, fields);
      }
    });
  };

  const [exportingBatchLq, setExportingBatchLq] = useState(false);

  const runExportBatchWhatsApp = async (selectedFields?: string[]) => {
    if (filteredStudents.length === 0) {
      alert('No students to export in the selected batch.');
      return;
    }
    setExportingBatchLq(true);
    try {
      const activeBatchName = selectedBatchId === 'all'
        ? 'All Batches'
        : (batches.find(b => b.id === selectedBatchId)?.name || 'Batch Report');

      await exportBatchLqCardImage({
        batchName: activeBatchName,
        duration,
        students: filteredStudents,
        selectedFields
      });
    } catch (err: any) {
      console.error('Error exporting batch LQ card:', err);
      alert(`❌ Failed to export WhatsApp batch report: ${err.message || err}`);
    } finally {
      setExportingBatchLq(false);
    }
  };

  const handleExportBatchWhatsApp = () => {
    if (filteredStudents.length === 0) {
      alert('No students to export in the selected batch.');
      return;
    }
    setFieldModalConfig({
      isOpen: true,
      title: 'Select Fields for Batch WhatsApp Export',
      subtitle: 'Choose which columns and summary cards to include in the batch image.',
      fields: BATCH_LQ_FIELDS,
      storageKey: 'los_wa_fields_batch_lq',
      confirmLabel: 'Export WhatsApp Image',
      onConfirm: (fields) => {
        setFieldModalConfig(null);
        runExportBatchWhatsApp(fields);
      }
    });
  };

  const handleWhatsAppDirectText = () => {
    if (!quotientDetails) return;
    setFieldModalConfig({
      isOpen: true,
      title: 'Select Fields for WhatsApp Message',
      subtitle: 'Choose which sections to include in the parent WhatsApp text message.',
      fields: STUDENT_LQ_BROADCAST_FIELDS,
      storageKey: 'los_wa_fields_student_lq',
      confirmLabel: 'Send WhatsApp Message',
      onConfirm: (fields) => {
        setFieldModalConfig(null);
        const cleanPhone = parentMobile.replace(/\D/g, '');
        const phoneStr = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;
        const message = buildWhatsAppMessage(
          { name: selectedStudentInfo?.name || 'Student', studentCode: selectedCode, email: selectedStudentInfo?.email || '' },
          quotientDetails,
          duration,
          commentsText,
          fields
        );
        dispatchWhatsApp(phoneStr, message);
      }
    });
  };

  const loadQueueStudentDetails = async (index: number, queue: any[]) => {
    if (!firebaseUser || index >= queue.length) return;
    const student = queue[index];

    // Priority 1: Instant in-memory lookup from precomputed bulk quotient data (0 extra API invocations)
    const matched = students.find(s => s.studentCode === student.studentCode);
    if (matched && matched.quotientData) {
      setBroadcastActiveDetails(matched.quotientData);
      setLoadingBroadcastDetails(false);
      return;
    }

    // Fallback: Fetch if not found in memory
    setLoadingBroadcastDetails(true);
    setBroadcastActiveDetails(null);
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await getQuotientReport(idToken, student.studentCode, duration);
      if (res && res.success) {
        setBroadcastActiveDetails(res.quotientData);
      }
    } catch (e) {
      console.error('Error loading queue student details:', e);
    } finally {
      setLoadingBroadcastDetails(false);
    }
  };

  const handleStartBroadcast = () => {
    const queue = filteredStudents
      .filter(s => s.parentMobile && s.parentMobile.trim().length > 0)
      .map(s => ({
        studentCode: s.studentCode || '',
        studentName: s.name,
        parentName: s.parentName || 'Parent',
        parentMobile: s.parentMobile || '',
        email: s.email || '',
        status: 'pending' as 'pending' | 'sent' | 'skipped'
      }));

    if (queue.length === 0) {
      alert('⚠️ No parents with valid mobile numbers found in this batch.');
      return;
    }

    setFieldModalConfig({
      isOpen: true,
      title: 'Select Fields for Parent Broadcast',
      subtitle: `Choose which fields to include for all ${queue.length} parents in this broadcast.`,
      fields: STUDENT_LQ_BROADCAST_FIELDS,
      storageKey: 'los_wa_fields_broadcast_lq',
      confirmLabel: 'Start Broadcast Queue',
      onConfirm: (fields) => {
        setFieldModalConfig(null);
        setBroadcastSelectedFields(fields);
        setBroadcastQueue(queue);
        setBroadcastIndex(0);
        setShowBroadcastModal(true);
        loadQueueStudentDetails(0, queue);
      }
    });
  };

  const handleSendNextParent = async (sendAsImage: boolean = true) => {
    if (broadcastIndex >= broadcastQueue.length || !broadcastActiveDetails) return;

    const student = broadcastQueue[broadcastIndex];
    const cleanPhone = student.parentMobile.replace(/\D/g, '');
    const phoneStr = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;

    if (sendAsImage) {
      try {
        await exportStudentLqCardImage({
          student: {
            name: student.studentName,
            studentCode: student.studentCode,
            batchName: students.find(s => s.studentCode === student.studentCode)?.batchName || '',
            parentMobile: student.parentMobile
          },
          quotientDetails: broadcastActiveDetails,
          duration,
          commentsText: generateStudentComments(
            { name: student.studentName, studentCode: student.studentCode, email: student.email },
            broadcastActiveDetails
          ),
          parentMobile: student.parentMobile,
          whatsAppMode,
          triggerWhatsApp: true,
          selectedFields: broadcastSelectedFields
        });
      } catch (err: any) {
        console.error('Error exporting card image for broadcast student:', err);
        // Fallback to text message
        const message = buildWhatsAppMessage(
          { name: student.studentName, studentCode: student.studentCode, email: student.email },
          broadcastActiveDetails,
          duration,
          undefined,
          broadcastSelectedFields
        );
        dispatchWhatsApp(phoneStr, message);
      }
    } else {
      const message = buildWhatsAppMessage(
        { name: student.studentName, studentCode: student.studentCode, email: student.email },
        broadcastActiveDetails,
        duration
      );
      dispatchWhatsApp(phoneStr, message);
    }

    const updatedQueue = [...broadcastQueue];
    updatedQueue[broadcastIndex].status = 'sent';
    setBroadcastQueue(updatedQueue);

    const nextIndex = broadcastIndex + 1;
    setBroadcastIndex(nextIndex);

    if (nextIndex < updatedQueue.length) {
      loadQueueStudentDetails(nextIndex, updatedQueue);
    }
  };

  const handleSkipCurrentParent = () => {
    if (broadcastIndex >= broadcastQueue.length) return;

    const updatedQueue = [...broadcastQueue];
    updatedQueue[broadcastIndex].status = 'skipped';
    setBroadcastQueue(updatedQueue);

    const nextIndex = broadcastIndex + 1;
    setBroadcastIndex(nextIndex);

    if (nextIndex < updatedQueue.length) {
      loadQueueStudentDetails(nextIndex, updatedQueue);
    }
  };

  const renderSortHeader = (label: string, field: string, align: 'left' | 'center' = 'center') => {
    const isSorted = sortField === field;
    return (
      <th 
        onClick={() => handleSort(field)} 
        style={{ 
          padding: '6px 8px', 
          cursor: 'pointer', 
          userSelect: 'none',
          textAlign: align,
          transition: 'color 0.2s ease',
          whiteSpace: 'nowrap'
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: align === 'center' ? 'center' : 'flex-start', gap: '4px' }}>
          <span>{label}</span>
          <span style={{ fontSize: '10px', color: isSorted ? 'var(--accent)' : 'var(--text-muted)', opacity: isSorted ? 1 : 0.4 }}>
            {isSorted ? (sortDirection === 'asc' ? '▲' : '▼') : '⇅'}
          </span>
        </div>
      </th>
    );
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
        <div className="loading" style={{ display: 'block' }}>
          <div className="spinner"></div> Loading Student Quotient scorecard...
        </div>
      </div>
    );
  }



  return (
    <div style={{ background: 'var(--bg)', flex: 1, display: 'flex', flexDirection: 'column' }}>
      
      {/* Reports Sub-Navigation Bar */}
      <div style={{ maxWidth: '1400px', width: '100%', margin: '0 auto', padding: '8px 16px 0 16px' }}>
        <nav style={{ display: 'flex', gap: '14px', borderBottom: '1px solid var(--border-light)', paddingBottom: '6px', overflowX: 'auto' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports')}>⚡ Classroom Remediation Hub</span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/daily-practice')}>📝 Practice Track Report</span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/remediation')}>🎯 Topic Remediation Tracker</span>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent)', borderBottom: '2px solid var(--accent)', paddingBottom: '4px', whiteSpace: 'nowrap' }}>📊 Student Quotient Report (SQ)</span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/student-360')}>📲 Student 360° & WA Loop</span>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', cursor: 'pointer', whiteSpace: 'nowrap' }} onClick={() => router.push('/admin/reports/usage')}>🛡️ System Health & Audit</span>
        </nav>
      </div>

      <main style={{ flex: 1, padding: '10px 14px', maxWidth: '1400px', width: '100%', margin: '0 auto' }}>
        
        {/* Top Controls Toolbar */}
        <div className="card glass" style={{ padding: '8px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'nowrap', maxWidth: '100%', overflowX: 'auto', paddingBottom: '2px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap', flexShrink: 0 }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>Batch:</span>
              <select
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-light)',
                  background: 'var(--bg-soft)',
                  color: 'var(--text)',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <option value="all">🌐 All Batches</option>
                {batches.map(b => (
                  <option key={b.id} value={b.id}>📦 {b.name}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'nowrap', flexShrink: 0 }}>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)' }}>Duration:</span>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value as 'weekly' | 'monthly')}
                style={{
                  padding: '6px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-light)',
                  background: 'var(--bg-soft)',
                  color: 'var(--text)',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <option value="all">♾️ All Time</option>
                <option value="7d">📅 Last 7 Days</option>
                <option value="30d">📅 Last 30 Days</option>
                <option value="weekly">📅 Weekly SQ</option>
                <option value="monthly">📅 Monthly SQ</option>
                <option value="3m">📅 Last 3 Months</option>
                <option value="6m">📅 Last 6 Months</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowWaLoopModal(true)}
              disabled={sortedStudents.length === 0}
              style={{
                padding: '6px 12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid rgba(37, 211, 102, 0.45)',
                background: 'rgba(37, 211, 102, 0.14)',
                color: '#bbf7d0',
                fontSize: '11px',
                fontWeight: 700,
                cursor: sortedStudents.length === 0 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="Send Student 360° WhatsApp cards one by one to registered Parent numbers"
            >
              📲 Parent WA Loop
            </button>

            <button
              onClick={handleRefreshCaches}
              disabled={refreshing || loading}
              style={{
                padding: '6px 12px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-light)',
                background: 'var(--bg-soft)',
                color: 'var(--text)',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              title="Clear report cache and recalculate quotient data"
            >
              {refreshing ? '🔄 Refreshing...' : '🔄 Refresh Data'}
            </button>

            <button
              className="btn btn-secondary"
              onClick={() => {
                setShowSearchModal(true);
                setSearchQuery('');
              }}
              style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 700, padding: '6px 10px', height: '28px', flexShrink: 0 }}
            >
              🔍 Search
            </button>
            
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', whiteSpace: 'nowrap', flexShrink: 0 }}>
              ({filteredStudents.length} students)
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button 
              className="btn" 
              onClick={handleExportBatchWhatsApp}
              disabled={exportingBatchLq || filteredStudents.length === 0}
              style={{ 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '6px', 
                fontSize: '12px', 
                fontWeight: 700, 
                padding: '6px 14px',
                background: 'linear-gradient(135deg, #2aa66a 0%, #258c5b 100%)',
                color: '#ffffff',
                border: 'none',
                borderRadius: 'var(--radius-sm, 6px)',
                cursor: exportingBatchLq ? 'wait' : 'pointer',
                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.3)'
              }}
              title="Generate a lossless, razor-sharp Full HD card with pedagogical insights for WhatsApp class group"
            >
              {exportingBatchLq ? '⏳ Exporting...' : '📸 Export WhatsApp'}
            </button>
            <button
              className="btn btn-secondary"
              onClick={handleStartBroadcast}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, padding: '6px 14px', background: 'rgba(37, 211, 102, 0.1)', color: 'var(--color-green-whatsapp)', border: '1px solid rgba(37, 211, 102, 0.3)' }}
            >
              📱 WhatsApp Broadcast to Parents
            </button>
          </div>
        </div>

        {/* Master Tabular Scores Spread Sheet */}
        <div className="card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--border-light)', color: 'var(--text-muted)', fontSize: '12px', fontWeight: 700 }}>
                {renderSortHeader('Student', 'name', 'left')}
                {renderSortHeader('Exam Avg', 'examScore')}
                {renderSortHeader('Efforts %', 'practiceScore')}
                {renderSortHeader('Quality', 'qualityScore')}
                {renderSortHeader('Mastery', 'healthScore')}
                {renderSortHeader('SQ Score', 'overallQuotient')}
                <th style={{ padding: '12px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && sortedStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: '12px' }}>
                    ⏳ Loading Student Quotient profiles...
                  </td>
                </tr>
              ) : reportError && sortedStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--danger)', fontSize: '12.5px' }}>
                    <div style={{ fontWeight: 700, marginBottom: '8px' }}>⚠️ Failed to load Learning Quotient report: {reportError}</div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => loadRoster(duration)}
                      style={{ fontSize: '11.5px', fontWeight: 700, padding: '6px 14px' }}
                    >
                      🔄 Retry
                    </button>
                  </td>
                </tr>
              ) : sortedStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: '12px' }}>
                    No students mapped to this batch.
                  </td>
                </tr>
              ) : (
                sortedStudents.map(s => {
                  const hasScore = s.overallQuotient !== null;
                  return (
                    <tr key={s.id} style={{ borderBottom: '1px solid var(--border-light)', fontSize: '11.5px', transition: 'background 0.2s ease' }} className="table-row-hover">
                      <td style={{ padding: '6px 8px' }}>
                        <div 
                          style={{ fontWeight: 700, color: 'var(--text)', cursor: 'pointer', textDecoration: 'underline decoration-dotted' }}
                          onClick={() => handleOpenDetailsModal(s)}
                          title="Click to view SQ breakdown details"
                        >
                          {formatReportStudentName(s.name)}
                        </div>
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                        <span style={{ fontWeight: 700, color: getScoreColor(s.examScore) }}>{s.examScore}</span>
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                        <span style={{ fontWeight: 700, color: getScoreColor(s.practiceScore) }}>{s.practiceScore}</span>
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                        <span style={{ fontWeight: 700, color: getScoreColor(s.qualityScore) }}>{s.qualityScore}</span>
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                        <span style={{ fontWeight: 700, color: getScoreColor(s.healthScore) }}>{s.healthScore}</span>
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                        {hasScore ? (
                          <span 
                            style={{
                              fontSize: '12px',
                              fontWeight: 800,
                              padding: '2px 8px',
                              borderRadius: '8px',
                              background: `${getScoreColor(s.overallQuotient!)}15`,
                              color: getScoreColor(s.overallQuotient!),
                              border: `1px solid ${getScoreColor(s.overallQuotient!)}25`
                            }}
                          >
                            {s.overallQuotient}%
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>--</span>
                        )}
                      </td>
                      <td style={{ padding: '6px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
                          {s.studentCode && (
                            <button
                              className="btn btn-secondary"
                              onClick={() => router.push(`/admin/student-360?studentCode=${encodeURIComponent(s.studentCode || '')}`)}
                              style={{ padding: '4px 9px', fontSize: '11px', fontWeight: 700, borderRadius: 'var(--radius-sm)' }}
                              title="Open Cumulative Student 360° Report"
                            >
                              360°
                            </button>
                          )}
                          <button
                            className="btn btn-secondary"
                            onClick={() => handleOpenDetailsModal(s)}
                            style={{ padding: '4px 10px', fontSize: '11px', fontWeight: 700, borderRadius: 'var(--radius-sm)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            title="View detailed academic performance breakdown"
                          >
                            📊 Dossier
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </main>


      <ParentWhatsAppLoopModal
        open={showWaLoopModal}
        onClose={() => setShowWaLoopModal(false)}
        students={sortedStudents}
      />

      {/* Search Student Modal */}
      {showSearchModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div className="card glass" style={{ background: 'var(--surface)', maxWidth: '500px', width: '100%', padding: '24px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800 }}>🔍 Search Student</h3>
              <button onClick={() => setShowSearchModal(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}>✕</button>
            </div>

            <div>
              <input
                type="text"
                placeholder="Type student name to search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-light)',
                  background: 'var(--bg-soft)',
                  color: 'var(--text)',
                  fontSize: '13px',
                  marginBottom: '10px'
                }}
              />
            </div>

            <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {students
                .filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase()))
                .slice(0, 15)
                .map(s => (
                  <div
                    key={s.id}
                    onClick={() => {
                      handleOpenDetailsModal(s);
                      setShowSearchModal(false);
                    }}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '4px',
                      background: 'var(--bg-soft)',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: 600,
                      color: 'var(--text)',
                      transition: 'background 0.2s',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <span>{s.name}</span>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{s.batchName || 'No Batch'}</span>
                  </div>
                ))}
              {students.filter(s => s.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
                <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '11px' }}>
                  No students found matching "{searchQuery}"
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'end', marginTop: '5px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setShowSearchModal(false)} style={{ width: '100px' }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quotient Details Modal */}
      {showDetailsModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 1000, padding: '16px' }}>
          <div className="card glass" style={{ background: 'var(--surface)', maxWidth: '700px', width: '100%', padding: '24px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '15px', maxHeight: '90vh', overflowY: 'auto' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800 }}>📊 Student Monthly Performance Dossier</h3>
              <button onClick={() => setShowDetailsModal(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}>✕</button>
            </div>
 
            {loadingDetails ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div className="spinner" style={{ margin: '0 auto 15px auto' }}></div>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Retrieving SQ breakdown details...</span>
              </div>
            ) : quotientDetails ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                
                {/* Header Summary */}
                <div style={{ display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap', background: 'var(--bg-soft)', padding: '12px', borderRadius: 'var(--radius)' }}>
                  
                  {/* Radial indicator */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', position: 'relative', width: '80px', height: '80px', flexShrink: 0 }}>
                    <svg width="75" height="75" viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="50" fill="none" stroke="var(--border-light)" strokeWidth="10" />
                      <circle 
                        cx="60" 
                        cy="60" 
                        r="50" 
                        fill="none" 
                        stroke={getScoreColor(quotientDetails.overallQuotient)} 
                        strokeWidth="10" 
                        strokeDasharray="314.16"
                        strokeDashoffset={314.16 - (314.16 * quotientDetails.overallQuotient) / 100}
                        strokeLinecap="round"
                        transform="rotate(-90 60 60)"
                        style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                      />
                    </svg>
                    <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text)' }}>{quotientDetails.overallQuotient}</span>
                      <span style={{ fontSize: '8px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>SQ</span>
                    </div>
                  </div>
 
                  <div>
                    <h4 style={{ fontSize: '15px', fontWeight: 800, margin: '0 0 6px 0', color: 'var(--text)' }}>{formatReportStudentName(selectedStudentInfo?.name || '')}</h4>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <span 
                        style={{
                          fontSize: '9px',
                          fontWeight: 700,
                          padding: '3px 6px',
                          borderRadius: '4px',
                          background: `${getScoreColor(quotientDetails.overallQuotient)}20`,
                          color: getScoreColor(quotientDetails.overallQuotient)
                        }}
                      >
                        {quotientDetails.overallQuotient >= 85 ? 'Excellent Tier 🌟' : quotientDetails.overallQuotient >= 60 ? 'Standard Tier 👍' : 'Needs Attention ⚠️'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Parent Share Actions Settings Panel */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: '15px', background: 'var(--bg-soft)', padding: '14px', borderRadius: 'var(--radius)', border: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)' }}>👪 PARENT MOBILE (WHATSAPP):</label>
                    <input 
                      type="text" 
                      placeholder="e.g. 9876543210" 
                      value={parentMobile} 
                      onChange={(e) => setParentMobile(e.target.value)} 
                      style={{
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-light)',
                        background: 'var(--bg)',
                        color: 'var(--text)',
                        fontSize: '12px',
                        fontWeight: 600
                      }}
                    />
                    {parentName ? (
                      <span style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>
                        Parent: <strong>{parentName}</strong>
                      </span>
                    ) : (
                      <span style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>
                        Type contact number to prefill WhatsApp links
                      </span>
                    )}
                  </div>
                  
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)' }}>📝 शिक्षक का शैक्षणिक विश्लेषण एवं मार्गदर्शन (DIAGNOSTIC FEEDBACK):</label>
                    <textarea 
                      rows={3} 
                      value={commentsText} 
                      onChange={(e) => {
                        setCommentsText(e.target.value);
                        setIsCommentsEdited(true);
                      }} 
                      placeholder="Auto-generated commentary card content..." 
                      style={{
                        padding: '8px 10px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-light)',
                        background: 'var(--bg)',
                        color: 'var(--text)',
                        fontSize: '10px',
                        lineHeight: '1.4',
                        resize: 'vertical',
                        fontFamily: 'inherit'
                      }}
                    />
                  </div>
                </div>
 
                {/* Metrics Progress bars */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h4 style={{ fontSize: '11px', fontWeight: 700, margin: '0', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Metrics Contribution Breakdown
                  </h4>
 
                  {quotientDetails.components.map((comp: any) => (
                    <div key={comp.parameterId} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                        <span style={{ fontWeight: 700, color: 'var(--text)', flex: 1 }}>{comp.parameterName}</span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          Score: <strong style={{ color: getScoreColor(comp.score) }}>{comp.score}</strong> (Weight: {Math.round(comp.weight * 100)}%)
                        </span>
                      </div>
                      
                      <div style={{ width: '100%', height: '6px', background: 'var(--border-light)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div 
                          style={{ 
                            width: `${comp.score}%`, 
                            height: '100%', 
                            background: getScoreColor(comp.score),
                            borderRadius: '3px',
                            transition: 'width 0.6s ease'
                          }} 
                        />
                      </div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9.5px', color: 'var(--text-muted)' }}>
                        <span>
                          {comp.parameterId === 'exam' && `Attendance: ${comp.details.attendanceRate}%, Absent: ${comp.details.absent}`}
                          {comp.parameterId === 'practice' && `Attempted: ${comp.details.totalQuestionsAttempted} Qs, Topics: ${comp.details.topicsAttemptedCount}, Coverage: ${comp.details.coveragePercent ?? 0}%`}
                          {comp.parameterId === 'quality' && `Accuracy: ${comp.score}%, Total Qs: ${comp.details.totalQuestionsAttempted ?? 0}`}
                          {comp.parameterId === 'topicHealth' && `Mastered: ${comp.details.masteryRatio}%, Retention: ${comp.details.averageRetention ?? 0}%, Attention: ${comp.details.attentionRatio}%`}
                          {comp.parameterId === 'integrity' && `Avg Infractions: ${comp.details.averageWeeklyViolations} / week`}
                        </span>
                        <span style={{ fontWeight: 700, color: 'var(--text)' }}>
                          +{comp.contribution}% SQ
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
 
                {/* Action Buttons Footer */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'end', marginTop: '5px', borderTop: '1px solid var(--border-light)', paddingTop: '12px' }}>
                  
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={exportingCardImage}
                    onClick={() => handleExportWhatsAppImage(false)}
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '6px 14px',
                      background: 'var(--color-green-whatsapp, #25D366)',
                      color: '#ffffff',
                      borderColor: 'var(--color-green-whatsapp-border, #128C7E)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                    title="Generate lossless Ultra HD image card and send directly to parent in WhatsApp"
                  >
                    {exportingCardImage ? '⏳ Exporting...' : '🖼️ Export WhatsApp'}
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={exportingCardImage}
                    onClick={() => handleExportWhatsAppImage(true)}
                    style={{ fontSize: '11px', fontWeight: 700, padding: '6px 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    title="Download Ultra HD lossless PNG image file only"
                  >
                    📥 Download Card (PNG)
                  </button>
                  
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={!parentMobile}
                    onClick={handleWhatsAppDirectText}
                    style={{ fontSize: '11px', fontWeight: 700, padding: '6px 10px' }}
                    title="Send standard text summary to WhatsApp"
                  >
                    💬 Text Msg
                  </button>
                  
                  <button type="button" className="btn btn-secondary" onClick={() => setShowDetailsModal(false)} style={{ width: '80px', fontSize: '11px', padding: '6px 10px' }}>
                    Close
                  </button>
                </div>

                {/* Helpful Tip about Mobile OS file sharing */}
                <div style={{ marginTop: '10px', padding: '10px 12px', background: 'rgba(37, 211, 102, 0.08)', borderRadius: '6px', border: '1px solid rgba(37, 211, 102, 0.25)', fontSize: '10.5px', color: 'var(--text-muted)', lineHeight: '1.4' }}>
                  💡 <strong>Tip on WhatsApp Card (Ultra HD):</strong> Clicking <strong>Send WhatsApp Card</strong> generates a crystal-clear, lossless Ultra-HD image card (3240px wide), automatically copies it to your clipboard, downloads the PNG file, and opens WhatsApp Web/Desktop. Simply press <strong>Ctrl + V</strong> in WhatsApp to send the image directly to the parent! On mobile devices, it directly opens the native WhatsApp share dialog with the image attached.
                </div>
 
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px 0', color: 'var(--text-muted)', fontSize: '12px' }}>
                Failed to resolve details.
              </div>
            )}
          </div>
        </div>
      )}

      {/* WhatsApp Broadcast Queue Wizard Modal */}
      {showBroadcastModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px' }}>
          <div className="card glass" style={{ background: 'var(--surface)', maxWidth: '650px', width: '100%', padding: '24px', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)', display: 'flex', flexDirection: 'column', gap: '15px', maxHeight: '90vh' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-light)', paddingBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800 }}>📱 WhatsApp Parent Broadcast Wizard</h3>
              <button onClick={() => setShowBroadcastModal(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '1.2rem' }}>✕</button>
            </div>

            {/* Progress indicator */}
            <div style={{ background: 'var(--bg-soft)', padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-light)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 700, marginBottom: '6px' }}>
                <span>Overall Progress</span>
                <span>{broadcastQueue.filter(q => q.status === 'sent').length} / {broadcastQueue.length} Sent</span>
              </div>
              <div style={{ width: '100%', height: '8px', background: 'var(--border-light)', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ width: `${(broadcastQueue.filter(q => q.status === 'sent').length / broadcastQueue.length) * 100}%`, height: '100%', background: 'var(--color-green-whatsapp)', transition: 'width 0.3s ease' }}></div>
              </div>
            </div>

            {/* Send Mode Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--bg-soft)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', fontSize: '11px', flexWrap: 'wrap', gap: '6px' }}>
              <span style={{ fontWeight: 700, color: 'var(--text)' }}>Dispatch Mode:</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setWhatsAppMode('app');
                    try { localStorage.setItem('los_whatsapp_mode', 'app'); } catch (_) {}
                  }}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: whatsAppMode === 'app' ? '1px solid var(--color-green-whatsapp)' : '1px solid var(--border-light)',
                    background: whatsAppMode === 'app' ? 'rgba(37, 211, 102, 0.15)' : 'transparent',
                    color: whatsAppMode === 'app' ? 'var(--color-green-whatsapp)' : 'var(--text-muted)',
                    fontWeight: whatsAppMode === 'app' ? 700 : 500,
                    cursor: 'pointer',
                    fontSize: '11px'
                  }}
                  title="Opens Windows/Desktop WhatsApp App without leaving browser tabs open"
                >
                  💻 Desktop App (No Tabs)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWhatsAppMode('web');
                    try { localStorage.setItem('los_whatsapp_mode', 'web'); } catch (_) {}
                  }}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 'var(--radius-sm)',
                    border: whatsAppMode === 'web' ? '1px solid var(--color-green-whatsapp)' : '1px solid var(--border-light)',
                    background: whatsAppMode === 'web' ? 'rgba(37, 211, 102, 0.15)' : 'transparent',
                    color: whatsAppMode === 'web' ? 'var(--color-green-whatsapp)' : 'var(--text-muted)',
                    fontWeight: whatsAppMode === 'web' ? 700 : 500,
                    cursor: 'pointer',
                    fontSize: '11px'
                  }}
                  title="Direct to WhatsApp Web reusing 1 single browser tab"
                >
                  🌐 WhatsApp Web (1 Tab)
                </button>
              </div>
            </div>

            {/* Current Target Student Box */}
            {broadcastIndex < broadcastQueue.length ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, overflowY: 'auto' }}>
                <div style={{ padding: '12px 14px', borderRadius: 'var(--radius-md)', border: '1px solid rgba(37, 211, 102, 0.3)', background: 'rgba(37, 211, 102, 0.03)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  
                  {/* Row 1: Heading & Send & Next Button */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-green-whatsapp)', textTransform: 'uppercase' }}>
                      Now Preparing Message For:
                    </div>
                    <button 
                      className="btn btn-primary" 
                      style={{ 
                        height: '34px', 
                        padding: '0 14px', 
                        fontSize: '12px', 
                        fontWeight: 700, 
                        background: 'var(--color-green-whatsapp)', 
                        borderColor: 'var(--color-green-whatsapp-border)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        whiteSpace: 'nowrap',
                        flexShrink: 0
                      }} 
                      onClick={() => handleSendNextParent(true)}
                      disabled={loadingBroadcastDetails || !broadcastActiveDetails}
                    >
                      📱 Open WhatsApp & Next
                    </button>
                  </div>

                  {/* Row 2: Student Name & Skip Button */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text)', lineHeight: '1.2' }}>
                      {broadcastQueue[broadcastIndex].studentName}
                    </div>
                    <button 
                      className="btn btn-secondary" 
                      style={{ 
                        height: '28px', 
                        padding: '0 12px', 
                        fontSize: '11px', 
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        whiteSpace: 'nowrap',
                        flexShrink: 0
                      }} 
                      onClick={handleSkipCurrentParent}
                    >
                      ⏭️ Skip
                    </button>
                  </div>

                  {/* Row 3: Parent Contact */}
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                    Parent Contact: <strong>{broadcastQueue[broadcastIndex].parentMobile}</strong> ({broadcastQueue[broadcastIndex].parentName})
                  </div>
                </div>

                {loadingBroadcastDetails ? (
                  <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    <div className="spinner" style={{ margin: '0 auto 10px auto' }}></div>
                    Loading performance scores and generating comments...
                  </div>
                ) : broadcastActiveDetails ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>WhatsApp Message Preview:</div>
                    <div style={{ fontSize: '11px', background: 'var(--bg-soft)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)', maxHeight: '180px', overflowY: 'auto', whiteSpace: 'pre-wrap', fontFamily: 'monospace', lineHeight: '1.4' }}>
                      {buildWhatsAppMessage(
                        { name: broadcastQueue[broadcastIndex].studentName, studentCode: broadcastQueue[broadcastIndex].studentCode, email: broadcastQueue[broadcastIndex].email },
                        broadcastActiveDetails,
                        duration,
                        undefined,
                        broadcastSelectedFields
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ color: 'var(--danger)', fontSize: '12px', textAlign: 'center', padding: '10px' }}>
                    ⚠️ Failed to load scores. You can still skip or attempt to send.
                  </div>
                )}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '30px 20px', display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'center' }}>
                <span style={{ fontSize: '3rem' }}>🎉</span>
                <h4 style={{ margin: 0, fontWeight: 800 }}>Broadcast Queue Completed!</h4>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>All parent WhatsApp messages in the queue have been processed.</p>
                <button className="btn btn-primary" style={{ width: '120px', marginTop: '10px' }} onClick={() => setShowBroadcastModal(false)}>
                  Close
                </button>
              </div>
            )}

            {/* Queue List checklist */}
            <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)' }}>Queue Sequence Details:</div>
              <div style={{ maxHeight: '120px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px', paddingRight: '4px' }}>
                {broadcastQueue.map((item, idx) => {
                  const isCurrent = idx === broadcastIndex;
                  return (
                    <div key={item.studentCode} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', padding: '4px 8px', borderRadius: 'var(--radius-sm)', background: isCurrent ? 'rgba(37, 211, 102, 0.1)' : 'transparent', border: isCurrent ? '1px solid rgba(37, 211, 102, 0.2)' : 'none' }}>
                      <span style={{ fontWeight: isCurrent ? 700 : 500, color: isCurrent ? 'var(--text)' : 'var(--text-muted)' }}>
                        {idx + 1}. {item.studentName}
                      </span>
                      <span>
                        {item.status === 'sent' && <span style={{ color: 'var(--color-green-whatsapp)', fontWeight: 700 }}>✓ Sent</span>}
                        {item.status === 'skipped' && <span style={{ color: 'var(--text-muted)' }}>⏭️ Skipped</span>}
                        {item.status === 'pending' && idx > broadcastIndex && <span style={{ color: 'var(--text-muted)' }}>⏳ Waiting</span>}
                        {isCurrent && <span style={{ color: 'var(--color-green-whatsapp)', fontWeight: 700 }}>👉 Current</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {fieldModalConfig && (
        <WhatsAppFieldSelectModal
          isOpen={fieldModalConfig.isOpen}
          title={fieldModalConfig.title}
          subtitle={fieldModalConfig.subtitle}
          fields={fieldModalConfig.fields}
          storageKey={fieldModalConfig.storageKey}
          confirmLabel={fieldModalConfig.confirmLabel}
          onClose={() => setFieldModalConfig(null)}
          onConfirm={fieldModalConfig.onConfirm}
        />
      )}
    </div>
  );
}
