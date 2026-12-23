import { useEffect, useRef, useState, useCallback } from 'react';
import { rtdb } from '@/lib/firebase/rtdb';
import { getLiveSessionRef, createLiveSession, updateLiveSession, getSessionDocId, sanitizeForRtdbPath } from '@/lib/proctoring';
import { ProctoringSnapshot } from './useProctoring';
import { getMidnightIST } from '@/lib/dateUtils';
import { ref, onValue, set, push, off, remove } from 'firebase/database';
import { deleteField, doc, setDoc, updateDoc, deleteDoc, onSnapshot, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase/firestore';
import { RTC_CONFIG } from '@/lib/rtcConfig';
import { ViolationLogEntry } from '@/types/attempt.types';

interface UseLiveExamProps {
  examId: string;
  examName: string;
  studentCode: string;
  studentName: string;
  examType: 'mcq' | 'subjective' | 'practice';
  totalQuestions: number | null;
  currentQuestionIndex: number | null;
  answeredCount: number | null;
  cameraVideoRef: React.RefObject<HTMLVideoElement | null>;
  autonomous?: boolean;
  started?: boolean;
  mock?: boolean;
  isLate?: boolean;
}


export function useLiveExam({
  examId,
  examName,
  studentCode,
  studentName,
  examType,
  totalQuestions,
  currentQuestionIndex,
  answeredCount,
  cameraVideoRef,
  autonomous,
  started = true,
  mock = false,
  isLate = false
}: UseLiveExamProps) {
  const [tabViolations, setTabViolations] = useState(0);
  const [awayTimeTotal, setAwayTimeTotal] = useState(0);
  const lastActiveRef = useRef<number>(Date.now());
  const lastViolationTimeRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);

  const isCurrentlyAwayRef = useRef<boolean>(false);
  const lastReturnTimeRef = useRef<number>(0);

  const [proctoringViolations, setProctoringViolations] = useState({
    noFace: 0,
    multipleFaces: 0,
    lookingAway: 0,
    headMovement: 0,
    cellPhone: 0
  });

  const [cameraStatus, setCameraStatus] = useState('');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [micBypassed, setMicBypassed] = useState(false);
  const [proctoringSnapshots, setProctoringSnapshots] = useState<ProctoringSnapshot[]>([]);
  const proctoringSnapshotsRef = useRef<ProctoringSnapshot[]>([]);

  const [violationLogs, setViolationLogs] = useState<ViolationLogEntry[]>([]);
  const violationLogsRef = useRef<ViolationLogEntry[]>([]);
  const heartbeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const appendViolationLog = useCallback((entry: ViolationLogEntry) => {
    if (violationLogsRef.current.length >= 30) return;
    const updated = [...violationLogsRef.current, entry];
    violationLogsRef.current = updated;
    setViolationLogs(updated);
  }, []);

  const logProctoringViolation = useCallback((type: string, reason: string) => {
    appendViolationLog({
      type,
      reason: reason || type,
      timestamp: new Date().toISOString(),
      category: 'proctoring'
    });
  }, [appendViolationLog]);

  const addProctoringSnapshot = useCallback((snapshot: ProctoringSnapshot) => {
    if (examType === 'practice') return;
    if (proctoringSnapshotsRef.current.length >= 8) return;
    const updated = [...proctoringSnapshotsRef.current, snapshot];
    proctoringSnapshotsRef.current = updated;
    setProctoringSnapshots(updated);

    // Sync to Firestore live session doc - broadcast count only when proctor is actively watching
    if (liveSessionDocRef.current) {
      if (isProctorActiveRef.current) {
        updateLiveSession(liveSessionDocRef.current, {
          proctoringSnapshotCount: updated.length,
          proctoringSnapshotsExpiresAt: getMidnightIST(new Date()).toISOString(),
          proctoringSnapshotsPurgedAt: deleteField()
        }).catch(err => console.warn('[useLiveExam] Failed to sync snapshot count:', err));
      }

      // Persist full compressed photos in dedicated evidence doc (fetched on-demand by teacher modal)
      const evidenceDocRef = doc(db, 'liveExamEvidence', liveSessionDocRef.current.id);
      setDoc(evidenceDocRef, {
        snapshots: updated,
        studentCode,
        examId,
        updatedAt: serverTimestamp(),
        expiresAt: getMidnightIST(new Date()).toISOString()
      }, { merge: true }).catch(err => console.warn('[useLiveExam] Failed to persist evidence:', err));
    }
  }, [studentCode, examId]);

  const [isInterrupted, setIsInterrupted] = useState<boolean>(false);
  const isInterruptedRef = useRef<boolean>(false);

  const resumeExam = () => {
    const now = Date.now();
    isCurrentlyAwayRef.current = false;
    isInterruptedRef.current = false;
    lastReturnTimeRef.current = now;
    setIsInterrupted(false);

    try {
      window.focus();
    } catch {}

    // Attempt to restore fullscreen on desktop only (avoid Android Chrome compositor freeze)
    const isMobileDevice = typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
    if (!isMobileDevice) {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } catch {}
    }
  };

  useEffect(() => {
    if (!started) return;
    if (!examId || !studentCode || (examType as any) === 'sync') return;

    if (!startTimeRef.current) {
      startTimeRef.current = Date.now();
    }

    const formatTabViolationReason = (type: string, detail?: string): string => {
      switch (type) {
        case 'tab-hidden':
          return 'Switched browser tab or minimized window (document.hidden)';
        case 'window-blur':
          return 'Window lost focus (clicked outside exam window or OS popup/notification)';
        case 'fullscreen-exit':
          return 'Exited fullscreen mode';
        case 'devtools-attempt':
          return detail ? `Restricted shortcut attempted (${detail})` : 'Restricted DevTools / clipboard shortcut attempted';
        case 'devtools-open':
          return detail || 'Window/viewport size mismatch (DevTools, browser sidebar, or zoom)';
        default:
          return detail || type;
      }
    };

    const recordViolation = (type: string, detail?: string) => {
      const now = Date.now();
      // 1. Startup grace period: ignore transient layout/permission/focus shifts in first 8s
      if (now - startTimeRef.current < 8000) {
        return;
      }
      // 2. Continuous departure check or active interruption: if user is already away or currently in interrupted state, do NOT double-count
      if (isCurrentlyAwayRef.current || isInterruptedRef.current) {
        return;
      }
      // 3. Coalescing cooldown: 25s cooldown from incident start, 15s cooldown from return stabilization
      // Absorbs entire phone call lifecycles, dialer animations, and OS system prompts into a single violation incident
      if (now - lastViolationTimeRef.current < 25000 || (lastReturnTimeRef.current > 0 && now - lastReturnTimeRef.current < 15000)) {
        return;
      }

      isCurrentlyAwayRef.current = true;
      isInterruptedRef.current = true;
      lastViolationTimeRef.current = now;
      lastActiveRef.current = now;
      setIsInterrupted(true);
      setTabViolations(prev => prev + 1);
      appendViolationLog({
        type,
        reason: formatTabViolationReason(type, detail),
        timestamp: new Date(now).toISOString(),
        category: 'tab'
      });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordViolation('tab-hidden');
      } else {
        const now = Date.now();
        if (isCurrentlyAwayRef.current) {
          const awayMs = now - lastActiveRef.current;
          if (awayMs > 0) {
            setAwayTimeTotal(prev => prev + Math.round(awayMs / 1000));
          }
        }
      }
    };

    const handleBlur = () => {
      recordViolation('window-blur');
    };

    const handleFocus = () => {
      if (document.hidden) return; // Ignore fake focus bounces while page is still in background
      const now = Date.now();
      if (isCurrentlyAwayRef.current) {
        const awayMs = now - lastActiveRef.current;
        if (awayMs > 0) {
          setAwayTimeTotal(prev => prev + Math.round(awayMs / 1000));
        }
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        recordViolation('fullscreen-exit');
      }
    };

    const preventContextMenu = (e: MouseEvent) => {
      if (examType === 'practice') return;
      e.preventDefault();
      e.stopPropagation();
    };

    const preventShortcuts = (e: KeyboardEvent) => {
      if (examType === 'practice') return;
      const isCmd = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // Intercept DevTools shortcuts: F12, Ctrl+Shift+I/J/C/K/E, Ctrl+U
      if (
        e.key === 'F12' ||
        (isCmd && e.shiftKey && ['i', 'j', 'c', 'k', 'e'].includes(key)) ||
        (isCmd && ['u', 's', 'p'].includes(key))
      ) {
        e.preventDefault();
        e.stopPropagation();
        const combo = e.key === 'F12' ? 'F12' : `${e.metaKey ? 'Cmd' : 'Ctrl'}${e.shiftKey ? '+Shift' : ''}+${key.toUpperCase()}`;
        recordViolation('devtools-attempt', combo);
        return;
      }

      // Intercept clipboard operations
      if (isCmd && ['c', 'v', 'x'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
    };

    const preventClipboard = (e: ClipboardEvent) => {
      if (examType === 'practice') return;
      e.preventDefault();
      e.stopPropagation();
    };

    // DevTools docked dimension monitor (desktop only; mobile keyboards/bars trigger false positives)
    const isMobileDevice = typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
    const checkDevTools = () => {
      if (examType === 'practice' || isMobileDevice) return;
      const threshold = 160;
      const widthDiff = Math.round(window.outerWidth - window.innerWidth);
      const heightDiff = Math.round(window.outerHeight - window.innerHeight);
      if (widthDiff > threshold || heightDiff > threshold) {
        const dpr = Number((window.devicePixelRatio || 1).toFixed(2));
        recordViolation(
          'devtools-open',
          `Window/viewport size mismatch: outer=${window.outerWidth}x${window.outerHeight}, inner=${window.innerWidth}x${window.innerHeight} (widthDiff=${widthDiff}px, heightDiff=${heightDiff}px, dpr=${dpr})`
        );
      }
    };

    const devToolsInterval = setInterval(checkDevTools, 2000);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('contextmenu', preventContextMenu, true);
    window.addEventListener('keydown', preventShortcuts, true);
    document.addEventListener('copy', preventClipboard, true);
    document.addEventListener('cut', preventClipboard, true);
    document.addEventListener('paste', preventClipboard, true);

    if (!liveSessionActiveRef.current) {
      initLiveProctoringSession(activeStreamRef.current).catch(err => console.warn('Live proctoring init error:', err));
    }

    return () => {
      clearInterval(devToolsInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('contextmenu', preventContextMenu, true);
      window.removeEventListener('keydown', preventShortcuts, true);
      document.removeEventListener('copy', preventClipboard, true);
      document.removeEventListener('cut', preventClipboard, true);
      document.removeEventListener('paste', preventClipboard, true);
    };
  }, [started, examId, studentCode, examType]);

  const liveSessionDocRef = useRef<any>(null);
  const liveSessionIdRef = useRef<string>('');
  const liveSessionActiveRef = useRef<boolean>(false);
  const isProctorActiveRef = useRef<boolean>(false);
  const rtcConnectionRef = useRef<RTCPeerConnection | null>(null);
  const candidatesUnsubscribeRef = useRef<(() => void) | null>(null);
  const webrtcUnsubscribeRef = useRef<(() => void) | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);

  const lastSyncTimeRef = useRef<number>(0);
  const pendingUpdatesRef = useRef<any>(null);
  const syncTimeoutRef = useRef<any>(null);
  const prevMetricsRef = useRef<{
    qIdx: number;
    ansCount: number;
    tab: number;
    noFace: number;
    multipleFaces: number;
    lookingAway: number;
    headMovement: number;
    cellPhone: number;
  }>({
    qIdx: 0,
    ansCount: 0,
    tab: 0,
    noFace: 0,
    multipleFaces: 0,
    lookingAway: 0,
    headMovement: 0,
    cellPhone: 0
  });

  // Listen to Firestore config/proctorPresence (reliable) + RTDB proctorPresence (optional):
  // ONLY stream live exam/practice metrics to Firestore when an admin is actively watching
  useEffect(() => {
    if (mock || !started) return;

    let fsActive = false;
    let rtdbActive = false;

    const updateProctorState = () => {
      const hasActiveProctors = fsActive || rtdbActive;
      const wasActive = isProctorActiveRef.current;
      isProctorActiveRef.current = hasActiveProctors;

      // If a proctor just came online, immediately publish our current state so we appear on their monitor!
      if (hasActiveProctors && !wasActive && liveSessionDocRef.current && liveSessionActiveRef.current) {
        const dataToFlush = pendingUpdatesRef.current || {};
        pendingUpdatesRef.current = null;
        flushLiveProctoringSession(dataToFlush);
      }
    };

    const fsPresenceRef = doc(db, 'config', 'proctorPresence');
    const unsubFs = onSnapshot(fsPresenceRef, (snap) => {
      const data = snap.exists() ? snap.data() : null;
      const admins = (data?.activeAdmins || {}) as Record<string, { active?: boolean; updatedAt?: number }>;
      const now = Date.now();
      fsActive = Object.values(admins).some(
        (entry) => Boolean(entry?.active) && (now - Number(entry?.updatedAt || 0)) < 6 * 60 * 1000
      );
      updateProctorState();
    }, (err) => {
      console.warn('[useLiveExam] Firestore proctorPresence listener error:', err);
    });

    let proctorPresenceRef: any = null;
    if (rtdb) {
      proctorPresenceRef = ref(rtdb, 'proctorPresence');
      onValue(proctorPresenceRef, (snapshot) => {
        const data = snapshot.val();
        rtdbActive = Boolean(data && Object.keys(data).length > 0);
        updateProctorState();
      }, (err) => {
        console.warn('[useLiveExam] RTDB proctorPresence listener error:', err);
      });
    }

    return () => {
      unsubFs();
      if (proctorPresenceRef) {
        off(proctorPresenceRef);
      }
    };
  }, [mock, started]);

  // (sanitizeForRtdbPath and getSessionDocId imported from proctoring SSOT)

  const hasReportedSyncErrorRef = useRef<boolean>(false);
  const notifySessionSyncFailure = (err: any) => {
    if (hasReportedSyncErrorRef.current) return;
    hasReportedSyncErrorRef.current = true;
    try {
      fetch('/api/system/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'proctoring_session_sync',
          message: `Live session sync failure: ${err?.message || err}`,
          examId,
          studentCode
        })
      }).catch(() => {});
    } catch {}
  };

  const flushLiveProctoringSession = async (updates: any) => {
    if (mock) return;
    if (!liveSessionDocRef.current || !liveSessionActiveRef.current) return;
    try {
      lastSyncTimeRef.current = Date.now();
      await updateLiveSession(liveSessionDocRef.current, updates);
    } catch (err: any) {
      console.warn('Failed to update live session:', err.message);
      notifySessionSyncFailure(err);
    }
  };

  const queueLiveProctoringSession = (updates: any, isUrgent = false) => {
    if (mock) return;
    if (!liveSessionDocRef.current || !liveSessionActiveRef.current) return;

    pendingUpdatesRef.current = { ...(pendingUpdatesRef.current || {}), ...updates };

    // On-Demand Gating: If NO admin is actively watching the Live Monitor, skip Firestore sync!
    if (!isProctorActiveRef.current) {
      return;
    }

    const now = Date.now();
    const elapsedSinceLastSync = now - lastSyncTimeRef.current;
    const THROTTLE_MS = 10000; // 10s cooldown for incremental non-critical changes (like awayTime counter)

    if (isUrgent || elapsedSinceLastSync >= THROTTLE_MS) {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
        syncTimeoutRef.current = null;
      }
      const dataToFlush = pendingUpdatesRef.current;
      pendingUpdatesRef.current = null;
      flushLiveProctoringSession(dataToFlush);
    } else {
      if (!syncTimeoutRef.current) {
        const delay = Math.max(1000, THROTTLE_MS - elapsedSinceLastSync);
        syncTimeoutRef.current = setTimeout(() => {
          syncTimeoutRef.current = null;
          if (pendingUpdatesRef.current && liveSessionActiveRef.current) {
            const dataToFlush = pendingUpdatesRef.current;
            pendingUpdatesRef.current = null;
            flushLiveProctoringSession(dataToFlush);
          }
        }, delay);
      }
    }
  };

  const initLiveProctoringSession = async (stream?: MediaStream | null) => {
    if (mock) return;
    if (!studentCode || !examId) return;

    const sId = getSessionDocId(examId, studentCode);
    const docRef = getLiveSessionRef(sId);
    liveSessionDocRef.current = docRef;
    liveSessionIdRef.current = sId;
    liveSessionActiveRef.current = true;
    lastSyncTimeRef.current = Date.now();

    const initialData = {
      id: sId,
      examId,
      examName,
      examType,
      studentCode,
      studentName,
      currentQuestionIndex,
      totalQuestions,
      answeredCount,
      autonomous: autonomous || false,
      isLate: Boolean(isLate),
      status: 'in-progress',
      cameraAvailable: !!stream,
      micAvailable: stream ? stream.getAudioTracks().length > 0 && stream.getAudioTracks()[0].enabled : false,
      userAgent: typeof navigator !== 'undefined' ? (navigator.userAgent || '').slice(0, 300) : '',
      deviceType: (typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '')) ? 'mobile' : 'desktop',
      violations: {
        tabViolations: 0,
        noFaceCount: 0,
        multipleFacesCount: 0,
        lookingAwayCount: 0,
        headMovementCount: 0,
        awayTimeTotal: 0
      }
    };

    try {
      await createLiveSession(sId, initialData);
      
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
        heartbeatIntervalRef.current = null;
      }

      // Fallback heartbeat only if a proctor is actively watching and no metrics have synced in the last 30 seconds
      heartbeatIntervalRef.current = setInterval(async () => {
        if (!liveSessionActiveRef.current) {
          if (heartbeatIntervalRef.current) {
            clearInterval(heartbeatIntervalRef.current);
            heartbeatIntervalRef.current = null;
          }
          return;
        }
        if (!isProctorActiveRef.current) {
          return;
        }
        const timeSinceSync = Date.now() - lastSyncTimeRef.current;
        if (timeSinceSync >= 30000) {
          try {
            const dataToFlush = pendingUpdatesRef.current || {};
            pendingUpdatesRef.current = null;
            await updateLiveSession(docRef, dataToFlush);
            lastSyncTimeRef.current = Date.now();
          } catch (e) {
            console.warn('Heartbeat update failed:', e);
          }
        }
      }, 30000);

      if (stream) {
        setupWebRTCSignaling(stream);
      }
    } catch (err: any) {
      console.error('Error starting live proctoring session:', err.message);
    }
  };

  const updateLiveProctoringSession = async (updates: any) => {
    queueLiveProctoringSession(updates, true);
  };

  // Keep live metrics updated periodically when props change
  useEffect(() => {
    if (liveSessionActiveRef.current) {
      const prev = prevMetricsRef.current;
      const isUrgent = 
        currentQuestionIndex !== prev.qIdx ||
        answeredCount !== prev.ansCount ||
        tabViolations > prev.tab ||
        (proctoringViolations.noFace || 0) > prev.noFace ||
        (proctoringViolations.multipleFaces || 0) > prev.multipleFaces ||
        (proctoringViolations.lookingAway || 0) > prev.lookingAway ||
        (proctoringViolations.headMovement || 0) > prev.headMovement ||
        (proctoringViolations.cellPhone || 0) > (prev.cellPhone || 0);

      prevMetricsRef.current = {
        qIdx: currentQuestionIndex ?? 0,
        ansCount: answeredCount ?? 0,
        tab: tabViolations,
        noFace: proctoringViolations.noFace || 0,
        multipleFaces: proctoringViolations.multipleFaces || 0,
        lookingAway: proctoringViolations.lookingAway || 0,
        headMovement: proctoringViolations.headMovement || 0,
        cellPhone: proctoringViolations.cellPhone || 0
      };

      queueLiveProctoringSession({
        currentQuestionIndex,
        answeredCount,
        violations: {
          tabViolations,
          noFaceCount: proctoringViolations.noFace,
          multipleFacesCount: proctoringViolations.multipleFaces,
          lookingAwayCount: proctoringViolations.lookingAway,
          headMovementCount: proctoringViolations.headMovement,
          cellPhoneCount: proctoringViolations.cellPhone,
          awayTimeTotal
        }
      }, isUrgent);
    }
  }, [currentQuestionIndex, answeredCount, tabViolations, proctoringViolations, awayTimeTotal, violationLogs]);

  const setupWebRTCSignaling = async (stream: MediaStream) => {
    if (mock) return;
    const sId = liveSessionIdRef.current || getSessionDocId(examId, studentCode);
    const fsSigRef = doc(db, 'webrtcSignaling', sId);

    if (webrtcUnsubscribeRef.current) {
      try {
        webrtcUnsubscribeRef.current();
      } catch {}
      webrtcUnsubscribeRef.current = null;
    }

    let appliedCallerCount = 0;

    // Listen for WebRTC offers from proctor dashboard via Firestore onSnapshot
    const unsubSig = onSnapshot(fsSigRef, async (snapshot) => {
      if (!snapshot.exists()) {
        appliedCallerCount = 0;
        cleanupWebRTC();
        return;
      }
      const data = snapshot.data();
      if (!data) {
        cleanupWebRTC();
        return;
      }

      // Handle offer
      if (data.offer && !rtcConnectionRef.current) {
        try {
          setCameraStatus('Incoming WebRTC stream request...');
          const peerConnection = new RTCPeerConnection(RTC_CONFIG);
          rtcConnectionRef.current = peerConnection;

          // Listen for incoming track from admin (two-way audio support)
          const remoteStream = new MediaStream();
          peerConnection.ontrack = (event) => {
            console.log('[student] WebRTC track received from admin:', event.track.kind);
            if (event.track.kind === 'audio') {
              remoteStream.addTrack(event.track);
              const audio = new Audio();
              audio.srcObject = remoteStream;
              audio.play().catch(e => console.warn('[student] Error playing remote admin audio:', e));
            }
          };

          // Add tracks
          stream.getTracks().forEach(track => peerConnection.addTrack(track, stream));

          // Candidates logic
          peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
              updateDoc(fsSigRef, {
                studentCode,
                calleeCandidates: arrayUnion(event.candidate.toJSON())
              }).catch(() => {});
            }
          };

          // Set remote description
          await peerConnection.setRemoteDescription(new RTCSessionDescription(data.offer));
          const answer = await peerConnection.createAnswer();
          await peerConnection.setLocalDescription(answer);

          await updateDoc(fsSigRef, {
            studentCode,
            answer: {
              type: answer.type,
              sdp: answer.sdp
            }
          });

          // Apply any callerCandidates already present in the offer doc
          const initialCaller = Array.isArray(data.callerCandidates) ? data.callerCandidates : [];
          for (let i = appliedCallerCount; i < initialCaller.length; i++) {
            peerConnection.addIceCandidate(new RTCIceCandidate(initialCaller[i])).catch(() => {});
          }
          appliedCallerCount = initialCaller.length;

          setCameraStatus('WebRTC Live Stream Connected');
        } catch (err) {
          console.warn('[student] WebRTC signaling error:', err);
          cleanupWebRTC();
        }
      } else if (rtcConnectionRef.current && Array.isArray(data.callerCandidates)) {
        const caller = data.callerCandidates;
        for (let i = appliedCallerCount; i < caller.length; i++) {
          rtcConnectionRef.current.addIceCandidate(new RTCIceCandidate(caller[i])).catch(() => {});
        }
        appliedCallerCount = caller.length;
      }

      // Handle call termination
      if (data.terminate) {
        cleanupWebRTC();
      }
    }, (err) => {
      console.warn('[student] WebRTC Firestore listener error:', err);
    });

    webrtcUnsubscribeRef.current = unsubSig;
  };

  const cleanupWebRTC = () => {
    if (candidatesUnsubscribeRef.current) {
      try {
        candidatesUnsubscribeRef.current();
      } catch (e) {}
      candidatesUnsubscribeRef.current = null;
    }
    if (rtcConnectionRef.current) {
      rtcConnectionRef.current.close();
      rtcConnectionRef.current = null;
    }
    
    // Restore local hardware status instead of hardcoding 'WebRTC disconnected'
    if (activeStreamRef.current) {
      const hasAudio = activeStreamRef.current.getAudioTracks().some(t => t.enabled);
      if (hasAudio) {
        setCameraStatus('Webcam and Microphone active.');
      } else {
        setCameraStatus('⚠️ Camera active. Microphone bypassed.');
      }
    } else {
      setCameraStatus('Webcam Offline');
    }
  };

  const cleanupProctoring = () => {
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
      syncTimeoutRef.current = null;
    }
    liveSessionActiveRef.current = false;
    if (webrtcUnsubscribeRef.current) {
      try {
        webrtcUnsubscribeRef.current();
      } catch {}
      webrtcUnsubscribeRef.current = null;
    }
    cleanupWebRTC();
    if (mock) return;

    if (liveSessionDocRef.current) {
      const finalUpdates = {
        status: 'completed',
        ...(pendingUpdatesRef.current || {})
      };
      pendingUpdatesRef.current = null;
      updateLiveSession(liveSessionDocRef.current, finalUpdates).catch(err => {
        console.warn('Could not update live proctoring status:', err.message);
        notifySessionSyncFailure(err);
      });
    }

    const sId = liveSessionIdRef.current || getSessionDocId(examId, studentCode);
    if (sId) {
      deleteDoc(doc(db, 'webrtcSignaling', sId)).catch(() => {});
      if (rtdb) {
        off(ref(rtdb, `webrtcSignaling/${sId}`));
        off(ref(rtdb, `webrtcSignaling/${sId}/callerCandidates`));
        remove(ref(rtdb, `webrtcSignaling/${sId}`)).catch(() => {});
      }
    }
  };

  const startCameraStream = async () => {
    setCameraStatus('Accessing webcam and microphone...');
    
    // Stop any existing tracks first to ensure camera is released
    if (cameraStream) {
      try {
        cameraStream.getTracks().forEach(track => track.stop());
      } catch (e) {
        console.warn('Error stopping previous tracks:', e);
      }
    }

    let stream: MediaStream | null = null;
    let cameraWorks = false;
    let micWorks = false;
    let cameraErrorName = '';
    let micErrorName = '';

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCameraStatus('❌ Media devices not supported or not accessible on this device.');
      return { success: false, cameraDenied: false, micDenied: false };
    }

    // Test Video
    try {
      const vStream = await navigator.mediaDevices.getUserMedia({ video: true });
      cameraWorks = true;
      vStream.getTracks().forEach(t => t.stop());
    } catch (err: any) {
      cameraErrorName = err.name;
    }

    // Test Audio
    try {
      const aStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micWorks = true;
      aStream.getTracks().forEach(t => t.stop());
    } catch (err: any) {
      micErrorName = err.name;
    }

    if (!cameraWorks) {
      const isDenied = cameraErrorName === 'NotAllowedError' || cameraErrorName === 'PermissionDeniedError';
      setCameraStatus(isDenied ? '❌ Camera access was denied. You must allow camera access in browser settings to take the exam.' : `❌ Camera error: ${cameraErrorName}`);
      return { success: false, cameraDenied: true, micDenied: false };
    }

    if (!micWorks) {
      console.warn("Microphone access failed/denied, bypassing. Error:", micErrorName);
    }

    // Request optimal combined stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 10, max: 15 }
        },
        audio: micWorks
      });
    } catch (err: any) {
      // Fallback combined minimal stream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: micWorks
        });
      } catch (err2: any) {
        // Fallback video only if audio still fails combined call
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });
        } catch (err3: any) {}
      }
    }

    if (stream) {
      activeStreamRef.current = stream;
      setCameraStream(stream);
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
      }
      if (!micWorks) {
        setCameraStatus('⚠️ Camera active. Microphone bypassed.');
        setMicBypassed(true);
      } else {
        setCameraStatus('Webcam and Microphone active.');
        setMicBypassed(false);
      }
      
      // Initialize/update proctoring session with active stream
      await initLiveProctoringSession(stream);
      return { success: true, cameraDenied: false, micDenied: false, stream, micBypassed: !micWorks };
    }

    // Ensure session is registered even if video failed
    await initLiveProctoringSession(null);
    return { success: false, cameraDenied: true, micDenied: true };
  };

  const stopCameraStream = () => {
    const streamToStop = activeStreamRef.current || cameraStream;
    cleanupProctoring();
    activeStreamRef.current = null;
    if (streamToStop) {
      streamToStop.getTracks().forEach(track => track.stop());
    }
    setCameraStream(null);
  };

  return {
    tabViolations,
    setTabViolations,
    awayTimeTotal,
    setAwayTimeTotal,
    proctoringViolations,
    setProctoringViolations,
    isInterrupted,
    resumeExam,
    cameraStatus,
    cameraStream,
    micBypassed,
    proctoringSnapshots,
    addProctoringSnapshot,
    violationLogs,
    logProctoringViolation,
    startCameraStream,
    stopCameraStream,
    cleanupProctoring
  };
}
