---
name: ppd-optics-math
description: >-
  Use when modifying or reviewing VisionGym's physical display calibration,
  Pixels-per-Degree (PPD) geometry, curved/flat FOV math, visual eccentricity
  conversions, spatial frequency (CPD) Nyquist checks, or the 3-down/1-up
  adaptive staircase algorithm.
---

# PPD Optics Math & Adaptive Staircase

Reference implementation lives in:
- `src/lib/calibration.ts` (`src/lib/calibration.test.ts`)
- `src/lib/staircase.ts` (`src/lib/staircase.test.ts`)
- `src/lib/types.ts`

## Default 49" 32:9 Geometry (`DEFAULT_CALIBRATION`)

| Field | Default | Meaning |
| --- | --- | --- |
| `screenWidthCm` | `119.38` | `47 in` active panel width (49" 32:9 diagonal) |
| `resolutionWidth` | `5120` | Physical horizontal pixels |
| `resolutionHeight` | `1440` | Physical vertical pixels |
| `viewingDistanceCm` | `71.12` | `28 in` ergonomic viewing distance |
| `curvatureRadiusMm` | `1000` | `1000R` curve (`0` = flat, `1800` = `1800R`) |
| `unitSystem` | `'imperial'` | `'imperial' \| 'metric'` display units |
| `ambientLuminance` | `0.12` | Neutral grayscale luminance in `[0.05, 0.50]` |

## Exact Calibration Formulas (`src/lib/calibration.ts`)

- **Pixel pitch (cm):**
  `computePixelPitchCm(settings) = max(1, screenWidthCm) / max(1, resolutionWidth)`
  (defaults: `119.38 / 5120 ≈ 0.023316 cm/px`)
- **Central Pixels-per-Degree (PPD):**
  `computePPD(settings) = (2 * max(1, viewingDistanceCm) * tan(Math.PI / 360)) / pitch`
  (defaults: `~53.24 px/deg`)
- **Horizontal FOV (deg):**
  - Flat (`curvatureRadiusMm <= 0`): `2 * atan(halfWidthCm / d) * (180 / Math.PI)` (`~80.0°` at defaults)
  - Curved (`r = curvatureRadiusMm / 10` cm):
    - `phi = min(halfWidthCm / r, Math.PI * 0.49)`
    - `edgeX = r * sin(phi)`
    - `edgeDepthOffset = r * (1 - cos(phi))`
    - `axialDistToEdge = max(0.5, d - edgeDepthOffset)`
    - `FOV = 2 * atan2(edgeX, axialDistToEdge) * (180 / Math.PI)` (`~92.5°` for `1000R` at defaults)
- **Max safe eccentricity (deg):**
  `computeMaxSafeEccentricityDeg(settings, marginDeg = 2.5)` computes half flat FOV minus `marginDeg`, floored to `0.5°` steps (minimum `4°`).
- **Linear visual size:**
  `degToPx(degrees, ppd) = degrees * ppd`
- **Eccentricity round-trip (tangent projection):**
  - `eccentricityDegToPx(eccDeg, settings) = clamp((d * tan(rad)) / pitch, -resW / 2, resW / 2)` (angle clamped to `[-85, 85]`)
  - `pxToEccentricityDeg(pxFromCenter, settings) = atan((pxFromCenter * pitch) / d) * (180 / Math.PI)`
- **Spatial frequency (CPD) & Nyquist:**
  - `cpdToPixelsPerCycle(cpd, ppd) = ppd / cpd` (`Infinity` if `cpd <= 0`)
  - `computeNyquistLimitCpd(ppd) = ppd / 2`
  - `isNyquistSafe(cpd, ppd) = cpd > 0 && ppd / cpd >= 2`
  - Standard CSF frequencies (`STANDARD_CPDS` in `src/lib/routine.ts`): `[3, 6, 12]`.
- **Ambient luminance hex:**
  `ambientLuminanceToHex(luminance)` clamps to `[0, 1]`, multiplies by `255`, rounds to byte, and formats `#xxxxxx`.
- **Convergence Pointer-Assist tip distance:**
  - `separationDegToCm(separationDeg, viewingDistanceCm) = 2 * D * tan((sepDeg * pi) / 360)`
  - `computeConvergenceTipDistanceCm(viewingDistanceCm, separationCm, ipdCm = 6.3) = (D * IPD) / (IPD + S)`
  (defaults: at `5°` separation and `28 in` / `71.12 cm`, `S ≈ 6.21 cm`, `d_tip ≈ 35.8 cm` / `~14.1 in`).

## Auto-Detect Display Geometry (`src/lib/calibration.ts`)

- `detectDisplayGeometry(screenWidth, screenHeight, dpr = 1)` computes physical `resolutionWidth × resolutionHeight`, aspect ratio, and estimates panel width/curvature:
  - `ratio >= 3.2` (32:9): `1000R`, `7000px+ → 57" (139.7 cm)`, else `49" (119.38 cm)`.
  - `ratio >= 2.15` (21:9): `1800R`, `3800px+ → 38" (89.4 cm)`, else `34" (79.7 cm)`.
  - `< 2.15` (16:9 / 16:10): flat (`0`), estimates `32"`, `27"`, `24"`, `16"`, or `15.6"` based on resolution and DPR; fallback uses `clamp((screenWidth / 96) * 2.54, 28, 160)` cm.
- `detectBrowserDisplay()` is the SSR-safe browser wrapper called automatically on first load (when no saved calibration exists in IndexedDB) and from the **"Auto-Detect Screen & Resolution"** button in `CalibrationModal`.

## 3-Down / 1-Up Adaptive Staircase (`src/lib/staircase.ts`)

Levitt (1971) staircase converging to ~79.4% correct threshold:

| Parameter | Class Default | StrengthWorkout Override |
| --- | --- | --- |
| `initialContrast` | `0.25` | User slider (`0.08–0.60`, default `0.25`) |
| `minContrast` | `0.004` | `0.004` |
| `maxContrast` | `1.0` | `1.0` |
| `coarseFactor` | `0.75` | `0.72` |
| `fineFactor` | `0.85` | `0.85` |
| `fineAfterReversals` | `2` | `2` |
| `targetReversals` | `8` | `8` |
| `maxTrials` | `45` | `42` |

- **3 consecutive correct** → reset streak, step down (`contrast * activeFactor`).
- **1 incorrect** → reset streak, step up (`contrast / activeFactor`).
- **Reversal** recorded when direction flips (`down → up` or `up → down`), storing `contrastAtTrial`.
- **Threshold (`getThreshold()`)** → geometric mean of the last 6 reversal contrasts (or all reversals if `< 6`, or current contrast if `0` reversals).
- **Sensitivity** → `1 / max(0.001, threshold)`.

## Unit-Test Checklist

Before finishing any optics or staircase change, run `pnpm test` and verify:
- [ ] `inchesToCm` / `cmToInches` round-trip (`47 in ↔ 119.38 cm`, `28 in ↔ 71.12 cm`).
- [ ] `computePPD(DEFAULT_CALIBRATION)` ≈ `53.24` px/deg.
- [ ] `computeHorizontalFOVDeg` returns `~80.0°` flat and `~92.5°` for `1000R` curved.
- [ ] `eccentricityDegToPx` ↔ `pxToEccentricityDeg` round-trips across `[-35°, 38°]` and clamps at `±resolutionWidth / 2`.
- [ ] `isNyquistSafe` returns `true` for `3, 6, 12 CPD` at defaults and `false` for `0` or above `ppd / 2`.
- [ ] `ambientLuminanceToHex` clamps inputs outside `[0, 1]` and maps `0.5 → #808080`.
- [ ] `detectDisplayGeometry` accurately classifies 49" 32:9 (`5120×1440`), 57" 32:9 (`7680×2160`), 34" 21:9 (`3440×1440`), 27" 16:9 (`2560×1440`, DPR 1), and 15.6" laptop (`1920×1080`, DPR 1.5).
- [ ] `AdaptiveStaircase` holds on 1–2 hits, steps down on 3rd hit, steps up on 1 miss, switches `coarseFactor → fineFactor` after `fineAfterReversals`, clamps to `[minContrast, maxContrast]`, stops at `targetReversals` or `maxTrials`, and matches exact geometric mean.
