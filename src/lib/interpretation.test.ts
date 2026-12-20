import { describe, expect, it } from 'vitest';
import {
  computeStrengthProgress,
  interpretAwarenessResult,
  interpretCardioResult,
  interpretStrengthResult,
} from './interpretation';
import type { ContrastThresholdRecord, WorkoutSession } from './types';

function makeRecord(overrides: Partial<ContrastThresholdRecord> = {}): ContrastThresholdRecord {
  return {
    id: 'csf-test',
    recordedAt: '2026-12-20T12:00:00.000Z',
    spatialFrequencyCpd: 6,
    thresholdContrast: 0.02,
    contrastSensitivity: 50,
    flankersEnabled: false,
    reversals: 8,
    trials: 28,
    ...overrides,
  };
}

describe('computeStrengthProgress', () => {
  it('uses the greater of reversal ratio and trial ratio and clamps to 0..100', () => {
    expect(computeStrengthProgress(0, 8, 0, 42)).toEqual({
      progressPct: 0,
      maxTrialsRemaining: 42,
      turnsRemaining: 8,
      isFinalStretch: false,
    });

    // 4/8 = 50% > 12/42 = 28.6%
    expect(computeStrengthProgress(4, 8, 12, 42)).toEqual({
      progressPct: 50,
      maxTrialsRemaining: 30,
      turnsRemaining: 4,
      isFinalStretch: false,
    });

    // 3/8 = 37.5% < 35/42 = 83.3%
    expect(computeStrengthProgress(3, 8, 35, 42)).toEqual({
      progressPct: 83,
      maxTrialsRemaining: 7,
      turnsRemaining: 5,
      isFinalStretch: true,
    });

    // Over-target clamping
    expect(computeStrengthProgress(10, 8, 50, 42)).toEqual({
      progressPct: 100,
      maxTrialsRemaining: 0,
      turnsRemaining: 0,
      isFinalStretch: true,
    });
  });

  it('triggers final stretch at targetReversals - 2 or maxTrials - 8', () => {
    expect(computeStrengthProgress(5, 8, 20, 42).isFinalStretch).toBe(false);
    expect(computeStrengthProgress(6, 8, 20, 42).isFinalStretch).toBe(true);
    expect(computeStrengthProgress(2, 8, 33, 42).isFinalStretch).toBe(false);
    expect(computeStrengthProgress(2, 8, 34, 42).isFinalStretch).toBe(true);
  });
});

describe('interpretStrengthResult', () => {
  it('classifies conditioning bands separately for <12 CPD vs >=12 CPD', () => {
    expect(
      interpretStrengthResult({
        thresholdContrast: 0.05,
        contrastSensitivity: 20,
        spatialFrequencyCpd: 6,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: [],
      }).band
    ).toBe('building');

    expect(
      interpretStrengthResult({
        thresholdContrast: 0.05,
        contrastSensitivity: 20,
        spatialFrequencyCpd: 12,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: [],
      }).band
    ).toBe('solid');

    expect(
      interpretStrengthResult({
        thresholdContrast: 0.012,
        contrastSensitivity: 83,
        spatialFrequencyCpd: 6,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: [],
      }).band
    ).toBe('sharp');

    expect(
      interpretStrengthResult({
        thresholdContrast: 0.012,
        contrastSensitivity: 83,
        spatialFrequencyCpd: 12,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: [],
      }).band
    ).toBe('high');
  });

  it('ignores mismatched CPD and flanker records when computing trend', () => {
    const res = interpretStrengthResult({
      thresholdContrast: 0.02,
      contrastSensitivity: 50,
      spatialFrequencyCpd: 6,
      flankersEnabled: false,
      reversals: 8,
      trials: 26,
      priorRecords: [
        makeRecord({ spatialFrequencyCpd: 3, contrastSensitivity: 90 }),
        makeRecord({ spatialFrequencyCpd: 6, flankersEnabled: true, contrastSensitivity: 40 }),
      ],
    });

    expect(res.trendKind).toBe('baseline');
    expect(res.previousSensitivity).toBeNull();
    expect(res.bestSensitivity).toBeNull();
    expect(res.deltaPct).toBeNull();
    expect(res.nextAction).toBe('try-flankers');
  });

  it('detects new-best, improved, steady, and softer trends against newest-first history', () => {
    const history = [
      makeRecord({ id: 'latest', contrastSensitivity: 40 }),
      makeRecord({ id: 'older-best', contrastSensitivity: 60 }),
    ];

    expect(
      interpretStrengthResult({
        thresholdContrast: 0.015,
        contrastSensitivity: 65,
        spatialFrequencyCpd: 6,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: history,
      })
    ).toMatchObject({
      trendKind: 'new-best',
      previousSensitivity: 40,
      bestSensitivity: 60,
      deltaPct: 63,
    });

    expect(
      interpretStrengthResult({
        thresholdContrast: 0.02,
        contrastSensitivity: 50,
        spatialFrequencyCpd: 6,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: history,
      })
    ).toMatchObject({
      trendKind: 'improved',
      deltaPct: 25,
    });

    expect(
      interpretStrengthResult({
        thresholdContrast: 0.024,
        contrastSensitivity: 41,
        spatialFrequencyCpd: 6,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: history,
      })
    ).toMatchObject({
      trendKind: 'steady',
      deltaPct: 3,
    });

    expect(
      interpretStrengthResult({
        thresholdContrast: 0.028,
        contrastSensitivity: 35,
        spatialFrequencyCpd: 6,
        flankersEnabled: false,
        reversals: 8,
        trials: 26,
        priorRecords: history,
      })
    ).toMatchObject({
      trendKind: 'softer',
      deltaPct: -12,
    });
  });

  it('flags floor and max-trials convergence and chooses the right next action', () => {
    const floorStandard = interpretStrengthResult({
      thresholdContrast: 0.0042,
      contrastSensitivity: 238,
      spatialFrequencyCpd: 6,
      flankersEnabled: false,
      reversals: 8,
      trials: 30,
      priorRecords: [],
    });
    expect(floorStandard.convergenceQuality).toBe('floor');
    expect(floorStandard.nextAction).toBe('try-flankers');

    const floorWithFlankers = interpretStrengthResult({
      thresholdContrast: 0.004,
      contrastSensitivity: 250,
      spatialFrequencyCpd: 6,
      flankersEnabled: true,
      reversals: 8,
      trials: 30,
      priorRecords: [],
    });
    expect(floorWithFlankers.convergenceQuality).toBe('floor');
    expect(floorWithFlankers.nextAction).toBe('try-12cpd');

    const maxTrials = interpretStrengthResult({
      thresholdContrast: 0.03,
      contrastSensitivity: 33,
      spatialFrequencyCpd: 3,
      flankersEnabled: false,
      reversals: 4,
      trials: 42,
      priorRecords: [],
    });
    expect(maxTrials.convergenceQuality).toBe('max-trials');
    expect(maxTrials.nextAction).toBe('lower-start');

    const threeCpdLocked = interpretStrengthResult({
      thresholdContrast: 0.02,
      contrastSensitivity: 50,
      spatialFrequencyCpd: 3,
      flankersEnabled: false,
      reversals: 8,
      trials: 28,
      priorRecords: [],
    });
    expect(threeCpdLocked.convergenceQuality).toBe('locked');
    expect(threeCpdLocked.nextAction).toBe('try-6cpd');

    const sixCpdFlankersLocked = interpretStrengthResult({
      thresholdContrast: 0.02,
      contrastSensitivity: 50,
      spatialFrequencyCpd: 6,
      flankersEnabled: true,
      reversals: 7,
      trials: 30,
      priorRecords: [],
    });
    expect(sixCpdFlankersLocked.nextAction).toBe('try-12cpd');

    const twelveCpdLocked = interpretStrengthResult({
      thresholdContrast: 0.03,
      contrastSensitivity: 33,
      spatialFrequencyCpd: 12,
      flankersEnabled: false,
      reversals: 8,
      trials: 28,
      priorRecords: [],
    });
    expect(twelveCpdLocked.nextAction).toBe('repeat-steady');
  });
});

function makeCardioSession(
  overrides: Partial<WorkoutSession> = {},
  summaryOverrides: Partial<WorkoutSession['summary']> = {}
): WorkoutSession {
  return {
    id: 'cardio-prev',
    module: 'cardio',
    startedAt: '2026-12-20T12:00:00.000Z',
    durationSec: 30,
    reps: 20,
    sets: 1,
    summary: {
      mode: 'pro',
      avgReactionTimeMs: 460,
      accuracyPct: 90,
      ...summaryOverrides,
    },
    ...overrides,
  };
}

describe('interpretCardioResult', () => {
  it('handles star metronome mode cleanly', () => {
    expect(
      interpretCardioResult({
        mode: 'star',
        avgRtMs: 0,
        accuracyPct: 0,
        starBpm: 75,
        priorSessions: [],
      })
    ).toEqual({
      band: 'solid',
      trendKind: 'baseline',
      rtDeltaMs: null,
      previousRtMs: null,
      nextAction: 'increase-bpm',
      benchmark: null,
    });

    expect(
      interpretCardioResult({
        mode: 'star',
        avgRtMs: 0,
        accuracyPct: 0,
        starBpm: 95,
        priorSessions: [],
      }).nextAction
    ).toBe('try-anti');
  });

  it('classifies pro and anti bands and compares RT against matching prior sessions', () => {
    const history = [
      makeCardioSession({ id: 'anti-only' }, { mode: 'anti', avgReactionTimeMs: 550 }),
      makeCardioSession({ id: 'pro-latest' }, { mode: 'pro', avgReactionTimeMs: 460 }),
    ];

    expect(
      interpretCardioResult({
        mode: 'pro',
        avgRtMs: 400,
        accuracyPct: 95,
        priorSessions: history,
      })
    ).toEqual({
      band: 'sharp',
      trendKind: 'faster',
      rtDeltaMs: -60,
      previousRtMs: 460,
      nextAction: 'try-anti',
      benchmark: null,
    });

    expect(
      interpretCardioResult({
        mode: 'pro',
        avgRtMs: 470,
        accuracyPct: 85,
        priorSessions: history,
      })
    ).toMatchObject({
      band: 'solid',
      trendKind: 'steady',
      rtDeltaMs: 10,
      nextAction: 'widen-ecc',
    });

    expect(
      interpretCardioResult({
        mode: 'anti',
        avgRtMs: 580,
        accuracyPct: 70,
        priorSessions: history,
      })
    ).toMatchObject({
      band: 'building',
      trendKind: 'slower',
      rtDeltaMs: 30,
      previousRtMs: 550,
      nextAction: 'slow-steady',
    });
  });
});

describe('interpretAwarenessResult', () => {
  it('routes next actions across central vigilance, far band, gabor, and steady repeat', () => {
    expect(
      interpretAwarenessResult({
        periphAccPct: 90,
        farAccPct: 85,
        centralAccPct: 60,
        stimulusType: 'shapes',
      })
    ).toEqual({ band: 'solid', nextAction: 'focus-center', benchmark: null });

    expect(
      interpretAwarenessResult({
        periphAccPct: 75,
        farAccPct: 50,
        centralAccPct: 90,
        stimulusType: 'shapes',
      })
    ).toEqual({ band: 'solid', nextAction: 'train-far', benchmark: null });

    expect(
      interpretAwarenessResult({
        periphAccPct: 90,
        farAccPct: 80,
        centralAccPct: 88,
        stimulusType: 'shapes',
      })
    ).toEqual({ band: 'sharp', nextAction: 'try-gabor', benchmark: null });

    expect(
      interpretAwarenessResult({
        periphAccPct: 90,
        farAccPct: 80,
        centralAccPct: 88,
        stimulusType: 'gabor',
      })
    ).toEqual({ band: 'sharp', nextAction: 'repeat-steady', benchmark: null });
  });
});

describe('age-group benchmark adjustments', () => {
  it('returns null benchmark when ageGroup is none', () => {
    expect(
      interpretStrengthResult({
        thresholdContrast: 0.02,
        contrastSensitivity: 50,
        spatialFrequencyCpd: 6,
        flankersEnabled: false,
        reversals: 8,
        trials: 28,
        ageGroup: 'none',
        priorRecords: [],
      }).benchmark
    ).toBeNull();
  });

  it('uses fairer age-adjusted bands for 60+ vs 18-29 across Strength, Cardio, and Awareness', () => {
    // Strength 6 CPD, CS = 40: solid for 18-29, sharp for 60+
    const strengthYoung = interpretStrengthResult({
      thresholdContrast: 0.025,
      contrastSensitivity: 40,
      spatialFrequencyCpd: 6,
      flankersEnabled: false,
      reversals: 8,
      trials: 28,
      ageGroup: '18-29',
      priorRecords: [],
    });
    const strengthSenior = interpretStrengthResult({
      thresholdContrast: 0.025,
      contrastSensitivity: 40,
      spatialFrequencyCpd: 6,
      flankersEnabled: false,
      reversals: 8,
      trials: 28,
      ageGroup: '60+',
      priorRecords: [],
    });
    expect(strengthYoung.band).toBe('solid');
    expect(strengthSenior.band).toBe('sharp');
    expect(strengthSenior.benchmark).toMatchObject({
      typicalLow: 24,
      typicalHigh: 70,
      higherIsBetter: true,
    });

    // Cardio Pro, 500 ms @ 92%: solid for 18-29, sharp for 60+
    const cardioYoung = interpretCardioResult({
      mode: 'pro',
      avgRtMs: 500,
      accuracyPct: 92,
      ageGroup: '18-29',
      priorSessions: [],
    });
    const cardioSenior = interpretCardioResult({
      mode: 'pro',
      avgRtMs: 500,
      accuracyPct: 92,
      ageGroup: '60+',
      priorSessions: [],
    });
    expect(cardioYoung.band).toBe('solid');
    expect(cardioSenior.band).toBe('sharp');
    expect(cardioSenior.benchmark).toMatchObject({
      typicalLow: 400,
      typicalHigh: 575,
      higherIsBetter: false,
      unit: 'ms',
    });

    // Awareness 78% periph @ 76% central: solid for 18-29, sharp for 60+
    const awYoung = interpretAwarenessResult({
      periphAccPct: 78,
      farAccPct: 70,
      centralAccPct: 76,
      stimulusType: 'shapes',
      ageGroup: '18-29',
    });
    const awSenior = interpretAwarenessResult({
      periphAccPct: 78,
      farAccPct: 70,
      centralAccPct: 76,
      stimulusType: 'shapes',
      ageGroup: '60+',
    });
    expect(awYoung.band).toBe('solid');
    expect(awSenior.band).toBe('sharp');
    expect(awSenior.benchmark).toMatchObject({
      typicalLow: 58,
      typicalHigh: 86,
      higherIsBetter: true,
      unit: '%',
    });
  });
});
