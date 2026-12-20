import type { CalibrationSettings, CurvatureRadiusMm } from './types';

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

/**
 * Converts horizontal angular separation between two free-fusion targets (deg)
 * into physical screen separation (cm) at viewingDistanceCm.
 */
export function separationDegToCm(separationDeg: number, viewingDistanceCm: number): number {
  const safeD = Math.max(1, viewingDistanceCm);
  const clampedDeg = clamp(separationDeg, 0, 60);
  return 2 * safeD * Math.tan((clampedDeg * Math.PI) / 360);
}

/**
 * Computes the exact distance from the viewer's eyes (cm) to hold a physical pointer tip
 * so that crossing sightlines onto the tip merge two screen targets separated by separationCm.
 * Formula: d_tip = (D * IPD) / (IPD + S)
 */
export function computeConvergenceTipDistanceCm(
  viewingDistanceCm: number,
  separationCm: number,
  ipdCm = 6.3
): number {
  const d = Math.max(1, viewingDistanceCm);
  const s = Math.max(0, separationCm);
  const ipd = Math.max(4, ipdCm);
  return (d * ipd) / (ipd + s);
}

export interface DetectedDisplayInfo {
  resolutionWidth: number;
  resolutionHeight: number;
  screenWidthCm: number;
  curvatureRadiusMm: CurvatureRadiusMm;
  estimatedDiagonalIn: number;
  label: string;
}

/**
 * Pure geometry heuristic that detects physical resolution from CSS screen dimensions + DPR
 * and estimates physical panel width and curvature for common monitor classes.
 */
export function detectDisplayGeometry(
  screenWidth: number,
  screenHeight: number,
  dpr = 1
): DetectedDisplayInfo {
  const safeDpr = dpr > 0 ? dpr : 1;
  const resolutionWidth = Math.max(640, Math.round(screenWidth * safeDpr));
  const resolutionHeight = Math.max(480, Math.round(screenHeight * safeDpr));
  const ratio = resolutionWidth / resolutionHeight;

  let screenWidthCm: number;
  let curvatureRadiusMm: CurvatureRadiusMm = 0;
  let estimatedDiagonalIn: number;
  let classLabel: string;

  if (ratio >= 3.2) {
    // 32:9 super-ultrawide
    curvatureRadiusMm = 1000;
    if (resolutionWidth >= 7000) {
      screenWidthCm = 139.7;
      estimatedDiagonalIn = 57;
      classLabel = 'est. 57" 32:9';
    } else {
      screenWidthCm = 119.38;
      estimatedDiagonalIn = 49;
      classLabel = 'est. 49" 32:9';
    }
  } else if (ratio >= 2.15) {
    // 21:9 ultrawide
    curvatureRadiusMm = 1800;
    if (resolutionWidth >= 3800) {
      screenWidthCm = 89.4;
      estimatedDiagonalIn = 38;
      classLabel = 'est. 38" 21:9';
    } else {
      screenWidthCm = 79.7;
      estimatedDiagonalIn = 34;
      classLabel = 'est. 34" 21:9';
    }
  } else if (resolutionWidth >= 3840) {
    curvatureRadiusMm = 0;
    if (safeDpr >= 1.5) {
      screenWidthCm = 59.8;
      estimatedDiagonalIn = 27;
      classLabel = 'est. 27" 16:9';
    } else {
      screenWidthCm = 70.8;
      estimatedDiagonalIn = 32;
      classLabel = 'est. 32" 16:9';
    }
  } else if (resolutionWidth >= 2560) {
    curvatureRadiusMm = 0;
    if (safeDpr < 1.5) {
      screenWidthCm = 59.8;
      estimatedDiagonalIn = 27;
      classLabel = 'est. 27" 16:9';
    } else {
      screenWidthCm = 34.5;
      estimatedDiagonalIn = 16;
      classLabel = 'est. 16" laptop';
    }
  } else if (resolutionWidth >= 1920) {
    curvatureRadiusMm = 0;
    if (safeDpr < 1.25) {
      screenWidthCm = 53.1;
      estimatedDiagonalIn = 24;
      classLabel = 'est. 24" 16:9';
    } else {
      screenWidthCm = 34.5;
      estimatedDiagonalIn = 15.6;
      classLabel = 'est. 15.6" laptop';
    }
  } else {
    curvatureRadiusMm = 0;
    screenWidthCm = Number(clamp((screenWidth / 96) * CM_PER_INCH, 28, 160).toFixed(1));
    const heightCm = screenWidthCm / ratio;
    estimatedDiagonalIn = Math.round(cmToInches(Math.hypot(screenWidthCm, heightCm)));
    classLabel = `est. ${estimatedDiagonalIn}" display`;
  }

  return {
    resolutionWidth,
    resolutionHeight,
    screenWidthCm,
    curvatureRadiusMm,
    estimatedDiagonalIn,
    label: `${resolutionWidth}×${resolutionHeight} · ${classLabel}`,
  };
}

/**
 * SSR-safe browser wrapper around detectDisplayGeometry().
 */
export function detectBrowserDisplay(): DetectedDisplayInfo | null {
  if (typeof window === 'undefined' || !window.screen) return null;
  return detectDisplayGeometry(
    window.screen.width,
    window.screen.height,
    window.devicePixelRatio || 1
  );
}
