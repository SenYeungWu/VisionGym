---
name: visiongym-safety-ui
description: >-
  Use when designing or updating VisionGym UI copy, station metaphors,
  keyboard controls, 20-20-20/blink recovery behavior, IndexedDB persistence,
  dashboard widgets, or Next.js App Router client components.
---

# VisionGym Safety, UX & Persistence Conventions

Reference implementation lives in:
- `src/app/page.tsx`
- `src/components/CooldownOverlay.tsx`
- `src/context/VisionGymContext.tsx`
- `src/lib/db.ts`
- `src/lib/types.ts`
- `src/lib/routine.ts`

## Playful Gym Metaphors & Stations

Frame exercises as athletic conditioning with reps, sets, a ~14-minute daily circuit (`getRecommendedRoutine`), an auto-chained Follow-Along Circuit (`/workout/circuit` with Week 1–2 `10m` ramp and Week 3+ `15m` full presets), and consecutive local-day streaks (`computeDailyStreak`):

| Module ID | Phase | Station | Default Dose |
| --- | --- | --- | --- |
| `warmup` | Warm-Up | 8-Way Eye Isometrics (`NEW`) | `8` holds × `3/5/8s` (`1m` circuit) |
| `cardio` | Cardio | Multi-Axis Saccades | `10 / 20 / 30` reps (`3m` circuit) |
| `flow` | Flow | Smooth Pursuit | `60–120s` edge-to-edge (`2m` circuit) |
| `awareness` | Awareness | Peripheral UFOV | `12 / 18 / 24` flashes, 3 bands (`3m` circuit) |
| `strength` | Strength | Adaptive Gabor Contrast | `8` reversals, CSF curve (`4m` circuit) |
| `vergence` | Vergence | Free-Fusion Trainer (`NEW`) | `45–90s`, `2°–12°` sep |
| `accommodate` | Near / Far | Hart Chart Rock (`NEW`) | `10–16` cycles, `2–5s` cadence |
| `pointer` | Depth | Pointer / Flagpole (`NEW`) | 4 Z-axis drills (`pushups`, `spirals`, `vor`, `split-depth`) |
| `cooldown` | Cooldown | Visual Resets & 20-20-20 | 4 modes (`pacer`, `rapid-blink`, `palming`, `body-scan`) |

## Clinical & Brand Guardrails

- **Never** claim to diagnose, treat, prevent, or cure refractive errors (myopia, hyperopia, astigmatism) or eye disease, and **never** advise users to stop wearing prescribed glasses or contacts.
- **Never** include direct-eyeball pressure drills; orbital relaxation must explicitly instruct bony orbital-rim contact only (safe for contact-lens wearers and post-LASIK eyes).
- Instruct users to stop immediately if they experience pain, dizziness, or lingering double vision (especially in Vergence and Isometrics).
- Frame all benefits strictly around neuroplasticity-driven perceptual learning, contrast sensitivity, smooth pursuit, saccades, peripheral awareness, binocular teaming, and eye-strain recovery.
- Preserve the Gym Floor footer disclaimer in `src/app/page.tsx` and clearly note data (and optional webcam mirror) stay 100% local.
- Keep `CooldownOverlay` non-punitive: offer both **Snooze 5 min** and **Complete Early** / **Back to Gym Floor**.
- Optional Pre/Post **Eye Comfort Check-In** (`src/components/ComfortRating.tsx`, 1–5) logs `summary.preComfort` and `summary.postComfort`; `computeComfortImpact()` aggregates average delta on the dashboard.

## Keyboard-First Controls & Active-Set Hooks

- Standard directional response: `ArrowLeft` / `a` / `A` (left), `ArrowRight` / `d` / `D` (right), and for vertical/4-way Cardio saccades `ArrowUp` / `w` / `W` (up) and `ArrowDown` / `s` / `S` (down).
- Live vergence separation tuning: `ArrowLeft` / `ArrowRight` (`±0.5°`).
- Exit palming blackout: `Escape` or click anywhere.
- Dual-task central vigilance (`AwarenessWorkout`): `Space` for central target character `'X'`.
- Always call `e.preventDefault()` on handled drill keys during `phase === 'running'` to avoid accidental scrolling or button activation.
- Always display concise key hints at the bottom of the canvas during active runs and in the Setup card.
- Sync `setWorkoutActive(phase === 'running')` (and reset to `false` on cleanup) so `VisionGymContext` only pulses the subtle `CooldownOverlay` **"Blink & exhale"** / **"轻眨眼 · 缓呼气"** reminder pill during active sets when `blinkRemindersEnabled` is on.

## Local-First `IndexedDB` Schema (`src/lib/db.ts`)

- Database: `visiongym-db`, version `1`.
- Guard all DB access with `typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined'`.
- Object stores:
  - `settings` (`keyPath: 'key'`): keys `'calibration'` (`CalibrationSettings`), `'cooldown'` (`CooldownSettings`), `'locale'` (`'en' | 'zh'`), and `'voiceEnabled'` (`boolean`, default `true`).
  - `sessions` (`keyPath: 'id'`, indexes: `startedAt`, `module`): `WorkoutSession` records, returned sorted newest-first.
  - `contrast_thresholds` (`keyPath: 'id'`, indexes: `recordedAt`, `spatialFrequencyCpd`): `ContrastThresholdRecord` entries (`thresholdContrast`, `contrastSensitivity`, `flankersEnabled`, `reversals`, `trials`), returned sorted newest-first.
- Always update state through `VisionGymContext` helpers (`updateCalibration`, `updateCooldown`, `setLocale`, `toggleLocale`, `toggleVoice`, `logSession`, `logContrastThreshold`, `resetAllData`) so UI and IndexedDB stay in sync.

## Bilingual Support (`en` / `zh`) & Natural-Voice Audio Coach

- All user-facing copy lives in the typed dictionary `src/lib/i18n.ts` (`TRANSLATIONS.en` and `TRANSLATIONS.zh`), accessed via `const { t, locale, toggleLocale } = useVisionGym()`.
- Both the Gym Floor header (`src/app/page.tsx`) and `WorkoutShell` HUD (`src/components/WorkoutShell.tsx`) expose one-click **`中文` / `EN`** and **Voice (`Volume2`/`VolumeX`)** toggles persisted in IndexedDB.
- Spoken cues live in `src/lib/voice-cues.json` and are played via `src/lib/voice.ts` (`speakCue` / `stopVoice`) from pre-generated neural MP3 clips in `public/audio/{en,zh}/*.mp3` (regenerated with `python scripts/generate-voice-cues.py` using `edge-tts`: `en-US-AvaNeural` / `zh-CN-XiaoxiaoNeural`, rate `-8%`), with automatic fallback to browser `speechSynthesis`.
- Clinical guardrails (refractive-cure disclaimer, orbital-rim-only safety note, and stop-on-discomfort warning) must always stay accurate in **both** English and Chinese (text and voice scripts).

## Next.js 16 Prerender Safety

- Cache Components / partial prerendering is enabled: never call `new Date()` or `Date.now()` directly during render of a Client Component (`src/app/page.tsx` initializes `now` inside `useEffect`).
- Wrap any Client Component using `useParams()` in `<Suspense>` (as in `src/app/workout/[module]/page.tsx`).
- Keep `src/lib/*` free of DOM side effects so Vitest runs cleanly in Node without browser globals.
