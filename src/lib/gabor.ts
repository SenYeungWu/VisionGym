import { clamp } from './calibration';

export interface GaborParams {
  /** Square patch dimension in physical canvas pixels */
  sizePx: number;
  /** Sinusoid wavelength in physical pixels (ppd / cpd * dpr) */
  wavelengthPx: number;
  /** Gaussian envelope standard deviation in physical pixels */
  sigmaPx: number;
  /** Orientation angle in degrees (0 = vertical stripes, +45 = tilted right, -45 = tilted left) */
  orientationDeg: number;
  /** Michelson contrast in [0, 1] */
  contrast: number;
  /** Mean background luminance byte in [0, 255] (128 = neutral mid-gray) */
  meanLuminance: number;
  /** Grating phase offset in radians */
  phaseRad?: number;
  /** Optional subtle triangular dithering to prevent 8-bit banding at very low contrast */
  dither?: boolean;
}

/**
 * Generates an ImageData buffer containing a sinusoidal grating modulated by
 * a circular Gaussian envelope (Gabor patch) directly in physical pixels.
 */
export function createGaborImageData(
  ctx: CanvasRenderingContext2D,
  params: GaborParams
): ImageData {
  const size = Math.max(8, Math.round(params.sizePx));
  const imageData = ctx.createImageData(size, size);
  const data = imageData.data;

  const half = (size - 1) / 2;
  const theta = (params.orientationDeg * Math.PI) / 180;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  const wavelength = Math.max(1.5, params.wavelengthPx);
  const sigma = Math.max(1, params.sigmaPx);
  const twoSigmaSq = 2 * sigma * sigma;
  const freqFactor = (2 * Math.PI) / wavelength;
  const contrast = clamp(params.contrast, 0, 1);
  const meanLum = clamp(params.meanLuminance, 0, 255);
  const phase = params.phaseRad ?? 0;
  const dither = params.dither ?? true;

  for (let y = 0; y < size; y++) {
    const dy = y - half;
    const rowOffset = y * size * 4;

    for (let x = 0; x < size; x++) {
      const dx = x - half;

      // Rotate coordinates by orientation angle
      const xPrime = dx * cosT + dy * sinT;
      const rSq = dx * dx + dy * dy;

      const gaussian = Math.exp(-rSq / twoSigmaSq);
      // Skip negligible outer tail to keep alpha blended cleanly with background
      const wave = Math.cos(freqFactor * xPrime + phase);
      let lum = meanLum * (1 + contrast * gaussian * wave);

      if (dither && gaussian > 0.002) {
        // Lightweight triangular PDF dither (+/- 0.5 LSB) to smooth low-contrast steps
        lum += (Math.random() - Math.random()) * 0.6;
      }

      const byte = Math.round(clamp(lum, 0, 255));
      const idx = rowOffset + x * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  return imageData;
}

/**
 * Draws a central target Gabor patch and optionally adds two collinear
 * high-contrast flanker Gabor patches along the grating orientation axis
 * (lateral masking / Polat-Sagi paradigm).
 */
export function drawGaborWithOptionalFlankers(
  ctx: CanvasRenderingContext2D,
  centerXPhys: number,
  centerYPhys: number,
  params: GaborParams,
  flankersEnabled: boolean,
  flankerContrast = 0.65,
  flankerSpacingLambda = 3.0
): void {
  const size = Math.max(8, Math.round(params.sizePx));
  const half = size / 2;

  const targetImage = createGaborImageData(ctx, params);
  ctx.putImageData(
    targetImage,
    Math.round(centerXPhys - half),
    Math.round(centerYPhys - half)
  );

  if (!flankersEnabled) return;

  // Collinear axis is perpendicular to xPrime (i.e., parallel to the grating bars)
  const theta = (params.orientationDeg * Math.PI) / 180;
  const colX = -Math.sin(theta);
  const colY = Math.cos(theta);
  const distPx = params.wavelengthPx * flankerSpacingLambda;

  const flankerImage = createGaborImageData(ctx, {
    ...params,
    contrast: flankerContrast,
    dither: false,
  });

  const fx1 = Math.round(centerXPhys + colX * distPx - half);
  const fy1 = Math.round(centerYPhys + colY * distPx - half);
  const fx2 = Math.round(centerXPhys - colX * distPx - half);
  const fy2 = Math.round(centerYPhys - colY * distPx - half);

  ctx.putImageData(flankerImage, fx1, fy1);
  ctx.putImageData(flankerImage, fx2, fy2);
}
