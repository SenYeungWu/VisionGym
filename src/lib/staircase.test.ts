import { describe, expect, it } from 'vitest';
import { AdaptiveStaircase } from './staircase';

describe('AdaptiveStaircase (3-down / 1-up)', () => {
  it('holds contrast until 3 consecutive correct responses, then steps down', () => {
    const sc = new AdaptiveStaircase({
      initialContrast: 0.4,
      coarseFactor: 0.75,
    });

    const t1 = sc.recordResponse(true);
    expect(t1.stepDirection).toBe('hold');
    expect(sc.currentContrast).toBeCloseTo(0.4, 6);

    const t2 = sc.recordResponse(true);
    expect(t2.stepDirection).toBe('hold');
    expect(sc.currentContrast).toBeCloseTo(0.4, 6);

    const t3 = sc.recordResponse(true);
    expect(t3.stepDirection).toBe('down');
    expect(sc.currentContrast).toBeCloseTo(0.4 * 0.75, 6);
    expect(sc.consecutiveCorrect).toBe(0);
  });

  it('steps up immediately on 1 incorrect response and resets streak', () => {
    const sc = new AdaptiveStaircase({
      initialContrast: 0.2,
      coarseFactor: 0.8,
    });

    sc.recordResponse(true);
    sc.recordResponse(true);
    const miss = sc.recordResponse(false);

    expect(miss.stepDirection).toBe('up');
    expect(sc.consecutiveCorrect).toBe(0);
    expect(sc.currentContrast).toBeCloseTo(0.2 / 0.8, 6);
  });

  it('detects reversals and switches from coarseFactor to fineFactor after 2 reversals', () => {
    const sc = new AdaptiveStaircase({
      initialContrast: 0.4,
      coarseFactor: 0.5,
      fineFactor: 0.8,
      fineAfterReversals: 2,
    });

    // 3 correct -> down (0.4 -> 0.2), lastDirection = down
    sc.recordResponse(true);
    sc.recordResponse(true);
    sc.recordResponse(true);
    expect(sc.reversalCount).toBe(0);
    expect(sc.activeFactor).toBe(0.5);

    // 1 wrong -> up reversal #1 at 0.2 (0.2 -> 0.4)
    const rev1 = sc.recordResponse(false);
    expect(rev1.isReversal).toBe(true);
    expect(sc.reversalCount).toBe(1);
    expect(sc.activeFactor).toBe(0.5);
    expect(sc.currentContrast).toBeCloseTo(0.4, 6);

    // 3 correct -> down reversal #2 at 0.4 (switches to fineFactor 0.8!)
    sc.recordResponse(true);
    sc.recordResponse(true);
    const rev2 = sc.recordResponse(true);
    expect(rev2.isReversal).toBe(true);
    expect(sc.reversalCount).toBe(2);
    expect(sc.activeFactor).toBe(0.8);
    expect(sc.currentContrast).toBeCloseTo(0.4 * 0.8, 6);
  });

  it('clamps contrast to [minContrast, maxContrast]', () => {
    const sc = new AdaptiveStaircase({
      initialContrast: 0.01,
      minContrast: 0.008,
      maxContrast: 0.5,
      coarseFactor: 0.5,
    });

    sc.recordResponse(true);
    sc.recordResponse(true);
    sc.recordResponse(true);
    expect(sc.currentContrast).toBe(0.008);

    const scHigh = new AdaptiveStaircase({
      initialContrast: 0.45,
      maxContrast: 0.5,
      coarseFactor: 0.5,
    });
    scHigh.recordResponse(false);
    expect(scHigh.currentContrast).toBe(0.5);
  });

  it('computes geometric mean of reversals and marks complete at targetReversals', () => {
    const sc = new AdaptiveStaircase({
      initialContrast: 0.3,
      coarseFactor: 0.75,
      fineFactor: 0.85,
      targetReversals: 4,
    });

    // Drive alternating reversals
    for (let i = 0; i < 40 && !sc.isComplete(); i++) {
      if (i % 5 === 3) {
        sc.recordResponse(false);
      } else {
        sc.recordResponse(true);
      }
    }

    expect(sc.isComplete()).toBe(true);
    expect(sc.reversalCount).toBe(4);

    const revs = sc.reversals;
    const expectedGeoMean = Math.exp(
      revs.reduce((s, v) => s + Math.log(v), 0) / revs.length
    );
    expect(sc.getThreshold()).toBeCloseTo(expectedGeoMean, 6);
    expect(sc.getAccuracyPct()).toBeGreaterThan(0);
  });
});
