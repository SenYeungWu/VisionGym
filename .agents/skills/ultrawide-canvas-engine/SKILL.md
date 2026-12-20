---
name: ultrawide-canvas-engine
description: >-
  Use when building, refactoring, or polishing VisionGym's full-screen 32:9
  HTML5 canvas workout modules, requestAnimationFrame loops, DPR scaling,
  low-glare dark CSS tokens, or Gabor patch / flanker rendering.
---

# Ultrawide Canvas Engine (32:9)

Reference implementation lives in:
- `src/components/WorkoutShell.tsx`
- `src/app/globals.css`
- `src/lib/gabor.ts`
- `src/components/workouts/{Warmup,Cardio,Flow,Awareness,Strength,Vergence,Accommodate,Pointer,Cooldown,Circuit}Workout.tsx`
- `src/components/WebcamMirror.tsx`, `src/lib/audio.ts`

## Full-Screen 32:9 Shell Rules

- Wrap every workout station in `WorkoutShell`, which enforces `relative h-screen w-screen overflow-hidden select-none` at `style={{ backgroundColor: ambientHex }}`.
- Never box canvas drills inside `max-w-*` centered containers; targets and paths must span the full 32:9 horizon (`w-full`, `h-full`), clamped only by safe viewport margins so drills stay usable on smaller screens.
- Keep the top HUD bar auto-dimmed while drilling (`isRunning ? 'opacity-25 hover:opacity-100' : 'opacity-100'`), with Back to Gym Floor, phase badge, live stats, PPD/FOV calibration button, optional Setup toggle, and Fullscreen toggle (`document.documentElement.requestFullscreen()`).
- Keep `src/app/globals.css` Tailwind v4 import scoped to `@import "tailwindcss" source("../");` so Turbopack/Tailwind never scans non-source folders or large media assets in the workspace root.

## Canvas Sizing & `requestAnimationFrame` Loop

- Match the backing store to physical pixels using `devicePixelRatio`:
  ```ts
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ```
- Attach a `resize` listener and clean up both `cancelAnimationFrame(rafId)` and `removeEventListener('resize', resize)` on unmount.
- In animated drills (`FlowWorkout`), compute delta time from the `rAF` timestamp and clamp spikes to `<= 0.05s` so motion stays frame-locked across `120Hz–240Hz` displays:
  `const dt = lastFrameRef.current ? Math.min(0.05, (now - lastFrameRef.current) / 1000) : 0;`
- Use arc-length-normalized stepping (`dsPerDu = hypot(x1 - x0, y1 - y0) / eps`) so angular velocity in `deg/s` (`degToPx(angularSpeedDegPerSec, ppd)`) stays uniform along curved and piecewise tracks (`sinusoidal`, `figure8`, `lissajous`, `bigH`, `circle`).
- **Multi-axis & experimental canvas drills:**
  - `WarmupWorkout`: 8-direction compass isometrics with optional 5s Body Scan countdown, `1.5s` return-to-center exhale pause (`returnToCenter`), and circular hold-progress ring.
  - `CardioWorkout`: supports `pro` / `anti` multi-axis modes (`horizontal`, `vertical`, `diag-ne`, `diag-nw`, `multi`) using clamped `eccentricityDegToPx`, plus **16-Point Metronome Star** (`mode: 'star'`, chord step `+7 mod 16`, `60–180 BPM`).
  - `VergenceWorkout`: free-fusion modes (`convergence`, `divergence`, and `rock` alternating every `15s`) and target styles (`crosses` 4-dot anti-suppression crosses with stereo inner ring, `pearls` 7-pair gliding chain, `rings`, `diamonds`, `concentric`) separated by exact `degToPx(separationDeg, ppd)`, with live `←`/`→` separation tuning.
  - `AccommodateWorkout`: PPD-calibrated 11×8 Hart letter grid alternating `NEAR` and `FAR` beats with optional Web Audio tick (`src/lib/audio.ts`).
  - `CooldownWorkout`: 4 reset modes — Slow Blink Pacer (15/min), Rapid Blink Burst (10s), pure `#000000` Palming Blackout (30s/60s, exit on `ESC`/click, plays gentle chime), and Body Scan / Orbital Rim (45s).
- **Optional local-only webcam mirror:** pass `enableWebcamMirror` to `WorkoutShell` to offer a corner `WebcamMirror` preview with a vertical nose-line guide for checking head stillness (tracks stopped on close/unmount; no frames leave the browser).
- For eccentricity-based targets (`CardioWorkout`, `AwarenessWorkout`), compute raw offset via `eccentricityDegToPx(deg, calibration)` and clamp to `w / 2 - marginPx` so stimuli never clip off-screen on narrower monitors.

## Low-Glare Dark Tokens (`src/app/globals.css`)

| Token | Value | Role |
| --- | --- | --- |
| `--ambient-bg` | `#1e1e1e` (dynamic) | Synced to `ambientLuminance` (`0.05–0.50`) |
| `--foreground` | `#e6e8ec` | Primary low-glare text |
| `--surface` | `rgba(18, 20, 26, 0.78)` | Card/panel backdrop |
| `--surface-elevated` | `rgba(26, 29, 38, 0.88)` | Elevated overlays |
| `--border-subtle` | `rgba(255, 255, 255, 0.08)` | Hairline borders |
| `--accent-cardio` | `#fb7185` | Cardio / Saccades |
| `--accent-flow` | `#38bdf8` | Flow / Smooth Pursuit |
| `--accent-awareness` | `#a78bfa` | Awareness / UFOV |
| `--accent-strength` | `#fbbf24` | Strength / Gabor Contrast |
| `--accent-cooldown` | `#34d399` | Cooldown / 20-20-20 & Blinks |
| Warm-Up (inline) | `#2dd4bf` | 8-Way Eye Isometrics |
| Vergence (inline) | `#f472b6` | Free-Fusion Vergence |
| Near/Far (inline) | `#fb923c` | Hart Chart Accommodative Rock |

- Use `color-scheme: dark` and avoid pure `#ffffff` fills covering large areas.

## Gabor Patch & Flanker Rendering (`src/lib/gabor.ts`)

- Generate patches in physical pixels with `createGaborImageData(ctx, params)` and blit via `ctx.putImageData(...)` — never `ctx.drawImage` scaled — to avoid resampling blur on high-CPD gratings.
- Grating equation per pixel:
  `lum = meanLum * (1 + contrast * exp(-rSq / (2 * sigma^2)) * cos((2 * pi / wavelength) * xPrime + phase))`
  where `xPrime = dx * cos(theta) + dy * sin(theta)`.
- Enable lightweight triangular PDF dithering (`(Math.random() - Math.random()) * 0.6`) when `gaussian > 0.002` to prevent 8-bit banding at low contrast (disabled for flankers).
- Default `StrengthWorkout` background to neutral mid-gray (`#808080`, `meanLuminance: 128`) so symmetric Michelson contrast modulation does not clip the dark phase; allow toggling back to ambient background.
- Collinear lateral masking (`drawGaborWithOptionalFlankers`): place two identical-orientation flanker patches along the collinear axis `(-sin(theta), cos(theta))` at `±3.0 * wavelengthPx` with `flankerContrast = 0.65`.
- Cache static peripheral Gabor `ImageData` (as in `AwarenessWorkout.tsx`) and invalidate on `resize` or parameter changes rather than regenerating per frame.
