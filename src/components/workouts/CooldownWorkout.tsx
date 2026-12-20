'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Eye, Play, RotateCcw, Timer } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { useVisionGym } from '@/context/VisionGymContext';
import { formatDuration } from '@/lib/routine';

const PACER_DURATION_SEC = 60;
const BLINK_CYCLE_SEC = 4; // 15 gentle full blinks per minute

export function CooldownWorkout() {
  const {
    cooldown,
    updateCooldown,
    secondsUntilBreak,
    triggerBreakNow,
    logSession,
    ambientHex,
  } = useVisionGym();

  const [pacerActive, setPacerActive] = useState(false);
  const [pacerElapsed, setPacerElapsed] = useState(0);
  const [blinkLabel, setBlinkLabel] = useState<'Open & Soften' | 'Close Gently'>('Open & Soften');
  const [savedNotice, setSavedNotice] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startedAtRef = useRef<number>(0);
  const loggedRef = useRef(false);

  const completePacer = useCallback(async () => {
    if (loggedRef.current) return;
    loggedRef.current = true;
    setPacerActive(false);
    await logSession({
      id: `cooldown-${Date.now()}`,
      module: 'cooldown',
      startedAt: new Date(startedAtRef.current).toISOString(),
      durationSec: PACER_DURATION_SEC,
      reps: 15,
      sets: 1,
      summary: {
        breaksCompleted: 1,
        blinksGuided: 15,
      },
    });
    setSavedNotice(true);
  }, [logSession]);

  function startPacer() {
    loggedRef.current = false;
    setSavedNotice(false);
    setPacerElapsed(0);
    startedAtRef.current = Date.now();
    setPacerActive(true);
  }

  // Smooth breathing / blink-rate pacer canvas loop
  useEffect(() => {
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

      const cycleT = ((now / 1000) % BLINK_CYCLE_SEC) / BLINK_CYCLE_SEC; // 0..1
      const closing = cycleT > 0.72;
      const wave = 0.5 + 0.5 * Math.sin(cycleT * Math.PI * 2);

      const baseR = Math.min(w, h) * 0.28;
      const ringR = pacerActive ? baseR + wave * 18 * dpr : baseR;

      // Ambient halo
      const grad = ctx.createRadialGradient(cx, cy, ringR * 0.2, cx, cy, ringR * 1.4);
      grad.addColorStop(0, closing ? 'rgba(52, 211, 153, 0.22)' : 'rgba(52, 211, 153, 0.12)');
      grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Main ring
      ctx.strokeStyle = closing ? '#6ee7b7' : 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = Math.max(2, 4 * dpr);
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Stylized eyelid ellipse inside the ring
      const openFactor = pacerActive
        ? closing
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

      if (pacerActive) {
        const nextLabel = closing ? 'Close Gently' : 'Open & Soften';
        setBlinkLabel((prev) => (prev === nextLabel ? prev : nextLabel));

        const elapsed = (Date.now() - startedAtRef.current) / 1000;
        setPacerElapsed(Math.min(PACER_DURATION_SEC, Math.floor(elapsed)));
        if (elapsed >= PACER_DURATION_SEC) {
          void completePacer();
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [completePacer, pacerActive]);

  const timeLeft = Math.max(0, PACER_DURATION_SEC - pacerElapsed);

  return (
    <WorkoutShell
      title="20-20-20 & Blink-Rate Recovery"
      phaseLabel="Cooldown"
      accentColor="#34d399"
      isRunning={pacerActive}
      hudStats={
        <>
          <span>
            NEXT BREAK{' '}
            <strong className="text-emerald-300">
              {cooldown.enabled ? formatDuration(secondsUntilBreak) : 'OFF'}
            </strong>
          </span>
          <span>
            BLINKS{' '}
            <strong className="text-white">
              {cooldown.blinkRemindersEnabled ? `Every ${cooldown.blinkIntervalSec}s` : 'OFF'}
            </strong>
          </span>
        </>
      }
    >
      <div
        className="flex h-full w-full items-center justify-center px-6 pt-16 pb-8"
        style={{ backgroundColor: ambientHex }}
      >
        <div className="grid w-full max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: Guided Blink Pacer */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-white/10 bg-[#111419]/90 p-6">
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
                Guided Blink-Rate Pacer · 15 / min
              </p>
              <h2 className="mt-1 text-xl font-semibold text-white">
                {pacerActive ? blinkLabel : 'Tear-Film Reset (60s)'}
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Follow the ring with soft, complete blinks — no squeezing.
              </p>
            </div>

            <div className="relative my-4 h-56 w-full">
              <canvas ref={canvasRef} className="h-full w-full" />
              {pacerActive && (
                <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 font-mono text-xs text-emerald-300">
                  {formatDuration(timeLeft)} left
                </span>
              )}
            </div>

            <div className="flex w-full flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={startPacer}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                {pacerActive ? (
                  <>
                    <RotateCcw className="h-4 w-4" />
                    Restart 60s Pacer
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Start 60s Blink Pacer
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={triggerBreakNow}
                className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20"
              >
                <Eye className="h-4 w-4" />
                Start 20s Break Now
              </button>
            </div>

            {savedNotice && (
              <p className="mt-3 text-xs font-medium text-emerald-300">
                Cooldown session logged to today&apos;s streak.
              </p>
            )}
          </div>

          {/* Right: 20-20-20 Background Timer & Reminder Settings */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111419]/90 p-6">
            <div>
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <Timer className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">20-20-20 Background Timer</h2>
                  <p className="text-xs text-zinc-400">
                    Automatically dims your screen while VisionGym is open.
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <div>
                    <span className="block text-sm font-medium text-zinc-100">
                      Enable 20-20-20 Break Overlay
                    </span>
                    <span className="text-xs text-zinc-500">
                      {cooldown.enabled
                        ? `Next dimming break in ${formatDuration(secondsUntilBreak)}`
                        : 'Timer paused'}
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
                    <span className="block text-xs text-zinc-400">Interval (minutes)</span>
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
                    <span className="block text-xs text-zinc-400">Break Length (sec)</span>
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
                        Active-Set Blink Reminders
                      </span>
                      <span className="text-xs text-zinc-500">
                        Gentle top-pill cue during Cardio, Flow, Awareness & Strength.
                      </span>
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
                    <span className="text-zinc-300">Blink Cue Interval</span>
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

            <p className="mt-4 text-[11px] text-zinc-500">
              Tip: During 20-second breaks, focus on the furthest visible landmark rather than
              checking a phone — near-work swaps keep ciliary tone locked.
            </p>
          </div>
        </div>
      </div>
    </WorkoutShell>
  );
}
