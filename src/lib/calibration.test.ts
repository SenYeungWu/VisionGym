import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CALIBRATION,
  ambientLuminanceToHex,
  cmToInches,
  computeConvergenceTipDistanceCm,
  computeHorizontalFOVDeg,
  computeNyquistLimitCpd,
  computePPD,
  computePixelPitchCm,
  cpdToPixelsPerCycle,
  degToPx,
  detectDisplayGeometry,
  eccentricityDegToPx,
  inchesToCm,
  isNyquistSafe,
  pxToEccentricityDeg,
  separationDegToCm,
} from './calibration';

describe('calibration math', () => {
  it('converts inches and centimeters accurately', () => {
    expect(inchesToCm(47)).toBeCloseTo(119.38, 2);
    expect(cmToInches(119.38)).toBeCloseTo(47, 2);
    expect(inchesToCm(28)).toBeCloseTo(71.12, 2);
  });

  it('computes expected pixel pitch and PPD for 49" 32:9 5120x1440 defaults', () => {
    const pitch = computePixelPitchCm(DEFAULT_CALIBRATION);
    expect(pitch).toBeCloseTo(119.38 / 5120, 6);

    const ppd = computePPD(DEFAULT_CALIBRATION);
    // Expected: ~53.24 PPD at 28" viewing distance on 47" wide 5120px display
    expect(ppd).toBeCloseTo(53.24, 1);
  });

  it('computes flat FOV (~80°) and wider curved FOV for 1000R', () => {
    const flatFov = computeHorizontalFOVDeg({
      ...DEFAULT_CALIBRATION,
      curvatureRadiusMm: 0,
    });
    expect(flatFov).toBeCloseTo(80.0, 1);

    const curvedFov1000R = computeHorizontalFOVDeg({
      ...DEFAULT_CALIBRATION,
      curvatureRadiusMm: 1000,
    });
    expect(curvedFov1000R).toBeGreaterThan(flatFov);
    expect(curvedFov1000R).toBeCloseTo(92.5, 0);
  });

  it('converts visual degrees to pixels linearly with degToPx', () => {
    const ppd = computePPD(DEFAULT_CALIBRATION);
    expect(degToPx(2, ppd)).toBeCloseTo(2 * ppd, 4);
    expect(degToPx(0, ppd)).toBe(0);
  });

  it('round-trips eccentricityDegToPx and pxToEccentricityDeg accurately', () => {
    const angles = [-35, -20, -10, 0, 12.5, 25, 38];
    for (const deg of angles) {
      const px = eccentricityDegToPx(deg, DEFAULT_CALIBRATION);
      const recovered = pxToEccentricityDeg(px, DEFAULT_CALIBRATION);
      expect(recovered).toBeCloseTo(deg, 3);
    }
  });

  it('clamps eccentricityDegToPx to half horizontal resolution', () => {
    const maxPx = DEFAULT_CALIBRATION.resolutionWidth / 2;
    expect(eccentricityDegToPx(75, DEFAULT_CALIBRATION)).toBe(maxPx);
    expect(eccentricityDegToPx(-75, DEFAULT_CALIBRATION)).toBe(-maxPx);
  });

  it('computes spatial frequency cycles and Nyquist checks correctly', () => {
    const ppd = computePPD(DEFAULT_CALIBRATION);
    expect(cpdToPixelsPerCycle(6, ppd)).toBeCloseTo(ppd / 6, 4);
    expect(isNyquistSafe(3, ppd)).toBe(true);
    expect(isNyquistSafe(6, ppd)).toBe(true);
    expect(isNyquistSafe(12, ppd)).toBe(true);
    expect(isNyquistSafe(computeNyquistLimitCpd(ppd) + 5, ppd)).toBe(false);
    expect(isNyquistSafe(0, ppd)).toBe(false);
  });

  it('maps ambient luminance to valid neutral grayscale hex strings', () => {
    expect(ambientLuminanceToHex(0)).toBe('#000000');
    expect(ambientLuminanceToHex(0.5)).toBe('#808080');
    expect(ambientLuminanceToHex(1)).toBe('#ffffff');
    expect(ambientLuminanceToHex(1.5)).toBe('#ffffff');
    expect(ambientLuminanceToHex(-0.2)).toBe('#000000');
  });

  it('auto-detects common monitor classes and resolutions accurately', () => {
    const u49 = detectDisplayGeometry(5120, 1440, 1);
    expect(u49.resolutionWidth).toBe(5120);
    expect(u49.resolutionHeight).toBe(1440);
    expect(u49.screenWidthCm).toBeCloseTo(119.38, 1);
    expect(u49.curvatureRadiusMm).toBe(1000);
    expect(u49.estimatedDiagonalIn).toBe(49);

    const u57 = detectDisplayGeometry(7680, 2160, 1);
    expect(u57.screenWidthCm).toBeCloseTo(139.7, 1);
    expect(u57.estimatedDiagonalIn).toBe(57);
    expect(u57.curvatureRadiusMm).toBe(1000);

    const u34 = detectDisplayGeometry(3440, 1440, 1);
    expect(u34.screenWidthCm).toBeCloseTo(79.7, 1);
    expect(u34.estimatedDiagonalIn).toBe(34);
    expect(u34.curvatureRadiusMm).toBe(1800);

    const d27 = detectDisplayGeometry(2560, 1440, 1);
    expect(d27.screenWidthCm).toBeCloseTo(59.8, 1);
    expect(d27.estimatedDiagonalIn).toBe(27);
    expect(d27.curvatureRadiusMm).toBe(0);

    const laptop = detectDisplayGeometry(1280, 720, 1.5);
    expect(laptop.resolutionWidth).toBe(1920);
    expect(laptop.resolutionHeight).toBe(1080);
    expect(laptop.screenWidthCm).toBeCloseTo(34.5, 1);
    expect(laptop.estimatedDiagonalIn).toBe(15.6);
    expect(laptop.curvatureRadiusMm).toBe(0);
  });

  it('computes convergence pointer tip distance and angular separation accurately', () => {
    const D = 71.12; // 28 in
    const ipd = 6.3;

    expect(computeConvergenceTipDistanceCm(D, 0, ipd)).toBeCloseTo(D, 4);
    expect(computeConvergenceTipDistanceCm(D, ipd, ipd)).toBeCloseTo(D / 2, 4);

    const sepCm = separationDegToCm(5, D);
    expect(sepCm).toBeCloseTo(6.21, 2);

    const tipCm = computeConvergenceTipDistanceCm(D, sepCm, ipd);
    expect(tipCm).toBeCloseTo(35.8, 1);
    expect(cmToInches(tipCm)).toBeCloseTo(14.1, 1);
  });
});
