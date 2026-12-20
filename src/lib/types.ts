export type UnitSystem = 'imperial' | 'metric';
export type CurvatureRadiusMm = 0 | 1000 | 1800;
export type WorkoutModule = 'cardio' | 'flow' | 'awareness' | 'strength' | 'cooldown';
export type SaccadeMode = 'pro' | 'anti';
export type PursuitPathType = 'sinusoidal' | 'figure8' | 'lissajous';
export type AwarenessStimulusType = 'shapes' | 'gabor';

export interface CalibrationSettings {
  screenWidthCm: number;
  resolutionWidth: number;
  resolutionHeight: number;
  viewingDistanceCm: number;
  curvatureRadiusMm: CurvatureRadiusMm;
  unitSystem: UnitSystem;
  /** Neutral grayscale ambient luminance in [0.05, 0.50] */
  ambientLuminance: number;
}

export interface CooldownSettings {
  enabled: boolean;
  intervalMinutes: number;
  breakDurationSec: number;
  blinkRemindersEnabled: boolean;
  blinkIntervalSec: number;
}

export interface EccentricityBandStat {
  band: 'near' | 'mid' | 'far';
  label: string;
  eccentricityDeg: number;
  hits: number;
  total: number;
  hitRatePct: number;
}

export interface WorkoutSummary {
  // Cardio
  avgReactionTimeMs?: number;
  bestReactionTimeMs?: number;
  accuracyPct?: number;
  avgJumpSpeedDegPerSec?: number;
  mode?: SaccadeMode;
  eccentricityDeg?: number;
  // Flow
  pathType?: PursuitPathType;
  angularSpeedDegPerSec?: number;
  // Awareness
  peripheralHitRatePct?: number;
  centralAccuracyPct?: number;
  stimulusType?: AwarenessStimulusType;
  eccentricityStats?: EccentricityBandStat[];
  // Strength
  spatialFrequencyCpd?: number;
  thresholdContrast?: number;
  contrastSensitivity?: number;
  flankersEnabled?: boolean;
  reversals?: number;
  // Cooldown
  breaksCompleted?: number;
  blinksGuided?: number;
}

export interface WorkoutSession {
  id: string;
  module: WorkoutModule;
  startedAt: string; // ISO string
  durationSec: number;
  reps: number;
  sets: number;
  summary: WorkoutSummary;
}

export interface ContrastThresholdRecord {
  id: string;
  recordedAt: string; // ISO string
  spatialFrequencyCpd: number;
  thresholdContrast: number;
  contrastSensitivity: number; // 1 / thresholdContrast
  flankersEnabled: boolean;
  reversals: number;
  trials: number;
}

export interface RoutineStep {
  id: string;
  module: WorkoutModule;
  phase: string;
  title: string;
  durationMin: number;
  description: string;
  completedToday: boolean;
}
