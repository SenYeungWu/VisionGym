'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Infinity as InfinityIcon, Play, RotateCcw, Waves } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { useVisionGym } from '@/context/VisionGymContext';
import { degToPx } from '@/lib/calibration';
import { formatDuration } from '@/lib/routine';
import type { PursuitPathType } from '@/lib/types';

type Phase = 'setup' | 'running' | 'summary';

function samplePath(pathType: PursuitPathType, u: number, rx: number, ry: number): [number, number] {
  switch (pathType) {
    case 'sinusoidal': {
      // Smooth full-width horizontal sweep (back and forth) with gentle vertical wave
      const x = rx * Math.sin(u);
      const y = ry * 0.7 * Math.sin(u * 2);
      return [x, y];
    }
    case 'figure8': {
      // Lemniscate-style wide figure-8
      const x = rx * Math.sin(u);
      const y = ry * Math.sin(u * 2);
      return [x, y];
    }
    case 'lissajous': {
      // Harmonious 3:2 wide Lissajous curve
      const x = rx * Math.sin(u * 1.0);
      const y = ry * Math.sin(u * 1.5 + Math.PI / 4);
      return [x, y];
    }
  }
}

export function FlowWorkout() {
  const { ppd, ambientHex, logSession, setWorkoutActive } = useVisionGym();

  const [pathType, setPathType] = useState<PursuitPathType>('sinusoidal');
  const [angularSpeedDegPerSec, setAngularSpeedDegPerSec] = useState<number>(28);
  const [durationSec, setDurationSec] = useState<number>(60);
  const [showTrail, setShowTrail] = useState<boolean>(true);

  const [phase, setPhase] = useState<Phase>('setup');
  const [configOpen, setConfigOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedFlag, setSavedFlag] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(0);
  const paramURef = useRef<number>(0);
  const trailRef = useRef<{ x: number; y: number }[]>([]);
  const lastFrameRef = useRef<number>(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    setWorkoutActive(phase === 'running');
    return () => setWorkoutActive(false);
  }, [phase, setWorkoutActive]);

  const finishSet = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('summary');
    await logSession({
      id: `flow-${Date.now()}`,
      module: 'flow',
      startedAt: new Date(startedAtRef.current).toISOString(),
      durationSec,
      reps: 1,
      sets: 1,
      summary: {
        pathType,
        angularSpeedDegPerSec,
      },
    });
    setSavedFlag(true);
  }, [angularSpeedDegPerSec, durationSec, logSession, pathType]);

  const startSet = useCallback(() => {
    paramURef.current = 0;
    trailRef.current = [];
    lastFrameRef.current = 0;
    finishedRef.current = false;
    setElapsedSec(0);
    setSavedFlag(false);
    setConfigOpen(false);
    startedAtRef.current = Date.now();
    setPhase('running');
  }, []);

  // Frame-locked smooth pursuit canvas animation with arc-length-normalized speed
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

    function draw(now: number) {
      if (!canvas || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      const dt = lastFrameRef.current ? Math.min(0.05, (now - lastFrameRef.current) / 1000) : 0;
      lastFrameRef.current = now;

      const rx = w * 0.44;
      const ry = Math.min(h * 0.30, 260 * dpr);

      // Clear background
      ctx.fillStyle = ambientHex;
      ctx.fillRect(0, 0, w, h);

      // Subtle guide track curve across full 32:9 span
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)';
      ctx.lineWidth = Math.max(1.5, 1.5 * dpr);
      ctx.beginPath();
      const steps = 220;
      const maxU = pathType === 'lissajous' ? Math.PI * 4 : Math.PI * 2;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * maxU;
        const [px, py] = samplePath(pathType, u, rx, ry);
        if (i === 0) ctx.moveTo(cx + px, cy + py);
        else ctx.lineTo(cx + px, cy + py);
      }
      ctx.stroke();

      // Advance position at constant physical angular speed (deg/s -> physical px/s)
      const desiredSpeedPx = degToPx(angularSpeedDegPerSec, ppd);
      // Cap speed sensibly on smaller viewports so motion remains trackable
      const speedPx = Math.min(desiredSpeedPx, w * 0.95);

      if (phase === 'running' || phase === 'setup') {
        const eps = 0.002;
        const [x0, y0] = samplePath(pathType, paramURef.current, rx, ry);
        const [x1, y1] = samplePath(pathType, paramURef.current + eps, rx, ry);
        const dsPerDu = Math.max(1, Math.hypot(x1 - x0, y1 - y0) / eps);
        const activeScale = phase === 'setup' ? 0.35 : 1;
        paramURef.current += ((speedPx * activeScale) / dsPerDu) * dt;
      }

      const [txOff, tyOff] = samplePath(pathType, paramURef.current, rx, ry);
      const tx = cx + txOff;
      const ty = cy + tyOff;

      if (showTrail && phase === 'running') {
        trailRef.current.push({ x: tx, y: ty });
        if (trailRef.current.length > 42) {
          trailRef.current.shift();
        }
        const pts = trailRef.current;
        for (let i = 1; i < pts.length; i++) {
          const alpha = (i / pts.length) * 0.35;
          ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
          ctx.lineWidth = Math.max(1, (i / pts.length) * 7 * dpr);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
          ctx.lineTo(pts[i].x, pts[i].y);
          ctx.stroke();
        }
      }

      // Draw crisp pursuit target orb
      const radius = Math.max(10 * dpr, Math.min(26 * dpr, degToPx(0.45, ppd)));
      const glow = ctx.createRadialGradient(tx, ty, radius * 0.2, tx, ty, radius * 2.4);
      glow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, ty, radius * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(tx, ty, radius, 0, Math.PI * 2);
      ctx.fill();

      // Tiny inner fixation dot for foveal lock
      ctx.fillStyle = '#07111a';
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(2.5 * dpr, radius * 0.24), 0, Math.PI * 2);
      ctx.fill();

      // Check elapsed time during running phase
      if (phase === 'running') {
        const elapsed = (Date.now() - startedAtRef.current) / 1000;
        if (Math.floor(elapsed) !== Math.floor(elapsed - dt)) {
          setElapsedSec(Math.min(durationSec, Math.floor(elapsed)));
        }
        if (elapsed >= durationSec) {
          void finishSet();
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [ambientHex, angularSpeedDegPerSec, durationSec, finishSet, pathType, phase, ppd, showTrail]);

  const timeLeft = Math.max(0, durationSec - elapsedSec);

  return (
    <WorkoutShell
      title="Full-Span Smooth Pursuit"
      phaseLabel="Flow"
      accentColor="#38bdf8"
      isRunning={phase === 'running'}
      configOpen={configOpen}
      onToggleConfig={phase === 'running' ? () => setConfigOpen((o) => !o) : undefined}
      hudStats={
        <>
          <span>
            TIME <strong className="text-white">{formatDuration(timeLeft)}</strong>
          </span>
          <span>
            PATH <strong className="text-sky-300 uppercase">{pathType}</strong>
          </span>
          <span>
            SPEED <strong className="text-white">{angularSpeedDegPerSec}°/s</strong>
          </span>
        </>
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Setup / Live Config Modal */}
      {(phase === 'setup' || configOpen) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                <Waves className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">Full-Span Smooth Pursuit</h2>
                <p className="text-xs text-zinc-400">
                  Keep your head still and lock smoothly onto the moving center dot across the
                  entire 32:9 horizon.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">Track Path</span>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'sinusoidal', label: 'Sinusoidal' },
                    { id: 'figure8', label: 'Figure-8' },
                    { id: 'lissajous', label: 'Lissajous' },
                  ] as { id: PursuitPathType; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPathType(opt.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                        pathType === opt.id
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                      }`}
                    >
                      <InfinityIcon className="h-4 w-4 opacity-70" />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium text-zinc-300">Angular Speed</span>
                  <span className="font-mono text-sky-300">{angularSpeedDegPerSec} deg/s</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="60"
                  step="2"
                  value={angularSpeedDegPerSec}
                  onChange={(e) => setAngularSpeedDegPerSec(parseFloat(e.target.value))}
                  className="w-full"
                />
                <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
                  <span>10°/s (Easy)</span>
                  <span>30°/s (Athletic)</span>
                  <span>60°/s (Sprint)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-300">Duration</span>
                  <div className="flex gap-1.5">
                    {[60, 90, 120].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setDurationSec(s)}
                        className={`flex-1 rounded-lg border py-1.5 font-mono text-xs transition ${
                          durationSec === s
                            ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                            : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                        }`}
                      >
                        {s}s
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs">
                  <span className="font-medium text-zinc-300">Subtle Trail</span>
                  <input
                    type="checkbox"
                    checked={showTrail}
                    onChange={(e) => setShowTrail(e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              {configOpen && phase === 'running' && (
                <button
                  type="button"
                  onClick={() => setConfigOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-zinc-300 hover:bg-white/5"
                >
                  Resume
                </button>
              )}
              <button
                type="button"
                onClick={startSet}
                className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {phase === 'running' ? 'Restart Flow' : 'Start Flow Set'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle bottom timer when active */}
      {phase === 'running' && !configOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center">
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/55 px-4 py-1.5 font-mono text-xs text-zinc-300 backdrop-blur-md">
            <span>{formatDuration(timeLeft)} remaining</span>
            <span className="text-zinc-600">·</span>
            <span className="text-sky-300">{angularSpeedDegPerSec}°/s</span>
          </div>
        </div>
      )}

      {/* Summary Overlay */}
      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              Flow Set Complete {savedFlag ? '· Saved' : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">Smooth Pursuit Logged</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Tracked edge-to-edge on the <strong className="text-white">{pathType}</strong> path
              for {durationSec}s at <strong className="text-sky-300">{angularSpeedDegPerSec}°/s</strong>.
            </p>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="flex-1 rounded-xl border border-white/12 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                Change Path
              </button>
              <button
                type="button"
                onClick={startSet}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
              >
                <RotateCcw className="h-4 w-4" />
                Run Again
              </button>
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
