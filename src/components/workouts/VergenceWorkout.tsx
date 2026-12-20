'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Play, RotateCcw, Volume2 } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { playGentleChime, playSoftTick } from '@/lib/audio';
import {
  clamp,
  computeConvergenceTipDistanceCm,
  degToPx,
  formatPhysicalLength,
  separationDegToCm,
} from '@/lib/calibration';
import { formatDuration } from '@/lib/routine';
import type { VergenceMode, VergenceTargetStyle } from '@/lib/types';

type Phase = 'setup' | 'lockon' | 'running' | 'summary';

export interface VergenceWorkoutProps {
  circuitBanner?: React.ReactNode;
  onCircuitNext?: () => void;
}

export function VergenceWorkout({ circuitBanner, onCircuitNext }: VergenceWorkoutProps = {}) {
  const { t, calibration, ppd, ambientHex, logSession, setWorkoutActive, speak, stopSpeech } = useVisionGym();

  const [mode, setMode] = useState<VergenceMode>('convergence');
  const [targetStyle, setTargetStyle] = useState<VergenceTargetStyle>('crosses');
  const [separationDeg, setSeparationDeg] = useState<number>(3.0);
  const [durationSec, setDurationSec] = useState<number>(60);
  const [progressiveRamp, setProgressiveRamp] = useState<boolean>(false);
  const [pointerAssist, setPointerAssist] = useState<boolean>(false);
  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [rockSubMode, setRockSubMode] = useState<'convergence' | 'divergence'>('convergence');
  const [isDrifting, setIsDrifting] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(0);
  const sepRef = useRef<number>(separationDeg);
  const driftStartRef = useRef<number | null>(null);
  const lastRampRef = useRef<number>(0);
  const lastRockFlipRef = useRef<number>(0);
  const finishedRef = useRef(false);

  useEffect(() => {
    sepRef.current = separationDeg;
  }, [separationDeg]);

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
        module: 'vergence',
        startedAt: new Date(startedAtRef.current).toISOString(),
        durationSec,
        reps: 1,
        sets: 1,
        summary: {
          vergenceMode: mode,
          vergenceTargetStyle: targetStyle,
          separationDeg: sepRef.current,
          pointerAssistUsed: pointerAssist && mode !== 'divergence',
          preComfort,
          postComfort: postScore,
        },
      });
      setSavedFlag(true);
    },
    [durationSec, logSession, mode, pointerAssist, preComfort, targetStyle]
  );

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId) void persistSession(sessionId, rating);
    },
    [persistSession, sessionId]
  );

  const triggerDrift = useCallback(() => {
    driftStartRef.current = performance.now();
    setIsDrifting(true);
  }, []);

  const beginTimedHold = useCallback(() => {
    driftStartRef.current = null;
    setIsDrifting(false);
    lastRampRef.current = 0;
    lastRockFlipRef.current = 0;
    setElapsedSec(0);
    startedAtRef.current = Date.now();
    playSoftTick(520);
    setPhase('running');
  }, []);

  const startSet = useCallback(() => {
    finishedRef.current = false;
    lastRampRef.current = 0;
    lastRockFlipRef.current = 0;
    driftStartRef.current = null;
    setIsDrifting(false);
    setRockSubMode(mode === 'divergence' ? 'divergence' : 'convergence');
    setElapsedSec(0);
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    speak(
      pointerAssist && mode !== 'divergence'
        ? 'vergence_pointer_assist'
        : mode === 'rock'
        ? 'vergence_rock_intro'
        : mode === 'divergence'
        ? 'vergence_div_intro'
        : 'vergence_conv_intro'
    );
    setPhase('lockon');
    if (mode === 'divergence') {
      triggerDrift();
    }
  }, [mode, pointerAssist, speak, triggerDrift]);

  useEffect(() => {
    if (phase !== 'running' && phase !== 'lockon') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        driftStartRef.current = null;
        setIsDrifting(false);
        setSeparationDeg((s) => Number(clamp(s - 0.5, 1.5, 12).toFixed(1)));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        driftStartRef.current = null;
        setIsDrifting(false);
        setSeparationDeg((s) => Number(clamp(s + 0.5, 1.5, 12).toFixed(1)));
      } else if (phase === 'lockon' && e.code === 'Space') {
        e.preventDefault();
        beginTimedHold();
      } else if (phase === 'lockon' && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        triggerDrift();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [beginTimedHold, phase, triggerDrift]);

  const activeDir: 'convergence' | 'divergence' = mode === 'rock' ? rockSubMode : mode;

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

    function drawSingleTarget(x: number, y: number, r: number, isLeft: boolean, dpr: number) {
      if (!ctx) return;

      if (targetStyle === 'rings') {
        ctx.strokeStyle = isLeft ? '#f87171' : '#34d399';
        ctx.lineWidth = Math.max(4, 7 * dpr);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();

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
      } else if (targetStyle === 'crosses') {
        // Gottlieb 4-dot anti-suppression doubling cross + stereo inner circle
        const armLen = r * 1.15;
        const armThick = r * 0.56;
        const dotR = Math.max(4 * dpr, r * 0.14);
        const dotDist = r * 0.82;

        // Bold cross fill
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x - armThick / 2, y - armLen, armThick, armLen * 2);
        ctx.fillRect(x - armLen, y - armThick / 2, armLen * 2, armThick);

        // Stereo inner circle slightly offset horizontally for depth pop
        const disp = (activeDir === 'convergence' ? 1 : -1) * (isLeft ? 1 : -1) * r * 0.08;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(2, 3 * dpr);
        ctx.beginPath();
        ctx.arc(x + disp, y, r * 0.22, 0, Math.PI * 2);
        ctx.stroke();

        // Anti-suppression dots: left = top + left, right = bottom + right
        ctx.fillStyle = '#0f172a';
        if (isLeft) {
          ctx.beginPath();
          ctx.arc(x, y - dotDist, dotR, 0, Math.PI * 2);
          ctx.arc(x - dotDist, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(x, y + dotDist, dotR, 0, Math.PI * 2);
          ctx.arc(x + dotDist, y, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Concentric stereo rings
        const disp = (activeDir === 'convergence' ? 1 : -1) * (isLeft ? 1 : -1) * r * 0.12;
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

    function draw(now: number) {
      if (!canvas || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = ambientHex;
      ctx.fillRect(0, 0, w, h);

      let effectiveSepDeg = sepRef.current;
      if (phase === 'lockon' && driftStartRef.current !== null) {
        const dt = (now - driftStartRef.current) / 6000;
        if (dt >= 1) {
          driftStartRef.current = null;
          setIsDrifting(false);
        } else {
          const eased = 1 - Math.pow(1 - Math.max(0, dt), 3);
          effectiveSepDeg = sepRef.current * eased;
        }
      }

      const sepPx = Math.min(degToPx(effectiveSepDeg, ppd), w * 0.65);

      if (targetStyle === 'pearls') {
        // String of Pearls: 7 vertically-arranged paired rings with gliding highlight
        const count = 7;
        const rowGap = Math.min(h * 0.095, 78 * dpr);
        const startY = cy - ((count - 1) * rowGap) / 2;
        const wavePos = phase === 'running' ? 0.5 + 0.5 * Math.sin((now / 1000) * 0.9) : 0.5;
        const activeRow = wavePos * (count - 1);

        for (let i = 0; i < count; i++) {
          const py = startY + i * rowGap;
          const sway = Math.sin((i / (count - 1)) * Math.PI * 2) * 18 * dpr;
          const dist = Math.abs(i - activeRow);
          const isLit = dist < 0.75;
          const pr = (isLit ? 19 : 14) * dpr;
          const scaleSep = sepPx * (0.94 + 0.12 * (i / (count - 1)));

          for (const dir of [-1, 1]) {
            const px = cx + sway + dir * (scaleSep / 2);
            ctx.strokeStyle = isLit
              ? dir === -1
                ? '#f472b6'
                : '#38bdf8'
              : 'rgba(226, 232, 240, 0.5)';
            ctx.lineWidth = Math.max(2, (isLit ? 4 : 2.5) * dpr);
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.stroke();

            if (isLit) {
              ctx.fillStyle = 'rgba(255,255,255,0.22)';
              ctx.beginPath();
              ctx.arc(px, py, pr * 0.35, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      } else {
        const r = clamp(degToPx(1.1, ppd), 28 * dpr, 74 * dpr);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.beginPath();
        ctx.moveTo(cx, cy - r * 2.1);
        ctx.lineTo(cx, cy + r * 2.1);
        ctx.stroke();

        drawSingleTarget(cx - sepPx / 2, cy, r, true, dpr);
        drawSingleTarget(cx + sepPx / 2, cy, r, false, dpr);
      }

      if (phase === 'running') {
        const eSec = (Date.now() - startedAtRef.current) / 1000;
        setElapsedSec(Math.min(durationSec, Math.floor(eSec)));

        if (mode === 'rock' && eSec - lastRockFlipRef.current >= 15) {
          lastRockFlipRef.current = eSec;
          setRockSubMode((prev) => {
            const next = prev === 'convergence' ? 'divergence' : 'convergence';
            speak(next === 'convergence' ? 'vergence_switch_conv' : 'vergence_switch_div');
            return next;
          });
          playSoftTick(460);
        }

        if (progressiveRamp && eSec - lastRampRef.current >= 10) {
          lastRampRef.current = eSec;
          setSeparationDeg((s) => Number(clamp(s + 0.5, 1.5, 12).toFixed(1)));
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
  }, [activeDir, ambientHex, durationSec, mode, persistSession, phase, postComfort, ppd, progressiveRamp, speak, targetStyle]);

  const timeLeft = Math.max(0, durationSec - elapsedSec);
  const hudModeLabel =
    mode === 'rock'
      ? t.vergence.rockPhaseLabel(t.vergence.modes[rockSubMode].title.split(' ')[0])
      : t.vergence.modes[mode].title;

  const bottomCue =
    targetStyle === 'crosses'
      ? t.vergence.cueCrosses
      : targetStyle === 'pearls'
      ? t.vergence.cuePearls
      : activeDir === 'convergence'
      ? t.vergence.cueConvergence
      : t.vergence.cueDivergence;

  const sepCm = separationDegToCm(separationDeg, calibration.viewingDistanceCm);
  const tipDistCm = computeConvergenceTipDistanceCm(calibration.viewingDistanceCm, sepCm);
  const tipDistLabel = formatPhysicalLength(tipDistCm, calibration.unitSystem);

  return (
    <WorkoutShell
      title={t.vergence.shellTitle}
      phaseLabel={t.vergence.phaseLabel}
      accentColor="#f472b6"
      isRunning={phase === 'running'}
      musicMood="deep-focus"
      circuitBanner={circuitBanner}
      hudStats={
        <>
          <span>
            {t.vergence.hudMode} <strong className="text-pink-300">{hudModeLabel}</strong>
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

      {phase === 'lockon' && (
        <div className="pointer-events-auto fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
          <div className="w-full max-w-2xl rounded-2xl border border-pink-400/25 bg-black/78 p-4 shadow-2xl backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-pink-400/40 bg-pink-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-pink-200">
                  {t.vergence.lockOnKicker}
                </span>
                {isDrifting && (
                  <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-medium text-sky-200">
                    {t.vergence.driftingStatus}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                {activeDir === 'convergence' && (
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                    {t.vergence.pointerAssistReadout(tipDistLabel)}
                  </span>
                )}
                <span className="text-pink-300">{t.vergence.sepHint(separationDeg.toFixed(1))}</span>
              </div>
            </div>

            <ol className="mt-2.5 grid grid-cols-1 gap-1.5 text-[11px] leading-snug text-zinc-200 sm:grid-cols-3">
              {(activeDir === 'divergence'
                ? t.vergence.lockOnStepsDiv
                : t.vergence.lockOnStepsConv
              ).map((step, idx) => (
                <li key={idx} className="rounded-lg border border-white/8 bg-white/4 px-2.5 py-1.5">
                  <span className="mr-1 font-mono font-bold text-pink-300">{idx + 1}.</span>
                  {step}
                </li>
              ))}
            </ol>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerDrift}
                  className="rounded-lg border border-sky-400/35 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-200 transition hover:bg-sky-500/20"
                >
                  {t.vergence.driftBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    driftStartRef.current = null;
                    setIsDrifting(false);
                    setPhase('setup');
                  }}
                  className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/5"
                >
                  {t.vergence.backToSetup}
                </button>
              </div>
              <button
                type="button"
                onClick={beginTimedHold}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-400 px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-300"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {t.vergence.lockOnStartBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'running' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
          <div className="flex flex-wrap items-center justify-center gap-3 rounded-full border border-white/10 bg-black/65 px-4 py-1.5 text-xs text-zinc-300 backdrop-blur-md">
            {mode === 'rock' && (
              <span className="rounded bg-pink-500/20 px-2 py-0.5 font-semibold text-pink-200">
                {hudModeLabel}
              </span>
            )}
            {pointerAssist && activeDir === 'convergence' && (
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono font-semibold text-emerald-200">
                {t.vergence.pointerAssistReadout(tipDistLabel)}
              </span>
            )}
            <span>{bottomCue}</span>
            <span className="text-zinc-600">·</span>
            <span className="font-mono text-pink-300">
              {t.vergence.sepHint(separationDeg.toFixed(1))}
            </span>
          </div>
        </div>
      )}

      {phase === 'setup' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-500/15 text-pink-300">
                  <Eye className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.vergence.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">{t.vergence.setupDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  speak(
                    mode === 'rock'
                      ? 'vergence_rock_intro'
                      : mode === 'divergence'
                      ? 'vergence_div_intro'
                      : 'vergence_conv_intro'
                  )
                }
                className="flex shrink-0 items-center gap-1 rounded-lg border border-pink-400/30 bg-pink-500/10 px-2.5 py-1.5 text-[11px] font-medium text-pink-200 transition hover:bg-pink-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="space-y-4">
              <StationGuideCard
                title={t.stationGuides.whyTitle}
                benefit={t.stationGuides.vergence.benefit}
                contextNote={t.stationGuides.vergence.modeContext[mode]}
                extraNote={
                  mode !== 'divergence' && pointerAssist
                    ? t.stationGuides.vergence.pointerAssistNote
                    : undefined
                }
                expectation={t.stationGuides.vergence.expectation}
              />

              <div className="rounded-xl border border-pink-400/20 bg-black/35 p-3">
                <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-pink-200">{t.vergence.previewTitle}</span>
                  <span className="text-zinc-500">2 → 3</span>
                </div>
                <div className="grid grid-cols-[1fr_auto_1.25fr] items-center gap-2">
                  <div className="rounded-lg border border-white/8 bg-black/40 px-2 py-2 text-center">
                    <svg viewBox="0 0 88 32" className="mx-auto h-7 w-20" aria-hidden="true">
                      <g fill="#cbd5e1" opacity="0.85">
                        <rect x="20" y="6" width="5" height="20" rx="1" />
                        <rect x="12.5" y="13.5" width="20" height="5" rx="1" />
                        <circle cx="22.5" cy="9.5" r="1.4" fill="#0f172a" />
                        <circle cx="16" cy="16" r="1.4" fill="#0f172a" />

                        <rect x="63" y="6" width="5" height="20" rx="1" />
                        <rect x="55.5" y="13.5" width="20" height="5" rx="1" />
                        <circle cx="65.5" cy="22.5" r="1.4" fill="#0f172a" />
                        <circle cx="72" cy="16" r="1.4" fill="#0f172a" />
                      </g>
                    </svg>
                    <p className="mt-1 text-[10px] text-zinc-400">{t.vergence.previewBefore}</p>
                  </div>

                  <span className="font-mono text-sm text-pink-300">→</span>

                  <div className="rounded-lg border border-emerald-400/25 bg-emerald-500/5 px-2 py-2 text-center">
                    <svg viewBox="0 0 112 32" className="mx-auto h-7 w-24" aria-hidden="true">
                      {/* Faint left ghost */}
                      <g fill="#cbd5e1" opacity="0.3">
                        <rect x="14" y="6" width="5" height="20" rx="1" />
                        <rect x="6.5" y="13.5" width="20" height="5" rx="1" />
                      </g>
                      {/* Crisp fused center cross with ALL 4 dots */}
                      <circle cx="56" cy="16" r="14" fill="rgba(52,211,153,0.16)" />
                      <g fill="#f8fafc">
                        <rect x="53.5" y="6" width="5" height="20" rx="1" />
                        <rect x="46" y="13.5" width="20" height="5" rx="1" />
                      </g>
                      <g fill="#0f172a">
                        <circle cx="56" cy="9.5" r="1.4" />
                        <circle cx="56" cy="22.5" r="1.4" />
                        <circle cx="49.5" cy="16" r="1.4" />
                        <circle cx="62.5" cy="16" r="1.4" />
                      </g>
                      {/* Faint right ghost */}
                      <g fill="#cbd5e1" opacity="0.3">
                        <rect x="93" y="6" width="5" height="20" rx="1" />
                        <rect x="85.5" y="13.5" width="20" height="5" rx="1" />
                      </g>
                    </svg>
                    <p className="mt-1 text-[10px] font-medium text-emerald-200">
                      {t.vergence.previewAfter}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-zinc-400">
                  {t.vergence.previewHint}
                </p>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.vergence.fusionMode}
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(['convergence', 'divergence', 'rock'] as VergenceMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        mode === m
                          ? m === 'divergence'
                            ? 'border-sky-400/60 bg-sky-500/15 text-white'
                            : 'border-pink-400/60 bg-pink-500/15 text-white'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                      }`}
                    >
                      <p className="text-xs font-semibold">{t.vergence.modes[m].title}</p>
                      <p className="mt-0.5 text-[10px] opacity-80">{t.vergence.modes[m].desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.vergence.targetStyle}
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {(['crosses', 'pearls', 'rings', 'diamonds', 'concentric'] as VergenceTargetStyle[]).map(
                    (id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTargetStyle(id)}
                        className={`rounded-xl border px-2 py-2 text-[11px] font-medium transition ${
                          targetStyle === id
                            ? 'border-pink-400/60 bg-pink-500/15 text-pink-200'
                            : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                        }`}
                      >
                        {t.vergence.styles[id]}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium text-zinc-300">{t.vergence.separation}</span>
                  <span className="font-mono text-pink-300">{separationDeg.toFixed(1)}°</span>
                </div>
                <input
                  type="range"
                  min="1.5"
                  max="12"
                  step="0.5"
                  value={separationDeg}
                  onChange={(e) => setSeparationDeg(parseFloat(e.target.value))}
                  className="w-full"
                />
                {mode !== 'convergence' && sepCm > 5.8 && (
                  <p className="mt-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1.5 text-[10px] leading-snug text-amber-200">
                    {t.vergence.ipdWarning(sepCm.toFixed(1))}
                  </p>
                )}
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

              {mode !== 'divergence' && (
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-emerald-400/25 bg-emerald-500/5 px-3.5 py-2.5 text-xs">
                  <div>
                    <span className="block font-semibold text-emerald-200">
                      {t.vergence.pointerAssistToggle}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      {pointerAssist
                        ? t.vergence.pointerAssistReadout(tipDistLabel)
                        : t.vergence.pointerAssistDesc}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={pointerAssist}
                    onChange={(e) => setPointerAssist(e.target.checked)}
                    className="h-4 w-4 accent-emerald-400"
                  />
                </label>
              )}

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
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-pink-300">
              {t.vergence.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">{t.vergence.modes[mode].title}</h2>
            <p className="mt-1 text-xs text-zinc-400">
              {t.vergence.summaryDesc(
                durationSec,
                separationDeg.toFixed(1),
                t.vergence.styles[targetStyle]
              )}
            </p>
            <div className="mt-4">
              <StationInsightCard
                heading={t.stationGuides.insightHeading}
                badgeTone="rose"
                takeaway={t.stationGuides.vergence.takeaway(
                  t.vergence.modes[mode].title,
                  durationSec,
                  separationDeg.toFixed(1)
                )}
                nextStepLabel={t.stationGuides.nextStepLabel}
                nextStep={t.stationGuides.vergence.nextStep}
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
