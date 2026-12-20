import type { CalibrationSettings } from './types';

export const CM_PER_INCH = 2.54;

export const DEFAULT_CALIBRATION: CalibrationSettings = {
  screenWidthCm: 119.38, // 47 in active panel width (49" 32:9 diagonal)
  resolutionWidth: 5120,
  resolutionHeight: 1440,
  viewingDistanceCm: 71.12, // 28 in
  curvatureRadiusMm: 1000, // 1000R typical modern 49" 32:9 curve
  unitSystem: 'imperial',
  ambientLuminance: 0.12,
};

export function inchesToCm(inches: number): number {
  return inches * CM_PER_INCH;
}

export function cmToInches(cm: number): number {
  return cm / CM_PER_INCH;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Physical width of one pixel in centimeters.
 */
export function computePixelPitchCm(settings: CalibrationSettings): number {
  const safeWidth = Math.max(1, settings.screenWidthCm);
  const safeRes = Math.max(1, settings.resolutionWidth);
  return safeWidth / safeRes;
}

/**
 * Exact Pixels-per-Degree (PPD) at the foveal center of the display.
 * Formula: (2 * D * tan(0.5 deg)) / pixelPitch
 */
export function computePPD(settings: CalibrationSettings): number {
  const pitch = computePixelPitchCm(settings);
  const safeDistance = Math.max(1, settings.viewingDistanceCm);
  const cmPerDegAtCenter = 2 * safeDistance * Math.tan(Math.PI / 360);
  return cmPerDegAtCenter / pitch;
}

/**
 * Total horizontal field of view in degrees across the full display width.
 * For flat panels: 2 * atan((W / 2) / D).
 * For curved panels (R = curvatureRadiusMm / 10 cm): computes the angle from
 * the viewer eye at (0, D) to the left/right screen edges on the circular arc.
 */
export function computeHorizontalFOVDeg(settings: CalibrationSettings): number {
  const halfWidthCm = Math.max(0.5, settings.screenWidthCm / 2);
  const d = Math.max(1, settings.viewingDistanceCm);

  if (!settings.curvatureRadiusMm || settings.curvatureRadiusMm <= 0) {
    return 2 * Math.atan(halfWidthCm / d) * (180 / Math.PI);
  }

  const r = settings.curvatureRadiusMm / 10; // mm -> cm
  const phi = Math.min(halfWidthCm / r, Math.PI * 0.49);
  const edgeX = r * Math.sin(phi);
  const edgeDepthOffset = r * (1 - Math.cos(phi));
  const axialDistToEdge = Math.max(0.5, d - edgeDepthOffset);

  return 2 * Math.atan2(edgeX, axialDistToEdge) * (180 / Math.PI);
}

/**
 * Maximum safe eccentricity from center (deg) keeping stimulus on screen.
 */
export function computeMaxSafeEccentricityDeg(
  settings: CalibrationSettings,
  marginDeg = 2.5
): number {
  const halfFov = computeHorizontalFOVDeg({
    ...settings,
    curvatureRadiusMm: 0,
  }) / 2;
  return Math.max(4, Math.floor((halfFov - marginDeg) * 2) / 2);
}

/**
 * Linear size conversion from visual degrees to pixels using central PPD.
 */
export function degToPx(degrees: number, ppd: number): number {
  return degrees * ppd;
}

/**
 * Exact tangent-projected pixel offset from screen center for a given horizontal eccentricity.
 * Clamped to the physical half-width in pixels.
 */
export function eccentricityDegToPx(
  eccentricityDeg: number,
  settings: CalibrationSettings
): number {
  const pitch = computePixelPitchCm(settings);
  const safeDistance = Math.max(1, settings.viewingDistanceCm);
  const clampedAngleDeg = clamp(eccentricityDeg, -85, 85);
  const rad = (clampedAngleDeg * Math.PI) / 180;
  const rawPx = (safeDistance * Math.tan(rad)) / pitch;
  const halfRes = settings.resolutionWidth / 2;
  return clamp(rawPx, -halfRes, halfRes);
}

/**
 * Exact inverse of eccentricityDegToPx: converts horizontal pixel offset from
 * center into visual eccentricity in degrees.
 */
export function pxToEccentricityDeg(
  pxFromCenter: number,
  settings: CalibrationSettings
): number {
  const pitch = computePixelPitchCm(settings);
  const safeDistance = Math.max(1, settings.viewingDistanceCm);
  const physicalOffsetCm = pxFromCenter * pitch;
  return Math.atan(physicalOffsetCm / safeDistance) * (180 / Math.PI);
}

/**
 * Number of pixels spanning one full cycle of a grating at a given spatial frequency (CPD).
 */
export function cpdToPixelsPerCycle(cpd: number, ppd: number): number {
  if (cpd <= 0) return Infinity;
  return ppd / cpd;
}

/**
 * Checks the Nyquist sampling criterion (at least 2 pixels per cycle).
 */
export function isNyquistSafe(cpd: number, ppd: number): boolean {
  if (cpd <= 0) return false;
  return ppd / cpd >= 2;
}

/**
 * Highest theoretically representable spatial frequency (cycles per degree).
 */
export function computeNyquistLimitCpd(ppd: number): number {
  return ppd / 2;
}

/**
 * Maps a normalized neutral ambient luminance [0..1] to an sRGB grayscale hex color.
 */
export function ambientLuminanceToHex(luminance: number): string {
  const byte = Math.round(clamp(luminance, 0, 1) * 255);
  const hex = byte.toString(16).padStart(2, '0');
  return `#${hex}${hex}${hex}`;
}

/**
 * Formats physical length nicely according to the user's selected unit system.
 */
export function formatPhysicalLength(cm: number, unitSystem: 'imperial' | 'metric'): string {
  if (unitSystem === 'imperial') {
    return `${cmToInches(cm).toFixed(1)} in`;
  }
  return `${cm.toFixed(1)} cm`;
}
