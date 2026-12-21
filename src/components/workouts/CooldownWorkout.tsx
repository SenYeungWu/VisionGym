'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Eye, Moon, Play, RotateCcw, Sparkles, Timer, X, Zap } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { playGentleChime } from '@/lib/audio';
import { formatDuration } from '@/lib/routine';
import type { VoiceCueId } from '@/lib/voice';
import type { CooldownResetType } from '@/lib/types';

const PACER_DURATION_SEC = 60;
const BLINK_CYCLE_SEC = 4;
const RAPID_BLINK_SEC = 10;
const BODY_SCAN_SEC = 45;

export interface CooldownWorkoutProps {
  circuitBanner?: React.ReactNode;
  defaultResetType?: CooldownResetType;
  onCircuitNext?: () => void;
}

export function CooldownWorkout({
  circuitBanner,
  defaultResetType = 'pacer',
  onCircuitNext,
}: CooldownWorkoutProps = {}) {
  const {
    t,
    cooldown,
    updateCooldown,
    secondsUntilBreak,
    triggerBreakNow,
    logSession,
    ambientHex,
    speak,
    stopSpeech,
  } = useVisionGym();

  const [resetType, setResetType] = useState<CooldownResetType>(defaultResetType);
  const [palmingSec, setPalmingSec] = useState<30 | 60>(60);
  const [active, setActive] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [blinkState, setBlinkState] = useState<'open' | 'close' | 'rapid'>('open');
  const [savedNotice, setSavedNotice] = useState(false);
  const [timerSettingsOpen, setTimerSettingsOpen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(0);
  const loggedRef = useRef(false);
  const lastBodyStepRef = useRef<number>(-1);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const targetDurationSec =
    resetType === 'palming'
      ? palmingSec
      : resetType === 'rapid-blink'
      ? RAPID_BLINK_SEC
      : resetType === 'body-scan'
      ? BODY_SCAN_SEC
      : PACER_DURATION_SEC;

  const completeReset = useCallback(async () => {
    if (loggedRef.current) return;
    loggedRef.current = true;
    setActive(false);
    playGentleChime(528, 0.9);
    speak('complete');
    await logSession({
      id: `cooldown-${Date.now()}`,
      module: 'cooldown',
      startedAt: new Date(startedAtRef.current).toISOString(),
      durationSec: targetDurationSec,
      reps: resetType === 'pacer' ? 15 : resetType === 'rapid-blink' ? 30 : 1,
      sets: 1,
      summary: {
        resetType,
        breaksCompleted: 1,
        blinksGuided: resetType === 'pacer' ? 15 : resetType === 'rapid-blink' ? 30 : 0,
      },
    });
    setSavedNotice(true);
  }, [logSession, resetType, speak, targetDurationSec]);

  function startReset() {
    loggedRef.current = false;
    lastBodyStepRef.current = -1;
    setSavedNotice(false);
    setElapsed(0);
    startedAtRef.current = Date.now();
    setActive(true);
    if (resetType === 'palming') speak('palming_start');
    else if (resetType === 'rapid-blink') speak('rapid_blink_start');
    else if (resetType === 'pacer') speak('pacer_start');
    else if (resetType === 'body-scan') {
      lastBodyStepRef.current = 0;
      speak('body_scan_step_1');
    }
  }

  useEffect(() => {
    if (!active || resetType !== 'palming') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActive(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, resetType]);

  useEffect(() => {
    if (!active || (resetType !== 'palming' && resetType !== 'body-scan')) return;
    const timer = setInterval(() => {
      const eSec = (Date.now() - startedAtRef.current) / 1000;
      const floored = Math.min(targetDurationSec, Math.floor(eSec));
      setElapsed(floored);
      if (resetType === 'body-scan') {
        const idx = Math.min(3, Math.floor((eSec / Math.max(1, BODY_SCAN_SEC)) * 4));
        if (idx !== lastBodyStepRef.current && eSec < BODY_SCAN_SEC) {
          lastBodyStepRef.current = idx;
          speak(`body_scan_step_${idx + 1}` as VoiceCueId);
        }
      }
      if (eSec >= targetDurationSec) {
        void completeReset();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [active, completeReset, resetType, speak, targetDurationSec]);

  useEffect(() => {
    if (resetType === 'palming' || resetType === 'body-scan') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    function resize() {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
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

      ctx.clearRect(0, 0, w, h);

      const cycleSec = resetType === 'rapid-blink' ? 0.34 : BLINK_CYCLE_SEC;
      const cycleT = ((now / 1000) % cycleSec) / cycleSec;
      const closing = resetType === 'rapid-blink' ? cycleT > 0.5 : cycleT > 0.72;
      const wave = 0.5 + 0.5 * Math.sin(cycleT * Math.PI * 2);

      const baseR = Math.min(w, h) * 0.28;
      const ringR = active ? baseR + wave * 18 * dpr : baseR;

      const grad = ctx.createRadialGradient(cx, cy, ringR * 0.2, cx, cy, ringR * 1.4);
      grad.addColorStop(0, closing ? 'rgba(52, 211, 153, 0.25)' : 'rgba(52, 211, 153, 0.12)');
      grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = closing ? '#6ee7b7' : 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = Math.max(2, 4 * dpr);
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      const openFactor = active
        ? resetType === 'rapid-blink'
          ? closing
            ? 0.08
            : 1
          : closing
          ? Math.max(0.06, 1 - (cycleT - 0.72) / 0.14)
          : cycleT < 0.08
          ? Math.max(0.06, cycleT / 0.08)
          : 1
        : 0.75;
      ctx.strokeStyle = 'rgba(209, 250, 229, 0.75)';
      ctx.lineWidth = Math.max(2, 2.5 * dpr);
      ctx.beginPath();
      ctx.ellipse(cx, cy, baseR * 0.48, baseR * 0.24 * openFactor, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (active) {
        const nextState = resetType === 'rapid-blink' ? 'rapid' : closing ? 'close' : 'open';
        setBlinkState((prev) => (prev === nextState ? prev : nextState));

        const eSec = (Date.now() - startedAtRef.current) / 1000;
        setElapsed(Math.min(targetDurationSec, Math.floor(eSec)));
        if (eSec >= targetDurationSec) {
          void completeReset();
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, completeReset, resetType, targetDurationSec]);

  const timeLeft = Math.max(0, targetDurationSec - elapsed);
  const steps = t.cooldown.bodyScanSteps;
  const bodyScanIdx = Math.min(
    steps.length - 1,
    Math.floor((elapsed / Math.max(1, BODY_SCAN_SEC)) * steps.length)
  );

  const pacerLabel = blinkState === 'close' ? t.cooldown.pacerClose : t.cooldown.pacerOpen;

  return (
    <WorkoutShell
      title={t.cooldown.shellTitle}
      phaseLabel={t.cooldown.phaseLabel}
      accentColor="#34d399"
      isRunning={active}
      musicMood="twilight-rest"
      configOpen={timerSettingsOpen}
      onToggleConfig={() => setTimerSettingsOpen((o) => !o)}
      circuitBanner={circuitBanner}
      hudStats={
        <>
          <span>
            {t.cooldown.hudNextBreak}{' '}
            <strong className="text-emerald-300">
              {cooldown.enabled ? formatDuration(secondsUntilBreak) : t.common.timerOff}
            </strong>
          </span>
          <span>
            {t.cooldown.hudBlinks}{' '}
            <strong className="text-white">
              {cooldown.blinkRemindersEnabled
                ? t.cooldown.everySec(cooldown.blinkIntervalSec)
                : t.common.timerOff}
            </strong>
          </span>
        </>
      }
    >
      {active && resetType === 'palming' && (
        <div
          className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-black text-center"
          onClick={() => setActive(false)}
          role="dialog"
          aria-label={t.cooldown.tabs.palming}
        >
          <p className="text-xs uppercase tracking-widest text-zinc-800">
            {t.cooldown.palmingOverlayCue}
          </p>
          <p className="mt-4 font-mono text-2xl text-zinc-800">{formatDuration(timeLeft)}</p>
          <p className="mt-6 text-[11px] text-zinc-900">{t.cooldown.palmingOverlayExit}</p>
        </div>
      )}

      <div
        className="flex h-full w-full items-center justify-center px-6 pt-16 pb-8"
        style={{ backgroundColor: ambientHex }}
      >
        <div className="w-full max-w-2xl">
          <div className="flex flex-col items-center justify-between rounded-2xl border border-white/10 bg-[#111419]/90 p-6 shadow-2xl">
            <div className="w-full">
              <div className="mb-4 grid grid-cols-4 gap-1.5">
                {([
                  { id: 'pacer', Icon: Eye },
                  { id: 'rapid-blink', Icon: Zap },
                  { id: 'palming', Icon: Moon },
                  { id: 'body-scan', Icon: Sparkles },
                ] as { id: CooldownResetType; Icon: React.ComponentType<{ className?: string }> }[]).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActive(false);
                      setSavedNotice(false);
                      setResetType(tab.id);
                    }}
                    className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition ${
                      resetType === tab.id
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <tab.Icon className="h-3.5 w-3.5" />
                    {t.cooldown.tabs[tab.id]}
                  </button>
                ))}
              </div>

              <div className="text-center">
                {resetType === 'pacer' && (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                      {t.cooldown.pacerKicker}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {active ? pacerLabel : t.cooldown.pacerIdle}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">{t.cooldown.pacerDesc}</p>
                  </>
                )}
                {resetType === 'rapid-blink' && (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                      {t.cooldown.rapidKicker}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {active ? t.cooldown.rapidActive : t.cooldown.rapidIdle}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">{t.cooldown.rapidDesc}</p>
                  </>
                )}
                {resetType === 'palming' && (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                      {t.cooldown.palmingKicker}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {t.cooldown.palmingTitle(palmingSec)}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">{t.cooldown.palmingDesc}</p>
                    <div className="mt-3 flex justify-center gap-2">
                      {([30, 60] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setPalmingSec(s)}
                          className={`rounded-lg border px-3 py-1 font-mono text-xs ${
                            palmingSec === s
                              ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                              : 'border-white/10 bg-black/30 text-zinc-400'
                          }`}
                        >
                          {s}s
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {resetType === 'body-scan' && (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                      {t.cooldown.bodyScanKicker}
                    </p>
                    <h2 className="mt-1 text-xl font-semibold text-white">
                      {active ? steps[bodyScanIdx].label : t.cooldown.bodyScanIdle}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">{t.cooldown.bodyScanDesc}</p>
                  </>
                )}
              </div>

              <div className="mt-3">
                <StationGuideCard
                  title={t.stationGuides.whyTitle}
                  benefit={t.stationGuides.cooldown.benefit}
                  contextNote={t.stationGuides.cooldown.modeContext[resetType]}
                  expectation={t.stationGuides.cooldown.expectation}
                />
              </div>
            </div>

            {resetType === 'pacer' || resetType === 'rapid-blink' ? (
              <div className="relative my-4 h-48 w-full">
                <canvas ref={canvasRef} className="h-full w-full" />
                {active && (
                  <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 font-mono text-xs text-emerald-300">
                    {formatDuration(timeLeft)} {t.common.left}
                  </span>
                )}
              </div>
            ) : resetType === 'body-scan' ? (
              <div className="my-5 w-full space-y-2">
                {steps.map((step, i) => (
                  <div
                    key={step.label}
                    className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      active && bodyScanIdx === i
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                        : 'border-white/8 bg-black/25 text-zinc-400'
                    }`}
                  >
                    <span className="font-semibold">
                      {i + 1}. {step.label}:
                    </span>{' '}
                    {step.cue}
                  </div>
                ))}
                {active && (
                  <p className="text-center font-mono text-xs text-emerald-300">
                    {t.common.remaining(formatDuration(timeLeft))}
                  </p>
                )}
              </div>
            ) : (
              <div className="my-8 flex h-28 w-28 items-center justify-center rounded-full border border-emerald-400/30 bg-black text-emerald-300/70">
                <Moon className="h-10 w-10" />
              </div>
            )}

            <div className="flex w-full flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={startReset}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                {active ? (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    {t.common.restart}
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    {resetType === 'palming'
                      ? t.cooldown.startBlackout
                      : resetType === 'rapid-blink'
                      ? t.cooldown.startFlush
                      : resetType === 'body-scan'
                      ? t.cooldown.startScan
                      : t.cooldown.startPacer}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={triggerBreakNow}
                className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <Eye className="h-4 w-4" />
                {t.cooldown.farGazeNow}
              </button>
              {onCircuitNext && (
                <button
                  type="button"
                  onClick={onCircuitNext}
                  className="rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
                >
                  {t.common.nextStation}
                </button>
              )}
            </div>

            {savedNotice && (
              <div className="mt-3 w-full space-y-2">
                <p className="text-center text-xs font-medium text-emerald-300">
                  {t.cooldown.resetLogged}
                </p>
                <StationInsightCard
                  heading={t.stationGuides.insightHeading}
                  badgeTone="emerald"
                  takeaway={t.stationGuides.cooldown.takeaway(t.cooldown.tabs[resetType])}
                  nextStepLabel={t.stationGuides.nextStepLabel}
                  nextStep={t.stationGuides.cooldown.nextStep}
                  footnote={t.stationGuides.conditioningNote}
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => setTimerSettingsOpen(true)}
              className="mt-5 flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3.5 py-1.5 text-[11px] text-zinc-400 transition hover:border-emerald-400/35 hover:text-emerald-200"
            >
              <Timer className="h-3.5 w-3.5 text-emerald-400" />
              <span>{t.cooldown.timerTitle}</span>
              <span className="text-zinc-600">·</span>
              <span className="font-mono text-emerald-300">
                {cooldown.enabled ? formatDuration(secondsUntilBreak) : t.common.timerOff}
              </span>
            </button>
          </div>
        </div>
      </div>

      {timerSettingsOpen && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setTimerSettingsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t.cooldown.timerTitle}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#111419] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <div className="mb-5 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                    <Timer className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">{t.cooldown.timerTitle}</h2>
                    <p className="text-xs text-zinc-400">{t.cooldown.timerDesc}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTimerSettingsOpen(false)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                  aria-label={t.common.cancel}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <div>
                    <span className="block text-sm font-medium text-zinc-100">
                      {t.cooldown.enableOverlay}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {cooldown.enabled
                        ? t.cooldown.nextBreakIn(formatDuration(secondsUntilBreak))
                        : t.cooldown.timerPaused}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={cooldown.enabled}
                    onChange={(e) =>
                      void updateCooldown({ ...cooldown, enabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-emerald-400"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block rounded-xl border border-white/10 bg-black/30 p-3">
                    <span className="block text-xs text-zinc-400">{t.cooldown.intervalMin}</span>
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={cooldown.intervalMinutes}
                      onChange={(e) =>
                        void updateCooldown({
                          ...cooldown,
                          intervalMinutes: Number(e.target.value) || 20,
                        })
                      }
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-sm text-white outline-none focus:border-emerald-400/60"
                    />
                  </label>

                  <label className="block rounded-xl border border-white/10 bg-black/30 p-3">
                    <span className="block text-xs text-zinc-400">{t.cooldown.breakLenSec}</span>
                    <input
                      type="number"
                      min="5"
                      max="120"
                      value={cooldown.breakDurationSec}
                      onChange={(e) =>
                        void updateCooldown({
                          ...cooldown,
                          breakDurationSec: Number(e.target.value) || 20,
                        })
                      }
                      className="mt-1.5 w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-sm text-white outline-none focus:border-emerald-400/60"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <div className="flex items-start gap-2.5">
                    <Bell className="mt-0.5 h-4 w-4 text-emerald-400" />
                    <div>
                      <span className="block text-sm font-medium text-zinc-100">
                        {t.cooldown.activeReminders}
                      </span>
                      <span className="text-xs text-zinc-500">{t.cooldown.activeRemindersDesc}</span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cooldown.blinkRemindersEnabled}
                    onChange={(e) =>
                      void updateCooldown({
                        ...cooldown,
                        blinkRemindersEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-emerald-400"
                  />
                </label>

                <div className="rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-zinc-300">{t.cooldown.blinkInterval}</span>
                    <span className="font-mono text-emerald-300">
                      {cooldown.blinkIntervalSec}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min="8"
                    max="45"
                    step="1"
                    value={cooldown.blinkIntervalSec}
                    onChange={(e) =>
                      void updateCooldown({
                        ...cooldown,
                        blinkIntervalSec: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            <p className="mt-4 text-[11px] text-zinc-500">{t.cooldown.safetyNote}</p>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setTimerSettingsOpen(false)}
                className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                {t.common.resume}
              </button>
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
