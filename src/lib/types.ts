export type Locale = 'en' | 'zh';
export type AgeGroup = 'none' | '18-29' | '30-44' | '45-59' | '60+';
export type MusicMood =
  | 'morning-breath'
  | 'crisp-pulse'
  | 'liquid-flow'
  | 'deep-focus'
  | 'twilight-rest';
export type UnitSystem = 'imperial' | 'metric';
export type CurvatureRadiusMm = 0 | 1000 | 1800;
export type WorkoutModule =
  | 'warmup'
  | 'cardio'
  | 'flow'
  | 'awareness'
  | 'strength'
  | 'vergence'
  | 'accommodate'
  | 'pointer'
  | 'cooldown';
export type SaccadeMode = 'pro' | 'anti' | 'star';
export type SaccadeAxis = 'horizontal' | 'vertical' | 'diag-ne' | 'diag-nw' | 'multi';
export type PursuitPathType = 'sinusoidal' | 'figure8' | 'lissajous' | 'bigH' | 'circle';
export type AwarenessStimulusType = 'shapes' | 'gabor';
export type VergenceMode = 'convergence' | 'divergence' | 'rock';
export type VergenceTargetStyle = 'rings' | 'diamonds' | 'concentric' | 'crosses' | 'pearls';
export type PointerDrillMode = 'pushups' | 'spirals' | 'vor' | 'split-depth';
export type CooldownResetType = 'pacer' | 'palming' | 'rapid-blink' | 'body-scan';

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
  // Subjective pre/post eye comfort check-in (1 = Strained, 5 = Sharp & Relaxed)
  preComfort?: number;
  postComfort?: number;
  // Warm-Up (8-Way Eye Isometrics)
  holdSeconds?: number;
  directionsCompleted?: number;
  returnToCenter?: boolean;
  // Cardio
  avgReactionTimeMs?: number;
  bestReactionTimeMs?: number;
  accuracyPct?: number;
  avgJumpSpeedDegPerSec?: number;
  mode?: SaccadeMode;
  axis?: SaccadeAxis;
  eccentricityDeg?: number;
  bpm?: number;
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
  // Vergence
  vergenceMode?: VergenceMode;
  vergenceTargetStyle?: VergenceTargetStyle;
  separationDeg?: number;
  pointerAssistUsed?: boolean;
  // Pointer (Depth / Telescopic Flagpole)
  pointerMode?: PointerDrillMode;
  // Accommodate (Near/Far Hart Chart)
  hartCycles?: number;
  cadenceSec?: number;
  // Cooldown
  resetType?: CooldownResetType;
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
