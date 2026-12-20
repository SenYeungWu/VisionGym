'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Compass,
  Dumbbell,
  Eye,
  Flame,
  Focus,
  Languages,
  Move3d,
  Music,
  Play,
  Radar,
  Ruler,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import { useVisionGym } from '@/context/VisionGymContext';
import {
  computeComfortImpact,
  computeDailyStreak,
  formatDuration,
  getRecommendedRoutine,
} from '@/lib/routine';
import { ContrastCurveChart } from '@/components/charts/ContrastCurveChart';
import { ReactionTrendChart } from '@/components/charts/ReactionTrendChart';
import type { Translations } from '@/lib/i18n';
import type { WorkoutModule, WorkoutSession } from '@/lib/types';

interface StationMeta {
  id: WorkoutModule;
  accent: string;
  borderHover: string;
  badgeBg: string;
  icon: React.ComponentType<{ className?: string }>;
  isNew?: boolean;
}

const STATIONS: StationMeta[] = [
  {
    id: 'warmup',
    accent: 'text-teal-300',
    borderHover: 'hover:border-teal-400/45',
    badgeBg: 'bg-teal-500/15 text-teal-300',
    icon: Compass,
    isNew: true,
  },
  {
    id: 'cardio',
    accent: 'text-rose-400',
    borderHover: 'hover:border-rose-400/45',
    badgeBg: 'bg-rose-500/15 text-rose-300',
    icon: Zap,
  },
  {
    id: 'flow',
    accent: 'text-sky-400',
    borderHover: 'hover:border-sky-400/45',
    badgeBg: 'bg-sky-500/15 text-sky-300',
    icon: Waves,
  },
  {
    id: 'awareness',
    accent: 'text-violet-400',
    borderHover: 'hover:border-violet-400/45',
    badgeBg: 'bg-violet-500/15 text-violet-300',
    icon: Radar,
  },
  {
    id: 'strength',
    accent: 'text-amber-400',
    borderHover: 'hover:border-amber-400/45',
    badgeBg: 'bg-amber-500/15 text-amber-300',
    icon: Dumbbell,
  },
  {
    id: 'vergence',
    accent: 'text-pink-300',
    borderHover: 'hover:border-pink-400/45',
    badgeBg: 'bg-pink-500/15 text-pink-300',
    icon: Eye,
    isNew: true,
  },
  {
    id: 'accommodate',
    accent: 'text-orange-300',
    borderHover: 'hover:border-orange-400/45',
    badgeBg: 'bg-orange-500/15 text-orange-300',
    icon: Focus,
    isNew: true,
  },
  {
    id: 'pointer',
    accent: 'text-teal-300',
    borderHover: 'hover:border-teal-400/45',
    badgeBg: 'bg-teal-500/15 text-teal-300',
    icon: Move3d,
    isNew: true,
  },
  {
    id: 'cooldown',
    accent: 'text-emerald-400',
    borderHover: 'hover:border-emerald-400/45',
    badgeBg: 'bg-emerald-500/15 text-emerald-300',
    icon: Eye,
  },
];

function getLastMetricForModule(
  module: WorkoutModule,
  sessions: WorkoutSession[],
  t: Translations
): string {
  const latest = sessions.find((s) => s.module === module);
  if (!latest) return t.common.notTrainedYet;
  switch (module) {
    case 'warmup':
      return latest.summary.holdSeconds
        ? `8 × ${latest.summary.holdSeconds}s`
        : t.common.completed;
    case 'cardio':
      if (latest.summary.mode === 'star') {
        return `${t.cardio.starTitle} · ${latest.summary.bpm ?? 75} BPM`;
      }
      return latest.summary.avgReactionTimeMs
        ? `${latest.summary.avgReactionTimeMs} ms · ${t.cardio.axes[latest.summary.axis ?? 'horizontal']}`
        : t.common.completed;
    case 'flow':
      return latest.summary.angularSpeedDegPerSec
        ? `${t.flow.paths[latest.summary.pathType ?? 'sinusoidal']} · ${latest.summary.angularSpeedDegPerSec}°/s`
        : t.common.completed;
    case 'awareness':
      return typeof latest.summary.peripheralHitRatePct === 'number'
        ? `${latest.summary.peripheralHitRatePct}% ${t.charts.peripheralWord}`
        : t.common.completed;
    case 'strength':
      return typeof latest.summary.thresholdContrast === 'number'
        ? `${(latest.summary.thresholdContrast * 100).toFixed(1)}% @ ${latest.summary.spatialFrequencyCpd} CPD`
        : t.common.completed;
    case 'vergence':
      return latest.summary.vergenceMode
        ? `${t.vergence.modes[latest.summary.vergenceMode].title.split(' ')[0]} · ${latest.summary.separationDeg ?? 5}°`
        : t.common.completed;
    case 'accommodate':
      return latest.summary.hartCycles
        ? `${latest.summary.hartCycles} × ${latest.summary.cadenceSec ?? 3}s`
        : t.common.completed;
    case 'pointer':
      return latest.summary.pointerMode
        ? `${t.pointer.modes[latest.summary.pointerMode].title} · ${latest.durationSec}s`
        : t.common.completed;
    case 'cooldown':
      return `${t.cooldown.tabs[latest.summary.resetType ?? 'pacer']} · ${latest.durationSec}s`;
  }
}

function formatSessionDetail(s: WorkoutSession, t: Translations): string {
  const comfort =
    typeof s.summary.preComfort === 'number' && typeof s.summary.postComfort === 'number'
      ? ` · ${s.summary.preComfort}→${s.summary.postComfort}`
      : '';
  switch (s.module) {
    case 'warmup':
      return `${s.summary.holdSeconds ?? 5}s × 8${comfort}`;
    case 'cardio':
      if (s.summary.mode === 'star') {
        return `${t.cardio.starTitle} · ${s.summary.bpm ?? 75} BPM · ${s.reps} beats${comfort}`;
      }
      return `${s.summary.mode === 'anti' ? t.cardio.antiTitle : t.cardio.proTitle} (${t.cardio.axes[s.summary.axis ?? 'horizontal']}) · ${s.summary.avgReactionTimeMs ?? 0} ms · ${s.summary.accuracyPct ?? 0}%${comfort}`;
    case 'flow':
      return `${t.flow.paths[s.summary.pathType ?? 'sinusoidal']} · ${s.summary.angularSpeedDegPerSec ?? 0}°/s · ${s.durationSec}s${comfort}`;
    case 'awareness':
      return `${s.summary.stimulusType === 'gabor' ? t.awareness.gaborTitle : t.awareness.shapesTitle} · ${s.summary.peripheralHitRatePct ?? 0}%${comfort}`;
    case 'strength':
      return `${s.summary.spatialFrequencyCpd ?? 6} CPD${s.summary.flankersEnabled ? ` ${t.strength.flankersTag}` : ''} · ${((s.summary.thresholdContrast ?? 0) * 100).toFixed(1)}%${comfort}`;
    case 'vergence':
      return `${t.vergence.modes[s.summary.vergenceMode ?? 'convergence'].title} · ${s.summary.separationDeg ?? 5}°${comfort}`;
    case 'accommodate':
      return `${s.summary.hartCycles ?? s.reps} × ${s.summary.cadenceSec ?? 3}s${comfort}`;
    case 'pointer':
      return `${t.pointer.modes[s.summary.pointerMode ?? 'pushups'].title} · ${s.durationSec}s${comfort}`;
    case 'cooldown':
      return `${t.cooldown.tabs[s.summary.resetType ?? 'pacer']} · ${s.durationSec}s`;
  }
}

export default function GymFloorPage() {
  const {
    hydrated,
    locale,
    t,
    toggleLocale,
    voiceEnabled,
    toggleVoice,
    musicEnabled,
    toggleMusic,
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
  const comfortImpact = useMemo(() => computeComfortImpact(sessions), [sessions]);
  const completedCount = routine.filter((r) => r.completedToday).length;
  const nextRoutineStep = routine.find((r) => !r.completedToday) ?? routine[0];
  const nextLoc = t.dashboard.routineDescriptions[nextRoutineStep.id] ?? {
    phase: nextRoutineStep.phase,
    title: nextRoutineStep.title,
  };

  return (
    <div
      className="min-h-screen w-full text-zinc-100"
      style={{ backgroundColor: ambientHex }}
    >
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#0e1015]/80 px-6 py-3.5 backdrop-blur-md xl:px-10">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-emerald-400 text-zinc-950 shadow-lg">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">VisionGym</h1>
            <p className="text-[11px] text-zinc-400">{t.dashboard.tagline}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
              aria-label={t.dashboard.ambientAria}
            />
            <span className="w-8 text-right font-mono text-[11px] text-zinc-400">
              {Math.round(calibration.ambientLuminance * 100)}%
            </span>
          </div>

          <button
            type="button"
            onClick={toggleVoice}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              voiceEnabled
                ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                : 'border-white/15 bg-white/5 text-zinc-400 hover:bg-white/15 hover:text-zinc-200'
            }`}
            title={t.common.voiceToggleTitle}
            aria-label={t.common.voiceToggleTitle}
          >
            {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>{voiceEnabled ? t.common.voiceOn : t.common.voiceOff}</span>
          </button>

          <button
            type="button"
            onClick={toggleMusic}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              musicEnabled
                ? 'border-sky-400/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20'
                : 'border-white/15 bg-white/5 text-zinc-400 hover:bg-white/15 hover:text-zinc-200'
            }`}
            title={t.common.musicToggleTitle}
            aria-label={t.common.musicToggleTitle}
          >
            <Music className="h-3.5 w-3.5" />
            <span>{musicEnabled ? t.common.musicOn : t.common.musicOff}</span>
          </button>

          <button
            type="button"
            onClick={toggleLocale}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:bg-white/15"
            title="Switch language / 切换语言"
            aria-label="Switch language"
          >
            <Languages className="h-3.5 w-3.5 text-sky-400" />
            <span>{t.switchLangLabel}</span>
          </button>

          <button
            type="button"
            onClick={triggerBreakNow}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-300 transition hover:bg-emerald-500/20"
            title={t.dashboard.breakPillTitle}
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{cooldown.enabled ? formatDuration(secondsUntilBreak) : t.common.timerOff}</span>
          </button>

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

          <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 font-mono text-xs font-semibold text-amber-300">
            <Flame className="h-3.5 w-3.5" />
            <span>{t.common.dayStreak(hydrated ? streak : 0)}</span>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-6 py-6 xl:px-10">
        <section className="rounded-2xl border border-white/10 bg-[#111419]/85 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-sky-400">
                {t.dashboard.recommendedKicker}
              </p>
              <h2 className="mt-0.5 text-xl font-bold tracking-tight text-white">
                {completedCount === routine.length
                  ? t.dashboard.circuitComplete
                  : t.dashboard.stationsCompleted(completedCount, routine.length)}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/workout/circuit"
                className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t.dashboard.startCircuit}</span>
              </Link>
              <Link
                href={`/workout/${nextRoutineStep.module}`}
                className="flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {completedCount === 0
                    ? t.dashboard.startPhase(nextLoc.phase)
                    : t.dashboard.nextStep(nextLoc.title)}
                </span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            {routine.map((step) => {
              const loc = t.dashboard.routineDescriptions[step.id] ?? {
                phase: step.phase,
                title: step.title,
              };
              return (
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
                        {loc.phase}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {step.durationMin}m
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-white">{loc.title}</p>
                  </div>
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      step.completedToday ? 'text-emerald-400' : 'text-zinc-700'
                    }`}
                  />
                </Link>
              );
            })}
          </div>
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-zinc-400">
              {t.dashboard.stationsHeading}
            </h2>
            <div className="flex items-center gap-3 font-mono text-xs text-zinc-500">
              {comfortImpact && (
                <span className={comfortImpact.avgDelta >= 0 ? 'text-emerald-300' : 'text-amber-300'}>
                  {t.dashboard.avgComfortDelta(
                    `${comfortImpact.avgDelta >= 0 ? '+' : ''}${comfortImpact.avgDelta}`,
                    comfortImpact.count
                  )}
                </span>
              )}
              <span>
                {t.dashboard.autoCalibrated(
                  calibration.resolutionWidth,
                  calibration.resolutionHeight
                )}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {STATIONS.map((station) => {
              const Icon = station.icon;
              const copy = t.dashboard.stations[station.id];
              return (
                <Link
                  key={station.id}
                  href={`/workout/${station.id}`}
                  className={`group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#111419]/85 p-5 transition hover:-translate-y-0.5 hover:bg-[#151921] ${station.borderHover}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${station.badgeBg}`}
                        >
                          {copy.phase}
                        </span>
                        {station.isNew && (
                          <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-zinc-200">
                            {t.common.newBadge}
                          </span>
                        )}
                      </div>
                      <Icon className={`h-5 w-5 ${station.accent}`} />
                    </div>
                    <h3 className="mt-3 text-lg font-semibold text-white">{copy.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">{copy.subtitle}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        {copy.repsLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-300">
                        {hydrated ? getLastMetricForModule(station.id, sessions, t) : t.common.loading}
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

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <ContrastCurveChart records={contrastThresholds} />
          <ReactionTrendChart sessions={sessions} />

          <div className="flex flex-col rounded-2xl border border-white/10 bg-[#111419]/85 p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">{t.dashboard.recentWorkouts}</h3>
                <p className="text-xs text-zinc-400">{t.dashboard.storedLocally}</p>
              </div>
              <span className="font-mono text-xs text-zinc-500">
                {t.dashboard.totalCount(sessions.length)}
              </span>
            </div>

            {sessions.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-10 text-center">
                <p className="text-xs font-medium text-zinc-300">{t.dashboard.emptyLogTitle}</p>
                <p className="mt-1 text-[11px] text-zinc-500">{t.dashboard.emptyLogDesc}</p>
              </div>
            ) : (
              <ul className="space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '220px' }}>
                {sessions.slice(0, 8).map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/6 bg-black/25 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-100">
                        {t.dashboard.stations[s.module].title}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {formatSessionDetail(s, t)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                      {new Date(s.startedAt).toLocaleDateString(locale === 'zh' ? 'zh-CN' : undefined, {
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

        <footer className="border-t border-white/8 pt-4 pb-6 text-center text-[11px] text-zinc-500">
          {t.dashboard.disclaimerPrefix}
          <strong className="text-zinc-400">{t.dashboard.disclaimerNot}</strong>
          {t.dashboard.disclaimerSuffix}
        </footer>
      </main>
    </div>
  );
}
