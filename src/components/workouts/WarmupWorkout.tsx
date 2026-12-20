'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Play, RotateCcw, Volume2 } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { playGentleChime, playSoftTick } from '@/lib/audio';
import { clamp, eccentricityDegToPx } from '@/lib/calibration';
import type { VoiceCueId } from '@/lib/voice';

type Phase = 'setup' | 'bodyscan' | 'running' | 'summary';

interface DirectionSpec {
  id: string;
  vx: number;
  vy: number;
}

const DIRECTIONS: DirectionSpec[] = [
  { id: 'r', vx: 1, vy: 0 },
  { id: 'l', vx: -1, vy: 0 },
  { id: 'u', vx: 0, vy: -1 },
  { id: 'd', vx: 0, vy: 1 },
  { id: 'ur', vx: 0.9, vy: -0.75 },
  { id: 'dl', vx: -0.9, vy: 0.75 },
  { id: 'ul', vx: -0.9, vy: -0.75 },
  { id: 'dr', vx: 0.9, vy: 0.75 },
];

export interface WarmupWorkoutProps {
  circuitBanner?: React.ReactNode;
  defaultHoldSec?: 3 | 5 | 8;
  onCircuitNext?: () => void;
}

export function WarmupWorkout({
  circuitBanner,
  defaultHoldSec = 5,
  onCircuitNext,
}: WarmupWorkoutProps = {}) {
  const {
    t,
    calibration,
    maxSafeEccentricityDeg,
    ambientHex,
    logSession,
    setWorkoutActive,
    speak,
    stopSpeech,
  } = useVisionGym();

  const [holdSeconds, setHoldSeconds] = useState<3 | 5 | 8>(defaultHoldSec);
  const [includeBodyScan, setIncludeBodyScan] = useState(true);
  const [returnToCenter, setReturnToCenter] = useState(true);
  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [bodyScanLeft, setBodyScanLeft] = useState(5);
  const [dirIndex, setDirIndex] = useState(0);
  const [isCenterRest, setIsCenterRest] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(0);
  const holdStartRef = useRef<number>(0);
  const dirIndexRef = useRef<number>(0);
  const centerRestRef = useRef<boolean>(false);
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
        module: 'warmup',
        startedAt: new Date(startedAtRef.current).toISOString(),
        durationSec:
          DIRECTIONS.length * holdSeconds +
          (includeBodyScan ? 5 : 0) +
          (returnToCenter ? Math.round((DIRECTIONS.length - 1) * 1.5) : 0),
        reps: DIRECTIONS.length,
        sets: 1,
        summary: {
          holdSeconds,
          directionsCompleted: DIRECTIONS.length,
          returnToCenter,
          preComfort,
          postComfort: postScore,
        },
      });
      setSavedFlag(true);
    },
    [holdSeconds, includeBodyScan, logSession, preComfort, returnToCenter]
  );

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId) void persistSession(sessionId, rating);
    },
    [persistSession, sessionId]
  );

  const beginIsometrics = useCallback(() => {
    dirIndexRef.current = 0;
    centerRestRef.current = false;
    setDirIndex(0);
    setIsCenterRest(false);
    setHoldProgress(0);
    holdStartRef.current = performance.now();
    playSoftTick(420);
    speak(`dir_${DIRECTIONS[0].id}` as VoiceCueId);
    setPhase('running');
  }, [speak]);

  const startSet = useCallback(() => {
    finishedRef.current = false;
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    startedAtRef.current = Date.now();
    if (includeBodyScan) {
      setBodyScanLeft(5);
      speak('body_scan');
      setPhase('bodyscan');
    } else {
      beginIsometrics();
    }
  }, [beginIsometrics, includeBodyScan, speak]);

  useEffect(() => {
    if (phase !== 'bodyscan') return;
    const timer = setInterval(() => {
      setBodyScanLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          beginIsometrics();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [beginIsometrics, phase]);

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

      ctx.fillStyle = ambientHex;
      ctx.fillRect(0, 0, w, h);

      const eccDeg = clamp(maxSafeEccentricityDeg - 3, 12, 34);
      const rawOff = eccentricityDegToPx(eccDeg, calibration);
      const maxX = Math.max(80 * dpr, w / 2 - 58 * dpr);
      const maxY = Math.max(60 * dpr, h / 2 - 92 * dpr);
      const magX = Math.min(Math.abs(rawOff), maxX);
      const magY = maxY;

      for (let i = 0; i < DIRECTIONS.length; i++) {
        const d = DIRECTIONS[i];
        const px = cx + d.vx * magX;
        const py = cy + d.vy * magY;
        const done = phase === 'running' && i < dirIndexRef.current;
        ctx.fillStyle = done ? 'rgba(52, 211, 153, 0.35)' : 'rgba(255,255,255,0.08)';
        ctx.beginPath();
        ctx.arc(px, py, 6 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = Math.max(1, 1.5 * dpr);
      ctx.beginPath();
      ctx.moveTo(cx - 10 * dpr, cy);
      ctx.lineTo(cx + 10 * dpr, cy);
      ctx.moveTo(cx, cy - 10 * dpr);
      ctx.lineTo(cx, cy + 10 * dpr);
      ctx.stroke();

      if (phase === 'running') {
        const elapsedSec = (now - holdStartRef.current) / 1000;

        if (centerRestRef.current) {
          const restDur = 1.5;
          const prog = Math.min(1, elapsedSec / restDur);
          setHoldProgress(prog);

          // Soft pulsing center ring for exhale rest
          ctx.strokeStyle = 'rgba(45, 212, 191, 0.35)';
          ctx.lineWidth = 4 * dpr;
          ctx.beginPath();
          ctx.arc(cx, cy, (22 + Math.sin(prog * Math.PI) * 8) * dpr, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#2dd4bf';
          ctx.beginPath();
          ctx.arc(cx, cy, 8 * dpr, 0, Math.PI * 2);
          ctx.fill();

          if (elapsedSec >= restDur) {
            centerRestRef.current = false;
            setIsCenterRest(false);
            dirIndexRef.current += 1;
            setDirIndex(dirIndexRef.current);
            holdStartRef.current = now;
            playSoftTick(420 + dirIndexRef.current * 18);
            speak(`dir_${DIRECTIONS[dirIndexRef.current].id}` as VoiceCueId);
          }
        } else {
          const prog = Math.min(1, elapsedSec / holdSeconds);
          setHoldProgress(prog);

          const active = DIRECTIONS[dirIndexRef.current];
          const tx = cx + active.vx * magX;
          const ty = cy + active.vy * magY;
          const r = 24 * dpr;

          ctx.strokeStyle = 'rgba(45, 212, 191, 0.22)';
          ctx.setLineDash([6 * dpr, 6 * dpr]);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = 'rgba(255,255,255,0.12)';
          ctx.lineWidth = 4 * dpr;
          ctx.beginPath();
          ctx.arc(tx, ty, r + 8 * dpr, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#2dd4bf';
          ctx.lineWidth = 4 * dpr;
          ctx.beginPath();
          ctx.arc(tx, ty, r + 8 * dpr, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#2dd4bf';
          ctx.beginPath();
          ctx.arc(tx, ty, r * 0.52, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#042f2e';
          ctx.beginPath();
          ctx.arc(tx, ty, r * 0.16, 0, Math.PI * 2);
          ctx.fill();

          if (elapsedSec >= holdSeconds) {
            if (dirIndexRef.current + 1 < DIRECTIONS.length) {
              if (returnToCenter) {
                centerRestRef.current = true;
                setIsCenterRest(true);
                holdStartRef.current = now;
                playSoftTick(320);
                speak('center_exhale');
              } else {
                dirIndexRef.current += 1;
                setDirIndex(dirIndexRef.current);
                holdStartRef.current = now;
                playSoftTick(420 + dirIndexRef.current * 18);
                speak(`dir_${DIRECTIONS[dirIndexRef.current].id}` as VoiceCueId);
              }
            } else if (!finishedRef.current) {
              finishedRef.current = true;
              playGentleChime(528, 0.85);
              const id = `warmup-${Date.now()}`;
              setSessionId(id);
              setPhase('summary');
              void persistSession(id, postComfort);
            }
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [ambientHex, calibration, holdSeconds, maxSafeEccentricityDeg, persistSession, phase, postComfort, returnToCenter, speak]);

  const currentDir = DIRECTIONS[dirIndex] ?? DIRECTIONS[0];
  const currentDirLabel = t.warmup.directions[currentDir.id] ?? currentDir.id;

  return (
    <WorkoutShell
      title={t.warmup.shellTitle}
      phaseLabel={t.warmup.phaseLabel}
      accentColor="#2dd4bf"
      isRunning={phase === 'running' || phase === 'bodyscan'}
      musicMood="morning-breath"
      enableWebcamMirror
      circuitBanner={circuitBanner}
      hudStats={
        <>
          <span>
            {t.warmup.hudHold} <strong className="text-teal-300">{dirIndex + 1}</strong>/8
          </span>
          <span>
            {t.warmup.hudDirection} <strong className="text-white">{currentDirLabel}</strong>
          </span>
          <span>
            {t.warmup.hudProgress} <strong className="text-white">{Math.round(holdProgress * 100)}%</strong>
          </span>
        </>
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {phase === 'bodyscan' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-black/70 px-6 text-center backdrop-blur-sm">
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
            {t.warmup.bodyScanKicker}
          </p>
          <h2 className="mt-2 max-w-md text-2xl font-semibold text-white">
            {t.warmup.bodyScanPrompt}
          </h2>
          <p className="mt-5 font-mono text-5xl font-bold text-teal-300">{bodyScanLeft}</p>
        </div>
      )}

      {phase === 'running' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center">
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/60 px-4 py-1.5 text-xs text-zinc-300 backdrop-blur-md">
            <span>{t.common.keepHeadStill}</span>
            <span className="text-zinc-600">·</span>
            <span className="font-semibold text-teal-300">
              {isCenterRest
                ? t.warmup.centerRestBanner
                : t.warmup.holdBanner(currentDirLabel)}
            </span>
            <span className="text-zinc-600">·</span>
            <span>{t.common.breatheSteadily}</span>
          </div>
        </div>
      )}

      {phase === 'setup' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                  <Compass className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.warmup.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">{t.warmup.setupDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => speak('warmup_intro')}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-teal-400/30 bg-teal-500/10 px-2.5 py-1.5 text-[11px] font-medium text-teal-200 transition hover:bg-teal-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="space-y-4">
              <StationGuideCard
                title={t.stationGuides.whyTitle}
                benefit={t.stationGuides.warmup.benefit}
                contextNote={returnToCenter ? t.stationGuides.warmup.centerReturnNote : undefined}
                expectation={t.stationGuides.warmup.expectation}
              />

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.warmup.holdDuration}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([3, 5, 8] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setHoldSeconds(s)}
                      className={`rounded-xl border py-2 font-mono text-xs font-semibold transition ${
                        holdSeconds === s
                          ? 'border-teal-400/60 bg-teal-500/15 text-teal-200'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                      }`}
                    >
                      {t.warmup.holdOption(s)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 p-3.5 text-xs">
                <div>
                  <span className="block font-medium text-zinc-200">{t.warmup.bodyScanToggle}</span>
                  <span className="text-[11px] text-zinc-500">{t.warmup.bodyScanToggleDesc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={includeBodyScan}
                  onChange={(e) => setIncludeBodyScan(e.target.checked)}
                  className="h-4 w-4 accent-teal-400"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 p-3.5 text-xs">
                <div>
                  <span className="block font-medium text-zinc-200">
                    {t.warmup.returnToCenterToggle}
                  </span>
                  <span className="text-[11px] text-zinc-500">{t.warmup.returnToCenterDesc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={returnToCenter}
                  onChange={(e) => setReturnToCenter(e.target.checked)}
                  className="h-4 w-4 accent-teal-400"
                />
              </label>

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
                className="flex items-center gap-2 rounded-xl bg-teal-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-teal-300"
              >
                <Play className="h-4 w-4 fill-current" />
                {t.warmup.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
              {t.warmup.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">{t.warmup.summaryTitle}</h2>
            <p className="mt-1 text-xs text-zinc-400">{t.warmup.summaryDesc(holdSeconds)}</p>
            <div className="mt-4">
              <StationInsightCard
                heading={t.stationGuides.insightHeading}
                badgeTone="teal"
                takeaway={t.stationGuides.warmup.takeaway(holdSeconds)}
                nextStepLabel={t.stationGuides.nextStepLabel}
                nextStep={t.stationGuides.warmup.nextStep}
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
                onClick={startSet}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/12 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                <RotateCcw className="h-4 w-4" />
                {t.common.again}
              </button>
              {onCircuitNext && (
                <button
                  type="button"
                  onClick={onCircuitNext}
                  className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
                >
                  {t.common.nextStation}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
