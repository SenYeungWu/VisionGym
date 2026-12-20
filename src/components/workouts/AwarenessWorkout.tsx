'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Play, Radar, RotateCcw, Volume2 } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { clamp, eccentricityDegToPx } from '@/lib/calibration';
import { createGaborImageData } from '@/lib/gabor';
import { interpretAwarenessResult } from '@/lib/interpretation';
import type { AwarenessStimulusType, EccentricityBandStat } from '@/lib/types';

type Phase = 'setup' | 'running' | 'summary';
type Side = 'left' | 'right';
type Band = 'near' | 'mid' | 'far';

const CENTRAL_CHARS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'M', 'P', 'R', 'T', '3', '4', '7', '8'];
const TARGET_CHAR = 'X';

interface PeripheralEvent {
  side: Side;
  band: Band;
  eccentricityDeg: number;
  onset: number;
  durationMs: number;
  shape: 'ring' | 'diamond' | 'triangle';
  responded: boolean;
  hit: boolean;
}

interface BandCounter {
  hits: number;
  total: number;
}

export function AwarenessWorkout() {
  const {
    t,
    calibration,
    ppd,
    maxSafeEccentricityDeg,
    ambientHex,
    ageGroup,
    setCalibrationOpen,
    logSession,
    setWorkoutActive,
    speak,
    stopSpeech,
  } = useVisionGym();

  const [stimulusType, setStimulusType] = useState<AwarenessStimulusType>('shapes');
  const [totalFlashes, setTotalFlashes] = useState<number>(18);
  const [gaborContrast, setGaborContrast] = useState<number>(0.22);

  const [phase, setPhase] = useState<Phase>('setup');
  const [configOpen, setConfigOpen] = useState(false);
  const [flashCount, setFlashCount] = useState(0);
  const [periphHits, setPeriphHits] = useState(0);
  const [centralHits, setCentralHits] = useState(0);
  const [centralTotal, setCentralTotal] = useState(0);
  const [bandStats, setBandStats] = useState<EccentricityBandStat[]>([]);
  const [savedFlag, setSavedFlag] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(0);
  const centralCharRef = useRef<string>('A');
  const centralIsTargetRef = useRef<boolean>(false);
  const centralRespondedRef = useRef<boolean>(false);
  const centralCountersRef = useRef<{ hits: number; total: number }>({ hits: 0, total: 0 });
  const peripheralRef = useRef<PeripheralEvent | null>(null);
  const bandCountersRef = useRef<Record<Band, BandCounter>>({
    near: { hits: 0, total: 0 },
    mid: { hits: 0, total: 0 },
    far: { hits: 0, total: 0 },
  });
  const flashesIssuedRef = useRef<number>(0);
  const feedbackRef = useRef<{ text: string; color: string; until: number } | null>(null);
  const gaborCacheRef = useRef<ImageData | null>(null);
  const finishedRef = useRef(false);

  const bandAngles = useMemo(() => {
    const maxSafe = Math.max(18, Math.floor(maxSafeEccentricityDeg - 1));
    return {
      near: Math.round(clamp(maxSafe * 0.36, 8, 14)),
      mid: Math.round(clamp(maxSafe * 0.68, 14, 26)),
      far: maxSafe,
    };
  }, [maxSafeEccentricityDeg]);

  const bgLuminanceByte = stimulusType === 'gabor' ? 128 : Math.round(clamp(calibration.ambientLuminance, 0.05, 0.5) * 255);
  const bgHex = stimulusType === 'gabor' ? '#808080' : ambientHex;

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

  const finishSet = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('summary');

    const counters = bandCountersRef.current;
    const stats: EccentricityBandStat[] = (['near', 'mid', 'far'] as Band[]).map((band) => {
      const c = counters[band];
      return {
        band,
        label: band === 'near' ? t.awareness.bandNear : band === 'mid' ? t.awareness.bandMid : t.awareness.bandFar,
        eccentricityDeg: bandAngles[band],
        hits: c.hits,
        total: c.total,
        hitRatePct: c.total > 0 ? Math.round((c.hits / c.total) * 100) : 0,
      };
    });

    const totalHits = stats.reduce((s, b) => s + b.hits, 0);
    const totalAttempts = stats.reduce((s, b) => s + b.total, 0);
    const periphRate = totalAttempts > 0 ? Math.round((totalHits / totalAttempts) * 100) : 0;
    const cCounters = centralCountersRef.current;
    const centralAcc =
      cCounters.total > 0 ? Math.round((cCounters.hits / cCounters.total) * 100) : 100;
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

    setBandStats(stats);
    setPeriphHits(totalHits);
    setCentralHits(cCounters.hits);
    setCentralTotal(cCounters.total);

    await logSession({
      id: `awareness-${Date.now()}`,
      module: 'awareness',
      startedAt: new Date(startedAtRef.current).toISOString(),
      durationSec,
      reps: totalAttempts,
      sets: 1,
      summary: {
        stimulusType,
        peripheralHitRatePct: periphRate,
        centralAccuracyPct: centralAcc,
        eccentricityStats: stats,
      },
    });
    setSavedFlag(true);
  }, [bandAngles, logSession, stimulusType, t.awareness.bandFar, t.awareness.bandMid, t.awareness.bandNear]);

  const startSet = useCallback(() => {
    flashesIssuedRef.current = 0;
    bandCountersRef.current = {
      near: { hits: 0, total: 0 },
      mid: { hits: 0, total: 0 },
      far: { hits: 0, total: 0 },
    };
    centralCountersRef.current = { hits: 0, total: 0 };
    centralCharRef.current = CENTRAL_CHARS[0];
    centralIsTargetRef.current = false;
    centralRespondedRef.current = false;
    peripheralRef.current = null;
    gaborCacheRef.current = null;
    finishedRef.current = false;

    setFlashCount(0);
    setPeriphHits(0);
    setCentralHits(0);
    setCentralTotal(0);
    setBandStats([]);
    setSavedFlag(false);
    setConfigOpen(false);
    startedAtRef.current = Date.now();
    speak('awareness_intro');
    setPhase('running');
  }, [speak]);

  // Central character cycling & peripheral flash scheduler
  useEffect(() => {
    if (phase !== 'running') return;

    const centralInterval = setInterval(() => {
      // Score previous un-responded target miss
      if (centralIsTargetRef.current && !centralRespondedRef.current) {
        centralCountersRef.current.total += 1;
        setCentralTotal(centralCountersRef.current.total);
      }

      const isTarget = Math.random() < 0.24;
      centralIsTargetRef.current = isTarget;
      centralRespondedRef.current = false;
      centralCharRef.current = isTarget
        ? TARGET_CHAR
        : CENTRAL_CHARS[Math.floor(Math.random() * CENTRAL_CHARS.length)];
    }, 1250);

    let flashTimer: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    function queueFlash() {
      if (!active) return;
      const delay = 1400 + Math.random() * 1400;
      flashTimer = setTimeout(() => {
        if (!active) return;
        if (flashesIssuedRef.current >= totalFlashes) {
          void finishSet();
          return;
        }

        const bands: Band[] = ['near', 'mid', 'far'];
        const band = bands[flashesIssuedRef.current % 3];
        const side: Side = Math.random() < 0.5 ? 'left' : 'right';
        const shapes: ('ring' | 'diamond' | 'triangle')[] = ['ring', 'diamond', 'triangle'];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];

        bandCountersRef.current[band].total += 1;
        flashesIssuedRef.current += 1;
        setFlashCount(flashesIssuedRef.current);

        peripheralRef.current = {
          side,
          band,
          eccentricityDeg: bandAngles[band],
          onset: performance.now(),
          durationMs: 1150,
          shape,
          responded: false,
          hit: false,
        };

        if (flashesIssuedRef.current >= totalFlashes) {
          flashTimer = setTimeout(() => {
            if (active) void finishSet();
          }, 1450);
        } else {
          queueFlash();
        }
      }, delay);
    }

    queueFlash();

    return () => {
      active = false;
      clearInterval(centralInterval);
      if (flashTimer) clearTimeout(flashTimer);
    };
  }, [bandAngles, finishSet, phase, totalFlashes]);

  // Keyboard listener: Space = central target 'X', ArrowLeft/ArrowRight = peripheral flash side
  useEffect(() => {
    if (phase !== 'running') return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.code === 'Space') {
        e.preventDefault();
        if (centralRespondedRef.current) return;
        centralRespondedRef.current = true;
        if (centralIsTargetRef.current) {
          centralCountersRef.current.hits += 1;
          centralCountersRef.current.total += 1;
          setCentralHits(centralCountersRef.current.hits);
          setCentralTotal(centralCountersRef.current.total);
          feedbackRef.current = { text: t.awareness.centerHit, color: '#34d399', until: performance.now() + 400 };
        } else {
          feedbackRef.current = { text: t.awareness.notX, color: '#fb7185', until: performance.now() + 350 };
        }
        return;
      }

      let side: Side | null = null;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') side = 'left';
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') side = 'right';
      if (!side) return;
      e.preventDefault();

      const ev = peripheralRef.current;
      if (!ev || ev.responded || performance.now() - ev.onset > ev.durationMs + 250) return;
      ev.responded = true;

      if (ev.side === side) {
        ev.hit = true;
        bandCountersRef.current[ev.band].hits += 1;
        setPeriphHits((h) => h + 1);
        feedbackRef.current = { text: `${ev.band.toUpperCase()} ✓`, color: '#a78bfa', until: performance.now() + 450 };
      } else {
        feedbackRef.current = { text: t.awareness.wrongSide, color: '#fb7185', until: performance.now() + 450 };
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, t.awareness.centerHit, t.awareness.notX, t.awareness.wrongSide]);

  // Canvas rendering loop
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
      gaborCacheRef.current = null;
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

      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, w, h);

      // Draw faint eccentricity zone markers across full 32:9 width
      const lineStroke = stimulusType === 'gabor' ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.06)';
      ctx.strokeStyle = lineStroke;
      ctx.lineWidth = Math.max(1, dpr);
      for (const deg of [bandAngles.near, bandAngles.mid, bandAngles.far]) {
        const rawOff = eccentricityDegToPx(deg, calibration);
        const off = Math.min(Math.abs(rawOff), w / 2 - 48 * dpr);
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(cx + dir * off, cy, 4 * dpr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Central fixation badge & changing character
      const boxSize = 72 * dpr;
      ctx.fillStyle = stimulusType === 'gabor' ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.06)';
      ctx.strokeStyle =
        stimulusType === 'gabor' ? 'rgba(0,0,0,0.32)' : 'rgba(167, 139, 250, 0.35)';
      ctx.lineWidth = Math.max(1.5, 2 * dpr);
      ctx.beginPath();
      ctx.arc(cx, cy, boxSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const char = phase === 'running' ? centralCharRef.current : '+';
      ctx.font = `700 ${Math.round(34 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle =
        stimulusType === 'gabor'
          ? '#111827'
          : centralIsTargetRef.current && phase === 'running'
          ? '#f5f3ff'
          : '#e5e7eb';
      ctx.fillText(char, cx, cy + 1 * dpr);

      // Active peripheral flash
      const ev = peripheralRef.current;
      if (phase === 'running' && ev && !ev.responded) {
        const age = performance.now() - ev.onset;
        if (age >= 0 && age <= ev.durationMs) {
          const dir = ev.side === 'left' ? -1 : 1;
          const rawOff = eccentricityDegToPx(ev.eccentricityDeg, calibration);
          const off = Math.min(Math.abs(rawOff), w / 2 - 70 * dpr);
          const px = cx + dir * off;
          const py = cy + (ev.band === 'far' ? -30 * dpr : ev.band === 'mid' ? 30 * dpr : 0);

          if (stimulusType === 'gabor') {
            if (!gaborCacheRef.current) {
              const wavelengthPx = Math.max(6, ppd / 3); // 3 CPD peripheral patch
              const sizePx = Math.round(clamp(ppd * 2.2, 64, 160));
              gaborCacheRef.current = createGaborImageData(ctx, {
                sizePx,
                wavelengthPx,
                sigmaPx: sizePx * 0.2,
                orientationDeg: 25,
                contrast: gaborContrast,
                meanLuminance: bgLuminanceByte,
              });
            }
            const gImg = gaborCacheRef.current;
            ctx.putImageData(
              gImg,
              Math.round(px - gImg.width / 2),
              Math.round(py - gImg.height / 2)
            );
          } else {
            const r = 24 * dpr;
            ctx.strokeStyle = '#a78bfa';
            ctx.fillStyle = 'rgba(167, 139, 250, 0.22)';
            ctx.lineWidth = Math.max(2.5, 3 * dpr);

            if (ev.shape === 'ring') {
              ctx.beginPath();
              ctx.arc(px, py, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else if (ev.shape === 'diamond') {
              ctx.beginPath();
              ctx.moveTo(px, py - r * 1.15);
              ctx.lineTo(px + r * 1.15, py);
              ctx.lineTo(px, py + r * 1.15);
              ctx.lineTo(px - r * 1.15, py);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.moveTo(px, py - r * 1.15);
              ctx.lineTo(px + r * 1.1, py + r * 0.9);
              ctx.lineTo(px - r * 1.1, py + r * 0.9);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }
        }
      }

      // Brief feedback text below center circle
      if (feedbackRef.current && performance.now() < feedbackRef.current.until) {
        ctx.font = `600 ${Math.round(14 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.fillStyle = feedbackRef.current.color;
        ctx.fillText(feedbackRef.current.text, cx, cy + 62 * dpr);
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [bandAngles, bgHex, bgLuminanceByte, calibration, gaborContrast, phase, ppd, stimulusType]);

  return (
    <WorkoutShell
      title={t.awareness.shellTitle}
      phaseLabel={t.awareness.phaseLabel}
      accentColor="#a78bfa"
      isRunning={phase === 'running'}
      musicMood="crisp-pulse"
      configOpen={configOpen}
      onToggleConfig={phase === 'running' ? () => setConfigOpen((o) => !o) : undefined}
      hudStats={
        <>
          <span>
            {t.awareness.hudFlashes} <strong className="text-white">{flashCount}</strong>/{totalFlashes}
          </span>
          <span>
            {t.awareness.hudPeriph} <strong className="text-violet-300">{periphHits}</strong>
          </span>
          <span>
            {t.awareness.hudCenter} <strong className="text-emerald-300">{centralHits}/{centralTotal}</strong>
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
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
                  <Radar className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.awareness.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">{t.awareness.setupDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => speak('awareness_intro')}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-violet-400/30 bg-violet-500/10 px-2.5 py-1.5 text-[11px] font-medium text-violet-200 transition hover:bg-violet-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-zinc-300">
              <div className="flex items-center gap-2">
                <kbd className="rounded bg-white/10 px-2 py-0.5 font-mono text-white">Space</kbd>
                <span>
                  {t.awareness.whenCenterShows}{' '}
                  <strong className="text-violet-300">{TARGET_CHAR}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">← / →</kbd>
                <span>{t.awareness.forPeripheralSide}</span>
              </div>
            </div>

            <div className="space-y-4">
              <StationGuideCard
                title={t.stationGuides.whyTitle}
                benefit={t.stationGuides.awareness.benefit}
                contextNote={t.stationGuides.awareness.stimulusContext[stimulusType]}
                expectation={t.stationGuides.awareness.expectation}
              />

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.awareness.peripheralStimulus}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStimulusType('shapes')}
                    className={`rounded-xl border p-3 text-left transition ${
                      stimulusType === 'shapes'
                        ? 'border-violet-400/60 bg-violet-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.awareness.shapesTitle}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">{t.awareness.shapesDesc}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStimulusType('gabor')}
                    className={`rounded-xl border p-3 text-left transition ${
                      stimulusType === 'gabor'
                        ? 'border-violet-400/60 bg-violet-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.awareness.gaborTitle}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">{t.awareness.gaborDesc}</p>
                  </button>
                </div>
              </div>

              {stimulusType === 'gabor' && (
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-zinc-300">{t.awareness.gaborContrast}</span>
                    <span className="font-mono text-violet-300">
                      {Math.round(gaborContrast * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.08"
                    max="0.60"
                    step="0.02"
                    value={gaborContrast}
                    onChange={(e) => setGaborContrast(parseFloat(e.target.value))}
                    className="w-full"
                  />
                </div>
              )}

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.awareness.eccBands}
                </span>
                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  <div className="rounded-lg border border-white/8 bg-black/30 p-2 text-center">
                    <span className="block text-[10px] text-zinc-500">{t.awareness.bandNear}</span>
                    <span className="text-zinc-200">±{bandAngles.near}°</span>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-black/30 p-2 text-center">
                    <span className="block text-[10px] text-zinc-500">{t.awareness.bandMid}</span>
                    <span className="text-zinc-200">±{bandAngles.mid}°</span>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-black/30 p-2 text-center">
                    <span className="block text-[10px] text-zinc-500">{t.awareness.bandFar}</span>
                    <span className="text-violet-300">±{bandAngles.far}°</span>
                  </div>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  {t.awareness.totalFlashes}
                </span>
                <div className="flex gap-1.5">
                  {[12, 18, 24].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTotalFlashes(n)}
                      className={`flex-1 rounded-lg border py-1.5 font-mono text-xs transition ${
                        totalFlashes === n
                          ? 'border-violet-400/60 bg-violet-500/15 text-violet-200'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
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
                className="flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-violet-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {phase === 'running' ? t.awareness.restartBtn : t.awareness.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'running' && !configOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center">
          <div className="flex items-center gap-3 rounded-full border border-white/10 bg-black/60 px-4 py-1.5 text-xs text-zinc-300 backdrop-blur-md">
            <Eye className="h-3.5 w-3.5 text-violet-300" />
            <span>
              {t.awareness.bottomCenterCue} <strong className="text-violet-300">{TARGET_CHAR}</strong>
            </span>
            <span className="text-zinc-600">·</span>
            <span>{t.awareness.bottomPeriphCue}</span>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">
              {t.awareness.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">{t.awareness.summaryTitle}</h2>

            <div className="mt-4 space-y-3">
              {bandStats.map((stat) => (
                <div key={stat.band}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-zinc-300">
                      {stat.label} (±{stat.eccentricityDeg}°)
                    </span>
                    <span className="font-mono text-violet-300">
                      {stat.hitRatePct}% ({stat.hits}/{stat.total})
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-violet-400 transition-all"
                      style={{ width: `${stat.hitRatePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/8 bg-black/30 px-4 py-2.5 text-xs">
              <span className="text-zinc-400">{t.awareness.centralVigilance}</span>
              <span className="font-mono font-semibold text-emerald-300">
                {centralTotal > 0 ? `${Math.round((centralHits / centralTotal) * 100)}%` : '100%'} (
                {centralHits}/{centralTotal})
              </span>
            </div>

            {(() => {
              const totalPeriph = bandStats.reduce((sum, s) => sum + s.total, 0);
              const totalHits = bandStats.reduce((sum, s) => sum + s.hits, 0);
              const periphPct = totalPeriph > 0 ? Math.round((totalHits / totalPeriph) * 100) : 0;
              const farStat = bandStats.find((s) => s.band === 'far');
              const farPct = farStat ? farStat.hitRatePct : periphPct;
              const centralPct =
                centralTotal > 0 ? Math.round((centralHits / centralTotal) * 100) : 100;
              const insight = interpretAwarenessResult({
                periphAccPct: periphPct,
                farAccPct: farPct,
                centralAccPct: centralPct,
                stimulusType,
                ageGroup,
              });
              return (
                <div className="mt-4">
                  <StationInsightCard
                    heading={t.stationGuides.insightHeading}
                    badgeLabel={t.stationGuides.bands[insight.band]}
                    badgeTone={
                      insight.band === 'sharp'
                        ? 'emerald'
                        : insight.band === 'solid'
                        ? 'violet'
                        : 'sky'
                    }
                    takeaway={t.stationGuides.awareness.takeaway(periphPct, centralPct)}
                    benchmark={insight.benchmark}
                    benchmarkLabel={
                      ageGroup !== 'none'
                        ? t.stationGuides.typicalRangeLabel(
                            t.calibration.ageGroupLabels[ageGroup]
                          )
                        : undefined
                    }
                    youLabel={t.stationGuides.youLabel}
                    benchmarkPrompt={
                      ageGroup === 'none'
                        ? {
                            text: t.stationGuides.benchmarkPromptText,
                            actionLabel: t.stationGuides.benchmarkPromptAction,
                            onAction: () => setCalibrationOpen(true),
                          }
                        : undefined
                    }
                    nextStepLabel={t.stationGuides.nextStepLabel}
                    nextStep={t.stationGuides.awareness.nextActions[insight.nextAction]}
                    footnote={t.stationGuides.conditioningNote}
                  />
                </div>
              );
            })()}

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="flex-1 rounded-xl border border-white/12 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                {t.awareness.adjustSettings}
              </button>
              <button
                type="button"
                onClick={startSet}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-violet-400"
              >
                <RotateCcw className="h-4 w-4" />
                {t.common.runAgain}
              </button>
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
