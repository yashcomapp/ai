import { useEffect, useRef, useState, useCallback } from 'react';
import { calculateHeadPose, checkLookingAway, checkExcessiveMovement, HeadPose, PROCTOR_THRESHOLDS } from '@/utils/headPose';

export interface ProctoringSnapshot {
  id: string;
  timestamp: string; // ISO string
  type: 'random_check' | 'movement' | 'gaze' | 'multiple_faces' | 'no_face' | 'initial_check' | 'cell_phone' | 'reading_aloud';
  reason: string;
  imageBase64: string; // JPEG data URL
  imageData?: string; // Compatibility alias for UI consumers
}

function captureCameraSnapshot(videoEl: HTMLVideoElement | null, maxDim: number = 160, quality: number = 0.22): string | null {
  if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) return null;
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, maxDim / Math.max(videoEl.videoWidth, videoEl.videoHeight));
    canvas.width = Math.round(videoEl.videoWidth * scale);
    canvas.height = Math.round(videoEl.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', quality);
  } catch (err) {
    console.warn('[proctoring] Failed to capture snapshot:', err);
    return null;
  }
}

interface ProctoringConfig {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  audioStream?: MediaStream | null;
  enabled?: boolean;
  
  // Lockdown behaviors
  lockdownShortcuts?: boolean;
  lockdownContextMenu?: boolean;
  lockdownWindowFocus?: boolean;
  lockdownFullscreen?: boolean;

  // Live Exam Actions
  startCameraStream: () => Promise<any>;
  stopCameraStream: () => void;
  cleanupLiveExam: () => void;

  // Custom Callbacks
  onViolation?: (type: 'gaze' | 'no_face' | 'movement' | 'multiple_faces' | 'tab_switch' | 'cell_phone' | 'reading_aloud', details: string, screenshotDataUrl?: string | null) => void;
  onSnapshotCaptured?: (snapshot: ProctoringSnapshot) => void;
  onStatusChange?: (status: string, statusClass: 'success' | 'warning' | 'error') => void;
  isNumerical?: boolean;
  disableSnapshots?: boolean;
}

export function useProctoring({
  videoRef,
  audioStream = null,
  enabled = true,
  lockdownShortcuts = true,
  lockdownContextMenu = true,
  lockdownWindowFocus = true,
  lockdownFullscreen = true,
  startCameraStream,
  stopCameraStream,
  cleanupLiveExam,
  onViolation,
  onSnapshotCaptured,
  onStatusChange,
  isNumerical = false,
  disableSnapshots = false
}: ProctoringConfig) {
  const [faceStatus, setFaceStatus] = useState('📷 Waiting for camera...');
  const [faceStatusClass, setFaceStatusClass] = useState<'success' | 'warning' | 'error'>('warning');
  const [noFaceDetected, setNoFaceDetected] = useState(false);
  const [isLookingAway, setIsLookingAway] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isWindowFocused, setIsWindowFocused] = useState(true);
  const [permissionBlocked, setPermissionBlocked] = useState(false);
  const [micAttemptsRemaining, setMicAttemptsRemaining] = useState(1);

  const faceMeshRef = useRef<any>(null);
  const activeLoopRef = useRef(false);
  const baselinePoseRef = useRef<HeadPose | null>(null);
  const baselineFramesRef = useRef<any[]>([]);
  const lastSampledPoseRef = useRef<any>(null);
  const lastHeadPoseRef = useRef<HeadPose | null>(null);
  const isUnloadingRef = useRef(false);

  useEffect(() => {
    const handleBeforeUnload = () => {
      isUnloadingRef.current = true;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);
  
  const lookingAwayStartRef = useRef<number | null>(null);
  const headMovementStartRef = useRef<number | null>(null);
  const multipleFacesStartRef = useRef<number | null>(null);
  const noFaceStartRef = useRef<number | null>(null);
  
  const lastNoFaceLogRef = useRef<number>(0);
  const lastMultipleLogRef = useRef<number>(0);
  const lastReadingAloudLogRef = useRef<number>(0);
  const readingAloudStartRef = useRef<number | null>(null);
  const marHistoryRef = useRef<number[]>([]);
  const speechBandEnergyRef = useRef<number>(0);
  const lastSpeechActiveTimeRef = useRef<number>(0);
  const [isReadingAloud, setIsReadingAloud] = useState(false);

  // Client-side speech-band (300–3400 Hz) audio energy monitor (₹0 cloud cost, no recording/upload)
  useEffect(() => {
    if (!enabled || !audioStream) {
      speechBandEnergyRef.current = 0;
      setIsReadingAloud(false);
      return;
    }
    const audioTracks = audioStream.getAudioTracks();
    if (!audioTracks.length) {
      speechBandEnergyRef.current = 0;
      return;
    }

    let audioContext: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let sampleTimer: ReturnType<typeof setInterval> | null = null;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      audioContext = new AudioCtx();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.6;
      source = audioContext.createMediaStreamSource(audioStream);
      source.connect(analyser);

      const sampleRate = audioContext.sampleRate || 48000;
      const binCount = analyser.frequencyBinCount;
      const hzPerBin = (sampleRate / 2) / binCount;
      const startBin = Math.max(0, Math.floor(300 / hzPerBin));
      const endBin = Math.min(binCount - 1, Math.ceil(3400 / hzPerBin));
      const freqData = new Uint8Array(binCount);

      sampleTimer = setInterval(() => {
        if (!analyser || document.hidden) return;
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        let count = 0;
        for (let i = startBin; i <= endBin; i++) {
          sum += freqData[i];
          count += 1;
        }
        const avg = count > 0 ? sum / count : 0;
        const level = Math.min(100, Math.round((avg / 75) * 100));
        speechBandEnergyRef.current = level;
        if (level >= 22) {
          lastSpeechActiveTimeRef.current = Date.now();
        }
      }, 250);
    } catch (err) {
      console.warn('[proctoring] Speech-band audio monitor unavailable:', err);
    }

    return () => {
      if (sampleTimer) clearInterval(sampleTimer);
      if (source) {
        try { source.disconnect(); } catch {}
      }
      if (audioContext && audioContext.state !== 'closed') {
        audioContext.close().catch(() => {});
      }
    };
  }, [enabled, audioStream]);

  const isNumericalRef = useRef(isNumerical);
  useEffect(() => {
    isNumericalRef.current = isNumerical;
  }, [isNumerical]);

  const snapshotsCountRef = useRef<number>(0);
  const lastSnapshotTimeRef = useRef<number>(0);

  const takeSnapshot = useCallback((type: ProctoringSnapshot['type'], reason: string) => {
    if (disableSnapshots || !onSnapshotCaptured) return;
    if (snapshotsCountRef.current >= 8) return;
    const now = Date.now();
    if (snapshotsCountRef.current > 0 && now - lastSnapshotTimeRef.current < 10000) return;

    const base64 = captureCameraSnapshot(videoRef.current);
    if (!base64) return;

    snapshotsCountRef.current += 1;
    lastSnapshotTimeRef.current = now;

    const snapshot: ProctoringSnapshot = {
      id: `snap_${now}_${snapshotsCountRef.current}`,
      timestamp: new Date(now).toISOString(),
      type,
      reason,
      imageBase64: base64,
      imageData: base64
    };

    onSnapshotCaptured?.(snapshot);
  }, [videoRef, onSnapshotCaptured, disableSnapshots]);

  // Periodic automated snapshots (initial check + random intervals)
  useEffect(() => {
    if (!enabled || disableSnapshots || !onSnapshotCaptured) return;
    const initialTimer = setTimeout(() => {
      takeSnapshot('initial_check', 'Initial proctoring identity check');
    }, 2000);

    const intervalTimer = setInterval(() => {
      if (snapshotsCountRef.current < 5) {
        takeSnapshot('random_check', `Periodic random audit #${snapshotsCountRef.current + 1}`);
      }
    }, 2.5 * 60 * 1000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
    };
  }, [enabled, takeSnapshot]);

  const updateStatus = useCallback((status: string, statusClass: 'success' | 'warning' | 'error') => {
    setFaceStatus(status);
    setFaceStatusClass(statusClass);
    onStatusChange?.(status, statusClass);
  }, [onStatusChange]);

  const processGazeAndPose = useCallback((landmarks: any) => {
    const rawPose = calculateHeadPose(landmarks);
    if (!rawPose) return;

    if (!baselinePoseRef.current) {
      if (baselineFramesRef.current.length < 10) {
        baselineFramesRef.current.push(rawPose);
        return;
      }
      const avgYaw = baselineFramesRef.current.reduce((acc, p) => acc + p.yaw, 0) / 10;
      const avgPitch = baselineFramesRef.current.reduce((acc, p) => acc + p.pitch, 0) / 10;
      const avgRoll = baselineFramesRef.current.reduce((acc, p) => acc + p.roll, 0) / 10;
      baselinePoseRef.current = { yaw: avgYaw, pitch: avgPitch, roll: avgRoll };
    }

    const currentPose = calculateHeadPose(landmarks, baselinePoseRef.current);
    if (!currentPose) return;

    const { yaw, pitch, roll } = currentPose;
    const lastSampled = lastSampledPoseRef.current;
    const now = Date.now();

    let excessiveMovement = false;
    if (lastSampled) {
      if (now - lastSampled.timestamp > 1000) {
        excessiveMovement = checkExcessiveMovement(currentPose, lastSampled);
        lastSampledPoseRef.current = { yaw, pitch, roll, timestamp: now };
      }
    } else {
      lastSampledPoseRef.current = { yaw, pitch, roll, timestamp: now };
    }

    lastHeadPoseRef.current = currentPose;

    const lookingAway = checkLookingAway(currentPose);
    setIsLookingAway(lookingAway);

    if (lookingAway) {
      if (!lookingAwayStartRef.current) {
        lookingAwayStartRef.current = now;
      }
      const isLookingDown = currentPose.pitch > 10;
      const effectiveDebounce = (isLookingDown && isNumericalRef.current) ? 4500 : PROCTOR_THRESHOLDS.LOOKING_AWAY.DEBOUNCE_MS;
      if (now - lookingAwayStartRef.current > effectiveDebounce) {
        onViolation?.('gaze', 'Looking away from screen for too long', null);
        takeSnapshot('gaze', 'Looking away from screen');
        lookingAwayStartRef.current = now; // reset to throttle
      }
    } else {
      lookingAwayStartRef.current = null;
    }

    if (excessiveMovement && !lookingAway) {
      if (!headMovementStartRef.current) {
        headMovementStartRef.current = now;
      }
      if (now - headMovementStartRef.current > PROCTOR_THRESHOLDS.EXCESSIVE_MOVEMENT.DEBOUNCE_MS) {
        onViolation?.('movement', 'Too much head movement detected', null);
        takeSnapshot('movement', 'Excessive head movement');
        headMovementStartRef.current = null;
      }
    } else {
      headMovementStartRef.current = null;
    }

    // Dual-signal Reading-Aloud detection: active lip movement (FaceMesh) + speech-band audio (300–3400 Hz)
    const upperLip = landmarks[13];
    const lowerLip = landmarks[14];
    const leftCorner = landmarks[61];
    const rightCorner = landmarks[291];
    if (upperLip && lowerLip && leftCorner && rightCorner) {
      const mouthOpen = Math.hypot(upperLip.x - lowerLip.x, upperLip.y - lowerLip.y);
      const mouthWidth = Math.max(0.01, Math.hypot(leftCorner.x - rightCorner.x, leftCorner.y - rightCorner.y));
      const mar = mouthOpen / mouthWidth;

      const hist = marHistoryRef.current;
      hist.push(mar);
      if (hist.length > 6) hist.shift();

      const minMar = Math.min(...hist);
      const maxMar = Math.max(...hist);
      const marRange = maxMar - minMar;
      const isLipMoving = hist.length >= 3 && marRange >= 0.06 && maxMar >= 0.08;
      const hasRecentSpeech = lastSpeechActiveTimeRef.current > 0 && (now - lastSpeechActiveTimeRef.current) < 2000;

      if (isLipMoving && hasRecentSpeech) {
        if (!readingAloudStartRef.current) {
          readingAloudStartRef.current = now;
        }
        const sustainedMs = now - readingAloudStartRef.current;
        if (sustainedMs >= 2000) {
          setIsReadingAloud(true);
          if (now - lastReadingAloudLogRef.current > 25000) {
            lastReadingAloudLogRef.current = now;
            onViolation?.('reading_aloud', 'Reading question aloud detected (voice + lip movement)', null);
            takeSnapshot('reading_aloud', 'Reading aloud / voice activity detected');
          }
        }
      } else {
        readingAloudStartRef.current = null;
        if (isReadingAloud && !hasRecentSpeech) {
          setIsReadingAloud(false);
        }
      }
    }
  }, [onViolation, takeSnapshot, isReadingAloud]);

  const onFaceMeshResults = useCallback((results: any) => {
    let faceCount = results.multiFaceLandmarks ? results.multiFaceLandmarks.length : 0;
    const now = Date.now();

    // Size-based and overlap-based filtering to ignore ghost overlays and background elements
    if (faceCount > 1 && results.multiFaceLandmarks) {
      const facesWithWidths = results.multiFaceLandmarks.map((landmarks: any) => {
        const p1 = landmarks[33]; // outer left eye corner
        const p2 = landmarks[263]; // outer right eye corner
        const width = (p1 && p2) ? Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2)) : 0;
        return { landmarks, width };
      });

      facesWithWidths.sort((a: any, b: any) => b.width - a.width);
      const largestWidth = facesWithWidths[0]?.width || 0;

      const validFaces = facesWithWidths.filter((face: any, index: number) => {
        if (index === 0) return true; // Keep foreground student
        if (face.width < largestWidth * 0.45) return false;
        const nose0 = facesWithWidths[0].landmarks[1];
        const noseThis = face.landmarks[1];
        if (nose0 && noseThis) {
          const dist = Math.sqrt(Math.pow(nose0.x - noseThis.x, 2) + Math.pow(nose0.y - noseThis.y, 2));
          if (dist < 0.12) return false;
        }
        return true;
      });

      faceCount = validFaces.length;
    }

    if (faceCount === 0) {
      multipleFacesStartRef.current = null;
      updateStatus('⚠️ No Face Detected', 'warning');
      setNoFaceDetected(true);
      if (!noFaceStartRef.current) {
        noFaceStartRef.current = now;
      }
      const durationNoFace = now - noFaceStartRef.current;
      const wasLookingDown = lastHeadPoseRef.current && lastHeadPoseRef.current.pitch > 10;
      const allowedBuffer = (wasLookingDown && isNumericalRef.current) ? 12000 : 4500;
      
      if (durationNoFace >= allowedBuffer) {
        if (now - lastNoFaceLogRef.current > 15000) {
          lastNoFaceLogRef.current = now;
          onViolation?.('no_face', wasLookingDown ? 'No face detected (likely looking down calculating)' : 'No face detected in camera stream', null);
          takeSnapshot('no_face', 'No face visible in camera');
        }
      }
    } else if (faceCount === 1) {
      noFaceStartRef.current = null;
      multipleFacesStartRef.current = null;
      updateStatus('👤 Face Verified', 'success');
      setNoFaceDetected(false);
      const landmarks = results.multiFaceLandmarks[0];
      processGazeAndPose(landmarks);
    } else {
      noFaceStartRef.current = null;
      if (!multipleFacesStartRef.current) {
        multipleFacesStartRef.current = now;
      }
      const durationMultiple = now - multipleFacesStartRef.current;
      if (durationMultiple > 3000) {
        updateStatus(`⚠️ Multiple Faces Detected (${faceCount})`, 'warning');
        setNoFaceDetected(false);
        if (now - lastMultipleLogRef.current > 3000) {
          lastMultipleLogRef.current = now;
          onViolation?.('multiple_faces', `Multiple faces detected: ${faceCount}`, null);
          takeSnapshot('multiple_faces', `Multiple faces detected (${faceCount})`);
        }
      } else {
        updateStatus('👤 Face Verified', 'success');
        setNoFaceDetected(false);
        const landmarks = results.multiFaceLandmarks[0];
        processGazeAndPose(landmarks);
      }
    }
  }, [onViolation, processGazeAndPose, updateStatus, takeSnapshot]);

  const onFaceMeshResultsRef = useRef(onFaceMeshResults);
  const onViolationRef = useRef(onViolation);
  const takeSnapshotRef = useRef(takeSnapshot);
  useEffect(() => {
    onFaceMeshResultsRef.current = onFaceMeshResults;
  }, [onFaceMeshResults]);
  useEffect(() => {
    onViolationRef.current = onViolation;
  }, [onViolation]);
  useEffect(() => {
    takeSnapshotRef.current = takeSnapshot;
  }, [takeSnapshot]);

  const startProctoring = useCallback(() => {
    const w = window as any;
    if (!w.FaceMesh || !videoRef.current) {
      updateStatus('📷 Waiting for FaceMesh library...', 'warning');
      return;
    }

    if (faceMeshRef.current) {
      // Already running, do not re-create
      return;
    }

    try {
      const faceMesh = new w.FaceMesh({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
      });

      const isMobileDevice = typeof navigator !== 'undefined' && /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
      faceMesh.setOptions({
        maxNumFaces: isMobileDevice ? 1 : 2,
        refineLandmarks: !isMobileDevice,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
      });

      faceMesh.onResults((results: any) => {
        if (onFaceMeshResultsRef.current) {
          onFaceMeshResultsRef.current(results);
        }
      });

      activeLoopRef.current = true;
      let isProcessing = false;
      let consecutiveErrors = 0;
      let loopTimer: ReturnType<typeof setTimeout> | null = null;
      const analysisIntervalMs = isMobileDevice ? 1500 : 800;

      const scheduleNext = (delayMs: number) => {
        if (!activeLoopRef.current) return;
        loopTimer = setTimeout(tick, delayMs);
      };

      const tick = async () => {
        if (!activeLoopRef.current) return;
        if (document.hidden) {
          scheduleNext(1000);
          return;
        }
        if (!isProcessing && faceMesh && videoRef.current && videoRef.current.readyState >= 2 && videoRef.current.videoWidth > 0) {
          const frameStart = Date.now();
          try {
            isProcessing = true;
            await faceMesh.send({ image: videoRef.current });
            consecutiveErrors = 0;
          } catch (e) {
            consecutiveErrors += 1;
            console.warn('FaceMesh frame processing error:', e);
            if (consecutiveErrors >= 3) {
              console.warn('[useProctoring] Disabling FaceMesh loop after repeated errors to prevent UI freeze.');
              activeLoopRef.current = false;
              updateStatus('⚠️ Face proctoring paused (device load)', 'warning');
              return;
            }
          } finally {
            isProcessing = false;
          }
          const elapsed = Date.now() - frameStart;
          // Adaptive backoff: if a single frame takes >400ms on a low-end device, slow down aggressively to keep UI responsive
          const nextDelay = elapsed > 400 ? Math.max(analysisIntervalMs, elapsed * 3) : analysisIntervalMs;
          scheduleNext(nextDelay);
          return;
        }

        scheduleNext(analysisIntervalMs);
      };

      (faceMesh as any).__losClearLoop = () => {
        if (loopTimer) {
          clearTimeout(loopTimer);
          loopTimer = null;
        }
      };

      scheduleNext(500);

      faceMeshRef.current = faceMesh;
      updateStatus('👤 Face Detection Ready', 'success');
    } catch (err) {
      console.error(err);
      updateStatus('⚠️ Face proctoring unavailable', 'error');
    }
  }, [videoRef, updateStatus]);

  const stopProctoring = useCallback(() => {
    activeLoopRef.current = false;
    if (faceMeshRef.current) {
      try {
        if (typeof (faceMeshRef.current as any).__losClearLoop === 'function') {
          (faceMeshRef.current as any).__losClearLoop();
        }
        faceMeshRef.current.close();
      } catch (e) {
        console.warn('Error closing FaceMesh:', e);
      }
      faceMeshRef.current = null;
    }
  }, []);

  const handleRunCheck = useCallback(async () => {
    const result = await startCameraStream();
    if (result && !result.success) {
      if (result.cameraDenied) {
        setPermissionBlocked(true);
        alert("❌ Camera permission is mandatory. You cannot take the exam without allowing camera access.");
      } else if (result.micDenied) {
        if (micAttemptsRemaining > 0) {
          setMicAttemptsRemaining(0);
          alert("⚠️ Microphone access is required. Please click the site settings lock icon in your browser URL bar, allow Microphone access, and click 'Test Camera & Microphone' again to retry.");
        } else {
          setPermissionBlocked(true);
          alert("❌ Microphone permission is mandatory. Since you denied microphone access twice, you are blocked from taking the exam.");
        }
      }
    } else if (result && result.success) {
      return true;
    }
    return false;
  }, [startCameraStream, micAttemptsRemaining]);

  const stopAllProctoring = useCallback(() => {
    cleanupLiveExam();
    stopCameraStream();
    stopProctoring();
  }, [cleanupLiveExam, stopCameraStream, stopProctoring]);

  useEffect(() => {
    if (enabled) {
      const timer = setTimeout(startProctoring, 1000);
      return () => clearTimeout(timer);
    } else {
      stopProctoring();
    }
  }, [enabled, startProctoring, stopProctoring]);

  const lastTabSwitchLogRef = useRef<number>(0);

  const triggerTabSwitchViolation = useCallback((reason: string) => {
    const now = Date.now();
    // 4.5-second cooldown throttle on tab switch events to prevent single switch/alert blur cascades
    if (now - lastTabSwitchLogRef.current < 4500) {
      return;
    }
    lastTabSwitchLogRef.current = now;
    onViolation?.('tab_switch', reason, null);
  }, [onViolation]);

  useEffect(() => {
    if (!enabled) return;

    const checkFullscreen = () => {
      const isFull = !!document.fullscreenElement;
      setIsFullscreen(isFull);
      if (lockdownFullscreen && !isFull) {
        triggerTabSwitchViolation('Exited fullscreen mode');
      }
    };

    const handleBlur = () => {
      setIsWindowFocused(false);
      if (lockdownWindowFocus && !isUnloadingRef.current) {
        triggerTabSwitchViolation('Focus lost/tab switch detected');
      }
    };

    const handleFocus = () => {
      setIsWindowFocused(true);
    };

    const isEditableTarget = (target: EventTarget | null): boolean => {
      if (!target || !(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };

    const clearAccidentalSelection = () => {
      try {
        const active = document.activeElement;
        if (active && isEditableTarget(active)) return;
        const sel = window.getSelection?.();
        if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
          sel.removeAllRanges();
        }
      } catch {}
    };

    const preventContextMenu = (e: MouseEvent) => {
      if (lockdownContextMenu) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const preventShortcuts = (e: KeyboardEvent) => {
      if (!lockdownShortcuts) return;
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
        triggerTabSwitchViolation('DevTools or inspection shortcut attempted');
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
      if (lockdownShortcuts) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    // Blocks double-tap/long-press selection & drag-to-search popups (Chrome Touch to Search, iOS Look Up, AI side sheets)
    const preventSelectionOrDrag = (e: Event) => {
      if (!lockdownShortcuts && !lockdownContextMenu) return;
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      clearAccidentalSelection();
    };

    const handleSelectionChange = () => {
      if (!lockdownShortcuts && !lockdownContextMenu) return;
      clearAccidentalSelection();
    };

    if (lockdownFullscreen) {
      document.addEventListener('fullscreenchange', checkFullscreen);
      document.addEventListener('webkitfullscreenchange', checkFullscreen);
    }
    if (lockdownWindowFocus) {
      window.addEventListener('blur', handleBlur);
      window.addEventListener('focus', handleFocus);
    }
    if (lockdownContextMenu) {
      document.addEventListener('contextmenu', preventContextMenu, true);
    }
    if (lockdownShortcuts) {
      document.addEventListener('keydown', preventShortcuts, true);
      document.addEventListener('copy', preventClipboard, true);
      document.addEventListener('cut', preventClipboard, true);
      document.addEventListener('paste', preventClipboard, true);
    }
    if (lockdownShortcuts || lockdownContextMenu) {
      document.addEventListener('selectstart', preventSelectionOrDrag, true);
      document.addEventListener('dragstart', preventSelectionOrDrag, true);
      document.addEventListener('dblclick', preventSelectionOrDrag, true);
      document.addEventListener('selectionchange', handleSelectionChange, true);
    }

    return () => {
      document.removeEventListener('fullscreenchange', checkFullscreen);
      document.removeEventListener('webkitfullscreenchange', checkFullscreen);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('contextmenu', preventContextMenu, true);
      document.removeEventListener('keydown', preventShortcuts, true);
      document.removeEventListener('copy', preventClipboard, true);
      document.removeEventListener('cut', preventClipboard, true);
      document.removeEventListener('paste', preventClipboard, true);
      document.removeEventListener('selectstart', preventSelectionOrDrag, true);
      document.removeEventListener('dragstart', preventSelectionOrDrag, true);
      document.removeEventListener('dblclick', preventSelectionOrDrag, true);
      document.removeEventListener('selectionchange', handleSelectionChange, true);
    };
  }, [enabled, lockdownShortcuts, lockdownContextMenu, lockdownWindowFocus, lockdownFullscreen, triggerTabSwitchViolation]);

  useEffect(() => {
    return () => {
      stopProctoring();
    };
  }, [stopProctoring]);

  const recalibrateBaseline = useCallback(() => {
    baselinePoseRef.current = null;
    baselineFramesRef.current = [];
  }, []);

  return {
    faceStatus,
    faceStatusClass,
    noFaceDetected,
    isLookingAway,
    isReadingAloud,
    isFullscreen,
    isWindowFocused,
    permissionBlocked,
    micAttemptsRemaining,
    setMicAttemptsRemaining,
    setPermissionBlocked,
    startProctoring,
    stopProctoring,
    handleRunCheck,
    stopAllProctoring,
    recalibrateBaseline,
    setIsWindowFocused,
    setIsFullscreen
  };
}
