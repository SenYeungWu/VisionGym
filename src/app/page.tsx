'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Dumbbell,
  Eye,
  Flame,
  Play,
  Radar,
  Ruler,
  Sun,
  Timer,
  Waves,
  Zap,
} from 'lucide-react';
import { useVisionGym } from '@/context/VisionGymContext';
import { computeDailyStreak, formatDuration, getRecommendedRoutine } from '@/lib/routine';
import { ContrastCurveChart } from '@/components/charts/ContrastCurveChart';
import { ReactionTrendChart } from '@/components/charts/ReactionTrendChart';
import type { WorkoutModule, WorkoutSession } from '@/lib/types';

interface StationMeta {
  id: WorkoutModule;
  phase: string;
  title: string;
  subtitle: string;
  repsLabel: string;
  accent: string;
  borderHover: string;
  badgeBg: string;
  icon: React.ComponentType<{ className?: string }>;
}

const STATIONS: StationMeta[] = [
  {
    id: 'cardio',
    phase: 'Cardio',
    title: 'Wide-Field Saccades',
    subtitle: 'Rapid left-to-right bezel jumps & anti-saccade impulse control.',
    repsLabel: '20 reps · 1 set',
    accent: 'text-rose-400',
    borderHover: 'hover:border-rose-400/45',
    badgeBg: 'bg-rose-500/15 text-rose-300',
    icon: Zap,
  },
  {
    id: 'flow',
    phase: 'Warm-Up / Flow',
    title: 'Smooth Pursuit',
    subtitle: 'Full-span sinusoidal, figure-8 & Lissajous tracking at exact °/s.',
    repsLabel: '60–120s · edge-to-edge',
    accent: 'text-sky-400',
    borderHover: 'hover:border-sky-400/45',
    badgeBg: 'bg-sky-500/15 text-sky-300',
    icon: Waves,
  },
  {
    id: 'awareness',
    phase: 'Awareness',
    title: 'Peripheral UFOV',
    subtitle: 'Central vigilance paired with wide-angle shape & Gabor flashes.',
    repsLabel: '18 flashes · 3 bands',
    accent: 'text-violet-400',
    borderHover: 'hover:border-violet-400/45',
    badgeBg: 'bg-violet-500/15 text-violet-300',
    icon: Radar,
  },
  {
    id: 'strength',
    phase: 'Strength',
    title: 'Adaptive Gabor Contrast',
    subtitle: '3-down / 1-up staircase with collinear lateral masking flankers.',
    repsLabel: '8 reversals · CSF curve',
    accent: 'text-amber-400',
    borderHover: 'hover:border-amber-400/45',
    badgeBg: 'bg-amber-500/15 text-amber-300',
    icon: Dumbbell,
  },
  {
    id: 'cooldown',
    phase: 'Cooldown',
    title: '20-20-20 & Blinks',
    subtitle: 'Far-distance focus resets and a 15 blinks/min guided recovery ring.',
    repsLabel: '60s pacer · auto-timer',
    accent: 'text-emerald-400',
    borderHover: 'hover:border-emerald-400/45',
    badgeBg: 'bg-emerald-500/15 text-emerald-300',
    icon: Eye,
  },
];

function getLastMetricForModule(module: WorkoutModule, sessions: WorkoutSession[]): string {
  const latest = sessions.find((s) => s.module === module);
  if (!latest) return 'Not trained yet';
  switch (module) {
    case 'cardio':
      return latest.summary.avgReactionTimeMs
        ? `Last: ${latest.summary.avgReactionTimeMs} ms · ${latest.summary.accuracyPct ?? 0}%`
        : 'Completed';
    case 'flow':
      return latest.summary.angularSpeedDegPerSec
        ? `Last: ${latest.summary.pathType} · ${latest.summary.angularSpeedDegPerSec}°/s`
        : 'Completed';
    case 'awareness':
      return typeof latest.summary.peripheralHitRatePct === 'number'
        ? `Last: ${latest.summary.peripheralHitRatePct}% peripheral`
        : 'Completed';
    case 'strength':
      return typeof latest.summary.thresholdContrast === 'number'
        ? `Last: ${(latest.summary.thresholdContrast * 100).toFixed(1)}% @ ${latest.summary.spatialFrequencyCpd} CPD`
        : 'Completed';
    case 'cooldown':
      return `Last: ${latest.durationSec}s reset`;
  }
}

function formatSessionDetail(s: WorkoutSession): string {
  switch (s.module) {
    case 'cardio':
      return `${s.summary.mode === 'anti' ? 'Anti-saccade' : 'Pro-saccade'} · ${s.summary.avgReactionTimeMs ?? 0} ms · ${s.summary.accuracyPct ?? 0}%`;
    case 'flow':
      return `${s.summary.pathType ?? 'sinusoidal'} · ${s.summary.angularSpeedDegPerSec ?? 0}°/s · ${s.durationSec}s`;
    case 'awareness':
      return `${s.summary.stimulusType ?? 'shapes'} · ${s.summary.peripheralHitRatePct ?? 0}% peripheral`;
    case 'strength':
      return `${s.summary.spatialFrequencyCpd ?? 6} CPD${s.summary.flankersEnabled ? ' (flankers)' : ''} · ${((s.summary.thresholdContrast ?? 0) * 100).toFixed(1)}% threshold`;
    case 'cooldown':
      return `Guided blink pacer · ${s.durationSec}s`;
  }
}

export default function GymFloorPage() {
  const {
    hydrated,
    calibration,
    ppd,
    horizontalFovDeg,
    ambientHex,
    updateAmbientLuminance,
    setCalibrationOpen,
    cooldown,
    secondsUntilBreak,
    triggerBreakNow,
    sessions,
    contrastThresholds,
  } = useVisionGym();

  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
  }, [sessions]);

  const streak = useMemo(() => (now ? computeDailyStreak(sessions, now) : 0), [sessions, now]);
  const routine = useMemo(
    () => getRecommendedRoutine(now ? sessions : [], now ?? new Date(0)),
    [sessions, now]
  );
  const completedCount = routine.filter((r) => r.completedToday).length;
  const nextRoutineStep = routine.find((r) => !r.completedToday) ?? routine[0];

  return (
    <div
      className="min-h-screen w-full text-zinc-100"
      style={{ backgroundColor: ambientHex }}
    >
      {/* Full-width top bar built for 32:9 monitors */}
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#0e1015]/80 px-6 py-3.5 backdrop-blur-md xl:px-10">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-emerald-400 text-zinc-950 shadow-lg">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">VisionGym</h1>
            <p className="text-[11px] text-zinc-400">
              32:9 Super-Ultrawide Visual Conditioning Floor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Ambient luminance quick control */}
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 sm:flex">
            <Sun className="h-3.5 w-3.5 text-amber-300" />
            <input
              type="range"
              min="0.05"
              max="0.5"
              step="0.01"
              value={calibration.ambientLuminance}
              onChange={(e) => updateAmbientLuminance(parseFloat(e.target.value))}
              className="w-20"
              aria-label="Ambient background luminance"
            />
            <span className="w-8 text-right font-mono text-[11px] text-zinc-400">
              {Math.round(calibration.ambientLuminance * 100)}%
            </span>
          </div>

          {/* 20-20-20 Status Pill */}
          <button
            type="button"
            onClick={triggerBreakNow}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-300 transition hover:bg-emerald-500/20"
            title="Click to take a 20-second far-gaze break now"
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{cooldown.enabled ? formatDuration(secondsUntilBreak) : 'Timer off'}</span>
          </button>

          {/* Calibration Badge */}
          <button
            type="button"
            onClick={() => setCalibrationOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-sky-400/25 bg-sky-500/10 px-3 py-1.5 font-mono text-xs text-sky-300 transition hover:bg-sky-500/20"
          >
            <Ruler className="h-3.5 w-3.5" />
            <span>{ppd.toFixed(1)} PPD</span>
            <span className="text-sky-500/70">·</span>
            <span>{horizontalFovDeg.toFixed(0)}° FOV</span>
          </button>

          {/* Daily Streak Badge */}
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 font-mono text-xs font-semibold text-amber-300">
            <Flame className="h-3.5 w-3.5" />
            <span>{hydrated ? streak : 0} day streak</span>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-6 py-6 xl:px-10">
        {/* Today's Recommended 10-15 Min Routine */}
        <section className="rounded-2xl border border-white/10 bg-[#111419]/85 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-sky-400">
                Today&apos;s Recommended Circuit · ~13 min
              </p>
              <h2 className="mt-0.5 text-xl font-bold tracking-tight text-white">
                {completedCount === routine.length
                  ? 'Daily circuit complete — great conditioning!'
                  : `${completedCount} of ${routine.length} stations completed today`}
              </h2>
            </div>

            <Link
              href={`/workout/${nextRoutineStep.module}`}
              className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>
                {completedCount === 0
                  ? `Start ${nextRoutineStep.phase}`
                  : `Next: ${nextRoutineStep.title}`}
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {routine.map((step) => (
              <Link
                key={step.id}
                href={`/workout/${step.module}`}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition ${
                  step.completedToday
                    ? 'border-emerald-400/30 bg-emerald-500/8'
                    : 'border-white/8 bg-black/25 hover:border-white/20 hover:bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      {step.phase}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500">{step.durationMin}m</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-semibold text-white">{step.title}</p>
                </div>
                <CheckCircle2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    step.completedToday ? 'text-emerald-400' : 'text-zinc-700'
                  }`}
                />
              </Link>
            ))}
          </div>
        </section>

        {/* Five Workout Stations — spreads horizontally on 32:9 */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-zinc-400">
              Gym Floor Stations
            </h2>
            <span className="font-mono text-xs text-zinc-500">
              Calibrated for {calibration.resolutionWidth}×{calibration.resolutionHeight}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {STATIONS.map((station) => {
              const Icon = station.icon;
              return (
                <Link
                  key={station.id}
                  href={`/workout/${station.id}`}
                  className={`group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111419]/85 p-5 transition hover:-translate-y-0.5 hover:bg-[#151921] ${station.borderHover}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${station.badgeBg}`}
                      >
                        {station.phase}
                      </span>
                      <Icon className={`h-5 w-5 ${station.accent}`} />
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-white">{station.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">{station.subtitle}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        {station.repsLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-300">
                        {hydrated ? getLastMetricForModule(station.id, sessions) : 'Loading...'}
                      </p>
                    </div>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-zinc-300 transition group-hover:bg-white/15 group-hover:text-white">
                      <Play className="h-3.5 w-3.5 fill-current" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Charts & Recent Activity */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <ContrastCurveChart records={contrastThresholds} />
          <ReactionTrendChart sessions={sessions} />

          {/* Recent Activity Feed */}
          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#111419]/85 p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Recent Workouts</h3>
                <p className="text-xs text-zinc-400">Stored locally in IndexedDB.</p>
              </div>
              <span className="font-mono text-xs text-zinc-500">{sessions.length} total</span>
            </div>

            {sessions.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-10 text-center">
                <p className="text-xs font-medium text-zinc-300">Your workout log is empty</p>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Start any station above to log reps, reaction speed, and thresholds locally.
                </p>
              </div>
            ) : (
              <ul className="space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '220px' }}>
                {sessions.slice(0, 8).map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/6 bg-black/25 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold capitalize text-zinc-100">{s.module}</p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {formatSessionDetail(s)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                      {new Date(s.startedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Clinical Boundary Disclaimer */}
        <footer className="border-t border-white/8 pt-4 pb-6 text-center text-[11px] text-zinc-500">
          VisionGym is a playful visual conditioning and oculomotor training tool focused on
          perceptual learning, contrast sensitivity, smooth pursuit, saccades, peripheral awareness,
          and eye-strain recovery. It does <strong className="text-zinc-400">not</strong> diagnose,
          treat, or cure refractive errors (myopia, hyperopia, or astigmatism) or eye disease.
          Data stays 100% local in your browser&apos;s IndexedDB.
        </footer>
      </main>
    </div>
  );
}
