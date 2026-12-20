export interface StaircaseConfig {
  initialContrast?: number;
  minContrast?: number;
  maxContrast?: number;
  coarseFactor?: number;
  fineFactor?: number;
  targetReversals?: number;
  maxTrials?: number;
  fineAfterReversals?: number;
}

export interface StaircaseTrial {
  trialNumber: number;
  contrast: number;
  correct: boolean;
  isReversal: boolean;
  stepDirection: 'up' | 'down' | 'hold';
}

type Direction = 'up' | 'down' | null;

/**
 * 3-down / 1-up adaptive staircase (Levitt, 1971).
 * Converges to ~79.4% correct threshold.
 * - 3 consecutive correct responses -> decrease contrast (multiply by factor)
 * - 1 incorrect response -> increase contrast (divide by factor)
 * - Uses coarse factor initially, switches to fine factor after `fineAfterReversals` reversals.
 */
export class AdaptiveStaircase {
  readonly minContrast: number;
  readonly maxContrast: number;
  readonly coarseFactor: number;
  readonly fineFactor: number;
  readonly targetReversals: number;
  readonly maxTrials: number;
  readonly fineAfterReversals: number;

  private _currentContrast: number;
  private _consecutiveCorrect = 0;
  private _lastDirection: Direction = null;
  private _trials: StaircaseTrial[] = [];
  private _reversalContrasts: number[] = [];

  constructor(config: StaircaseConfig = {}) {
    this.minContrast = config.minContrast ?? 0.004;
    this.maxContrast = config.maxContrast ?? 1.0;
    this.coarseFactor = config.coarseFactor ?? 0.75;
    this.fineFactor = config.fineFactor ?? 0.85;
    this.targetReversals = config.targetReversals ?? 8;
    this.maxTrials = config.maxTrials ?? 45;
    this.fineAfterReversals = config.fineAfterReversals ?? 2;

    const initial = config.initialContrast ?? 0.25;
    this._currentContrast = this.clampContrast(initial);
  }

  private clampContrast(value: number): number {
    return Math.min(this.maxContrast, Math.max(this.minContrast, value));
  }

  get currentContrast(): number {
    return this._currentContrast;
  }

  get consecutiveCorrect(): number {
    return this._consecutiveCorrect;
  }

  get trials(): readonly StaircaseTrial[] {
    return this._trials;
  }

  get reversals(): readonly number[] {
    return this._reversalContrasts;
  }

  get reversalCount(): number {
    return this._reversalContrasts.length;
  }

  get activeFactor(): number {
    return this._reversalContrasts.length >= this.fineAfterReversals
      ? this.fineFactor
      : this.coarseFactor;
  }

  recordResponse(correct: boolean): StaircaseTrial {
    const contrastAtTrial = this._currentContrast;
    let stepDirection: 'up' | 'down' | 'hold' = 'hold';
    let isReversal = false;

    if (correct) {
      this._consecutiveCorrect += 1;
      if (this._consecutiveCorrect >= 3) {
        this._consecutiveCorrect = 0;
        stepDirection = 'down';

        if (this._lastDirection === 'up') {
          isReversal = true;
          this._reversalContrasts.push(contrastAtTrial);
        }
        this._lastDirection = 'down';

        const factor = this.activeFactor;
        this._currentContrast = this.clampContrast(contrastAtTrial * factor);
      }
    } else {
      this._consecutiveCorrect = 0;
      stepDirection = 'up';

      if (this._lastDirection === 'down') {
        isReversal = true;
        this._reversalContrasts.push(contrastAtTrial);
      }
      this._lastDirection = 'up';

      const factor = this.activeFactor;
      this._currentContrast = this.clampContrast(contrastAtTrial / factor);
    }

    const trial: StaircaseTrial = {
      trialNumber: this._trials.length + 1,
      contrast: contrastAtTrial,
      correct,
      isReversal,
      stepDirection,
    };

    this._trials.push(trial);
    return trial;
  }

  /**
   * Computes perceptual contrast threshold as the geometric mean
   * of the last 6 reversals (or all reversals if fewer than 6).
   */
  getThreshold(): number {
    if (this._reversalContrasts.length === 0) {
      return this._currentContrast;
    }
    const sample = this._reversalContrasts.slice(-6);
    const logSum = sample.reduce((sum, c) => sum + Math.log(c), 0);
    return Math.exp(logSum / sample.length);
  }

  isComplete(): boolean {
    return (
      this._reversalContrasts.length >= this.targetReversals ||
      this._trials.length >= this.maxTrials
    );
  }

  getAccuracyPct(): number {
    if (this._trials.length === 0) return 0;
    const correctCount = this._trials.filter((t) => t.correct).length;
    return Math.round((correctCount / this._trials.length) * 100);
  }
}
