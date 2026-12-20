'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Play, RotateCcw } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { useVisionGym } from '@/context/VisionGymContext';
import { playGentleChime } from '@/lib/audio';
import { clamp, degToPx } from '@/lib/calibration';
import { formatDuration } from '@/lib/routine';
import type { VergenceMode, VergenceTargetStyle } from '@/lib/types';

type Phase = 'setup' | 'running' | 'summary';

export interface VergenceWorkoutProps {
  circuitBanner?: React.ReactNode;
  onCircuitNext?: () => void;
}

export function VergenceWorkout({ circuitBanner, onCircuitNext }: VergenceWorkoutProps = {}) {
  const { t, ppd, ambientHex, logSession, setWorkoutActive } = useVisionGym();

  const [mode, setMode] = useState<VergenceMode>('convergence');
  const [targetStyle, setTargetStyle] = useState<VergenceTargetStyle>('rings');
  const [separationDeg, setSeparationDeg] = useState<number>(5.0);
  const [durationSec, setDurationSec] = useState<number>(60);
  const [progressiveRamp, setProgressiveRamp] = useState<boolean>(false);
  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(0);
  const sepRef = useRef<number>(separationDeg);
  const lastRampRef = useRef<number>(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    sepRef.current = separationDeg;
  }, [separationDeg]);

  useEffect(() => {
    setWorkoutActive(phase === 'running');
    return () => setWorkoutActive(false);
  }, [phase, setWorkoutActive]);

  const persistSession = useCallback(
    async (id: string, postScore?: number) => {
      await logSession({
        id,
        module: 'vergence',
        startedAt: new Date(startedAtRef.current).toISOString(),
        durationSec,
        reps: 1,
        sets: 1,
        summary: {
          vergenceMode: mode,
          vergenceTargetStyle: targetStyle,
          separationDeg: sepRef.current,
          preComfort,
          postComfort: postScore,
        },
      });
      setSavedFlag(true);
    },
    [durationSec, logSession, mode, preComfort, targetStyle]
  );

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId) void persistSession(sessionId, rating);
    },
    [persistSession, sessionId]
  );

  const startSet = useCallback(() => {
    finishedRef.current = false;
    lastRampRef.current = 0;
    setElapsedSec(0);
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    startedAtRef.current = Date.now();
    setPhase('running');
  }, []);

  // Live separation adjustment with Left/Right arrow keys during the hold
  useEffect(() => {
    if (phase !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSeparationDeg((s) => Number(clamp(s - 0.5, 2, 12).toFixed(1)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSeparationDeg((s) => Number(clamp(s + 0.5, 2, 12).toFixed(1)));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  // Canvas drawing loop for free-fusion pairs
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

    function drawTarget(x: number, y: number, r: number, isLeft: boolean, dpr: number) {
      if (!ctx) return;

      if (targetStyle === 'rings') {
        ctx.strokeStyle = isLeft ? '#f87171' : '#34d399';
        ctx.lineWidth = Math.max(4, 7 * dpr);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();

        // Vernier suppression check dots (left shows top dot, right shows bottom dot)
        ctx.fillStyle = '#e5e7eb';
        const dotY = isLeft ? y - r * 1.38 : y + r * 1.38;
        ctx.beginPath();
        ctx.arc(x, dotY, 4.5 * dpr, 0, Math.PI * 2);
        ctx.fill();
      } else if (targetStyle === 'diamonds') {
        ctx.lineWidth = Math.max(2.5, 3.5 * dpr);
        ctx.strokeStyle = '#e5e7eb';
        ctx.fillStyle = isLeft ? 'transparent' : 'rgba(229, 231, 235, 0.85)';
        ctx.beginPath();
        ctx.moveTo(x, y - r * 1.25);
        ctx.lineTo(x + r * 0.9, y);
        ctx.lineTo(x, y + r * 1.25);
        ctx.lineTo(x - r * 0.9, y);
        ctx.closePath();
        if (!isLeft) ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isLeft ? '#38bdf8' : '#fbbf24';
        const dotY = isLeft ? y - r * 1.55 : y + r * 1.55;
        ctx.beginPath();
        ctx.arc(x, dotY, 4 * dpr, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Concentric depth rings (slight inner horizontal disparity for stereo pop)
        const disp = (mode === 'convergence' ? 1 : -1) * (isLeft ? 1 : -1) * r * 0.12;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.lineWidth = Math.max(2, 3 * dpr);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(x + disp, y, r * 0.58, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(x + disp * 1.6, y, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function draw() {
      if (!canvas || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = ambientHex;
      ctx.fillRect(0, 0, w, h);

      const sepPx = Math.min(degToPx(sepRef.current, ppd), w * 0.65);
      const r = clamp(degToPx(1.1, ppd), 28 * dpr, 74 * dpr);

      // Center faint guide tick (middle fused target appears here)
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 2.1);
      ctx.lineTo(cx, cy + r * 2.1);
      ctx.stroke();

      drawTarget(cx - sepPx / 2, cy, r, true, dpr);
      drawTarget(cx + sepPx / 2, cy, r, false, dpr);

      if (phase === 'running') {
        const eSec = (Date.now() - startedAtRef.current) / 1000;
        setElapsedSec(Math.min(durationSec, Math.floor(eSec)));

        if (progressiveRamp && eSec - lastRampRef.current >= 10) {
          lastRampRef.current = eSec;
          setSeparationDeg((s) => Number(clamp(s + 0.5, 2, 12).toFixed(1)));
        }

        if (eSec >= durationSec && !finishedRef.current) {
          finishedRef.current = true;
          playGentleChime(528, 0.85);
          const id = `vergence-${Date.now()}`;
          setSessionId(id);
          setPhase('summary');
          void persistSession(id, postComfort);
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [ambientHex, durationSec, mode, persistSession, phase, postComfort, ppd, progressiveRamp, targetStyle]);

  const timeLeft = Math.max(0, durationSec - elapsedSec);

  return (
    <WorkoutShell
      title={t.vergence.shellTitle}
      phaseLabel={t.vergence.phaseLabel}
      accentColor="#f472b6"
      isRunning={phase === 'running'}
      circuitBanner={circuitBanner}
      hudStats={
        <>
          <span>
            {t.vergence.hudMode}{' '}
            <strong className="text-pink-300">{t.vergence.modes[mode].title}</strong>
          </span>
          <span>
            {t.vergence.hudSep} <strong className="text-white">{separationDeg.toFixed(1)}°</strong>
          </span>
          <span>
            {t.vergence.hudTime} <strong className="text-white">{formatDuration(timeLeft)}</strong>
          </span>
        </>
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {phase === 'running' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center">
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/65 px-4 py-1.5 text-xs text-zinc-300 backdrop-blur-md">
            <span>
              {mode === 'convergence' ? t.vergence.cueConvergence : t.vergence.cueDivergence}
            </span>
            <span className="text-zinc-600">·</span>
            <span className="font-mono text-pink-300">
              {t.vergence.sepHint(separationDeg.toFixed(1))}
            </span>
          </div>
        </div>
      )}

      {phase === 'setup' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-500/15 text-pink-300">
                <Eye className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">{t.vergence.setupTitle}</h2>
                <p className="text-xs text-zinc-400">{t.vergence.setupDesc}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.vergence.fusionMode}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('convergence')}
                    className={`rounded-xl border p-3 text-left transition ${
                      mode === 'convergence'
                        ? 'border-pink-400/60 bg-pink-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.vergence.modes.convergence.title}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {t.vergence.modes.convergence.desc}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('divergence')}
                    className={`rounded-xl border p-3 text-left transition ${
                      mode === 'divergence'
                        ? 'border-sky-400/60 bg-sky-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.vergence.modes.divergence.title}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {t.vergence.modes.divergence.desc}
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.vergence.targetStyle}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['rings', 'diamonds', 'concentric'] as VergenceTargetStyle[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTargetStyle(id)}
                      className={`rounded-xl border py-2 text-xs font-medium transition ${
                        targetStyle === id
                          ? 'border-pink-400/60 bg-pink-500/15 text-pink-200'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                      }`}
                    >
                      {t.vergence.styles[id]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium text-zinc-300">{t.vergence.separation}</span>
                  <span className="font-mono text-pink-300">{separationDeg.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="12"
                  step="0.5"
                  value={separationDeg}
                  onChange={(e) => setSeparationDeg(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.vergence.duration}
                  </span>
                  <div className="flex gap-1.5">
                    {[45, 60, 90].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setDurationSec(s)}
                        className={`flex-1 rounded-lg border py-1.5 font-mono text-xs ${
                          durationSec === s
                            ? 'border-pink-400/60 bg-pink-500/15 text-pink-200'
                            : 'border-white/10 bg-black/30 text-zinc-400'
                        }`}
                      >
                        {s}s
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs">
                  <span>{t.vergence.rampToggle}</span>
                  <input
                    type="checkbox"
                    checked={progressiveRamp}
                    onChange={(e) => setProgressiveRamp(e.target.checked)}
                    className="h-4 w-4 accent-pink-400"
                  />
                </label>
              </div>

              <ComfortRating
                label={t.common.preComfortLabel}
                value={preComfort}
                onChange={setPreComfort}
              />
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={startSet}
                className="flex items-center gap-2 rounded-xl bg-pink-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-pink-300"
              >
                <Play className="h-4 w-4 fill-current" />
                {t.vergence.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-pink-300">
              {t.vergence.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {t.vergence.modes[mode].title}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              {t.vergence.summaryDesc(durationSec, separationDeg.toFixed(1), t.vergence.styles[targetStyle])}
            </p>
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
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-pink-400 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-pink-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  {t.common.again}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
