# VisionGym

A **local-first, bilingual (EN / 简体中文), voice-guided visual conditioning & oculomotor training web app** designed specifically to take full advantage of a **49-inch 32:9 super-ultrawide monitor** (~47 in / 119.4 cm wide, `5120×1440`, curved `1000R`), while auto-detecting and scaling cleanly to any desktop display.

> **New here?** Read the full illustrated **[User Guide](docs/USER_GUIDE.md)** with screenshots for every station, calibration steps, and keyboard shortcuts.

---

## Training Stations

Frame your daily session as quick, playful visual conditioning workouts with reps, sets, contextual **"Why this drill?"** guides, post-session takeaways, and local streak tracking:

| Phase | Station | Focus |
| --- | --- | --- |
| **Warm-Up** | **8-Way Eye Isometrics** | Gentle end-range gaze holds across all 8 directions with optional 1.5 s center-return exhale rests |
| **Cardio** | **Multi-Axis Saccades & Anti-Saccades** | Horizontal, vertical, diagonal, 4-way jumps, anti-saccade inhibition, and 16-pt metronome star |
| **Flow** | **Full-Span Smooth Pursuit** | Edge-to-edge tracking along Sine, Figure-8, Lissajous, Big H, and Circle paths at exact `°/s` |
| **Awareness** | **Peripheral Divided Attention (UFOV)** | Central vigilance (`Space`) paired with near/mid/far peripheral shape & faint Gabor flashes |
| **Strength** | **Adaptive Gabor Contrast** | 3-down / 1-up staircase converging at ~79.4% contrast threshold with optional lateral-masking flankers, live progress dock, and CSF curve tracking (`3 / 6 / 12 CPD`) |
| **Vergence** | **Binocular Free-Fusion Trainer** | Convergence, divergence, and 15 s rock with 2 → 3 preview, untimed Lock-On (`Space`), Drift-From-`0°` assist (`R`), 4-dot anti-suppression crosses, pearl chains, and Pointer Assist |
| **Near / Far** | **Hart Chart Accommodative Rock** | Timed near-to-far refocusing cycles at selectable letter size and cadence |
| **Depth** | **Telescopic Pointer / Flagpole Lab** | 4 Z-axis drills (`3-Plane Push-Ups`, `Depth Spirals`, `VOR Head-Turns`, `Split-Depth`) with scenic blue-hour panoramas and animated cues |
| **Cooldown** | **Visual Resets & 20-20-20 Recovery** | Centered Slow Blink (`15/min`), Rapid `10s` Flush, Palming Blackout, and Orbital-Rim Body Scan, plus an on-demand 20-20-20 background timer & active-set blink reminders |

Includes auto-chained **Follow-Along Circuits** (`/workout/circuit`) with **Week 1–2 (`~10 min`)** and **Week 3+ (`~15 min`)** presets, complete with **← Previous** and **Next Station →** navigation.

---

## Key Features

- **PPD Optics Calibration Engine:** Auto-detects screen resolution & aspect ratio and computes exact **Pixels-per-Degree (PPD)**, curved/flat **Horizontal FOV**, and **Nyquist CPD** limits.
- **Optional Age-Group Conditioning Benchmarks:** Opt-in local-only picker (`Off`, `18–29`, `30–44`, `45–59`, `60+`) providing fairer desktop reference ranges on **Strength**, **Cardio**, and **Awareness** summaries.
- **Bilingual EN / 简体中文 UI + Natural-Voice Coach:** One-click language switcher and pre-generated neural voice cues (`public/audio/{en,zh}/*.mp3`) with automatic Web Speech API fallback.
- **Hybrid Ambient Background Music:** Ships with 5 tailored **Lyria** instrumental tracks in `public/audio/music/` (auto-looped, crossfaded, and ducked to 25% beneath voice cues), with built-in zero-dependency Web Audio soundscapes as automatic fallback.
- **Low-Glare Eye-Friendly Design:** Adjustable ambient background luminance, DPR-aware sub-pixel HTML5 `<canvas>` loops, keyboard-first controls, and optional local-only webcam head-stillness mirror.
- **100% Local-First Privacy:** All calibration settings, workout logs, streaks, comfort deltas, and contrast-sensitivity curves are stored exclusively in your browser's **`IndexedDB`** (`visiongym-db`). No account, cloud database, or tracking required.

---

## Tech Stack

- **Next.js 16** (App Router, Turbopack) + **React 19** + **TypeScript 5**
- **Tailwind CSS v4**
- **HTML5 `<canvas>`** (`requestAnimationFrame`) + **Web Audio API**
- **`IndexedDB`** for local persistence
- **Vitest** for optics, staircase, and interpretation unit tests

---

## Quick Start

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser and press fullscreen (`F11` or the HUD fullscreen button) for the best super-ultrawide experience.

### Scripts

```bash
pnpm dev        # Start local dev server
pnpm test       # Run Vitest unit tests
pnpm build      # Production build (TypeScript + Turbopack)
pnpm start      # Serve production build
```

### Optional Media Scripts & Customization

- **Voice cues:** Defined in `src/lib/voice-cues.json` and regenerated with `python scripts/generate-voice-cues.py` (via `edge-tts`).
- **Background music:** See [public/audio/music/README.md](public/audio/music/README.md) for station-to-track mappings and Lyria generation prompts.

---

## Clinical & Safety Notice

VisionGym is a playful visual conditioning and oculomotor training tool focused strictly on neuroplasticity-driven perceptual learning, contrast sensitivity, smooth pursuit, saccades, peripheral awareness, binocular eye teaming, and eye-strain recovery.

- It does **not** diagnose, treat, prevent, or cure refractive errors (myopia, hyperopia, astigmatism) or eye disease, and never advises stopping prescribed glasses or contacts.
- **Never** press directly on closed eyeballs during relaxation drills (bony orbital-rim contact and zero-pressure palming only).
- **Stop immediately** if you experience pain, dizziness, headache, or lingering double vision.
- All benchmark bands are display-calibrated conditioning references — not clinical norms or medical diagnoses.
- VisionGym is **not a medical device** and is provided **"as is"** — use at your own risk. If you are sensitive to flashing or moving visual patterns (e.g., photosensitive epilepsy or migraines), stop immediately and consult a qualified eye-care professional for any vision concerns.

---

## License

The source code in this repository is released under the [MIT License](LICENSE).

> **Bundled media note:** The MIT License covers the source code. Bundled audio and image assets in `public/audio/` (neural voice cues and Lyria ambient tracks) and `public/images/` (scenic backdrops) are AI-generated demo assets subject to their respective providers' terms and may be replaced or regenerated as needed.
