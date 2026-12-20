'use client';

import React, { Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CardioWorkout } from '@/components/workouts/CardioWorkout';
import { FlowWorkout } from '@/components/workouts/FlowWorkout';
import { AwarenessWorkout } from '@/components/workouts/AwarenessWorkout';
import { StrengthWorkout } from '@/components/workouts/StrengthWorkout';
import { CooldownWorkout } from '@/components/workouts/CooldownWorkout';

function WorkoutModuleContent() {
  const params = useParams<{ module: string }>();
  const router = useRouter();
  const mod = params?.module;

  switch (mod) {
    case 'cardio':
      return <CardioWorkout />;
    case 'flow':
      return <FlowWorkout />;
    case 'awareness':
      return <AwarenessWorkout />;
    case 'strength':
      return <StrengthWorkout />;
    case 'cooldown':
      return <CooldownWorkout />;
    default:
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[var(--ambient-bg)] p-6 text-center">
          <h1 className="text-2xl font-semibold text-white">Station Not Found</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Unknown workout module: <code className="font-mono text-zinc-200">{String(mod)}</code>
          </p>
          <button
            type="button"
            onClick={() => router.push('/')}
            className="mt-5 rounded-xl bg-sky-500 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
          >
            Back to Gym Floor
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
