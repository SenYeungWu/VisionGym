import type { ContrastThresholdRecord, WorkoutSession } from './types';

export type StrengthBand = 'building' | 'solid' | 'sharp' | 'high';
export type StrengthConvergenceQuality = 'locked' | 'floor' | 'max-trials';
export type StrengthTrendKind = 'baseline' | 'new-best' | 'improved' | 'steady' | 'softer';
export type StrengthNextAction =
  | 'try-flankers'
  | 'try-12cpd'
  | 'try-6cpd'
  | 'lower-start'
  | 'repeat-steady';

export interface StrengthProgress {
  progressPct: number;
  maxTrialsRemaining: number;
  turnsRemaining: number;
  isFinalStretch: boolean;
}

export interface InterpretStrengthInput {
  thresholdContrast: number;
  contrastSensitivity: number;
  spatialFrequencyCpd: number;
  flankersEnabled: boolean;
  reversals: number;
  targetReversals?: number;
  trials: number;
  maxTrials?: number;
  minContrast?: number;
  priorRecords: readonly ContrastThresholdRecord[];
}

export interface StrengthInterpretation {
  band: StrengthBand;
  convergenceQuality: StrengthConvergenceQuality;
  trendKind: StrengthTrendKind;
  previousSensitivity: number | null;
  bestSensitivity: number | null;
  deltaPct: number | null;
  nextAction: StrengthNextAction;
}

export function computeStrengthProgress(
  reversals: number,
  targetReversals: number,
  trials: number,
  maxTrials: number
): StrengthProgress {
  const safeTarget = Math.max(1, targetReversals);
  const safeMax = Math.max(1, maxTrials);
  const ratio = Math.min(1, Math.max(0, Math.max(reversals / safeTarget, trials / safeMax)));

  return {
    progressPct: Math.round(ratio * 100),
    maxTrialsRemaining: Math.max(0, safeMax - trials),
    turnsRemaining: Math.max(0, safeTarget - reversals),
    isFinalStretch:
      reversals >= Math.max(1, safeTarget - 2) || trials >= Math.max(1, safeMax - 8),
  };
}

export function interpretStrengthResult(input: InterpretStrengthInput): StrengthInterpretation {
  const {
    thresholdContrast,
    contrastSensitivity,
    spatialFrequencyCpd,
    flankersEnabled,
    reversals,
    targetReversals = 8,
    maxTrials = 42,
    minContrast = 0.004,
    priorRecords,
  } = input;

  // 1. Qualitative conditioning band (higher sensitivity = fainter stripes detected)
  let band: StrengthBand;
  if (spatialFrequencyCpd >= 12) {
    if (contrastSensitivity < 15) band = 'building';
    else if (contrastSensitivity < 38) band = 'solid';
    else if (contrastSensitivity < 80) band = 'sharp';
    else band = 'high';
  } else {
    if (contrastSensitivity < 25) band = 'building';
    else if (contrastSensitivity < 60) band = 'solid';
    else if (contrastSensitivity < 120) band = 'sharp';
    else band = 'high';
  }

  // 2. Staircase convergence quality
  let convergenceQuality: StrengthConvergenceQuality;
  if (thresholdContrast <= minContrast * 1.15) {
    convergenceQuality = 'floor';
  } else if (reversals >= targetReversals - 2) {
    convergenceQuality = 'locked';
  } else {
    convergenceQuality = 'max-trials';
  }

  // 3. Personal trend vs. prior runs with the same CPD & flanker condition
  // priorRecords are assumed sorted newest-first from IndexedDB.
  const matching = priorRecords.filter(
    (r) =>
      r.spatialFrequencyCpd === spatialFrequencyCpd &&
      Boolean(r.flankersEnabled) === flankersEnabled
  );

  let trendKind: StrengthTrendKind = 'baseline';
  let previousSensitivity: number | null = null;
  let bestSensitivity: number | null = null;
  let deltaPct: number | null = null;

  if (matching.length > 0) {
    previousSensitivity = matching[0].contrastSensitivity;
    bestSensitivity = Math.max(...matching.map((r) => r.contrastSensitivity));
    deltaPct = Math.round(
      ((contrastSensitivity - previousSensitivity) / Math.max(0.1, previousSensitivity)) * 100
    );

    if (contrastSensitivity > bestSensitivity * 1.02) {
      trendKind = 'new-best';
    } else if (deltaPct >= 5) {
      trendKind = 'improved';
    } else if (deltaPct <= -5) {
      trendKind = 'softer';
    } else {
      trendKind = 'steady';
    }
  }

  // 4. Suggested next step
  let nextAction: StrengthNextAction;
  if (convergenceQuality === 'floor' && !flankersEnabled) {
    nextAction = 'try-flankers';
  } else if (convergenceQuality === 'floor' && spatialFrequencyCpd < 12) {
    nextAction = 'try-12cpd';
  } else if (convergenceQuality === 'max-trials') {
    nextAction = 'lower-start';
  } else if (spatialFrequencyCpd === 6 && !flankersEnabled) {
    nextAction = 'try-flankers';
  } else if (spatialFrequencyCpd === 3) {
    nextAction = 'try-6cpd';
  } else if (spatialFrequencyCpd === 6 && flankersEnabled) {
    nextAction = 'try-12cpd';
  } else {
    nextAction = 'repeat-steady';
  }

  // Ensure maxTrials stays referenced cleanly if callers inspect inputs
  void maxTrials;

  return {
    band,
    convergenceQuality,
    trendKind,
    previousSensitivity,
    bestSensitivity,
    deltaPct,
    nextAction,
  };
}

export type SimpleConditioningBand = 'building' | 'solid' | 'sharp';
export type CardioTrendKind = 'baseline' | 'faster' | 'steady' | 'slower';
export type CardioNextAction =
  | 'try-anti'
  | 'try-star'
  | 'slow-steady'
  | 'widen-ecc'
  | 'increase-bpm';

export interface InterpretCardioInput {
  mode: 'pro' | 'anti' | 'star';
  avgRtMs: number;
  accuracyPct: number;
  starBpm?: number;
  priorSessions: readonly WorkoutSession[];
}

export interface CardioInterpretation {
  band: SimpleConditioningBand;
  trendKind: CardioTrendKind;
  rtDeltaMs: number | null;
  previousRtMs: number | null;
  nextAction: CardioNextAction;
}

export function interpretCardioResult(input: InterpretCardioInput): CardioInterpretation {
  const { mode, avgRtMs, accuracyPct, starBpm, priorSessions } = input;

  if (mode === 'star') {
    return {
      band: 'solid',
      trendKind: 'baseline',
      rtDeltaMs: null,
      previousRtMs: null,
      nextAction: (starBpm ?? 60) < 90 ? 'increase-bpm' : 'try-anti',
    };
  }

  let band: SimpleConditioningBand;
  if (mode === 'pro') {
    if (accuracyPct >= 90 && avgRtMs <= 420) band = 'sharp';
    else if (accuracyPct >= 80 && avgRtMs <= 600) band = 'solid';
    else band = 'building';
  } else {
    if (accuracyPct >= 85 && avgRtMs <= 520) band = 'sharp';
    else if (accuracyPct >= 75 && avgRtMs <= 700) band = 'solid';
    else band = 'building';
  }

  // priorSessions are sorted newest-first from IndexedDB.
  const previous = priorSessions.find(
    (s) =>
      s.module === 'cardio' &&
      s.summary.mode === mode &&
      typeof s.summary.avgReactionTimeMs === 'number' &&
      s.summary.avgReactionTimeMs > 0
  );

  let trendKind: CardioTrendKind = 'baseline';
  let previousRtMs: number | null = null;
  let rtDeltaMs: number | null = null;

  if (previous && typeof previous.summary.avgReactionTimeMs === 'number') {
    previousRtMs = previous.summary.avgReactionTimeMs;
    rtDeltaMs = Math.round(avgRtMs - previousRtMs);
    if (rtDeltaMs <= -15) trendKind = 'faster';
    else if (rtDeltaMs >= 15) trendKind = 'slower';
    else trendKind = 'steady';
  }

  let nextAction: CardioNextAction;
  if (accuracyPct < 75) nextAction = 'slow-steady';
  else if (mode === 'pro' && band === 'sharp') nextAction = 'try-anti';
  else if (mode === 'pro') nextAction = 'widen-ecc';
  else if (mode === 'anti' && band === 'sharp') nextAction = 'try-star';
  else nextAction = 'try-star';

  return { band, trendKind, rtDeltaMs, previousRtMs, nextAction };
}

export type AwarenessNextAction = 'focus-center' | 'train-far' | 'try-gabor' | 'repeat-steady';

export interface InterpretAwarenessInput {
  periphAccPct: number;
  farAccPct: number;
  centralAccPct: number;
  stimulusType: 'shapes' | 'gabor';
}

export interface AwarenessInterpretation {
  band: SimpleConditioningBand;
  nextAction: AwarenessNextAction;
}

export function interpretAwarenessResult(
  input: InterpretAwarenessInput
): AwarenessInterpretation {
  const { periphAccPct, farAccPct, centralAccPct, stimulusType } = input;

  let band: SimpleConditioningBand;
  if (periphAccPct >= 85 && centralAccPct >= 80) band = 'sharp';
  else if (periphAccPct >= 65) band = 'solid';
  else band = 'building';

  let nextAction: AwarenessNextAction;
  if (centralAccPct < 70) nextAction = 'focus-center';
  else if (farAccPct < 60) nextAction = 'train-far';
  else if (periphAccPct >= 85 && stimulusType === 'shapes') nextAction = 'try-gabor';
  else nextAction = 'repeat-steady';

  return { band, nextAction };
}
