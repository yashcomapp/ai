'use client';

import { getStudentMode } from '@/types/user.types';

import React, { useEffect, useState, useRef, Suspense, useMemo, useCallback } from 'react';
import { mutate } from 'swr';
import { mutateFresh } from '@/lib/swrFetcher';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  isMultipleChoiceType,
  mapAnswerLettersToOptionTexts
} from '@/lib/questionTypes';
import { useMathRender } from '@/hooks/useMathRender';
import { usePractice } from '@/hooks/usePractice';
import { useAudioLevel } from '@/hooks/useAudioLevel';
import { useProctoring } from '@/hooks/useProctoring';
import { useLiveExam } from '@/hooks/useLiveExam';
import { PracticeLockPrompt } from '@/components/student/practice/PracticeLockPrompt';
import { PracticeHardwareModal } from '@/components/student/practice/PracticeHardwareModal';
import { PracticeProctorBar } from '@/components/student/practice/PracticeProctorBar';
import { PracticeQuestionCard } from '@/components/student/practice/PracticeQuestionCard';
import { PracticeFeedbackModal } from '@/components/student/practice/PracticeFeedbackModal';
import { PracticeCompletionView } from '@/components/student/practice/PracticeCompletionView';
import { QuestionItem } from '@/types/question.types';

interface PracticeData {
  topicCode: string;
  topicName?: string;
  topicScope?: string;
  topicClassification?: string;
  targetQuestions?: number;
  requiredConfidence?: number;
  setsRequired?: number;
  questionsPerSet?: number;
  maxSessionsAllowed?: number;
  currentSetNumber?: number;
  dailySessions?: number;
  practiceQuestionsAttempted?: number;
  totalQuestions: number;
  maxQuestionsAvailable?: number;
  totalTopicPool?: number;
  questions: QuestionItem[];
  attemptId?: string;
  lockedAnswers?: Record<string, { answer?: string; isCorrect?: boolean; correctAnswer?: any; correctAnswers?: any; solution?: string }>;
  masteryAtStart: number;
  idealTimeSeconds: number;
  totalAttemptedCount?: number;
}

function TopicPracticeContent() {
  const { startSession } = usePractice();
  const { firebaseUser, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (getStudentMode(user) === 'limited') {
      router.replace('/student');
    }
  }, [user, router]);

  const topicCode = searchParams.get('topicCode') || '';
  const category = searchParams.get('category') || 'continuePractice';
  const isNumericalFocus = searchParams.get('numericalFocus') === 'true';

  // Session setup & lock state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<PracticeData | null>(null);
  const [requireTextbookStudy, setRequireTextbookStudy] = useState(false);
  const [textbookStudyMessage, setTextbookStudyMessage] = useState('');
  const [lockType, setLockType] = useState<'initial' | 'cooldown' | 'daily' | 'quota_reached' | 'reflection_required' | 'exam_not_conducted' | null>(null);
  const [reflectionReviewId, setReflectionReviewId] = useState<string>('');
  const [reflectionQuestions, setReflectionQuestions] = useState<any[]>([]);

  // Setup practice status
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const finishedRef = useRef(false);
  const isFetchingRef = useRef(false);
  const isSubmittingPracticeRef = useRef(false);
  const isCheckingAnswerRef = useRef(false);
  const [isSubmittingPractice, setIsSubmittingPractice] = useState(false);
  const [isCheckingAnswer, setIsCheckingAnswer] = useState(false);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [sessionId] = useState(() => `sess_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`);
  const [userAnswers, setUserAnswers] = useState<string[]>([]);
  const [submittedAnswers, setSubmittedAnswers] = useState<boolean[]>([]);
  const [questionResults, setQuestionResults] = useState<(boolean | null)[]>([]);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [explanationTimer, setExplanationTimer] = useState(0);
  const [errorReasons, setErrorReasons] = useState<{ [qIndex: number]: string }>({});

  // Timers
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [currentQSeconds, setCurrentQSeconds] = useState(0);
  const [showRushingWarning, setShowRushingWarning] = useState(false);
  const rushingWarningDismissedRef = useRef(false);

  // Modal & Mount state
  const [startModalOpen, setStartModalOpen] = useState(true);
  const [isMounted, setIsMounted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const questionContainerRef = useRef<HTMLDivElement>(null);

  // Live Exam client-side controller (On-demand admin presence gated via RTDB proctorPresence)
  const {
    tabViolations,
    awayTimeTotal: totalAwaySeconds,
    proctoringViolations,
    setProctoringViolations,
    cameraStatus,
    cameraStream,
    startCameraStream,
    stopCameraStream,
    cleanupProctoring
  } = useLiveExam({
    examId: topicCode || '',
    examName: data?.topicName || topicCode || 'Practice Topic',
    studentCode: user?.studentCode || '',
    studentName: user?.name || user?.email || 'Student',
    examType: 'practice',
    totalQuestions: data?.questions.length || null,
    currentQuestionIndex: currentQIndex,
    answeredCount: userAnswers.filter(a => a !== '').length,
    cameraVideoRef: videoRef,
    autonomous: (user as any)?.autonomous || false,
    started: started && !finished
  });

  const noFaceCount = proctoringViolations.noFace;
  const multipleFacesCount = proctoringViolations.multipleFaces;
  const lookingAwayCount = proctoringViolations.lookingAway;
  const headMovementCount = proctoringViolations.headMovement;
  const audioLevel = useAudioLevel(cameraStream);

  const currentQuestion = data?.questions?.[currentQIndex];

  const isNumerical = useMemo(() => {
    if (!currentQuestion) return false;
    if ((currentQuestion as any).relaxProctoring === true || (currentQuestion as any).isNumerical === true) {
      return true;
    }
    const qType = String(currentQuestion.type || '').toLowerCase();
    if (qType === 'one' || qType === 'ssn' || qType === 'sln' || qType.includes('numerical')) {
      return true;
    }
    const text = (currentQuestion.text || '').toLowerCase();
    const mathKeywords = [
      'calculate', 'solve', 'evaluate', 'find the value', 'find the length',
      'find the area', 'simplify', 'derivative', 'integral', 'factorize', 'expand',
      'standard deviation', 'numerical'
    ];
    if (mathKeywords.some(keyword => text.includes(keyword))) return true;

    const mathSymbols = ['\\frac', '\\sqrt', '\\times', '\\div', '\\int'];
    if (mathSymbols.some(symbol => text.includes(symbol))) return true;
    return false;
  }, [currentQuestion]);

  const isMobileDevice = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
  }, []);

  // Inline non-destructive error banner for transient answer-check failures
  const [checkError, setCheckError] = useState<string>('');

  // Client-side MediaPipe FaceMesh Proctoring (100% Zero-Cost: Zero Snapshot Captures)
  const { stopProctoring } = useProctoring({
    videoRef,
    enabled: started && !!cameraStream && !finished,
    lockdownShortcuts: true,
    lockdownContextMenu: true,
    lockdownWindowFocus: false,
    lockdownFullscreen: !isMobileDevice,
    startCameraStream,
    stopCameraStream,
    cleanupLiveExam: cleanupProctoring,
    isNumerical,
    disableSnapshots: true, // Guarantees zero images generated, zero cloud egress
    onViolation: (violationType) => {
      if (violationType === 'no_face') {
        setProctoringViolations(prev => ({ ...prev, noFace: prev.noFace + 1 }));
      } else if (violationType === 'multiple_faces') {
        setProctoringViolations(prev => ({ ...prev, multipleFaces: prev.multipleFaces + 1 }));
      } else if (violationType === 'gaze') {
        setProctoringViolations(prev => ({ ...prev, lookingAway: prev.lookingAway + 1 }));
      } else if (violationType === 'movement') {
        setProctoringViolations(prev => ({ ...prev, headMovement: prev.headMovement + 1 }));
      } else if (violationType === 'cell_phone') {
        setProctoringViolations(prev => ({ ...prev, cellPhone: (prev.cellPhone || 0) + 1 }));
      }
    }
  });

  // Attach camera stream to videoRef when available
  useEffect(() => {
    if (videoRef.current && cameraStream && videoRef.current.srcObject !== cameraStream) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraStream, started]);

  // Graded results after complete submit
  const [finalResult, setFinalResult] = useState<{
    score: number;
    totalQuestions: number;
    mastery: number;
    confidence: number;
    practiceNumber?: number;
    topicCode?: string;
    topicName?: string;
    completedAt?: string;
    questions: any[];
    isRushedDisqualified?: boolean;
    isIntegrityDisqualified?: boolean;
    isVoided?: boolean;
    disqualificationReason?: string;
  } | null>(null);

  useMathRender([currentQIndex, started, finished, data, feedbackOpen, isMounted, finalResult]);

  useEffect(() => {
    setIsMounted(true);
    return () => {
      stopProctoring();
      stopCameraStream();
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
      }
    };
  }, []);

  // Timer effect for explanation reading limit on mistakes
  useEffect(() => {
    if (explanationTimer <= 0) return;
    const interval = setInterval(() => {
      setExplanationTimer(prev => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [explanationTimer]);

  // Timers
  useEffect(() => {
    if (!started || finished) return;

    const interval = setInterval(() => {
      setTotalSeconds(prev => prev + 1);
      setCurrentQSeconds(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [started, finished, currentQIndex]);

  // Reset current question timer on navigation
  useEffect(() => {
    setCurrentQSeconds(0);
  }, [currentQIndex]);

  // Fetch practice questions
  const fetchQuestions = async () => {
    if (!firebaseUser || !topicCode || isFetchingRef.current) return;
    isFetchingRef.current = true;
    setLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const pData = await startSession({
        topicCode,
        category,
        idToken,
        numericalFocus: isNumericalFocus
      });
      if (pData) {
        if (pData.requireTextbookStudy || pData.locked) {
          setRequireTextbookStudy(true);
          setLockType(pData.lockType || 'initial');
          setTextbookStudyMessage(pData.message || '');
          if (pData.lockType === 'reflection_required') {
            setReflectionReviewId(pData.reviewId || '');
            setReflectionQuestions(pData.questions || []);
          }
          setLoading(false);
          return;
        }
        setData(pData);
        const lockedMap = (pData.lockedAnswers && typeof pData.lockedAnswers === 'object') ? pData.lockedAnswers : {};
        const initialUserAnswers = pData.questions.map((q: QuestionItem) => {
          const locked = q.id ? lockedMap[q.id] : undefined;
          return locked ? String(locked.answer ?? '') : '';
        });
        const initialSubmitted = pData.questions.map((q: QuestionItem) => Boolean(q.id && lockedMap[q.id]));
        const initialResults = pData.questions.map((q: QuestionItem) => {
          const locked = q.id ? lockedMap[q.id] : undefined;
          return locked ? Boolean(locked.isCorrect) : null;
        });
        setUserAnswers(initialUserAnswers);
        setSubmittedAnswers(initialSubmitted);
        setQuestionResults(initialResults);
        // Jump straight to the first unlocked question on resume so locked questions stay read-only
        const firstUnlockedIdx = initialSubmitted.findIndex((done: boolean) => !done);
        if (firstUnlockedIdx >= 0 && initialSubmitted.some((done: boolean) => done)) {
          setCurrentQIndex(firstUnlockedIdx);
        }
      } else {
        throw new Error('Failed to load practice questions');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error generating practice set');
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    if (topicCode) {
      fetchQuestions();
    } else {
      setError('No topicCode provided in URL parameters.');
      setLoading(false);
    }
  }, [firebaseUser, topicCode, user]);

  

  const handleRunCheck = async () => {
    const res = await startCameraStream();
    if (!res?.success) {
      const confirmBypass = window.confirm(
        "⚠️ Camera access failed or denied. Do you want to proceed with practice anyway?"
      );
      if (confirmBypass) {
        setStartModalOpen(false);
        setStarted(true);
      }
    }
  };

  const handleProceedToExam = () => {
    setStartModalOpen(false);
    setStarted(true);
    if (!isMobileDevice) {
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch {
        // Ignore fullscreen denial on unsupported browsers
      }
    }
  };

  const resolveSelectedOptionText = (qItem: any, uAns: string): string => {
    const qOpts = qItem.options;
    if (!Array.isArray(qOpts) || qOpts.length === 0) return uAns;
    const isMulti = isMultipleChoiceType(qItem.type);
    const mapped = mapAnswerLettersToOptionTexts(uAns, qOpts, isMulti);
    if (mapped.length === 0) return uAns;
    return isMulti ? JSON.stringify(mapped) : mapped[0];
  };

  // Submit single question answer for server-verified immediate feedback
  const handleSubmitQuestion = async () => {
    if (!data || !firebaseUser || isCheckingAnswerRef.current) return;
    const q = data.questions[currentQIndex];
    const answer = userAnswers[currentQIndex] || '';
    const selectedOptionText = resolveSelectedOptionText(q, answer);

    isCheckingAnswerRef.current = true;
    setIsCheckingAnswer(true);
    setCheckError('');

    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/student/practice/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          attemptId: data.attemptId,
          questionId: q.id,
          answer,
          selectedOptionText,
          optionsSnapshot: q.options || []
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to verify answer');
      }

      const checkResult = await res.json();
      const isCorrect = Boolean(checkResult.isCorrect);

      // Sync server-locked answer if this question was already locked in a prior request
      if (checkResult.alreadyLocked && checkResult.lockedAnswer !== undefined) {
        setUserAnswers(prev => {
          const next = [...prev];
          next[currentQIndex] = String(checkResult.lockedAnswer ?? '');
          return next;
        });
      }

      // Merge server-returned answer key and solution into this already-submitted question
      setData(prev => {
        if (!prev) return prev;
        const updatedQuestions = prev.questions.map((item, idx) =>
          idx === currentQIndex
            ? {
                ...item,
                correctAnswer: checkResult.correctAnswer,
                correctAnswers: checkResult.correctAnswers,
                solution: checkResult.solution
              }
            : item
        );
        return { ...prev, questions: updatedQuestions };
      });

      const submitted = [...submittedAnswers];
      submitted[currentQIndex] = true;
      setSubmittedAnswers(submitted);

      const results = [...questionResults];
      results[currentQIndex] = isCorrect;
      setQuestionResults(results);

      setFeedbackOpen(true);

      if (!isCorrect) {
        const qType = String(q.type || '').toLowerCase();
        const qText = String(q.text || q.assertion || '');
        const isMath = qText.includes('\\frac') || qText.includes('\\sqrt') || qText.includes('\\int') || qText.includes('=');

        let timerSec = 20;
        if (qType.includes('numerical') || isMath || qType === 'one' || qType === 'ssn' || qType === 'sln') {
          timerSec = 40;
        } else if (qType === 'assertion_reason' || qType === 'oar' || qType.includes('multi') || qText.length > 150) {
          timerSec = 30;
        }
        setExplanationTimer(timerSec);
      }
    } catch (err: any) {
      console.error('Error checking practice answer:', err);
      setCheckError(err.message || 'Failed to check answer. Please tap Submit & Check again.');
    } finally {
      isCheckingAnswerRef.current = false;
      setIsCheckingAnswer(false);
    }
  };

  // Scroll to top immediately on question navigation to prevent layout jumping
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (questionContainerRef.current) {
      questionContainerRef.current.scrollTop = 0;
    }
  }, [currentQIndex]);

  const handleNext = () => {
    setFeedbackOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!data) return;
    if (currentQIndex < data.questions.length - 1) {
      setCurrentQIndex(currentQIndex + 1);
    } else {
      handleFinishPractice();
    }
  };

  // Submit complete practice set (Rule P7: Deliberation Warning Guard)
  const handleFinishPractice = async (forceSubmit = false) => {
    if (!firebaseUser || !data || isSubmittingPracticeRef.current || finishedRef.current) return;

    // Rule P7: Pre-submit deliberation warning if average solving time is under 15s/Q
    const qCount = data.questions?.length || 1;
    const avgSecPerQ = totalSeconds / qCount;
    if (avgSecPerQ < 15 && !forceSubmit && !rushingWarningDismissedRef.current) {
      setShowRushingWarning(true);
      return;
    }

    isSubmittingPracticeRef.current = true;
    setIsSubmittingPractice(true);
    setLoading(true);

    stopProctoring();
    stopCameraStream();

    try {
      const formattedAnswers = data.questions.map((q, idx) => {
        const uAns = userAnswers[idx] || '';
        const selectedOptionText = resolveSelectedOptionText(q, uAns);

        return {
          questionId: q.id,
          answer: uAns,
          selectedOptionText,
          optionsSnapshot: q.options || []
        };
      });

      const idToken = await firebaseUser.getIdToken();
      const res = await fetch('/api/student/practice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
          topicCode,
          category,
          answers: formattedAnswers,
          durationSpent: totalSeconds,
          awayTimeSeconds: totalAwaySeconds,
          cameraActive: !!cameraStream,
          sessionId,
          violations: {
            tabOutCount: tabViolations,
            noFaceCount,
            multipleFacesCount,
            lookingAwayCount,
            headMovementCount,
            cellPhoneCount: proctoringViolations.cellPhone || 0,
            screenshots: []
          },
          proctoringViolationTriggered:
            tabViolations >= 3 ||
            (noFaceCount + lookingAwayCount) >= 8
        })
      });

      if (!res.ok) {
        throw new Error('Failed to grade practice submission');
      }

      const resData = await res.json();
      setFinalResult(resData);
      finishedRef.current = true;
      setFinished(true);

      // Invalidate client-side caches so learning path & dashboard reflect new mastery immediately
      try {
        localStorage.removeItem('yc_student_learning_cache');
        mutateFresh('/api/student/learning', firebaseUser).catch(() => {});
        mutateFresh('/api/student/dashboard', firebaseUser).catch(() => {});
      } catch (e) {}
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error submitting practice session');
    } finally {
      isSubmittingPracticeRef.current = false;
      setIsSubmittingPractice(false);
      setLoading(false);
    }
  };

  const handleCheckboxChange = useCallback((letter: string) => {
    setUserAnswers(prev => {
      let currentChoices: string[] = [];
      try {
        currentChoices = JSON.parse(prev[currentQIndex] || '[]');
      } catch {
        currentChoices = [];
      }

      if (currentChoices.includes(letter)) {
        currentChoices = currentChoices.filter(x => x !== letter);
      } else {
        currentChoices.push(letter);
      }

      const updated = [...prev];
      updated[currentQIndex] = JSON.stringify(currentChoices);
      return updated;
    });
  }, [currentQIndex]);

  const handleRadioChange = useCallback((choice: string) => {
    setUserAnswers(prev => {
      const updated = [...prev];
      const currentVal = updated[currentQIndex] || '';
      updated[currentQIndex] = currentVal === choice ? '' : choice;
      return updated;
    });
  }, [currentQIndex]);

  const handleTextAnswerChange = useCallback((val: string) => {
    setUserAnswers(prev => {
      const updated = [...prev];
      updated[currentQIndex] = val;
      return updated;
    });
  }, [currentQIndex]);

  const handleBack = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (currentQIndex > 0) {
      setCurrentQIndex(prev => prev - 1);
    }
  }, [currentQIndex]);

  if (requireTextbookStudy) {
    return (
      <PracticeLockPrompt
        type="textbook"
        topicCode={topicCode}
        category={category}
        lockType={lockType}
        textbookStudyMessage={textbookStudyMessage}
        firebaseUser={firebaseUser}
        reflectionReviewId={reflectionReviewId}
        reflectionQuestions={reflectionQuestions}
        onReflectionComplete={() => {
          setRequireTextbookStudy(false);
          setLoading(true);
          fetchQuestions();
        }}
      />
    );
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
        <div className="loading" style={{ display: 'block' }}>
          <div className="spinner"></div> Processing practice set...
        </div>
      </div>
    );
  }

  if (error || !data) {
    const isAutonomousBlock = error && error.includes('restricted');
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)', padding: '20px' }}>
        <div className="alert-box alert-box-danger" style={{ display: 'block', maxWidth: '400px', textAlign: 'center' }}>
          {error || 'Could not load practice set.'}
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

  // Render empty questions screen
  if (data.questions.length === 0) {
    const isFullyMastered = (data as any).fullyMastered === true;
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '20px', background: 'var(--bg)' }}>
        <div className="card results-card" style={{ maxWidth: '500px', width: '100%', textAlign: 'center', padding: '30px', background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-light)' }}>
          <h2 style={{ fontSize: '1.6rem', marginBottom: '15px' }}>{isFullyMastered ? 'Topic Mastered' : 'No Questions'}</h2>
          <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '20px' }}>
            {isFullyMastered
              ? 'Great job! You have achieved 100% mastery and successfully completed all practice questions for this topic.'
              : 'No practice questions currently available for this topic.'}
          </p>
          <button className="btn btn-primary" onClick={() => router.push('/student')} style={{ width: '100%' }}>Back to Dashboard</button>
        </div>
      </div>
    );
  }

  // Render Completion Screen
  if (finished && finalResult) {
    return (
      <PracticeCompletionView
        finalResult={finalResult}
        topicData={data}
        totalSeconds={totalSeconds}
        totalAwaySeconds={totalAwaySeconds}
        tabViolations={tabViolations}
        noFaceCount={noFaceCount}
        multipleFacesCount={multipleFacesCount}
        lookingAwayCount={lookingAwayCount}
        userAnswers={userAnswers}
        questionResults={questionResults}
      />
    );
  }

  const q = data.questions[currentQIndex];
  const uAns = userAnswers[currentQIndex] || '';
  const isQSubmitted = submittedAnswers[currentQIndex];
  const currentQuestionCorrect = Boolean(questionResults[currentQIndex]);

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100dvh', display: 'flex', flexDirection: 'column', overflowX: 'clip' }}>
      {/* Hardware check modal */}
      <PracticeHardwareModal
        isOpen={startModalOpen}
        topicData={data}
        cameraStream={cameraStream}
        audioLevel={audioLevel}
        cameraStatus={cameraStatus}
        onRunCheck={handleRunCheck}
        onProceed={handleProceedToExam}
      />

      {/* Proctoring Bar with live local webcam thumbnail */}
      {started && !finished && (
        <PracticeProctorBar
          videoRef={videoRef}
          tabViolations={tabViolations}
          noFaceCount={noFaceCount}
          lookingAwayCount={lookingAwayCount}
          totalSeconds={totalSeconds}
          currentQSeconds={currentQSeconds}
          topicCode={topicCode}
          topicName={data.topicName}
        />
      )}

      {/* Main Practice Container */}
      {started && !finished && (
        <div className="practice-main-container exam-protected">
          <style>{`
            .practice-main-container {
              flex: 1;
              display: flex;
              flex-direction: column;
              max-width: 800px;
              width: 100%;
              margin: 0 auto;
              padding: 20px 12px;
              user-select: none;
              -webkit-user-select: none;
            }
            .practice-progress-row {
              display: flex;
              gap: 6px;
              margin-bottom: 16px;
            }
            @media (max-width: 640px) {
              .practice-main-container {
                padding: 6px 8px !important;
              }
              .practice-progress-row {
                margin-bottom: 8px !important;
                gap: 4px !important;
              }
            }
          `}</style>
          {/* Progress Indicator */}
          <div className="practice-progress-row">
            {data.questions.map((_, idx) => {
              const isCurrent = idx === currentQIndex;
              const isSubmitted = submittedAnswers[idx];
              const isCorrect = questionResults[idx];
              let barColor = 'var(--border-light)';
              if (isCurrent) {
                barColor = 'var(--accent)';
              } else if (isSubmitted) {
                barColor = isCorrect === true ? 'var(--success)' : 'var(--danger)';
              }
              return (
                <div 
                  key={idx} 
                  onClick={() => !isQSubmitted && setCurrentQIndex(idx)}
                  style={{
                    flex: 1, 
                    height: '8px', 
                    borderRadius: '4px',
                    background: barColor,
                    cursor: isQSubmitted ? 'not-allowed' : 'pointer',
                    transition: 'all 0.3s ease',
                    boxShadow: isCurrent ? '0 0 6px rgba(99, 102, 241, 0.5)' : 'none'
                  }}
                  title={`Question ${idx + 1}: ${isSubmitted ? (isCorrect ? 'Correct (✓)' : 'Incorrect (✗)') : 'Pending'}`}
                />
              );
            })}
          </div>

          {/* Teacher-Assigned Numerical Focus Badge */}
          {isNumericalFocus && (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(56, 189, 248, 0.12)',
              color: '#38bdf8',
              border: '1px solid rgba(56, 189, 248, 0.3)',
              padding: '6px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 700,
              marginBottom: '12px'
            }}>
              <span>🔢</span> Teacher Assigned Focus: Numerical Calculations (Formula & Substitution)
            </div>
          )}

          {/* Inline non-destructive check error banner */}
          {checkError && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.1)',
              color: 'var(--danger)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: 'var(--radius-sm)',
              padding: '8px 12px',
              fontSize: '12.5px',
              fontWeight: 600,
              marginBottom: '10px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px'
            }}>
              <span>{checkError}</span>
              <button
                type="button"
                onClick={() => setCheckError('')}
                style={{ background: 'transparent', border: 'none', color: 'var(--danger)', fontWeight: 700, cursor: 'pointer', padding: '0 4px' }}
              >
                ✕
              </button>
            </div>
          )}

          {/* Question View */}
          <PracticeQuestionCard
            question={q}
            currentQIndex={currentQIndex}
            totalQuestions={data.questions.length}
            userAnswer={uAns}
            isQSubmitted={isQSubmitted}
            isSubmittingPractice={isSubmittingPractice || isCheckingAnswer}
            feedbackCorrect={currentQuestionCorrect}
            explanationTimer={explanationTimer}
            questionContainerRef={questionContainerRef}
            onCheckboxChange={handleCheckboxChange}
            onRadioChange={handleRadioChange}
            onTextAnswerChange={handleTextAnswerChange}
            onBack={handleBack}
            onSubmitQuestion={handleSubmitQuestion}
            onNext={handleNext}
          />
        </div>
      )}

      {/* Immediate Corrective Feedback Modal Dialog */}
      <PracticeFeedbackModal
        isOpen={feedbackOpen}
        isCorrect={currentQuestionCorrect}
        question={q}
        explanationTimer={explanationTimer}
        isSubmittingPractice={isSubmittingPractice}
        selectedErrorReason={errorReasons[currentQIndex] || ''}
        onSelectErrorReason={(reason: string) => setErrorReasons(prev => ({ ...prev, [currentQIndex]: reason }))}
        onNext={handleNext}
      />

      {/* Rule P7: Pre-submit Deliberation Warning Modal */}
      {showRushingWarning && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10000,
          padding: '20px'
        }}>
          <div style={{
            maxWidth: '440px',
            width: '100%',
            background: 'var(--surface)',
            borderRadius: 'var(--radius-lg)',
            padding: '28px 24px',
            textAlign: 'center',
            border: '1px solid var(--warning)',
            boxShadow: 'var(--shadow-lg)'
          }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>⏱️</div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text)', marginBottom: '8px' }}>
              Solving Very Quickly! / घाई होत आहे!
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', lineHeight: '1.5', marginBottom: '20px' }}>
              You solved this set in <strong>{totalSeconds}s</strong> (~{Math.round(totalSeconds / (data?.questions?.length || 1))}s per question).
              <br /><br />
              Rushing through practice without double-checking may void your practice quota if your score is below 50%. Take your time to review!
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                className="btn btn-secondary"
                onClick={() => setShowRushingWarning(false)}
              >
                🔍 Review Answers
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setShowRushingWarning(false);
                  rushingWarningDismissedRef.current = true;
                  handleFinishPractice(true);
                }}
              >
                Submit Anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudentTopicPractice() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg)' }}>
        <div className="loading" style={{ display: 'block' }}>
          <div className="spinner"></div> Loading practice...
        </div>
      </div>
    }>
      <TopicPracticeContent />
    </Suspense>
  );
}