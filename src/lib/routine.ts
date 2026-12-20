import type {
  ContrastThresholdRecord,
  RoutineStep,
  WorkoutModule,
  WorkoutSession,
} from './types';

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Counts consecutive local calendar days ending today (or yesterday if no workout yet today)
 * with at least one completed VisionGym session.
 */
export function computeDailyStreak(sessions: WorkoutSession[], now = new Date()): number {
  if (sessions.length === 0) return 0;

  const activeDays = new Set<string>();
  for (const s of sessions) {
    const d = new Date(s.startedAt);
    if (!Number.isNaN(d.getTime())) {
      activeDays.add(toLocalDayKey(d));
    }
  }

  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDays.has(toLocalDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDays.has(toLocalDayKey(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (activeDays.has(toLocalDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getRecommendedRoutine(
  sessions: WorkoutSession[],
  now = new Date()
): RoutineStep[] {
  const todayKey = toLocalDayKey(now);
  const completedModules = new Set<WorkoutModule>();

  for (const s of sessions) {
    const d = new Date(s.startedAt);
    if (!Number.isNaN(d.getTime()) && toLocalDayKey(d) === todayKey) {
      completedModules.add(s.module);
    }
  }

  return [
    {
      id: 'warmup-isometrics',
      module: 'warmup',
      phase: 'Warm-Up',
      title: '8-Way Eye Isometrics',
      durationMin: 1,
      description: 'End-range holds across cardinal & diagonal directions with head still.',
      completedToday: completedModules.has('warmup'),
    },
    {
      id: 'cardio-saccades',
      module: 'cardio',
      phase: 'Cardio',
      title: 'Multi-Axis Saccades',
      durationMin: 3,
      description: '20 crisp jumps across horizontal, vertical, or diagonal axes.',
      completedToday: completedModules.has('cardio'),
    },
    {
      id: 'flow-pursuit',
      module: 'flow',
      phase: 'Flow',
      title: 'Smooth Pursuit Flow',
      durationMin: 2,
      description: 'Edge-to-edge sinusoidal, figure-8, Big H, or circle tracking.',
      completedToday: completedModules.has('flow'),
    },
    {
      id: 'strength-gabor',
      module: 'strength',
      phase: 'Strength',
      title: 'Adaptive Gabor Set',
      durationMin: 4,
      description: '3-down / 1-up contrast staircase at 6 CPD.',
      completedToday: completedModules.has('strength'),
    },
    {
      id: 'awareness-ufov',
      module: 'awareness',
      phase: 'Awareness',
      title: 'Peripheral UFOV',
      durationMin: 3,
      description: 'Central vigilance plus wide-angle peripheral detection.',
      completedToday: completedModules.has('awareness'),
    },
    {
      id: 'cooldown-202020',
      module: 'cooldown',
      phase: 'Cooldown',
      title: 'Resets & Palming',
      durationMin: 1,
      description: 'Palming blackout, orbital-rim body scan, and blink reset.',
      completedToday: completedModules.has('cooldown'),
    },
  ];
}

export interface FrequencyAggregate {
  cpd: number;
  standardLatest: ContrastThresholdRecord | null;
  standardBest: ContrastThresholdRecord | null;
  flankersLatest: ContrastThresholdRecord | null;
  flankersBest: ContrastThresholdRecord | null;
}

export const STANDARD_CPDS = [3, 6, 12] as const;

/**
 * Aggregates latest and personal-best contrast sensitivity thresholds per spatial frequency,
 * separated by Standard vs Lateral Masking (Flankers).
 */
export function aggregateContrastCurve(
  records: ContrastThresholdRecord[],
  cpds: readonly number[] = STANDARD_CPDS
): FrequencyAggregate[] {
  const sorted = [...records].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

  return cpds.map((cpd) => {
    const standard = sorted.filter((r) => r.spatialFrequencyCpd === cpd && !r.flankersEnabled);
    const flankers = sorted.filter((r) => r.spatialFrequencyCpd === cpd && r.flankersEnabled);

    const pickBest = (list: ContrastThresholdRecord[]) =>
      list.length === 0
        ? null
        : list.reduce((best, item) =>
            item.contrastSensitivity > best.contrastSensitivity ? item : best
          );

    return {
      cpd,
      standardLatest: standard[0] ?? null,
      standardBest: pickBest(standard),
      flankersLatest: flankers[0] ?? null,
      flankersBest: pickBest(flankers),
    };
  });
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface ComfortImpact {
  count: number;
  avgDelta: number;
}

/**
 * Computes average (postComfort - preComfort) across sessions that logged both ratings.
 */
export function computeComfortImpact(sessions: WorkoutSession[]): ComfortImpact | null {
  const paired = sessions.filter(
    (s) =>
      typeof s.summary.preComfort === 'number' && typeof s.summary.postComfort === 'number'
  );
  if (paired.length === 0) return null;
  const totalDelta = paired.reduce(
    (sum, s) => sum + ((s.summary.postComfort ?? 0) - (s.summary.preComfort ?? 0)),
    0
  );
  return {
    count: paired.length,
    avgDelta: Math.round((totalDelta / paired.length) * 10) / 10,
  };
}
