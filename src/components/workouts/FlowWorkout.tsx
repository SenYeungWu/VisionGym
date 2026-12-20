'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Circle, Infinity as InfinityIcon, Play, RotateCcw, Volume2, Waves } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { degToPx } from '@/lib/calibration';
import { formatDuration } from '@/lib/routine';
import type { PursuitPathType } from '@/lib/types';

type Phase = 'setup' | 'running' | 'summary';

const BIG_H_POINTS: [number, number][] = [
  [0, 0],
  [1, 0],
  [1, -1],
  [1, 1],
  [1, 0],
  [-1, 0],
  [-1, -1],
  [-1, 1],
  [-1, 0],
  [0, 0],
];

function samplePath(pathType: PursuitPathType, u: number, rx: number, ry: number): [number, number] {
  switch (pathType) {
    case 'sinusoidal': {
      const x = rx * Math.sin(u);
      const y = ry * 0.7 * Math.sin(u * 2);
      return [x, y];
    }
    case 'figure8': {
      const x = rx * Math.sin(u);
      const y = ry * Math.sin(u * 2);
      return [x, y];
    }
    case 'lissajous': {
      const x = rx * Math.sin(u * 1.0);
      const y = ry * Math.sin(u * 1.5 + Math.PI / 4);
      return [x, y];
    }
    case 'circle': {
      const x = rx * 0.85 * Math.cos(u);
      const y = ry * Math.sin(u);
      return [x, y];
    }
    case 'bigH': {
      const segCount = BIG_H_POINTS.length - 1;
      const wrapped = ((u % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const scaled = (wrapped / (Math.PI * 2)) * segCount;
      const idx = Math.min(segCount - 1, Math.floor(scaled));
      const frac = scaled - idx;
      const [x0, y0] = BIG_H_POINTS[idx];
      const [x1, y1] = BIG_H_POINTS[idx + 1];
      return [
        rx * 0.92 * (x0 + (x1 - x0) * frac),
        ry * 0.95 * (y0 + (y1 - y0) * frac),
      ];
    }
  }
}

export interface FlowWorkoutProps {
  circuitBanner?: React.ReactNode;
  defaultDurationSec?: number;
  onCircuitNext?: () => void;
}

export function FlowWorkout({
  circuitBanner,
  defaultDurationSec = 60,
  onCircuitNext,
}: FlowWorkoutProps = {}) {
  const { t, ppd, ambientHex, logSession, setWorkoutActive, speak, stopSpeech } = useVisionGym();

  const [pathType, setPathType] = useState<PursuitPathType>('sinusoidal');
  const [angularSpeedDegPerSec, setAngularSpeedDegPerSec] = useState<number>(28);
  const [durationSec, setDurationSec] = useState<number>(defaultDurationSec);
  const [showTrail, setShowTrail] = useState<boolean>(true);
  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [configOpen, setConfigOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState('');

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

  useEffect(() => {
    if (phase === 'summary') {
      speak('complete');
    }
  }, [phase, speak]);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const persistSession = useCallback(
    async (id: string, postScore?: number) => {
      await logSession({
        id,
        module: 'flow',
        startedAt: new Date(startedAtRef.current).toISOString(),
        durationSec,
        reps: 1,
        sets: 1,
        summary: {
          pathType,
          angularSpeedDegPerSec,
          preComfort,
          postComfort: postScore,
        },
      });
      setSavedFlag(true);
    },
    [angularSpeedDegPerSec, durationSec, logSession, pathType, preComfort]
  );

  const finishSet = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('summary');
    const id = `flow-${Date.now()}`;
    setSessionId(id);
    await persistSession(id, postComfort);
  }, [persistSession, postComfort]);

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId) void persistSession(sessionId, rating);
    },
    [persistSession, sessionId]
  );

  const startSet = useCallback(() => {
    paramURef.current = 0;
    trailRef.current = [];
    lastFrameRef.current = 0;
    finishedRef.current = false;
    setElapsedSec(0);
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    setConfigOpen(false);
    startedAtRef.current = Date.now();
    speak('flow_intro');
    setPhase('running');
  }, [speak]);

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
      const ry = Math.min(h * 0.32, 280 * dpr);

      ctx.fillStyle = ambientHex;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = Math.max(1.5, 1.5 * dpr);
      ctx.beginPath();
      if (pathType === 'bigH') {
        BIG_H_POINTS.forEach(([px, py], idx) => {
          const sx = cx + rx * 0.92 * px;
          const sy = cy + ry * 0.95 * py;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
      } else {
        const steps = 220;
        const maxU = pathType === 'lissajous' ? Math.PI * 4 : Math.PI * 2;
        for (let i = 0; i <= steps; i++) {
          const u = (i / steps) * maxU;
          const [px, py] = samplePath(pathType, u, rx, ry);
          if (i === 0) ctx.moveTo(cx + px, cy + py);
          else ctx.lineTo(cx + px, cy + py);
        }
      }
      ctx.stroke();

      const desiredSpeedPx = degToPx(angularSpeedDegPerSec, ppd);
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

      ctx.fillStyle = '#07111a';
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(2.5 * dpr, radius * 0.24), 0, Math.PI * 2);
      ctx.fill();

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
      title={t.flow.shellTitle}
      phaseLabel={t.flow.phaseLabel}
      accentColor="#38bdf8"
      isRunning={phase === 'running'}
      musicMood="liquid-flow"
      configOpen={configOpen}
      onToggleConfig={phase === 'running' ? () => setConfigOpen((o) => !o) : undefined}
      enableWebcamMirror
      circuitBanner={circuitBanner}
      hudStats={
        <>
          <span>
            {t.flow.hudTime} <strong className="text-white">{formatDuration(timeLeft)}</strong>
          </span>
          <span>
            {t.flow.hudPath} <strong className="text-sky-300">{t.flow.paths[pathType]}</strong>
          </span>
          <span>
            {t.flow.hudSpeed} <strong className="text-white">{angularSpeedDegPerSec}°/s</strong>
          </span>
        </>
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {(phase === 'setup' || configOpen) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                  <Waves className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.flow.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">{t.flow.setupDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => speak('flow_intro')}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="space-y-4">
              <StationGuideCard
                title={t.stationGuides.whyTitle}
                benefit={t.stationGuides.flow.benefit}
                contextNote={t.stationGuides.flow.pathContext[pathType]}
                extraNote={t.stationGuides.flow.speedNote(angularSpeedDegPerSec)}
                expectation={t.stationGuides.flow.expectation}
              />

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.flow.trackPath}
                </span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {([
                    { id: 'sinusoidal', Icon: Waves },
                    { id: 'figure8', Icon: InfinityIcon },
                    { id: 'lissajous', Icon: InfinityIcon },
                    { id: 'bigH', Icon: Waves },
                    { id: 'circle', Icon: Circle },
                  ] as { id: PursuitPathType; Icon: React.ComponentType<{ className?: string }> }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPathType(opt.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-medium transition ${
                        pathType === opt.id
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                      }`}
                    >
                      <opt.Icon className="h-3.5 w-3.5 opacity-75" />
                      {t.flow.paths[opt.id]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium text-zinc-300">{t.flow.angularSpeed}</span>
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
                  <span>{t.flow.speedEasy}</span>
                  <span>{t.flow.speedAthletic}</span>
                  <span>{t.flow.speedSprint}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.flow.duration}
                  </span>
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
                  <span className="font-medium text-zinc-300">{t.flow.subtleTrail}</span>
                  <input
                    type="checkbox"
                    checked={showTrail}
                    onChange={(e) => setShowTrail(e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                </label>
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
                className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {phase === 'running' ? t.flow.restartBtn : t.flow.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'running' && !configOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center">
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/55 px-4 py-1.5 font-mono text-xs text-zinc-300 backdrop-blur-md">
            <span>{t.common.keepHeadStill}</span>
            <span className="text-zinc-600">·</span>
            <span>{t.common.remaining(formatDuration(timeLeft))}</span>
            <span className="text-zinc-600">·</span>
            <span className="text-sky-300">{angularSpeedDegPerSec}°/s</span>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
              {t.flow.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">{t.flow.summaryTitle}</h2>
            <p className="mt-2 text-sm text-zinc-400">
              {t.flow.summaryDesc(t.flow.paths[pathType], durationSec, angularSpeedDegPerSec)}
            </p>

            <div className="mt-4">
              <StationInsightCard
                heading={t.stationGuides.insightHeading}
                badgeTone="sky"
                takeaway={t.stationGuides.flow.takeaway(
                  t.flow.paths[pathType],
                  durationSec,
                  angularSpeedDegPerSec
                )}
                nextStepLabel={t.stationGuides.nextStepLabel}
                nextStep={t.stationGuides.flow.nextStep(angularSpeedDegPerSec)}
                footnote={t.stationGuides.conditioningNote}
              />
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
                {t.flow.changePath}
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
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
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
