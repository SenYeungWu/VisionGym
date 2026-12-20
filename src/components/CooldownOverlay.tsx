'use client';

import React from 'react';
import { Clock, Eye, Sparkles } from 'lucide-react';
import { useVisionGym } from '@/context/VisionGymContext';

export function CooldownOverlay() {
  const {
    cooldown,
    isBreakActive,
    breakSecondsLeft,
    snoozeBreak,
    dismissBreak,
    isWorkoutActive,
    blinkPulseId,
  } = useVisionGym();

  const progress = Math.min(
    1,
    Math.max(0, 1 - breakSecondsLeft / Math.max(1, cooldown.breakDurationSec))
  );
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <>
      {/* Subtle non-intrusive blink reminder pill during active workout sets */}
      {isWorkoutActive && cooldown.blinkRemindersEnabled && blinkPulseId > 0 && !isBreakActive && (
        <div
          key={blinkPulseId}
          className="animate-blink-reminder pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2"
          aria-live="polite"
        >
          <div className="flex items-center gap-2 rounded-full border border-emerald-400/25 bg-[#0d1412]/80 px-3.5 py-1.5 text-xs font-medium text-emerald-300 backdrop-blur-md">
            <Eye className="h-3.5 w-3.5" />
            <span>Blink softly</span>
          </div>
        </div>
      )}

      {/* Full-screen 20-20-20 dimming overlay */}
      {isBreakActive && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/88 px-6 text-center backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="20-20-20 Recovery Break"
        >
          <div className="mb-3 flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium uppercase tracking-widest text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Cooldown — 20-20-20 Recovery
          </div>

          <h2 className="mb-2 text-3xl font-semibold tracking-tight text-white">
            Look 20 feet (6 m) away
          </h2>
          <p className="mb-8 max-w-md text-sm text-zinc-400">
            Let your ciliary muscles soften on a distant object — a window, far wall, or tree — and
            take two slow, full blinks.
          </p>

          <div className="relative mb-8 flex h-52 w-52 items-center justify-center">
            <svg className="h-52 w-52 -rotate-90" viewBox="0 0 200 200">
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="8"
              />
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#34d399"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-700 ease-linear"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="font-mono text-5xl font-bold text-emerald-300">
                {breakSecondsLeft}
              </span>
              <span className="mt-1 text-xs uppercase tracking-widest text-zinc-500">
                {breakSecondsLeft === 0 ? 'Ready' : 'seconds'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => snoozeBreak(5)}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/10"
            >
              <Clock className="h-4 w-4" />
              Snooze 5 min
            </button>
            <button
              type="button"
              onClick={dismissBreak}
              className="rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              {breakSecondsLeft === 0 ? 'Back to Gym Floor' : 'Complete Early'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
