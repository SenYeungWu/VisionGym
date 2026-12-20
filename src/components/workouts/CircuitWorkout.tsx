'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Play, SkipBack, SkipForward } from 'lucide-react';
import { useVisionGym } from '@/context/VisionGymContext';
import { WarmupWorkout } from '@/components/workouts/WarmupWorkout';
import { CardioWorkout } from '@/components/workouts/CardioWorkout';
import { FlowWorkout } from '@/components/workouts/FlowWorkout';
import { StrengthWorkout } from '@/components/workouts/StrengthWorkout';
import { AwarenessWorkout } from '@/components/workouts/AwarenessWorkout';
import { CooldownWorkout } from '@/components/workouts/CooldownWorkout';

type CircuitPlan = 'ramp10' | 'full15';
type StepKey = 'warmup' | 'cardio' | 'reset' | 'flow' | 'strength' | 'awareness' | 'cooldown';

const PLAN_STEPS: Record<CircuitPlan, StepKey[]> = {
  ramp10: ['warmup', 'cardio', 'reset', 'flow', 'cooldown'],
  full15: ['warmup', 'cardio', 'reset', 'flow', 'strength', 'awareness', 'cooldown'],
};

export function CircuitWorkout() {
  const { t, speak } = useVisionGym();
  const [plan, setPlan] = useState<CircuitPlan | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done) {
      speak('complete');
    }
  }, [done, speak]);

  if (!plan) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[var(--ambient-bg)] p-6 text-zinc-100">
        <div className="w-full max-w-xl rounded-2xl border border-white/12 bg-[#12151c] p-7 shadow-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">
            {t.circuit.kicker}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">{t.circuit.title}</h1>
          <p className="mt-1.5 text-sm text-zinc-400">{t.circuit.desc}</p>

          <div className="mt-6 space-y-3">
            {(['ramp10', 'full15'] as CircuitPlan[]).map((id) => {
              const label = id === 'ramp10' ? t.circuit.rampLabel : t.circuit.fullLabel;
              const desc = id === 'ramp10' ? t.circuit.rampDesc : t.circuit.fullDesc;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPlan(id);
                    setStepIdx(0);
                    setDone(false);
                  }}
                  className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/30 p-4 text-left transition hover:border-sky-400/50 hover:bg-sky-500/10"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{label}</p>
                    <p className="mt-1 text-xs text-zinc-400">{desc}</p>
                  </div>
                  <Play className="h-5 w-5 shrink-0 fill-current text-sky-400" />
                </button>
              );
            })}
          </div>

          <div className="mt-6 text-center">
            <Link href="/" className="text-xs text-zinc-400 hover:text-white">
              {t.circuit.backLink}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const steps = PLAN_STEPS[plan];
  const planLabel = plan === 'ramp10' ? t.circuit.rampLabel : t.circuit.fullLabel;

  if (done) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[var(--ambient-bg)] p-6 text-center text-zinc-100">
        <div className="w-full max-w-md rounded-2xl border border-emerald-400/30 bg-[#12151c] p-8 shadow-2xl">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
          <h1 className="mt-3 text-2xl font-bold text-white">{t.circuit.completeTitle}</h1>
          <p className="mt-2 text-sm text-zinc-400">
            {t.circuit.completeDesc(steps.length, planLabel)}
          </p>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={() => setPlan(null)}
              className="flex-1 rounded-xl border border-white/12 py-2.5 text-sm text-zinc-300 hover:bg-white/5"
            >
              {t.circuit.runAnother}
            </button>
            <Link
              href="/"
              className="flex flex-1 items-center justify-center rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              {t.common.gymFloor}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentKey = steps[stepIdx];
  const goPrev = () => {
    setStepIdx((i) => Math.max(0, i - 1));
  };
  const goNext = () => {
    if (stepIdx + 1 >= steps.length) {
      setDone(true);
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  const banner = (
    <div className="flex items-center justify-between gap-4 text-xs">
      <div className="flex items-center gap-2">
        <span className="font-mono text-sky-300">
          {t.circuit.progressLabel(stepIdx + 1, steps.length)}
        </span>
        <span className="text-zinc-500">·</span>
        <span className="font-semibold text-white">{t.circuit.steps[currentKey]}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={goPrev}
          disabled={stepIdx === 0}
          className="flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <SkipBack className="h-3 w-3" />
          {t.common.prevStation}
        </button>
        <button
          type="button"
          onClick={goNext}
          className="flex items-center gap-1 rounded-md bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/35"
        >
          <SkipForward className="h-3 w-3" />
          {stepIdx + 1 >= steps.length ? t.common.finishCircuit : t.common.nextStation}
        </button>
      </div>
    </div>
  );

  const floatingOverlay = (currentKey === 'strength' || currentKey === 'awareness') && (
    <div className="fixed left-1/2 top-14 z-40 -translate-x-1/2 rounded-full border border-sky-400/30 bg-[#0d141c]/90 px-4 py-1.5 backdrop-blur-md">
      {banner}
    </div>
  );

  switch (currentKey) {
    case 'warmup':
      return <WarmupWorkout key="c-warmup" defaultHoldSec={3} circuitBanner={banner} onCircuitNext={goNext} />;
    case 'cardio':
      return <CardioWorkout key="c-cardio" defaultReps={20} circuitBanner={banner} onCircuitNext={goNext} />;
    case 'reset':
      return <CooldownWorkout key="c-reset" defaultResetType="rapid-blink" circuitBanner={banner} onCircuitNext={goNext} />;
    case 'flow':
      return <FlowWorkout key="c-flow" defaultDurationSec={60} circuitBanner={banner} onCircuitNext={goNext} />;
    case 'strength':
      return (
        <div key="c-strength" className="relative h-screen w-screen overflow-hidden">
          {floatingOverlay}
          <StrengthWorkout />
        </div>
      );
    case 'awareness':
      return (
        <div key="c-awareness" className="relative h-screen w-screen overflow-hidden">
          {floatingOverlay}
          <AwarenessWorkout />
        </div>
      );
    case 'cooldown':
      return <CooldownWorkout key="c-cooldown" defaultResetType="palming" circuitBanner={banner} onCircuitNext={goNext} />;
  }
}
