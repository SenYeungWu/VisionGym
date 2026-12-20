'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Play, RotateCcw, Zap } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { useVisionGym } from '@/context/VisionGymContext';
import { clamp, degToPx, eccentricityDegToPx } from '@/lib/calibration';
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
    logSession,
    setWorkoutActive,
  } = useVisionGym();

  const [mode, setMode] = useState<SaccadeMode>('pro');
  const [axis, setAxis] = useState<SaccadeAxis>('horizontal');
  const [eccentricityDeg, setEccentricityDeg] = useState<number>(30);
  const [totalReps, setTotalReps] = useState<number>(defaultReps);
  const [targetSizeDeg, setTargetSizeDeg] = useState<number>(1.8);
  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [configOpen, setConfigOpen] = useState(false);
  const [completedReps, setCompletedReps] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<{ correct: boolean; rtMs: number } | null>(null);
  const [results, setResults] = useState<TrialResult[]>([]);
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trialStateRef = useRef<TrialState>('fixation');
  const targetDirRef = useRef<Dir>('left');
  const targetOnsetRef = useRef<number>(0);
  const feedbackRef = useRef<{ correct: boolean; text: string; until: number } | null>(null);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultsRef = useRef<TrialResult[]>([]);
  const startedAtRef = useRef<number>(0);
  const effectiveEccRef = useRef<number>(eccentricityDeg);

  const clampedEccentricity = clamp(eccentricityDeg, 8, Math.max(10, maxSafeEccentricityDeg));
  useEffect(() => {
    effectiveEccRef.current = clampedEccentricity;
  }, [clampedEccentricity]);

  useEffect(() => {
    setWorkoutActive(phase === 'running');
    return () => setWorkoutActive(false);
  }, [phase, setWorkoutActive]);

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
    async (allResults: TrialResult[], id: string, postScore?: number) => {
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
    [axis, logSession, mode, preComfort]
  );

  const finishSet = useCallback(
    async (allResults: TrialResult[]) => {
      clearPendingTimer();
      setPhase('summary');
      const id = `cardio-${Date.now()}`;
      setSessionId(id);
      await persistSession(allResults, id, postComfort);
    },
    [clearPendingTimer, persistSession, postComfort]
  );

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId && resultsRef.current.length > 0) {
        void persistSession(resultsRef.current, sessionId, rating);
      }
    },
    [persistSession, sessionId]
  );

  const startSet = useCallback(() => {
    resultsRef.current = [];
    setResults([]);
    setCompletedReps(0);
    setLastFeedback(null);
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    setConfigOpen(false);
    startedAtRef.current = Date.now();
    setPhase('running');
    scheduleNextTrial();
  }, [scheduleNextTrial]);

  useEffect(() => {
    return () => clearPendingTimer();
  }, [clearPendingTimer]);

  useEffect(() => {
    if (phase !== 'running') return;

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

  return (
    <WorkoutShell
      title={t.cardio.shellTitle}
      phaseLabel={t.cardio.phaseLabel}
      accentColor="#fb7185"
      isRunning={phase === 'running'}
      configOpen={configOpen}
      onToggleConfig={phase === 'running' ? () => setConfigOpen((o) => !o) : undefined}
      enableWebcamMirror
      circuitBanner={circuitBanner}
      hudStats={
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
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {(phase === 'setup' || configOpen) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">{t.cardio.setupTitle}</h2>
                <p className="text-xs text-zinc-400">{t.cardio.setupDesc(keyHint)}</p>
              </div>
            </div>

            <div className="space-y-4">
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

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.cardio.drillMode}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('pro')}
                    className={`rounded-xl border p-3 text-left transition ${
                      mode === 'pro'
                        ? 'border-rose-400/60 bg-rose-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.cardio.proTitle}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">{t.cardio.proDesc}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('anti')}
                    className={`rounded-xl border p-3 text-left transition ${
                      mode === 'anti'
                        ? 'border-amber-400/60 bg-amber-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.cardio.antiTitle}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">{t.cardio.antiDesc}</p>
                  </button>
                </div>
              </div>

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
                className="flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-rose-400"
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
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/55 px-4 py-1.5 text-xs text-zinc-400 backdrop-blur-md">
            <ArrowLeftRight className="h-3.5 w-3.5 text-rose-400" />
            <span>
              {mode === 'pro' ? t.cardio.hintPro(keyHint) : t.cardio.hintAnti(keyHint)}
            </span>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">
              {t.cardio.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {t.cardio.summaryTitle(
                mode === 'pro' ? t.cardio.proTitle : t.cardio.antiTitle,
                t.cardio.axes[axis]
              )}
            </h2>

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

            <div className="mt-4">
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
