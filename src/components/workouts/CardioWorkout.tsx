'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Play, RotateCcw, Sparkles, Volume2, Zap } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { playGentleChime, playSoftTick } from '@/lib/audio';
import { clamp, degToPx, eccentricityDegToPx } from '@/lib/calibration';
import { interpretCardioResult, type CardioInterpretation } from '@/lib/interpretation';
import { formatDuration } from '@/lib/routine';
import type { SaccadeAxis, SaccadeMode } from '@/lib/types';

type Phase = 'setup' | 'running' | 'summary';
type TrialState = 'fixation' | 'target' | 'feedback';
type Dir = 'left' | 'right' | 'up' | 'down';

interface TrialResult {
  dir: Dir;
  expected: Dir;
  pressed: Dir;
  correct: boolean;
  rtMs: number;
  jumpSpeedDegPerSec: number;
}

export interface CardioWorkoutProps {
  circuitBanner?: React.ReactNode;
  defaultReps?: number;
  onCircuitNext?: () => void;
}

const AXIS_HINTS: { id: SaccadeAxis; hint: string }[] = [
  { id: 'horizontal', hint: '← / →' },
  { id: 'vertical', hint: '↑ / ↓' },
  { id: 'diag-ne', hint: '← / →' },
  { id: 'diag-nw', hint: '← / →' },
  { id: 'multi', hint: '← → ↑ ↓' },
];

// 16-pointed star order: each step jumps +7 mod 16 across the full diameter
function getStarVertexAngle(stepIndex: number): number {
  const pos = (stepIndex * 7) % 16;
  return -Math.PI / 2 + (pos * Math.PI * 2) / 16;
}

function pickTargetDir(axis: SaccadeAxis): Dir {
  if (axis === 'vertical') return Math.random() < 0.5 ? 'up' : 'down';
  if (axis === 'multi') {
    const dirs: Dir[] = ['left', 'right', 'up', 'down'];
    return dirs[Math.floor(Math.random() * 4)];
  }
  return Math.random() < 0.5 ? 'left' : 'right';
}

function oppositeDir(dir: Dir): Dir {
  switch (dir) {
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    case 'up':
      return 'down';
    case 'down':
      return 'up';
  }
}

function getTargetVector(axis: SaccadeAxis, dir: Dir): [number, number] {
  if (axis === 'diag-ne') {
    return dir === 'left' ? [-0.88, 0.48] : [0.88, -0.48];
  }
  if (axis === 'diag-nw') {
    return dir === 'left' ? [-0.88, -0.48] : [0.88, 0.48];
  }
  switch (dir) {
    case 'left':
      return [-1, 0];
    case 'right':
      return [1, 0];
    case 'up':
      return [0, -1];
    case 'down':
      return [0, 1];
  }
}

export function CardioWorkout({
  circuitBanner,
  defaultReps = 20,
  onCircuitNext,
}: CardioWorkoutProps = {}) {
  const {
    t,
    calibration,
    ppd,
    maxSafeEccentricityDeg,
    ambientHex,
    ageGroup,
    setCalibrationOpen,
    sessions,
    logSession,
    setWorkoutActive,
    speak,
    stopSpeech,
  } = useVisionGym();

  const [mode, setMode] = useState<SaccadeMode>('pro');
  const [axis, setAxis] = useState<SaccadeAxis>('horizontal');
  const [eccentricityDeg, setEccentricityDeg] = useState<number>(30);
  const [totalReps, setTotalReps] = useState<number>(defaultReps);
  const [targetSizeDeg, setTargetSizeDeg] = useState<number>(1.8);
  // 16-pt Star specific controls
  const [starBpm, setStarBpm] = useState<number>(75);
  const [starDurationSec, setStarDurationSec] = useState<number>(60);
  const [starAudioTick, setStarAudioTick] = useState<boolean>(true);
  const [starStep, setStarStep] = useState<number>(0);
  const [starBeats, setStarBeats] = useState<number>(0);
  const [starElapsedSec, setStarElapsedSec] = useState<number>(0);

  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [configOpen, setConfigOpen] = useState(false);
  const [completedReps, setCompletedReps] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean; rtMs: number } | null>(null);
  const [results, setResults] = useState<TrialResult[]>([]);
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');
  const [cardioInsight, setCardioInsight] = useState<CardioInterpretation | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trialStateRef = useRef<TrialState>('fixation');
  const targetDirRef = useRef<Dir>('left');
  const targetOnsetRef = useRef<number>(0);
  const feedbackRef = useRef<{ correct: boolean; text: string; until: number } | null>(null);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultsRef = useRef<TrialResult[]>([]);
  const startedAtRef = useRef<number>(0);
  const effectiveEccRef = useRef<number>(eccentricityDeg);
  const starStepRef = useRef<number>(0);
  const starBeatsRef = useRef<number>(0);
  const starFinishedRef = useRef<boolean>(false);

  const clampedEccentricity = clamp(eccentricityDeg, 8, Math.max(10, maxSafeEccentricityDeg));
  useEffect(() => {
    effectiveEccRef.current = clampedEccentricity;
  }, [clampedEccentricity]);

  useEffect(() => {
    setWorkoutActive(phase === 'running');
    return () => setWorkoutActive(false);
  }, [phase, setWorkoutActive]);

  useEffect(() => {
    if (phase === 'summary') {
      speak('complete');
    }
  }, [phase, speak]);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const clearPendingTimer = useCallback(() => {
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  }, []);

  const scheduleNextTrial = useCallback(() => {
    clearPendingTimer();
    trialStateRef.current = 'fixation';
    const jitterMs = 650 + Math.random() * 650;
    pendingTimerRef.current = setTimeout(() => {
      targetDirRef.current = pickTargetDir(axis);
      trialStateRef.current = 'target';
      targetOnsetRef.current = performance.now();
    }, jitterMs);
  }, [axis, clearPendingTimer]);

  const persistSession = useCallback(
    async (allResults: TrialResult[], id: string, postScore?: number, beatsOverride?: number) => {
      if (mode === 'star') {
        const beats = beatsOverride ?? starBeatsRef.current;
        await logSession({
          id,
          module: 'cardio',
          startedAt: new Date(startedAtRef.current).toISOString(),
          durationSec: starDurationSec,
          reps: beats,
          sets: 1,
          summary: {
            mode: 'star',
            bpm: starBpm,
            eccentricityDeg: effectiveEccRef.current,
            preComfort,
            postComfort: postScore,
          },
        });
        setSavedFlag(true);
        return;
      }

      const correct = allResults.filter((r) => r.correct);
      const accuracyPct = allResults.length
        ? Math.round((correct.length / allResults.length) * 100)
        : 0;
      const avgRt = correct.length
        ? Math.round(correct.reduce((s, r) => s + r.rtMs, 0) / correct.length)
        : 0;
      const bestRt = correct.length ? Math.round(Math.min(...correct.map((r) => r.rtMs))) : 0;
      const avgSpeed = correct.length
        ? Math.round(correct.reduce((s, r) => s + r.jumpSpeedDegPerSec, 0) / correct.length)
        : 0;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

      await logSession({
        id,
        module: 'cardio',
        startedAt: new Date(startedAtRef.current).toISOString(),
        durationSec,
        reps: allResults.length,
        sets: 1,
        summary: {
          mode,
          axis,
          eccentricityDeg: effectiveEccRef.current,
          avgReactionTimeMs: avgRt,
          bestReactionTimeMs: bestRt,
          accuracyPct,
          avgJumpSpeedDegPerSec: avgSpeed,
          preComfort,
          postComfort: postScore,
        },
      });
      setSavedFlag(true);
    },
    [axis, logSession, mode, preComfort, starBpm, starDurationSec]
  );

  const finishSet = useCallback(
    async (allResults: TrialResult[]) => {
      clearPendingTimer();
      const correct = allResults.filter((r) => r.correct);
      const accuracyPctVal = allResults.length
        ? Math.round((correct.length / allResults.length) * 100)
        : 0;
      const avgRtVal = correct.length
        ? Math.round(correct.reduce((s, r) => s + r.rtMs, 0) / correct.length)
        : 0;
      setCardioInsight(
        interpretCardioResult({
          mode,
          avgRtMs: avgRtVal,
          accuracyPct: accuracyPctVal,
          starBpm,
          ageGroup,
          priorSessions: sessions,
        })
      );
      setPhase('summary');
      const id = `cardio-${Date.now()}`;
      setSessionId(id);
      await persistSession(allResults, id, postComfort);
    },
    [ageGroup, clearPendingTimer, mode, persistSession, postComfort, sessions, starBpm]
  );

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId) {
        void persistSession(resultsRef.current, sessionId, rating, starBeatsRef.current);
      }
    },
    [persistSession, sessionId]
  );

  const startSet = useCallback(() => {
    clearPendingTimer();
    resultsRef.current = [];
    starStepRef.current = 0;
    starBeatsRef.current = 0;
    starFinishedRef.current = false;
    setResults([]);
    setCompletedReps(0);
    setStarStep(0);
    setStarBeats(0);
    setStarElapsedSec(0);
    setLastFeedback(null);
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    setCardioInsight(null);
    setConfigOpen(false);
    startedAtRef.current = Date.now();
    setPhase('running');
    if (mode === 'star') {
      speak('cardio_star_intro');
      if (starAudioTick) playSoftTick(440);
    } else {
      speak(mode === 'anti' ? 'cardio_anti_intro' : 'cardio_pro_intro');
      scheduleNextTrial();
    }
  }, [clearPendingTimer, mode, scheduleNextTrial, speak, starAudioTick]);

  useEffect(() => {
    return () => clearPendingTimer();
  }, [clearPendingTimer]);

  // 16-pt Metronome Star beat loop
  useEffect(() => {
    if (phase !== 'running' || mode !== 'star' || configOpen) return;
    const beatMs = Math.max(200, Math.round(60000 / Math.max(30, starBpm)));

    const beatTimer = setInterval(() => {
      starStepRef.current = (starStepRef.current + 1) % 16;
      starBeatsRef.current += 1;
      setStarStep(starStepRef.current);
      setStarBeats(starBeatsRef.current);
      if (starAudioTick) {
        playSoftTick(starStepRef.current === 0 ? 520 : 380);
      }
    }, beatMs);

    const clockTimer = setInterval(() => {
      const eSec = (Date.now() - startedAtRef.current) / 1000;
      setStarElapsedSec(Math.min(starDurationSec, Math.floor(eSec)));
      if (eSec >= starDurationSec && !starFinishedRef.current) {
        starFinishedRef.current = true;
        clearInterval(beatTimer);
        clearInterval(clockTimer);
        playGentleChime(528, 0.85);
        const id = `cardio-${Date.now()}`;
        setSessionId(id);
        setCardioInsight(
          interpretCardioResult({
            mode: 'star',
            avgRtMs: 0,
            accuracyPct: 0,
            starBpm,
            priorSessions: sessions,
          })
        );
        setPhase('summary');
        void persistSession([], id, postComfort, starBeatsRef.current);
      }
    }, 200);

    return () => {
      clearInterval(beatTimer);
      clearInterval(clockTimer);
    };
  }, [configOpen, mode, persistSession, phase, postComfort, sessions, speak, starAudioTick, starBpm, starDurationSec]);

  // Keyboard response handler (Pro/Anti saccades only)
  useEffect(() => {
    if (phase !== 'running' || mode === 'star') return;

    function handleKeyDown(e: KeyboardEvent) {
      let pressed: Dir | null = null;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') pressed = 'left';
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') pressed = 'right';
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') pressed = 'up';
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') pressed = 'down';
      if (!pressed) return;

      if (axis === 'vertical' && (pressed === 'left' || pressed === 'right')) return;
      if (
        (axis === 'horizontal' || axis === 'diag-ne' || axis === 'diag-nw') &&
        (pressed === 'up' || pressed === 'down')
      ) {
        return;
      }

      e.preventDefault();
      if (trialStateRef.current !== 'target') return;

      const rtMs = Math.max(1, Math.round(performance.now() - targetOnsetRef.current));
      const dir = targetDirRef.current;
      const expected: Dir = mode === 'pro' ? dir : oppositeDir(dir);
      const correct = pressed === expected;
      const jumpSpeedDegPerSec = effectiveEccRef.current / (rtMs / 1000);

      const entry: TrialResult = { dir, expected, pressed, correct, rtMs, jumpSpeedDegPerSec };
      const updated = [...resultsRef.current, entry];
      resultsRef.current = updated;
      setResults(updated);
      setCompletedReps(updated.length);
      setLastFeedback({ correct, rtMs });

      trialStateRef.current = 'feedback';
      feedbackRef.current = {
        correct,
        text: correct
          ? `${rtMs} ms`
          : mode === 'anti'
          ? t.cardio.oppositeFeedback
          : t.cardio.missFeedback,
        until: performance.now() + 360,
      };

      if (updated.length >= totalReps) {
        pendingTimerRef.current = setTimeout(() => {
          void finishSet(updated);
        }, 380);
      } else {
        pendingTimerRef.current = setTimeout(() => {
          scheduleNextTrial();
        }, 380);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, axis, mode, totalReps, finishSet, scheduleNextTrial, t.cardio.missFeedback, t.cardio.oppositeFeedback]);

  // Full-screen canvas rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    function resize() {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }

    resize();
    window.addEventListener('resize', resize);

    function draw() {
      if (!canvas || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = ambientHex;
      ctx.fillRect(0, 0, w, h);

      if (mode === 'star') {
        const rawOff = eccentricityDegToPx(effectiveEccRef.current, calibration);
        const rx = Math.min(Math.abs(rawOff), w * 0.43);
        const ry = Math.min(h * 0.36, rx * 0.68);
        const pts: [number, number][] = [];
        for (let i = 0; i < 16; i++) {
          const ang = getStarVertexAngle(i);
          pts.push([cx + rx * Math.cos(ang), cy + ry * Math.sin(ang)]);
        }

        // Star chords
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const next = (i + 1) % 16;
          ctx.moveTo(pts[i][0], pts[i][1]);
          ctx.lineTo(pts[next][0], pts[next][1]);
        }
        ctx.stroke();

        // Highlight incoming chord toward active vertex
        const activeIdx = starStepRef.current;
        const prevIdx = (activeIdx + 15) % 16;
        if (phase === 'running') {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
          ctx.lineWidth = Math.max(2, 2.2 * dpr);
          ctx.beginPath();
          ctx.moveTo(pts[prevIdx][0], pts[prevIdx][1]);
          ctx.lineTo(pts[activeIdx][0], pts[activeIdx][1]);
          ctx.stroke();
        }

        // Vertices 1..16
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < 16; i++) {
          const [px, py] = pts[i];
          const isActive = phase === 'running' && i === activeIdx;
          const isNext = phase === 'running' && i === (activeIdx + 1) % 16;

          if (isActive) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.beginPath();
            ctx.arc(px, py, 26 * dpr, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(px, py, 16 * dpr, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = isNext ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255,255,255,0.06)';
            ctx.beginPath();
            ctx.arc(px, py, 14 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.font = `700 ${Math.round(13 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
          ctx.fillStyle = isActive ? '#07111a' : isNext ? '#7dd3fc' : 'rgba(229,231,235,0.65)';
          ctx.fillText(String(i + 1), px, py + 0.5 * dpr);
        }

        rafId = requestAnimationFrame(draw);
        return;
      }

      // Standard Pro/Anti multi-axis rendering
      const radiusPx = clamp(degToPx(targetSizeDeg / 2, ppd), 10 * dpr, 90 * dpr);
      const rawOffsetPx = eccentricityDegToPx(effectiveEccRef.current, calibration);
      const maxX = Math.max(radiusPx * 2, w / 2 - radiusPx - 28 * dpr);
      const maxY = Math.max(radiusPx * 2, h / 2 - radiusPx - 76 * dpr);

      const getPos = (d: Dir): [number, number] => {
        const [vx, vy] = getTargetVector(axis, d);
        const magX = Math.min(Math.abs(rawOffsetPx), maxX);
        const magY = Math.min(Math.abs(rawOffsetPx) * 0.65, maxY);
        return [cx + vx * magX, cy + vy * magY];
      };

      const guideDirs: Dir[] =
        axis === 'vertical'
          ? ['up', 'down']
          : axis === 'multi'
          ? ['left', 'right', 'up', 'down']
          : ['left', 'right'];

      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = Math.max(1, dpr);
      for (const d of guideDirs) {
        const [gx, gy] = getPos(d);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(gx, gy);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(251, 113, 133, 0.22)';
      ctx.lineWidth = Math.max(1.5, 1.5 * dpr);
      for (const d of guideDirs) {
        const [gx, gy] = getPos(d);
        ctx.beginPath();
        ctx.arc(gx, gy, radiusPx + 10 * dpr, 0, Math.PI * 2);
        ctx.stroke();
      }

      const crossSize = 12 * dpr;
      ctx.strokeStyle =
        trialStateRef.current === 'target' ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(2, 2.2 * dpr);
      ctx.beginPath();
      ctx.moveTo(cx - crossSize, cy);
      ctx.lineTo(cx + crossSize, cy);
      ctx.moveTo(cx, cy - crossSize);
      ctx.lineTo(cx, cy + crossSize);
      ctx.stroke();

      if (phase === 'running' && trialStateRef.current === 'target') {
        const [tx, ty] = getPos(targetDirRef.current);

        ctx.fillStyle = mode === 'pro' ? 'rgba(251, 113, 133, 0.22)' : 'rgba(251, 191, 36, 0.22)';
        ctx.beginPath();
        ctx.arc(tx, ty, radiusPx * 1.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = mode === 'pro' ? '#fb7185' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(tx, ty, radiusPx, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0a0b0f';
        ctx.beginPath();
        ctx.arc(tx, ty, radiusPx * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }

      if (
        phase === 'running' &&
        trialStateRef.current === 'feedback' &&
        feedbackRef.current &&
        performance.now() < feedbackRef.current.until
      ) {
        const fb = feedbackRef.current;
        ctx.font = `600 ${Math.round(18 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fb.correct ? '#34d399' : '#fb7185';
        ctx.fillText(fb.text, cx, cy - 36 * dpr);
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [ambientHex, axis, calibration, mode, phase, ppd, targetSizeDeg]);

  const correctTrials = results.filter((r) => r.correct);
  const avgRt = correctTrials.length
    ? Math.round(correctTrials.reduce((s, r) => s + r.rtMs, 0) / correctTrials.length)
    : 0;
  const bestRt = correctTrials.length
    ? Math.round(Math.min(...correctTrials.map((r) => r.rtMs)))
    : 0;
  const accuracyPct = results.length
    ? Math.round((correctTrials.length / results.length) * 100)
    : 0;
  const avgSpeed = correctTrials.length
    ? Math.round(correctTrials.reduce((s, r) => s + r.jumpSpeedDegPerSec, 0) / correctTrials.length)
    : 0;

  const keyHint =
    axis === 'vertical'
      ? '↑ / ↓ (W/S)'
      : axis === 'multi'
      ? '← / → / ↑ / ↓ (WASD)'
      : '← / → (A/D)';

  const starTimeLeft = Math.max(0, starDurationSec - starElapsedSec);

  return (
    <WorkoutShell
      title={t.cardio.shellTitle}
      phaseLabel={t.cardio.phaseLabel}
      accentColor="#fb7185"
      isRunning={phase === 'running'}
      musicMood="crisp-pulse"
      configOpen={configOpen}
      onToggleConfig={phase === 'running' ? () => setConfigOpen((o) => !o) : undefined}
      enableWebcamMirror
      circuitBanner={circuitBanner}
      hudStats={
        mode === 'star' ? (
          <>
            <span>
              {t.cardio.hudMode} <strong className="text-sky-300">{t.cardio.starTitle}</strong>
            </span>
            <span>
              BPM <strong className="text-white">{starBpm}</strong>
            </span>
            <span>
              {t.cardio.beatsLabel} <strong className="text-white">{starBeats}</strong>
            </span>
            <span>
              {formatDuration(starTimeLeft)}
            </span>
          </>
        ) : (
          <>
            <span>
              {t.cardio.hudRep} <strong className="text-white">{completedReps}</strong>/{totalReps}
            </span>
            <span>
              {t.cardio.hudAxis} <strong className="text-rose-300">{t.cardio.axes[axis]}</strong>
            </span>
            <span>
              {t.cardio.hudMode}{' '}
              <strong className="text-amber-300">
                {mode === 'pro' ? t.cardio.proTitle : t.cardio.antiTitle}
              </strong>
            </span>
            <span>
              {t.cardio.hudEcc} <strong className="text-white">±{clampedEccentricity.toFixed(0)}°</strong>
            </span>
            {lastFeedback && (
              <span className={lastFeedback.correct ? 'text-emerald-300' : 'text-rose-300'}>
                {lastFeedback.rtMs} ms
              </span>
            )}
          </>
        )
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {(phase === 'setup' || configOpen) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                  {mode === 'star' ? <Sparkles className="h-5 w-5 text-sky-400" /> : <Zap className="h-5 w-5" />}
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.cardio.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">
                    {mode === 'star' ? t.cardio.starHint(starBpm) : t.cardio.setupDesc(keyHint)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  speak(
                    mode === 'star'
                      ? 'cardio_star_intro'
                      : mode === 'anti'
                      ? 'cardio_anti_intro'
                      : 'cardio_pro_intro'
                  )
                }
                className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 transition hover:bg-rose-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="space-y-4">
              <StationGuideCard
                title={t.stationGuides.whyTitle}
                benefit={t.stationGuides.cardio.benefit}
                contextNote={t.stationGuides.cardio.modeContext[mode]}
                extraNote={mode !== 'star' ? t.stationGuides.cardio.axisContext : undefined}
                expectation={t.stationGuides.cardio.expectation}
              />

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.cardio.drillMode}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('pro')}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      mode === 'pro'
                        ? 'border-rose-400/60 bg-rose-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.cardio.proTitle}</p>
                    <p className="mt-0.5 text-[10px] opacity-80">{t.cardio.proDesc}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('anti')}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      mode === 'anti'
                        ? 'border-amber-400/60 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.cardio.antiTitle}</p>
                    <p className="mt-0.5 text-[10px] opacity-80">{t.cardio.antiDesc}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('star')}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      mode === 'star'
                        ? 'border-sky-400/60 bg-sky-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.cardio.starTitle}</p>
                    <p className="mt-0.5 text-[10px] opacity-80">{t.cardio.starDesc}</p>
                  </button>
                </div>
              </div>

              {mode === 'star' ? (
                <>
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-medium text-zinc-300">{t.cardio.bpmLabel}</span>
                      <span className="font-mono text-sky-300">{starBpm} BPM</span>
                    </div>
                    <input
                      type="range"
                      min="60"
                      max="180"
                      step="5"
                      value={starBpm}
                      onChange={(e) => setStarBpm(parseInt(e.target.value, 10))}
                      className="w-full"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                        {t.cardio.durationLabel}
                      </span>
                      <div className="flex gap-1.5">
                        {[60, 90, 120].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setStarDurationSec(s)}
                            className={`flex-1 rounded-lg border py-1.5 font-mono text-xs ${
                              starDurationSec === s
                                ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                                : 'border-white/10 bg-black/30 text-zinc-400'
                            }`}
                          >
                            {s}s
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs">
                      <span>{t.cardio.audioTick}</span>
                      <input
                        type="checkbox"
                        checked={starAudioTick}
                        onChange={(e) => setStarAudioTick(e.target.checked)}
                        className="h-4 w-4 accent-sky-400"
                      />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                      {t.cardio.axisPattern}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                      {AXIS_HINTS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAxis(opt.id)}
                          className={`rounded-lg border px-2 py-2 text-center transition ${
                            axis === opt.id
                              ? 'border-rose-400/60 bg-rose-500/15 text-white'
                              : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                          }`}
                        >
                          <span className="block text-[11px] font-semibold">
                            {t.cardio.axes[opt.id]}
                          </span>
                          <span className="block font-mono text-[9px] text-zinc-500">{opt.hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                        {t.cardio.repsPerSet}
                      </span>
                      <div className="flex gap-1.5">
                        {[10, 20, 30].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setTotalReps(n)}
                            className={`flex-1 rounded-lg border py-1.5 font-mono text-xs transition ${
                              totalReps === n
                                ? 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                                : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="font-medium text-zinc-300">{t.cardio.targetSize}</span>
                        <span className="font-mono text-zinc-400">{targetSizeDeg.toFixed(1)}°</span>
                      </div>
                      <input
                        type="range"
                        min="0.8"
                        max="3.5"
                        step="0.2"
                        value={targetSizeDeg}
                        onChange={(e) => setTargetSizeDeg(parseFloat(e.target.value))}
                        className="mt-2 w-full"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium text-zinc-300">{t.cardio.eccentricity}</span>
                  <span className="font-mono text-rose-300">
                    ±{clampedEccentricity.toFixed(1)}°{' '}
                    {t.cardio.span((clampedEccentricity * 2).toFixed(0))}
                  </span>
                </div>
                <input
                  type="range"
                  min="8"
                  max={Math.max(12, Math.floor(maxSafeEccentricityDeg))}
                  step="1"
                  value={clampedEccentricity}
                  onChange={(e) => setEccentricityDeg(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              {phase === 'setup' && (
                <ComfortRating
                  label={t.common.preComfortLabel}
                  value={preComfort}
                  onChange={setPreComfort}
                />
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              {configOpen && phase === 'running' && (
                <button
                  type="button"
                  onClick={() => setConfigOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5"
                >
                  {t.common.resume}
                </button>
              )}
              <button
                type="button"
                onClick={startSet}
                className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-zinc-950 transition ${
                  mode === 'star' ? 'bg-sky-400 hover:bg-sky-300' : 'bg-rose-500 hover:bg-rose-400'
                }`}
              >
                <Play className="h-4 w-4 fill-current" />
                {phase === 'running' ? t.cardio.restartBtn : t.cardio.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'running' && !configOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/55 px-4 py-1.5 text-xs text-zinc-300 backdrop-blur-md">
            <ArrowLeftRight className={`h-3.5 w-3.5 ${mode === 'star' ? 'text-sky-400' : 'text-rose-400'}`} />
            <span>
              {mode === 'star'
                ? t.cardio.starHint(starBpm)
                : mode === 'pro'
                ? t.cardio.hintPro(keyHint)
                : t.cardio.hintAnti(keyHint)}
            </span>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">
              {t.cardio.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {mode === 'star'
                ? t.cardio.starTitle
                : t.cardio.summaryTitle(
                    mode === 'pro' ? t.cardio.proTitle : t.cardio.antiTitle,
                    t.cardio.axes[axis]
                  )}
            </h2>

            {mode === 'star' ? (
              <p className="mt-2 text-sm text-zinc-400">
                {t.cardio.starSummaryDesc(starBeats, starBpm, starDurationSec)}
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/8 bg-black/30 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    {t.cardio.avgReaction}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white">{avgRt} ms</p>
                </div>
                <div className="rounded-xl border border-white/8 bg-black/30 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    {t.cardio.accuracy}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                    {accuracyPct}%
                  </p>
                </div>
                <div className="rounded-xl border border-white/8 bg-black/30 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    {t.cardio.bestJump}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-sky-300">{bestRt} ms</p>
                </div>
                <div className="rounded-xl border border-white/8 bg-black/30 p-3">
                  <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                    {t.cardio.avgJumpSpeed}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-amber-300">{avgSpeed}°/s</p>
                </div>
              </div>
            )}

            <div className="mt-4">
              {cardioInsight && (
                <div className="mb-4">
                  <StationInsightCard
                    heading={t.stationGuides.insightHeading}
                    badgeLabel={t.stationGuides.bands[cardioInsight.band]}
                    badgeTone={
                      cardioInsight.band === 'sharp'
                        ? 'emerald'
                        : cardioInsight.band === 'solid'
                        ? 'amber'
                        : 'sky'
                    }
                    takeaway={
                      mode === 'star'
                        ? t.stationGuides.cardio.starTakeaway(starBeats, starBpm)
                        : mode === 'anti'
                        ? t.stationGuides.cardio.antiTakeaway(avgRt, accuracyPct)
                        : t.stationGuides.cardio.proTakeaway(avgRt, accuracyPct)
                    }
                    detail={
                      mode === 'star'
                        ? undefined
                        : cardioInsight.trendKind === 'baseline'
                        ? t.stationGuides.cardio.trendBaseline(
                            mode === 'anti' ? t.cardio.antiTitle : t.cardio.proTitle
                          )
                        : cardioInsight.trendKind === 'faster'
                        ? t.stationGuides.cardio.trendFaster(
                            cardioInsight.rtDeltaMs ?? 0,
                            cardioInsight.previousRtMs ?? 0
                          )
                        : cardioInsight.trendKind === 'slower'
                        ? t.stationGuides.cardio.trendSlower(
                            cardioInsight.rtDeltaMs ?? 0,
                            cardioInsight.previousRtMs ?? 0
                          )
                        : t.stationGuides.cardio.trendSteady(cardioInsight.previousRtMs ?? 0)
                    }
                    nextStepLabel={t.stationGuides.nextStepLabel}
                    nextStep={t.stationGuides.cardio.nextActions[cardioInsight.nextAction]}
                    benchmark={cardioInsight.benchmark}
                    benchmarkLabel={
                      ageGroup !== 'none'
                        ? t.stationGuides.typicalRangeLabel(
                            t.calibration.ageGroupLabels[ageGroup]
                          )
                        : undefined
                    }
                    youLabel={t.stationGuides.youLabel}
                    benchmarkPrompt={
                      mode !== 'star' && ageGroup === 'none'
                        ? {
                            text: t.stationGuides.benchmarkPromptText,
                            actionLabel: t.stationGuides.benchmarkPromptAction,
                            onAction: () => setCalibrationOpen(true),
                          }
                        : undefined
                    }
                    footnote={t.stationGuides.conditioningNote}
                  />
                </div>
              )}
              <ComfortRating
                label={t.common.postComfortLabel}
                value={postComfort}
                onChange={handlePostComfort}
              />
            </div>

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="flex-1 rounded-xl border border-white/12 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                {t.common.settings}
              </button>
              {onCircuitNext ? (
                <button
                  type="button"
                  onClick={onCircuitNext}
                  className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
                >
                  {t.common.nextStation}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startSet}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-rose-400"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t.common.runAgain}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
