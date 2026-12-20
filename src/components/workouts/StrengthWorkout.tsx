'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Dumbbell, Info, Play, RotateCcw, Sparkles, TrendingUp, Volume2 } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { BenchmarkRangeBar } from '@/components/BenchmarkRangeBar';
import { useVisionGym } from '@/context/VisionGymContext';
import { clamp, cpdToPixelsPerCycle, isNyquistSafe } from '@/lib/calibration';
import { drawGaborWithOptionalFlankers } from '@/lib/gabor';
import {
  computeStrengthProgress,
  interpretStrengthResult,
  type StrengthBand,
  type StrengthInterpretation,
} from '@/lib/interpretation';
import { AdaptiveStaircase, type StaircaseTrial } from '@/lib/staircase';

type Phase = 'setup' | 'running' | 'summary';
type Tilt = 'left' | 'right'; // -45 deg vs +45 deg

const CPD_OPTIONS = [3, 6, 12] as const;
const TARGET_REVERSALS = 8;
const MAX_TRIALS = 42;
const MIN_CONTRAST = 0.004;

const BAND_BADGE_STYLES: Record<StrengthBand, string> = {
  building: 'border-sky-400/35 bg-sky-500/15 text-sky-200',
  solid: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
  sharp: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  high: 'border-teal-300/40 bg-teal-400/15 text-teal-100',
};

export function StrengthWorkout() {
  const {
    t,
    calibration,
    ppd,
    ambientHex,
    ageGroup,
    setCalibrationOpen,
    contrastThresholds,
    logSession,
    logContrastThreshold,
    setWorkoutActive,
    speak,
    stopSpeech,
  } = useVisionGym();

  const [spatialFrequencyCpd, setSpatialFrequencyCpd] = useState<3 | 6 | 12>(6);
  const [flankersEnabled, setFlankersEnabled] = useState<boolean>(false);
  const [useNeutralGray, setUseNeutralGray] = useState<boolean>(true);
  const [initialContrast, setInitialContrast] = useState<number>(0.25);

  const [phase, setPhase] = useState<Phase>('setup');
  const [configOpen, setConfigOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(true);
  const [trialCount, setTrialCount] = useState(0);
  const [reversals, setReversals] = useState(0);
  const [currentContrast, setCurrentContrast] = useState(initialContrast);
  const [history, setHistory] = useState<StaircaseTrial[]>([]);
  const [lastResult, setLastResult] = useState<'correct' | 'wrong' | null>(null);
  const [finalThreshold, setFinalThreshold] = useState<number | null>(null);
  const [interpretation, setInterpretation] = useState<StrengthInterpretation | null>(null);
  const [savedFlag, setSavedFlag] = useState(false);
  const [stimulusVisible, setStimulusVisible] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const staircaseRef = useRef<AdaptiveStaircase | null>(null);
  const currentTiltRef = useRef<Tilt>('right');
  const awaitingResponseRef = useRef<boolean>(false);
  const startedAtRef = useRef<number>(0);
  const stimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bgLuminanceByte = useNeutralGray
    ? 128
    : Math.round(clamp(calibration.ambientLuminance, 0.05, 0.5) * 255);
  const bgHex = useNeutralGray ? '#808080' : ambientHex;

  const nyquistOk = isNyquistSafe(spatialFrequencyCpd, ppd);
  const wavelengthPx = cpdToPixelsPerCycle(spatialFrequencyCpd, ppd);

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

  const clearTimer = useCallback(() => {
    if (stimTimerRef.current) {
      clearTimeout(stimTimerRef.current);
      stimTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const renderCanvas = useCallback(
    (showPatch: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      const cx = Math.round(w / 2);
      const cy = Math.round(h / 2);

      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, w, h);

      // Subtle dark/light fixation ring
      const guideColor = useNeutralGray ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.28)';
      ctx.strokeStyle = guideColor;
      ctx.lineWidth = Math.max(1.5, 1.5 * dpr);

      if (!showPatch) {
        // Fixation cross before patch presentation
        const s = 10 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx - s, cy);
        ctx.lineTo(cx + s, cy);
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx, cy + s);
        ctx.stroke();
        return;
      }

      const sc = staircaseRef.current;
      const contrast = sc ? sc.currentContrast : initialContrast;

      // Exact physical-pixel Gabor rendering via putImageData
      const patchSizePx = Math.round(clamp(wavelengthPx * 5.2, 64, 340));
      const sigmaPx = Math.max(8, wavelengthPx * 0.72);
      const orientationDeg = currentTiltRef.current === 'left' ? -45 : 45;

      drawGaborWithOptionalFlankers(
        ctx,
        cx,
        cy,
        {
          sizePx: patchSizePx,
          wavelengthPx,
          sigmaPx,
          orientationDeg,
          contrast,
          meanLuminance: bgLuminanceByte,
          phaseRad: 0,
          dither: true,
        },
        flankersEnabled,
        0.65,
        3.0
      );

      // Very delicate outer circle marker so observer knows where to fixate
      ctx.strokeStyle = useNeutralGray ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, patchSizePx * 0.52, 0, Math.PI * 2);
      ctx.stroke();
    },
    [bgHex, bgLuminanceByte, flankersEnabled, initialContrast, useNeutralGray, wavelengthPx]
  );

  // Resize canvas to full viewport physical pixels
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    function resize() {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      renderCanvas(phase === 'running' && stimulusVisible);
    }

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [phase, renderCanvas, stimulusVisible]);

  // Redraw whenever visibility or settings update
  useEffect(() => {
    renderCanvas(phase === 'running' && stimulusVisible);
  }, [phase, renderCanvas, stimulusVisible]);

  const presentNextTrial = useCallback(() => {
    clearTimer();
    awaitingResponseRef.current = false;
    setStimulusVisible(false);

    stimTimerRef.current = setTimeout(() => {
      currentTiltRef.current = Math.random() < 0.5 ? 'left' : 'right';
      setStimulusVisible(true);
      awaitingResponseRef.current = true;
    }, 420);
  }, [clearTimer]);

  const finishSet = useCallback(async () => {
    clearTimer();
    const sc = staircaseRef.current;
    if (!sc) return;

    const threshold = sc.getThreshold();
    const sensitivity = Math.round((1 / Math.max(0.001, threshold)) * 10) / 10;
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    const recordedAt = new Date().toISOString();

    const resultInterpretation = interpretStrengthResult({
      thresholdContrast: threshold,
      contrastSensitivity: sensitivity,
      spatialFrequencyCpd,
      flankersEnabled,
      reversals: sc.reversalCount,
      targetReversals: TARGET_REVERSALS,
      trials: sc.trials.length,
      maxTrials: MAX_TRIALS,
      minContrast: MIN_CONTRAST,
      ageGroup,
      priorRecords: contrastThresholds,
    });

    setFinalThreshold(threshold);
    setInterpretation(resultInterpretation);
    setStimulusVisible(false);
    setPhase('summary');

    await Promise.all([
      logSession({
        id: `strength-${Date.now()}`,
        module: 'strength',
        startedAt: new Date(startedAtRef.current).toISOString(),
        durationSec,
        reps: sc.trials.length,
        sets: 1,
        summary: {
          spatialFrequencyCpd,
          thresholdContrast: threshold,
          contrastSensitivity: sensitivity,
          flankersEnabled,
          reversals: sc.reversalCount,
          accuracyPct: sc.getAccuracyPct(),
        },
      }),
      logContrastThreshold({
        id: `csf-${Date.now()}`,
        recordedAt,
        spatialFrequencyCpd,
        thresholdContrast: threshold,
        contrastSensitivity: sensitivity,
        flankersEnabled,
        reversals: sc.reversalCount,
        trials: sc.trials.length,
      }),
    ]);

    setSavedFlag(true);
  }, [
    ageGroup,
    clearTimer,
    contrastThresholds,
    flankersEnabled,
    logContrastThreshold,
    logSession,
    spatialFrequencyCpd,
  ]);

  const startSet = useCallback(() => {
    const sc = new AdaptiveStaircase({
      initialContrast,
      minContrast: MIN_CONTRAST,
      maxContrast: 1.0,
      coarseFactor: 0.72,
      fineFactor: 0.85,
      targetReversals: TARGET_REVERSALS,
      maxTrials: MAX_TRIALS,
    });
    staircaseRef.current = sc;
    setTrialCount(0);
    setReversals(0);
    setCurrentContrast(sc.currentContrast);
    setHistory([]);
    setLastResult(null);
    setFinalThreshold(null);
    setInterpretation(null);
    setSavedFlag(false);
    setConfigOpen(false);
    startedAtRef.current = Date.now();
    speak('strength_intro');
    setPhase('running');
    presentNextTrial();
  }, [initialContrast, presentNextTrial, speak]);

  // 2AFC keyboard handler (ArrowLeft = tilted left, ArrowRight = tilted right)
  useEffect(() => {
    if (phase !== 'running') return;

    function handleKeyDown(e: KeyboardEvent) {
      let guess: Tilt | null = null;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') guess = 'left';
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') guess = 'right';
      if (!guess) return;
      e.preventDefault();

      if (!awaitingResponseRef.current || !staircaseRef.current) return;
      awaitingResponseRef.current = false;

      const sc = staircaseRef.current;
      const correct = guess === currentTiltRef.current;
      sc.recordResponse(correct);

      setTrialCount(sc.trials.length);
      setReversals(sc.reversalCount);
      setCurrentContrast(sc.currentContrast);
      setHistory([...sc.trials]);
      setLastResult(correct ? 'correct' : 'wrong');

      if (sc.isComplete()) {
        void finishSet();
      } else {
        presentNextTrial();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [finishSet, phase, presentNextTrial]);

  // Sparkline SVG points for staircase convergence
  const sparkPoints = (() => {
    if (history.length === 0) return '';
    const w = 180;
    const h = 48;
    const maxLog = Math.log10(1.0);
    const minLog = Math.log10(0.004);
    return history
      .map((t, i) => {
        const x = history.length === 1 ? w / 2 : (i / (history.length - 1)) * w;
        const norm = (Math.log10(Math.max(0.004, t.contrast)) - minLog) / (maxLog - minLog);
        const y = h - clamp(norm, 0, 1) * (h - 6) - 3;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const finalSensitivity = finalThreshold ? 1 / Math.max(0.001, finalThreshold) : 0;
  const progress = computeStrengthProgress(reversals, TARGET_REVERSALS, trialCount, MAX_TRIALS);
  const showBarelyVisibleHint = currentContrast <= 0.04;

  const trendLine = (() => {
    if (!interpretation) return '';
    switch (interpretation.trendKind) {
      case 'baseline':
        return t.strength.trendBaseline(spatialFrequencyCpd);
      case 'new-best':
        return t.strength.trendNewBest((interpretation.bestSensitivity ?? 0).toFixed(1));
      case 'improved':
        return t.strength.trendImproved(
          interpretation.deltaPct ?? 0,
          (interpretation.previousSensitivity ?? 0).toFixed(1)
        );
      case 'softer':
        return t.strength.trendSofter(
          interpretation.deltaPct ?? 0,
          (interpretation.bestSensitivity ?? 0).toFixed(1)
        );
      case 'steady':
        return t.strength.trendSteady((interpretation.previousSensitivity ?? 0).toFixed(1));
    }
  })();

  const qualityLine = (() => {
    if (!interpretation) return '';
    switch (interpretation.convergenceQuality) {
      case 'floor':
        return t.strength.qualityFloor;
      case 'max-trials':
        return t.strength.qualityMaxTrials;
      case 'locked':
        return t.strength.qualityLocked(reversals);
    }
  })();

  return (
    <WorkoutShell
      title={t.strength.shellTitle}
      phaseLabel={t.strength.phaseLabel}
      accentColor="#fbbf24"
      isRunning={phase === 'running'}
      musicMood="deep-focus"
      configOpen={configOpen}
      onToggleConfig={phase === 'running' ? () => setConfigOpen((o) => !o) : undefined}
      hudStats={
        <>
          <span>
            {t.strength.hudCpd} <strong className="text-amber-300">{spatialFrequencyCpd}</strong>
          </span>
          <span>
            {t.strength.hudContrast}{' '}
            <strong className="text-white">{(currentContrast * 100).toFixed(1)}%</strong>
          </span>
          <span>
            {t.strength.hudRev} <strong className="text-emerald-300">{reversals}</strong>/
            {TARGET_REVERSALS}
          </span>
          <span>
            {t.strength.hudTrial} <strong className="text-white">{trialCount}</strong>/{MAX_TRIALS}
          </span>
        </>
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {phase === 'running' && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-20 rounded-xl border border-white/10 bg-black/70 p-3 backdrop-blur-md">
          <div className="mb-1 flex items-center justify-between gap-4 text-[10px] uppercase tracking-wider text-zinc-400">
            <span>{t.strength.staircaseLabel}</span>
            <span className="font-mono text-amber-300">{(currentContrast * 100).toFixed(1)}%</span>
          </div>
          <svg width="180" height="48" className="overflow-visible">
            <line x1="0" y1="24" x2="180" y2="24" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 3" />
            {sparkPoints && (
              <polyline
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2"
                strokeLinejoin="round"
                points={sparkPoints}
              />
            )}
          </svg>
          {lastResult && (
            <p
              className={`mt-1 text-right font-mono text-[10px] ${
                lastResult === 'correct' ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {lastResult === 'correct' ? t.strength.hit : t.strength.miss} ·{' '}
              {t.strength.reversalsCount(reversals)}
            </p>
          )}
        </div>
      )}

      {phase === 'running' && !configOpen && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 w-[min(92vw,440px)] -translate-x-1/2">
          <div className="rounded-2xl border border-white/10 bg-black/70 px-4 py-2.5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {Array.from({ length: TARGET_REVERSALS }).map((_, idx) => {
                  const lit = idx < reversals;
                  return (
                    <span
                      key={idx}
                      className={`h-2 w-2 rounded-full transition-colors ${
                        lit
                          ? progress.isFinalStretch
                            ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]'
                            : 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.6)]'
                          : 'bg-white/15'
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-200">
                <span>
                  {t.strength.progressTurnsLeft(
                    reversals,
                    TARGET_REVERSALS,
                    progress.maxTrialsRemaining
                  )}
                </span>
                {progress.isFinalStretch && (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                    {t.strength.almostDone}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progress.isFinalStretch ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{ width: `${progress.progressPct}%` }}
              />
            </div>

            {showBarelyVisibleHint && (
              <p className="mt-1.5 text-center text-[11px] text-amber-200/90">
                {t.strength.barelyVisibleHint}
              </p>
            )}

            <div className="mt-1.5 flex items-center justify-center gap-3 text-[11px] text-zinc-300">
              <span>{t.strength.tiltLeft}</span>
              <span className="text-zinc-600">·</span>
              <span>{t.strength.tiltRight}</span>
            </div>
          </div>
        </div>
      )}

      {(phase === 'setup' || configOpen) && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                  <Dumbbell className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.strength.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">{t.strength.setupDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => speak('strength_intro')}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-sky-400/20 bg-sky-500/5">
                <button
                  type="button"
                  onClick={() => setGuideOpen((o) => !o)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    {t.strength.guideToggleTitle}
                  </span>
                  {guideOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 text-sky-300" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-sky-300" />
                  )}
                </button>
                {guideOpen && (
                  <div className="space-y-1.5 border-t border-sky-400/15 px-3.5 pb-3 pt-2 text-[11px] leading-relaxed text-zinc-300">
                    <p>{t.strength.guideBaseBenefit}</p>
                    <p className="font-medium text-amber-200/95">
                      {t.strength.guideCpdContext[spatialFrequencyCpd]}
                    </p>
                    {flankersEnabled && (
                      <p className="text-amber-200/90">{t.strength.guideFlankersOn}</p>
                    )}
                    <p className="text-zinc-400">{t.strength.guideExpectation}</p>
                  </div>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">{t.strength.spatialFreq}</span>
                  <span className="font-mono text-zinc-400">
                    {wavelengthPx.toFixed(1)} {t.strength.pxPerCycle} ·{' '}
                    <span className={nyquistOk ? 'text-emerald-300' : 'text-rose-300'}>
                      {nyquistOk ? t.strength.nyquistOk : t.strength.aliasingRisk}
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {CPD_OPTIONS.map((cpd) => (
                    <button
                      key={cpd}
                      type="button"
                      onClick={() => setSpatialFrequencyCpd(cpd)}
                      className={`rounded-xl border py-2.5 font-mono text-sm font-semibold transition ${
                        spatialFrequencyCpd === cpd
                          ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                          : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                      }`}
                    >
                      {cpd} CPD
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-400/25 bg-amber-500/5 p-3.5">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t.strength.flankersTitle}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-zinc-400">
                    {t.strength.flankersDesc}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={flankersEnabled}
                  onChange={(e) => setFlankersEnabled(e.target.checked)}
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs">
                  <div>
                    <span className="block font-medium text-zinc-200">
                      {t.strength.midGrayTitle}
                    </span>
                    <span className="text-[10px] text-zinc-500">{t.strength.midGrayDesc}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={useNeutralGray}
                    onChange={(e) => setUseNeutralGray(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                </label>

                <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-zinc-400">{t.strength.startContrast}</span>
                    <span className="font-mono text-amber-300">
                      {Math.round(initialContrast * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.08"
                    max="0.60"
                    step="0.02"
                    value={initialContrast}
                    onChange={(e) => setInitialContrast(parseFloat(e.target.value))}
                    className="w-full"
                  />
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
                className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {phase === 'running' ? t.strength.restartBtn : t.strength.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'summary' && finalThreshold !== null && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              {t.strength.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {spatialFrequencyCpd} CPD{' '}
              {flankersEnabled ? t.strength.flankersTag : t.strength.standardTag}
            </h2>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/8 bg-black/30 p-3">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  {t.strength.thresholdLabel}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-amber-300">
                  {(finalThreshold * 100).toFixed(2)}%
                </p>
              </div>
              <div className="rounded-xl border border-white/8 bg-black/30 p-3">
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                  {t.strength.sensitivityLabel}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
                  {finalSensitivity.toFixed(1)}
                </p>
              </div>
            </div>

            {interpretation && (
              <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-black/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
                    {t.strength.interpretationHeading}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${BAND_BADGE_STYLES[interpretation.band]}`}
                  >
                    {t.strength.bands[interpretation.band].label}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-zinc-200">
                  {t.strength.plainTakeaway(
                    (finalThreshold * 100).toFixed(2),
                    finalSensitivity.toFixed(1)
                  )}
                </p>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  {t.strength.bands[interpretation.band].desc}
                </p>

                <div className="space-y-1 border-t border-white/8 pt-2.5 text-[11px]">
                  <p className="font-medium text-emerald-300/95">{trendLine}</p>
                  <p className="text-zinc-400">{qualityLine}</p>
                </div>

                {interpretation.benchmark ? (
                  <BenchmarkRangeBar
                    benchmark={interpretation.benchmark}
                    label={t.stationGuides.typicalRangeLabel(
                      t.calibration.ageGroupLabels[ageGroup]
                    )}
                    youLabel={t.stationGuides.youLabel}
                  />
                ) : (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-black/20 px-3 py-2 text-[11px]">
                    <span className="text-zinc-400">{t.stationGuides.benchmarkPromptText}</span>
                    <button
                      type="button"
                      onClick={() => setCalibrationOpen(true)}
                      className="shrink-0 font-medium text-sky-300 underline decoration-sky-400/40 underline-offset-2 transition hover:text-sky-200"
                    >
                      {t.stationGuides.benchmarkPromptAction}
                    </button>
                  </div>
                )}

                <div className="rounded-lg border border-amber-400/20 bg-amber-500/8 px-3 py-2 text-[11px]">
                  <span className="font-semibold text-amber-300">{t.strength.nextStepLabel}: </span>
                  <span className="text-zinc-200">
                    {t.strength.nextActions[interpretation.nextAction]}
                  </span>
                </div>

                <p className="text-[10px] leading-relaxed text-zinc-500">
                  {t.strength.dailyVarianceNote}
                </p>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-white/8 bg-black/25 p-3">
              <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-zinc-500">
                <span>{t.strength.staircasePath}</span>
                <span>{t.strength.trialsReversals(trialCount, reversals)}</span>
              </div>
              <svg viewBox="0 0 180 48" className="h-12 w-full">
                {sparkPoints && (
                  <polyline
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    points={sparkPoints}
                  />
                )}
              </svg>
            </div>

            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="flex-1 rounded-xl border border-white/12 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                {t.strength.switchCpd}
              </button>
              <button
                type="button"
                onClick={startSet}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-400"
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
