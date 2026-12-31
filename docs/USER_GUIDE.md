# VisionGym User Guide

Welcome to **VisionGym** — a local-first, bilingual (**EN / 简体中文**), voice-guided visual conditioning and oculomotor training web app designed for a **49-inch 32:9 super-ultrawide monitor** (~47 in / 119.4 cm wide, `5120×1440`, curved `1000R`) and adaptable to any desktop display.

---

## Table of Contents

1. [Safety First & Privacy](#1-safety-first--privacy)
2. [Gym Floor Dashboard & Global Controls](#2-gym-floor-dashboard--global-controls)
3. [Step 1: Display Calibration & Optional Age Group](#3-step-1-display-calibration--optional-age-group)
4. [Follow-Along Daily Circuits](#4-follow-along-daily-circuits)
5. [Station-by-Station Walkthrough](#5-station-by-station-walkthrough)
   - [Warm-Up — 8-Way Eye Isometrics](#51-warm-up--8-way-eye-isometrics)
   - [Cardio — Multi-Axis Saccades & 16-Pt Star](#52-cardio--multi-axis-saccades--16-pt-star)
   - [Flow — Full-Span Smooth Pursuit](#53-flow--full-span-smooth-pursuit)
   - [Awareness — Peripheral Divided Attention (UFOV)](#54-awareness--peripheral-divided-attention-ufov)
   - [Strength — Adaptive Gabor Contrast](#55-strength--adaptive-gabor-contrast)
   - [Vergence — Binocular Free-Fusion Trainer](#56-vergence--binocular-free-fusion-trainer)
   - [Near / Far — Hart Chart Accommodative Rock](#57-near--far--hart-chart-accommodative-rock)
   - [Depth — Telescopic Pointer / Flagpole Lab](#58-depth--telescopic-pointer--flagpole-lab)
   - [Cooldown — Visual Resets & 20-20-20 Recovery](#59-cooldown--visual-resets--20-20-20-recovery)
6. [Bilingual Support (EN / 简体中文)](#6-bilingual-support-en--简体中文)
7. [Troubleshooting & Tips](#7-troubleshooting--tips)

---

## 1. Safety First & Privacy

- **What VisionGym trains:** Neuroplasticity-driven perceptual learning, contrast sensitivity, smooth pursuit, saccadic speed & control, peripheral divided attention, binocular eye teaming, near/far focusing flexibility, and eye-strain recovery.
- **What VisionGym does *not* do:** It does **not** diagnose, treat, prevent, or cure refractive errors (myopia, hyperopia, astigmatism) or eye disease, and never advises stopping prescribed glasses or contact lenses.
- **Stop immediately** if you experience eye pain, headache, dizziness, or lingering double vision (especially during Vergence, Isometrics, or VOR head turns).
- **Zero eyeball pressure:** Relaxation drills (Palming and Body Scan) instruct **bony orbital-rim contact only** — safe for contact-lens wearers and sensitive eyes.
- **100% local privacy:** All settings, workout logs, streaks, contrast-sensitivity curves, and optional webcam head-stillness video stay **exclusively on your device** (browser `IndexedDB`). There are no accounts or cloud uploads.

---

## 2. Gym Floor Dashboard & Global Controls

Open VisionGym and press **`F11`** (or the fullscreen icon in any workout HUD) for edge-to-edge training.

![VisionGym Gym Floor dashboard](./screenshots/01-gym-floor.png)

From the top bar you can control:

- **Ambient Background Luminance slider** — Adjusts global backdrop brightness (`5%–50%`) to match your room lighting and keep glare low.
- **Voice (`Voice` / `Muted`)** — Toggles the pre-generated bilingual natural-voice audio coach (with automatic Web Speech fallback).
- **Music (`Music` / `No Music`) + volume slider** — Plays tailored station soundscapes (5 Lyria ambient tracks with automatic Web Audio fallback). Music automatically fades in/out and **ducks to 25%** whenever the voice coach speaks.
- **Language (`中文` / `EN`)** — Switches all UI text, guides, and spoken audio instantly between English and Simplified Chinese.
- **20-20-20 Break Timer pill** — Shows the live countdown to your next far-gaze reminder; click anytime to take an immediate 20-second break.
- **PPD / FOV button** — Opens the Optical Calibration modal (shows live Pixels-per-Degree and horizontal field of view).
- **Daily Streak badge** — Tracks consecutive local days with logged sessions.

Below the header, the **Gym Floor** displays **Today's Recommended Circuit (~14 min)**, all **9 training stations** (each with its latest logged metric), your **Contrast Sensitivity Curve (CSF)**, **Saccade & Peripheral summary**, and **Recent Workouts**.

---

## 3. Step 1: Display Calibration & Optional Age Group

Before your first session, click the **PPD / FOV** button in the header to verify your screen geometry so target sizes, saccade speeds (`°/s`), and Gabor spatial frequencies (`CPD`) are physically accurate.

![Calibration Engine and optional Age Group modal](./screenshots/02-calibration-modal.png)

1. Click **`49" 32:9 Preset (5120×1440)`** or **`Auto-Detect Screen & Resolution`**.
2. Toggle **Inches / cm** and fine-tune your **Physical Screen Width** (active panel width, ~`47 in` / `119.4 cm` for a 49" 32:9) and **Viewing Distance** (~`28 in` / `71 cm`).
3. Choose **Panel Curvature** (`Flat`, `1800R`, or `1000R (Aggressive)`).
4. Adjust **Ambient Background Luminance** to match your room.
5. *(Optional)* Select an **Age Group** (`Off`, `18–29`, `30–44`, `45–59`, or `60+`). This adds age-adjusted **"typical desktop range"** reference bars to your **Strength**, **Cardio**, and **Awareness** post-session summaries while keeping your personal baseline primary.
6. Check the live **Computed PPD**, **Horizontal FOV**, **Nyquist Limit**, and **`1°` visual reference bar**, then click **`Save Calibration`**.

---

## 4. Follow-Along Daily Circuits

Click **`Start Follow-Along Circuit`** on the Gym Floor to chain multiple stations back-to-back with brief eye-reset breaks in between.

![Follow-Along Circuit selector](./screenshots/03-circuit-selector.png)

- **Week 1–2 Ramp (`~10 min`):** Warm-Up → Cardio → 10s Rapid Blink Reset → Flow → Cooldown Palming.
- **Week 3+ Full (`~15 min`):** Warm-Up → Cardio → Rapid Blink Reset → Flow → Strength Gabor → Awareness UFOV → Cooldown Palming.
- During any circuit station, use the top banner's **`← Previous`** and **`Next Station →`** buttons to step backward or forward anytime.

---

## 5. Station-by-Station Walkthrough

Every station includes a collapsible **`Why this drill?`** guide on its Setup screen, optional **Pre-/Post-Set Eye Comfort ratings (`1–5`)**, a **`Listen`** button to hear the voice intro without reading text, and a post-session takeaway card.

### 5.1 Warm-Up — 8-Way Eye Isometrics

Gently mobilizes all six extraocular muscles across your full 32:9 span to relieve static near-focus stiffness.

![Warm-Up active 8-way isometric gaze hold](./screenshots/04-warmup-active.png)

- **Setup options:** Hold duration (`3s`, `5s`, or `8s`), optional 5-second **Body Scan**, and **Return-to-Center pause** (`1.5s` exhale rest between holds).
- **How to perform:** Keep your head completely still (use the optional local **camera icon** in the top HUD as a head-stillness mirror). Move only your eyes to follow the glowing teal ring around all 8 directions while breathing steadily.

---

### 5.2 Cardio — Multi-Axis Saccades & 16-Pt Star

Builds crisp, accurate gaze jumps (saccades), reaction speed, and prefrontal inhibition control across your wide display.

![Cardio Multi-Axis Saccades setup](./screenshots/05-cardio-setup.png)

- **Drill modes:**
  - **Pro-Saccades:** Look at the flashing target and press the arrow key *toward* it.
  - **Anti-Saccades:** Inhibit the reflex — look and press the *opposite* direction of the flash.
  - **16-Pt Star:** Voice/metronome-paced rhythmic jumps across a 16-point wide-field star (`BPM` & audio tick configurable).
- **Controls:**
  - Horizontal / Diagonal: `← / →` (or `A / D`)
  - Vertical: `↑ / ↓` (or `W / S`)
  - 4-Way Multi: `← / → / ↑ / ↓` (or `WASD`)
- **Summary:** Logs average reaction time (`ms`), best jump, accuracy (`%`), jump speed (`°/s`), trend vs. your previous matching session, and optional Age-Group reference bar.

---

### 5.3 Flow — Full-Span Smooth Pursuit

Conditions steady, fluid eye tracking edge-to-edge without jerky catch-up jumps.

![Flow Smooth Pursuit Figure-8 with trail](./screenshots/06-flow-pursuit.png)

- **Track paths:** `Sine`, `Figure-8`, `Lissajous`, `Big H`, and `Circles`.
- **Settings:** Angular speed (`10–60°/s`), duration (`60s`, `90s`, or `120s`), and **Subtle Trail** toggle.
- **How to perform:** Keep your head still, exhale softly, and track the center dot continuously. Dial speed down if the dot starts feeling jumpy.

---

### 5.4 Awareness — Peripheral Divided Attention (UFOV)

Expands your Useful Field of View by training you to catch outer-zone flashes while keeping central focus locked.

![Awareness UFOV setup](./screenshots/07-awareness-setup.png)

- **Dual-task controls:**
  - Press **`Space`** whenever the **center circle** displays **`X`**.
  - Press **`← / →`** to report which side the **peripheral target** flashed on — *without* looking sideways.
- **Stimulus types:** High-contrast **Shapes** (rings, diamonds, triangles) or **Faint Gabor Patches** on a neutral mid-gray field across **Near**, **Mid**, and **Far** eccentricity bands.
- **Summary:** Shows hit rate per eccentricity band, central vigilance accuracy, recommended next focus, and optional Age-Group reference bar.

---

### 5.5 Strength — Adaptive Gabor Contrast

Trains visual-cortex (V1) contrast sensitivity using a **3-down / 1-up adaptive staircase** that converges right at your ~79.4% perceptual threshold.

![Strength Adaptive Gabor Contrast active run with flankers](./screenshots/08-strength-gabor.png)

- **Spatial frequency:** `3 CPD` (broad/dim-light shapes), `6 CPD` (recommended everyday reading band), or `12 CPD` (fine detail/textures).
- **Lateral Masking (Flankers):** Optional high-contrast collinear flanker patches on either side of the target to train contour integration.
- **Controls:**
  - **`←`** (or `A`) if the center stripes tilt **left** (`\`)
  - **`→`** (or `D`) if the center stripes tilt **right** (`/`)
- **Reading the progress cues:**
  - The **bottom progress dock** displays **8 reversal pips**, a plain-language counter (`Turn X of 8 · ≤ Y left`), and a smooth progress bar.
  - Once contrast drops to **`≤ 4%`**, a calm reassurance hint appears — *barely visible is completely normal; trusting your first instinct lets the staircase lock your true threshold.*
  - At ≥6 turns or ≥34 trials, an emerald **`Almost done!`** badge lights up.
  - The bottom-right sparkline tracks your contrast convergence curve in real time.
- **Summary:** Interprets your threshold (`%`) and sensitivity (`1/T`) into plain language, shows your **conditioning band**, compares against your previous & personal-best run for the exact CPD + flanker setting, notes convergence quality, and suggests your next step.

---

### 5.6 Vergence — Binocular Free-Fusion Trainer

Conditions binocular eye teaming (crossed **Convergence**, parallel **Divergence**, or alternating **Vergence Rock**). **Default separation starts gently at `3.0°`** (with an automatic IPD warning if Divergence/Rock exceeds ~`5.8 cm`).

![Vergence Free-Fusion setup with 2 to 3 preview](./screenshots/09a-vergence-setup.png)

The Setup card includes a **`2 → 3` visual preview** showing what successful fusion looks like: the two outer ghosts flank a crisp **3rd center cross showing all 4 anti-suppression dots**.

![Vergence untimed Lock-On stage with coaching dock](./screenshots/09b-vergence-lockon.png)

- **Untimed Lock-On stage:** The timer does **not** start until you are fused. Follow the 3-step coaching card:
  - **Convergence / Rock:** Hold a fingertip or pointer tip halfway between your eyes and the screen (at the shown **Pointer Assist** distance), stare at the tip until the background forms 3 shapes, then gently lower your hand while holding the center shape.
  - **Divergence:** Look briefly past the top of the screen at a far wall with a soft gaze, then drop down onto the shapes.
  - **`Drift From 0° (R)`:** Replays a smooth 6-second drift from overlapped `0°` to your target separation (auto-plays when starting Divergence).
  - **`← / →`:** Fine-tune target separation live (`1.5°–12°`).
  - **`Space` (`I see 3 — Start Timer`):** Starts the timed hold once fused.
- **Stop immediately** if you feel eye strain, headache, or lingering double vision.

---

### 5.7 Near / Far — Hart Chart Accommodative Rock

Practices smooth near-to-far refocusing flexibility to ease sluggish focus shifts after long screen sessions.

![Near / Far Hart Chart Rock active FAR phase](./screenshots/10-accommodate-hart.png)

- **Setup options:** Letter height (`0.4°–1.2°`, calibrated in PPD), beat cadence (`2–5s`), cycles (`10`, `12`, or `16`), and soft audio metronome tick.
- **How to perform:**
  - On **`NEAR`:** Focus softly on your thumb or phone (~6–8 in / 15–20 cm away) while the screen chart dims.
  - On **`FAR`:** Shift back to the screen and read the **3 highlighted orange letters** clearly — wait for them to clear gently without squinting.

---

### 5.8 Depth — Telescopic Pointer / Flagpole Lab

Voice-paced drills that pair a real-world handheld pointer/flagpole tip (tape a tiny matte letter like `"E"` on the tip) with your 32:9 display for true Z-axis depth transitions.

![Depth and Pointer Lab setup over scenic panorama](./screenshots/11-pointer-scenery.png)

Each of the 4 modes features its own serene, low-glare **blue-hour green-blue scenic panorama**:

- **3-Plane Push-Ups** *(alpine lake & lighthouse)* — Cycles smoothly between `TIP IN` (animated approaching pointer wand), `SCREEN` (smoothly growing 3-letter cluster), and `FAR` (distant lighthouse focus ring).
- **Depth Spirals** *(misty emerald coastal cliffs)* — Trace widening (30s) and tightening (30s) 3D circles as you adjust pointer reach.
- **VOR Gaze Lock** *(mountain valley river & footbridge)* — Lock gaze steadily on the pointer tip while gently turning your head horizontally (30s) and vertically (30s) to the metronome.
- **Split-Depth UFOV** *(symmetrical Nordic fjord)* — Hold calm fixation on your foreground tip while noticing faint peripheral bezel flashes.

*Safety:* Always check monitor clearance before extending a pointer, switch hands if tired, and stop immediately on dizziness.

---

### 5.9 Cooldown — Visual Resets & 20-20-20 Recovery

A calm, centered recovery space for tear-film restoration and eye-muscle relaxation.

![Cooldown Visual Resets screen](./screenshots/12-cooldown-resets.png)

- **4 Reset modes:**
  - **Slow Blink (`60s`):** Guided `15 / min` pacer ring encouraging soft, complete blinks.
  - **Rapid 10s:** Quick light-blink flush between intense sets.
  - **Palming (`30s` / `60s`):** Pure blackout recovery — warm your palms and cup gently over cheekbones with **zero pressure on eyeballs** (press `ESC` or click anywhere to exit).
  - **Body Scan (`45s`):** Guided bony **orbital-rim** relaxation (brow & cheek ridge only).
- **`20s Far-Gaze Now`:** Triggers an immediate 20-second far-window break overlay.
- **20-20-20 Background Timer Settings:** Click either the top HUD **`Setup`** button or the subtle **`20-20-20 Background Timer`** pill beneath the card to open the settings modal (enable/disable overlay, interval minutes, break length, and active-set **`Blink & exhale`** reminder interval).

---

## 6. Bilingual Support (EN / 简体中文)

Click **`中文`** in the Gym Floor header (or any workout HUD) to switch the entire app — dashboards, guides, calibration, age-group benchmarks, session summaries, and natural-voice audio cues — into Simplified Chinese. Click **`EN`** anytime to switch back. Your choice is saved locally in `IndexedDB`.

![VisionGym Gym Floor in Simplified Chinese](./screenshots/13-gym-floor-zh.png)

---

## 7. Troubleshooting & Tips

- **Gabor stripes disappear near the end of Strength:** That's intentional! A 3-down / 1-up staircase deliberately hunts right around your threshold (~79.4% accuracy). Keep choosing your best instinct and watch the 8 reversal pips fill.
- **Can't fuse the 3rd shape in Vergence:** Start at **`2.5°–3.0°`**, use **4-Dot Crosses**, turn on **Pointer Assist** for Convergence, or press **`R`** (`Drift From 0°`) for Divergence. Never force fusion if your eyes feel strained.
- **No sound / music isn't playing:** Browsers block autoplay until your first click (`Start`). Check that **Voice** and **Music** are toggled ON in the header, and raise the inline music volume slider next to **Music** if needed.
- **Custom background music:** Drop your own `.mp3` files into `public/audio/music/` using the names documented in [public/audio/music/README.md](../public/audio/music/README.md). Remove a file to revert immediately to the built-in procedural Web Audio soundscape.
- **Resetting local data:** Open the **PPD / FOV Calibration** modal and click **`Reset Local Data`** → **`Confirm Clear All`** to wipe all IndexedDB logs, settings, and thresholds.
- **Local webcam mirror:** Available on Warm-Up, Flow, Vergence, and Depth stations via the camera icon in the top HUD — video is processed locally in your browser and never recorded or transmitted.
