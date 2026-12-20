'use client';

import React, { Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useVisionGym } from '@/context/VisionGymContext';
import { WarmupWorkout } from '@/components/workouts/WarmupWorkout';
import { CardioWorkout } from '@/components/workouts/CardioWorkout';
import { FlowWorkout } from '@/components/workouts/FlowWorkout';
import { AwarenessWorkout } from '@/components/workouts/AwarenessWorkout';
import { StrengthWorkout } from '@/components/workouts/StrengthWorkout';
import { VergenceWorkout } from '@/components/workouts/VergenceWorkout';
import { AccommodateWorkout } from '@/components/workouts/AccommodateWorkout';
import { PointerWorkout } from '@/components/workouts/PointerWorkout';
import { CooldownWorkout } from '@/components/workouts/CooldownWorkout';
import { CircuitWorkout } from '@/components/workouts/CircuitWorkout';

function WorkoutModuleContent() {
  const { t } = useVisionGym();
  const params = useParams<{ module: string }>();
  const router = useRouter();
  const mod = params?.module;

  switch (mod) {
    case 'warmup':
      return <WarmupWorkout />;
    case 'cardio':
      return <CardioWorkout />;
    case 'flow':
      return <FlowWorkout />;
    case 'awareness':
      return <AwarenessWorkout />;
    case 'strength':
      return <StrengthWorkout />;
    case 'vergence':
      return <VergenceWorkout />;
    case 'accommodate':
      return <AccommodateWorkout />;
    case 'pointer':
      return <PointerWorkout />;
    case 'cooldown':
      return <CooldownWorkout />;
    case 'circuit':
      return <CircuitWorkout />;
    default:
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[var(--ambient-bg)] p-6 text-center">
          <h1 className="text-2xl font-semibold text-white">{t.notFound.title}</h1>
          <p className="mt-2 text-sm text-zinc-400">
            {t.notFound.desc} <code className="font-mono text-zinc-200">{String(mod)}</code>
          </p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="mt-5 rounded-xl bg-sky-500 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
          >
            {t.notFound.back}
          </button>
        </div>
      );
  }
}

export default function WorkoutModulePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-[var(--ambient-bg)] text-sm text-zinc-400">
          Loading station…
        </div>
      }
    >
      <WorkoutModuleContent />
    </Suspense>
  );
}
