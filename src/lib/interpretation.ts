import type { AgeGroup, ContrastThresholdRecord, WorkoutSession } from './types';

export interface BenchmarkRange {
  min: number;
  max: number;
  typicalLow: number;
  typicalHigh: number;
  value: number;
  higherIsBetter: boolean;
  unit: string;
}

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
  ageGroup?: AgeGroup;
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
  benchmark: BenchmarkRange | null;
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

function getStrengthThresholds(
  cpd: number,
  ageGroup: AgeGroup
): { t1: number; t2: number; t3: number; typicalLow: number; typicalHigh: number; max: number } {
  if (cpd >= 12) {
    if (ageGroup === '60+') return { t1: 8, t2: 20, t3: 45, typicalLow: 12, typicalHigh: 40, max: 90 };
    if (ageGroup === '45-59') return { t1: 10, t2: 26, t3: 58, typicalLow: 16, typicalHigh: 52, max: 110 };
    if (ageGroup === '30-44') return { t1: 13, t2: 34, t3: 72, typicalLow: 22, typicalHigh: 65, max: 120 };
    return { t1: 15, t2: 38, t3: 80, typicalLow: 25, typicalHigh: 75, max: 140 };
  }
  if (cpd <= 3) {
    if (ageGroup === '60+') return { t1: 18, t2: 44, t3: 90, typicalLow: 28, typicalHigh: 80, max: 160 };
    if (ageGroup === '45-59') return { t1: 22, t2: 52, t3: 105, typicalLow: 35, typicalHigh: 95, max: 180 };
    return { t1: 25, t2: 60, t3: 120, typicalLow: 40, typicalHigh: 110, max: 200 };
  }
  // 6 CPD (default)
  if (ageGroup === '60+') return { t1: 14, t2: 36, t3: 78, typicalLow: 24, typicalHigh: 70, max: 140 };
  if (ageGroup === '45-59') return { t1: 18, t2: 46, t3: 95, typicalLow: 32, typicalHigh: 85, max: 160 };
  if (ageGroup === '30-44') return { t1: 23, t2: 56, t3: 112, typicalLow: 40, typicalHigh: 105, max: 190 };
  return { t1: 25, t2: 60, t3: 120, typicalLow: 45, typicalHigh: 115, max: 200 };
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
    ageGroup = 'none',
    priorRecords,
  } = input;

  // 1. Qualitative conditioning band (higher sensitivity = fainter stripes detected)
  const th = getStrengthThresholds(spatialFrequencyCpd, ageGroup);
  let band: StrengthBand;
  if (contrastSensitivity < th.t1) band = 'building';
  else if (contrastSensitivity < th.t2) band = 'solid';
  else if (contrastSensitivity < th.t3) band = 'sharp';
  else band = 'high';

  const benchmark: BenchmarkRange | null =
    ageGroup === 'none'
      ? null
      : {
          min: 0,
          max: Math.max(th.max, Math.ceil(contrastSensitivity * 1.15)),
          typicalLow: th.typicalLow,
          typicalHigh: th.typicalHigh,
          value: contrastSensitivity,
          higherIsBetter: true,
          unit: '',
        };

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
    benchmark,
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
  ageGroup?: AgeGroup;
  priorSessions: readonly WorkoutSession[];
}

export interface CardioInterpretation {
  band: SimpleConditioningBand;
  trendKind: CardioTrendKind;
  rtDeltaMs: number | null;
  previousRtMs: number | null;
  nextAction: CardioNextAction;
  benchmark: BenchmarkRange | null;
}

function getCardioThresholds(
  mode: 'pro' | 'anti',
  ageGroup: AgeGroup
): { sharpRt: number; solidRt: number; typicalLow: number; typicalHigh: number; min: number; max: number } {
  if (mode === 'pro') {
    if (ageGroup === '60+') return { sharpRt: 530, solidRt: 710, typicalLow: 400, typicalHigh: 575, min: 250, max: 850 };
    if (ageGroup === '45-59') return { sharpRt: 480, solidRt: 660, typicalLow: 360, typicalHigh: 515, min: 230, max: 800 };
    if (ageGroup === '30-44') return { sharpRt: 445, solidRt: 625, typicalLow: 330, typicalHigh: 470, min: 220, max: 760 };
    return { sharpRt: 420, solidRt: 600, typicalLow: 310, typicalHigh: 440, min: 200, max: 720 };
  }
  // anti
  if (ageGroup === '60+') return { sharpRt: 640, solidRt: 820, typicalLow: 495, typicalHigh: 685, min: 320, max: 960 };
  if (ageGroup === '45-59') return { sharpRt: 590, solidRt: 770, typicalLow: 450, typicalHigh: 625, min: 290, max: 910 };
  if (ageGroup === '30-44') return { sharpRt: 550, solidRt: 730, typicalLow: 415, typicalHigh: 575, min: 270, max: 860 };
  return { sharpRt: 520, solidRt: 700, typicalLow: 390, typicalHigh: 540, min: 250, max: 820 };
}

export function interpretCardioResult(input: InterpretCardioInput): CardioInterpretation {
  const { mode, avgRtMs, accuracyPct, starBpm, ageGroup = 'none', priorSessions } = input;

  if (mode === 'star') {
    return {
      band: 'solid',
      trendKind: 'baseline',
      rtDeltaMs: null,
      previousRtMs: null,
      nextAction: (starBpm ?? 60) < 90 ? 'increase-bpm' : 'try-anti',
      benchmark: null,
    };
  }

  const th = getCardioThresholds(mode, ageGroup);
  let band: SimpleConditioningBand;
  if (mode === 'pro') {
    if (accuracyPct >= 90 && avgRtMs <= th.sharpRt) band = 'sharp';
    else if (accuracyPct >= 80 && avgRtMs <= th.solidRt) band = 'solid';
    else band = 'building';
  } else {
    if (accuracyPct >= 85 && avgRtMs <= th.sharpRt) band = 'sharp';
    else if (accuracyPct >= 75 && avgRtMs <= th.solidRt) band = 'solid';
    else band = 'building';
  }

  const benchmark: BenchmarkRange | null =
    ageGroup === 'none' || avgRtMs <= 0
      ? null
      : {
          min: Math.min(th.min, Math.max(150, avgRtMs - 30)),
          max: Math.max(th.max, avgRtMs + 40),
          typicalLow: th.typicalLow,
          typicalHigh: th.typicalHigh,
          value: avgRtMs,
          higherIsBetter: false,
          unit: 'ms',
        };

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

  return { band, trendKind, rtDeltaMs, previousRtMs, nextAction, benchmark };
}

export type AwarenessNextAction = 'focus-center' | 'train-far' | 'try-gabor' | 'repeat-steady';

export interface InterpretAwarenessInput {
  periphAccPct: number;
  farAccPct: number;
  centralAccPct: number;
  stimulusType: 'shapes' | 'gabor';
  ageGroup?: AgeGroup;
}

export interface AwarenessInterpretation {
  band: SimpleConditioningBand;
  nextAction: AwarenessNextAction;
  benchmark: BenchmarkRange | null;
}

export function interpretAwarenessResult(
  input: InterpretAwarenessInput
): AwarenessInterpretation {
  const { periphAccPct, farAccPct, centralAccPct, stimulusType, ageGroup = 'none' } = input;

  const th =
    ageGroup === '60+'
      ? { sharpPeriph: 74, sharpCentral: 72, solidPeriph: 55, typicalLow: 58, typicalHigh: 86 }
      : ageGroup === '45-59'
      ? { sharpPeriph: 80, sharpCentral: 78, solidPeriph: 60, typicalLow: 64, typicalHigh: 90 }
      : { sharpPeriph: 85, sharpCentral: 80, solidPeriph: 65, typicalLow: 70, typicalHigh: 95 };

  let band: SimpleConditioningBand;
  if (periphAccPct >= th.sharpPeriph && centralAccPct >= th.sharpCentral) band = 'sharp';
  else if (periphAccPct >= th.solidPeriph) band = 'solid';
  else band = 'building';

  const benchmark: BenchmarkRange | null =
    ageGroup === 'none'
      ? null
      : {
          min: 0,
          max: 100,
          typicalLow: th.typicalLow,
          typicalHigh: th.typicalHigh,
          value: periphAccPct,
          higherIsBetter: true,
          unit: '%',
        };

  let nextAction: AwarenessNextAction;
  if (centralAccPct < 70) nextAction = 'focus-center';
  else if (farAccPct < 60) nextAction = 'train-far';
  else if (periphAccPct >= th.sharpPeriph && stimulusType === 'shapes') nextAction = 'try-gabor';
  else nextAction = 'repeat-steady';

  return { band, nextAction, benchmark };
}
