import type {
  CooldownResetType,
  Locale,
  PointerDrillMode,
  PursuitPathType,
  SaccadeAxis,
  VergenceMode,
  VergenceTargetStyle,
  WorkoutModule,
} from './types';

export interface StationTranslation {
  phase: string;
  title: string;
  subtitle: string;
  repsLabel: string;
}

export interface Translations {
  switchLangLabel: string;
  common: {
    gymFloor: string;
    setup: string;
    resume: string;
    cancel: string;
    save: string;
    saved: string;
    settings: string;
    again: string;
    runAgain: string;
    restart: string;
    prevStation: string;
    nextStation: string;
    finishCircuit: string;
    newBadge: string;
    loading: string;
    notTrainedYet: string;
    completed: string;
    keepHeadStill: string;
    breatheSteadily: string;
    optional: string;
    preComfortLabel: string;
    postComfortLabel: string;
    comfortLabels: [string, string, string, string, string];
    webcamTitle: string;
    webcamUnavailable: string;
    webcamDenied: string;
    webcamLocalOnly: string;
    webcamToggleTitle: string;
    enterFullscreen: string;
    exitFullscreen: string;
    voiceOn: string;
    voiceOff: string;
    voiceToggleTitle: string;
    listenIntro: string;
    timerOff: string;
    dayStreak: (days: number) => string;
    remaining: (time: string) => string;
    left: string;
    seconds: string;
    ready: string;
  };
  calibration: {
    title: string;
    subtitle: string;
    closeAria: string;
    preset49: string;
    autoDetect: string;
    detectedNotice: (label: string) => string;
    inches: string;
    cm: string;
    physicalWidth: (unit: string) => string;
    physicalWidthHint: string;
    viewingDistance: (unit: string) => string;
    viewingDistanceHint: string;
    resWidth: string;
    resHeight: string;
    curvature: string;
    flat: string;
    aggressive1000R: string;
    ambientLuminance: string;
    lowGlare: string;
    neutralDim: string;
    brightRoom: string;
    computedPPD: string;
    pxPerDeg: string;
    horizontalFOV: string;
    flatLabel: string;
    curvedLabel: (r: number) => string;
    nyquistLimit: string;
    maxCpd: string;
    oneDegRef: string;
    resetData: string;
    confirmClear: string;
    saveCalibration: string;
  };
  cooldownOverlay: {
    blinkSoftly: string;
    recoveryBadge: string;
    lookFarTitle: string;
    lookFarDesc: string;
    snooze5: string;
    backToFloor: string;
    completeEarly: string;
  };
  dashboard: {
    tagline: string;
    ambientAria: string;
    breakPillTitle: string;
    recommendedKicker: string;
    circuitComplete: string;
    stationsCompleted: (done: number, total: number) => string;
    startCircuit: string;
    startPhase: (phase: string) => string;
    nextStep: (title: string) => string;
    stationsHeading: string;
    avgComfortDelta: (delta: string, count: number) => string;
    autoCalibrated: (w: number, h: number) => string;
    recentWorkouts: string;
    storedLocally: string;
    totalCount: (n: number) => string;
    emptyLogTitle: string;
    emptyLogDesc: string;
    disclaimerPrefix: string;
    disclaimerNot: string;
    disclaimerSuffix: string;
    stations: Record<WorkoutModule, StationTranslation>;
    routineDescriptions: Record<string, { phase: string; title: string }>;
  };
  charts: {
    csfTitle: string;
    csfSubtitle: string;
    standardBest: string;
    standardLatest: string;
    flankers: string;
    csfEmptyTitle: string;
    csfEmptyDesc: string;
    trendTitle: string;
    trendSubtitle: string;
    trendEmptyTitle: string;
    trendEmptyDesc: string;
    cardioAvgRt: string;
    noCardioYet: string;
    latestMs: (ms: number) => string;
    ufovHitRate: string;
    noAwarenessYet: string;
    latestPct: (pct: number) => string;
    peripheralWord: string;
  };
  notFound: {
    title: string;
    desc: string;
    back: string;
  };
  warmup: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: string;
    holdDuration: string;
    holdOption: (s: number) => string;
    bodyScanToggle: string;
    bodyScanToggleDesc: string;
    returnToCenterToggle: string;
    returnToCenterDesc: string;
    centerRestBanner: string;
    startBtn: string;
    bodyScanKicker: string;
    bodyScanPrompt: string;
    hudHold: string;
    hudDirection: string;
    hudProgress: string;
    holdBanner: (dir: string) => string;
    summaryKicker: string;
    summaryTitle: string;
    summaryDesc: (s: number) => string;
    directions: Record<string, string>;
  };
  cardio: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: (hint: string) => string;
    axisPattern: string;
    axes: Record<SaccadeAxis, string>;
    drillMode: string;
    proTitle: string;
    proDesc: string;
    antiTitle: string;
    antiDesc: string;
    starTitle: string;
    starDesc: string;
    bpmLabel: string;
    durationLabel: string;
    audioTick: string;
    starHint: (bpm: number) => string;
    beatsLabel: string;
    starSummaryDesc: (beats: number, bpm: number, sec: number) => string;
    eccentricity: string;
    span: (deg: string) => string;
    repsPerSet: string;
    targetSize: string;
    startBtn: string;
    restartBtn: string;
    hudRep: string;
    hudAxis: string;
    hudMode: string;
    hudEcc: string;
    hintPro: (keys: string) => string;
    hintAnti: (keys: string) => string;
    oppositeFeedback: string;
    missFeedback: string;
    summaryKicker: string;
    summaryTitle: (mode: string, axis: string) => string;
    avgReaction: string;
    accuracy: string;
    bestJump: string;
    avgJumpSpeed: string;
  };
  flow: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: string;
    trackPath: string;
    paths: Record<PursuitPathType, string>;
    angularSpeed: string;
    speedEasy: string;
    speedAthletic: string;
    speedSprint: string;
    duration: string;
    subtleTrail: string;
    startBtn: string;
    restartBtn: string;
    hudTime: string;
    hudPath: string;
    hudSpeed: string;
    summaryKicker: string;
    summaryTitle: string;
    summaryDesc: (path: string, sec: number, speed: number) => string;
    changePath: string;
  };
  awareness: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: string;
    whenCenterShows: string;
    forPeripheralSide: string;
    peripheralStimulus: string;
    shapesTitle: string;
    shapesDesc: string;
    gaborTitle: string;
    gaborDesc: string;
    gaborContrast: string;
    eccBands: string;
    bandNear: string;
    bandMid: string;
    bandFar: string;
    totalFlashes: string;
    startBtn: string;
    restartBtn: string;
    hudFlashes: string;
    hudPeriph: string;
    hudCenter: string;
    bottomCenterCue: string;
    bottomPeriphCue: string;
    wrongSide: string;
    notX: string;
    centerHit: string;
    summaryKicker: string;
    summaryTitle: string;
    centralVigilance: string;
    adjustSettings: string;
  };
  strength: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: string;
    spatialFreq: string;
    pxPerCycle: string;
    nyquistOk: string;
    aliasingRisk: string;
    flankersTitle: string;
    flankersDesc: string;
    midGrayTitle: string;
    midGrayDesc: string;
    startContrast: string;
    startBtn: string;
    restartBtn: string;
    hudCpd: string;
    hudContrast: string;
    hudRev: string;
    hudTrial: string;
    staircaseLabel: string;
    hit: string;
    miss: string;
    reversalsCount: (rev: number) => string;
    tiltLeft: string;
    tiltRight: string;
    summaryKicker: string;
    flankersTag: string;
    standardTag: string;
    thresholdLabel: string;
    sensitivityLabel: string;
    staircasePath: string;
    trialsReversals: (trials: number, rev: number) => string;
    switchCpd: string;
  };
  vergence: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: string;
    fusionMode: string;
    modes: Record<VergenceMode, { title: string; desc: string }>;
    targetStyle: string;
    styles: Record<VergenceTargetStyle, string>;
    separation: string;
    duration: string;
    rampToggle: string;
    startBtn: string;
    hudMode: string;
    hudSep: string;
    hudTime: string;
    cueConvergence: string;
    cueDivergence: string;
    cueCrosses: string;
    cuePearls: string;
    rockPhaseLabel: (sub: string) => string;
    pointerAssistToggle: string;
    pointerAssistDesc: string;
    pointerAssistReadout: (dist: string) => string;
    sepHint: (sep: string) => string;
    summaryKicker: string;
    summaryDesc: (sec: number, sep: string, style: string) => string;
  };
  pointer: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: string;
    tipPrepNote: string;
    modes: Record<PointerDrillMode, { title: string; desc: string }>;
    cyclesLabel: string;
    beatSecLabel: string;
    bpmLabel: string;
    audioTick: string;
    startBtn: string;
    hudMode: string;
    hudPhase: string;
    hudTime: string;
    hudFlashes: string;
    phaseTipIn: string;
    phaseScreen: string;
    phaseFar: string;
    spiralOut: string;
    spiralIn: string;
    vorHoriz: string;
    vorVert: string;
    splitCue: string;
    summaryKicker: string;
    summaryDesc: (mode: string, sec: number) => string;
    flashesObserved: (n: number) => string;
  };
  accommodate: {
    shellTitle: string;
    phaseLabel: string;
    setupTitle: string;
    setupDesc: string;
    letterHeight: string;
    beatCadence: string;
    cycles: string;
    audioTick: string;
    startBtn: string;
    hudCycle: string;
    hudFocus: string;
    hudSize: string;
    nearLabel: string;
    farLabel: string;
    nearCue: string;
    farCue: string;
    summaryKicker: string;
    summaryTitle: (cycles: number) => string;
    summaryDesc: (sec: number) => string;
  };
  cooldown: {
    shellTitle: string;
    phaseLabel: string;
    hudNextBreak: string;
    hudBlinks: string;
    everySec: (s: number) => string;
    tabs: Record<CooldownResetType, string>;
    pacerKicker: string;
    pacerIdle: string;
    pacerOpen: string;
    pacerClose: string;
    pacerDesc: string;
    rapidKicker: string;
    rapidIdle: string;
    rapidActive: string;
    rapidDesc: string;
    palmingKicker: string;
    palmingTitle: (s: number) => string;
    palmingDesc: string;
    palmingOverlayCue: string;
    palmingOverlayExit: string;
    bodyScanKicker: string;
    bodyScanIdle: string;
    bodyScanDesc: string;
    bodyScanSteps: { label: string; cue: string }[];
    startBlackout: string;
    startFlush: string;
    startScan: string;
    startPacer: string;
    farGazeNow: string;
    resetLogged: string;
    timerTitle: string;
    timerDesc: string;
    enableOverlay: string;
    nextBreakIn: (t: string) => string;
    timerPaused: string;
    intervalMin: string;
    breakLenSec: string;
    activeReminders: string;
    activeRemindersDesc: string;
    blinkInterval: string;
    safetyNote: string;
  };
  circuit: {
    kicker: string;
    title: string;
    desc: string;
    rampLabel: string;
    rampDesc: string;
    fullLabel: string;
    fullDesc: string;
    backLink: string;
    completeTitle: string;
    completeDesc: (count: number, plan: string) => string;
    runAnother: string;
    progressLabel: (cur: number, total: number) => string;
    steps: Record<'warmup' | 'cardio' | 'reset' | 'flow' | 'strength' | 'awareness' | 'cooldown', string>;
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    switchLangLabel: '中文',
    common: {
      gymFloor: 'Gym Floor',
      setup: 'Setup',
      resume: 'Resume',
      cancel: 'Cancel',
      save: 'Save',
      saved: 'Saved',
      settings: 'Settings',
      again: 'Again',
      runAgain: 'Run Again',
      restart: 'Restart',
      prevStation: '← Previous',
      nextStation: 'Next Station →',
      finishCircuit: 'Finish Circuit',
      newBadge: 'New',
      loading: 'Loading...',
      notTrainedYet: 'Not trained yet',
      completed: 'Completed',
      keepHeadStill: 'Keep head still',
      breatheSteadily: 'Breathe steadily',
      optional: 'Optional',
      preComfortLabel: 'Pre-Set Eye Comfort',
      postComfortLabel: 'Post-Set Eye Comfort',
      comfortLabels: ['Strained', 'Tired', 'Neutral', 'Clear', 'Sharp'],
      webcamTitle: 'Head-Stillness Check',
      webcamUnavailable: 'Camera unavailable in this browser.',
      webcamDenied: 'Camera permission denied.',
      webcamLocalOnly: 'Local only',
      webcamToggleTitle: 'Head-stillness webcam mirror (local only)',
      enterFullscreen: 'Enter fullscreen',
      exitFullscreen: 'Exit fullscreen',
      voiceOn: 'Voice',
      voiceOff: 'Muted',
      voiceToggleTitle: 'Toggle natural-voice audio coach',
      listenIntro: 'Listen',
      timerOff: 'Timer off',
      dayStreak: (days) => `${days} day streak`,
      remaining: (time) => `${time} remaining`,
      left: 'left',
      seconds: 'seconds',
      ready: 'Ready',
    },
    calibration: {
      title: 'Calibration Engine (PPD)',
      subtitle: 'Calibrate physical geometry for accurate degrees, saccade speeds, and Gabor CPD.',
      closeAria: 'Close calibration modal',
      preset49: '49" 32:9 Preset (5120×1440)',
      autoDetect: 'Auto-Detect Screen & Resolution',
      detectedNotice: (label) =>
        `Detected ${label} — physical width & curve are estimated from your resolution and aspect ratio. Measure your active panel width to fine-tune.`,
      inches: 'Inches',
      cm: 'cm',
      physicalWidth: (unit) => `Physical Screen Width (${unit})`,
      physicalWidthHint: '49" diagonal 32:9 panel width is ~47 in (119.4 cm).',
      viewingDistance: (unit) => `Viewing Distance (${unit})`,
      viewingDistanceHint: 'Typical ergonomic distance is ~28 in (71 cm).',
      resWidth: 'Resolution Width (px)',
      resHeight: 'Resolution Height (px)',
      curvature: 'Panel Curvature',
      flat: 'Flat',
      aggressive1000R: '1000R (Aggressive)',
      ambientLuminance: 'Ambient Background Luminance',
      lowGlare: 'Low-glare (5%)',
      neutralDim: 'Neutral Dim (12%)',
      brightRoom: 'Bright Room (50%)',
      computedPPD: 'Computed PPD',
      pxPerDeg: 'px / degree',
      horizontalFOV: 'Horizontal FOV',
      flatLabel: 'flat',
      curvedLabel: (r) => `${r}R curved`,
      nyquistLimit: 'Nyquist Limit',
      maxCpd: 'max CPD',
      oneDegRef: '1° visual reference:',
      resetData: 'Reset Local Data',
      confirmClear: 'Confirm Clear All',
      saveCalibration: 'Save Calibration',
    },
    cooldownOverlay: {
      blinkSoftly: 'Blink & exhale',
      recoveryBadge: 'Cooldown — 20-20-20 Recovery',
      lookFarTitle: 'Look 20 feet (6 m) away',
      lookFarDesc:
        'Let your ciliary muscles soften on a distant object — a window, far wall, or tree — and take two slow, full blinks.',
      snooze5: 'Snooze 5 min',
      backToFloor: 'Back to Gym Floor',
      completeEarly: 'Complete Early',
    },
    dashboard: {
      tagline: '32:9 Super-Ultrawide Visual Conditioning Floor',
      ambientAria: 'Ambient background luminance',
      breakPillTitle: 'Click to take a 20-second far-gaze break now',
      recommendedKicker: "Today's Recommended Circuit · ~14 min",
      circuitComplete: 'Daily circuit complete — great conditioning!',
      stationsCompleted: (done, total) => `${done} of ${total} stations completed today`,
      startCircuit: 'Start Follow-Along Circuit',
      startPhase: (phase) => `Start ${phase}`,
      nextStep: (title) => `Next: ${title}`,
      stationsHeading: 'Gym Floor Stations (All v1 + v2 Trials)',
      avgComfortDelta: (delta, count) => `Avg comfort Δ ${delta} (${count} sets)`,
      autoCalibrated: (w, h) => `Auto-calibrated: ${w}×${h}`,
      recentWorkouts: 'Recent Workouts',
      storedLocally: 'Stored locally in IndexedDB.',
      totalCount: (n) => `${n} total`,
      emptyLogTitle: 'Your workout log is empty',
      emptyLogDesc:
        'Start any station above to log reps, reaction speed, and thresholds locally.',
      disclaimerPrefix:
        'VisionGym is a playful visual conditioning and oculomotor training tool focused on perceptual learning, contrast sensitivity, smooth pursuit, saccades, peripheral awareness, binocular teaming, and eye-strain recovery. It does ',
      disclaimerNot: 'not',
      disclaimerSuffix:
        " diagnose, treat, or cure refractive errors (myopia, hyperopia, or astigmatism) or eye disease. Stop immediately if you experience pain, dizziness, or lingering double vision. Data stays 100% local in your browser's IndexedDB.",
      stations: {
        warmup: {
          phase: 'Warm-Up',
          title: '8-Way Isometrics',
          subtitle: 'End-range gaze holds across all 8 directions with head still.',
          repsLabel: '8 holds · 24–64s',
        },
        cardio: {
          phase: 'Cardio',
          title: 'Multi-Axis Saccades',
          subtitle: 'Horizontal, vertical, diagonal & 4-way jumps + anti-saccades.',
          repsLabel: '20 reps · 1 set',
        },
        flow: {
          phase: 'Flow',
          title: 'Smooth Pursuit',
          subtitle: 'Sinusoidal, figure-8, Lissajous, Big H & full-field circles.',
          repsLabel: '60–120s · exact °/s',
        },
        awareness: {
          phase: 'Awareness',
          title: 'Peripheral UFOV',
          subtitle: 'Central vigilance paired with wide-angle shape & Gabor flashes.',
          repsLabel: '18 flashes · 3 bands',
        },
        strength: {
          phase: 'Strength',
          title: 'Adaptive Gabor Contrast',
          subtitle: '3-down / 1-up staircase with collinear lateral masking flankers.',
          repsLabel: '8 reversals · CSF curve',
        },
        vergence: {
          phase: 'Vergence',
          title: 'Free-Fusion Trainer',
          subtitle: 'Binocular convergence & divergence pairs with vernier check dots.',
          repsLabel: '45–90s · 2°–12° sep',
        },
        accommodate: {
          phase: 'Near / Far',
          title: 'Hart Chart Rock',
          subtitle: 'PPD-calibrated 11×8 letter grid alternating near & far focus.',
          repsLabel: '10–16 cycles · metronome',
        },
        pointer: {
          phase: 'Depth',
          title: 'Pointer / Flagpole',
          subtitle: '3-plane push-ups, depth spirals, VOR head turns & split-depth UFOV.',
          repsLabel: '4 Z-axis drills · voice',
        },
        cooldown: {
          phase: 'Cooldown',
          title: 'Visual Resets & 20-20-20',
          subtitle: 'Slow blink pacer, 10s rapid flush, palming blackout & body scan.',
          repsLabel: '4 reset modes · auto-timer',
        },
      },
      routineDescriptions: {
        'warmup-isometrics': { phase: 'Warm-Up', title: '8-Way Eye Isometrics' },
        'cardio-saccades': { phase: 'Cardio', title: 'Multi-Axis Saccades' },
        'flow-pursuit': { phase: 'Flow', title: 'Smooth Pursuit Flow' },
        'strength-gabor': { phase: 'Strength', title: 'Adaptive Gabor Set' },
        'awareness-ufov': { phase: 'Awareness', title: 'Peripheral UFOV' },
        'cooldown-202020': { phase: 'Cooldown', title: 'Resets & Palming' },
      },
    },
    charts: {
      csfTitle: 'Contrast Sensitivity Curve (CSF)',
      csfSubtitle: 'Sensitivity (1 / threshold) across 3, 6 & 12 CPD — higher is sharper.',
      standardBest: 'Standard Best',
      standardLatest: 'Standard Latest',
      flankers: 'Flankers',
      csfEmptyTitle: 'No Gabor thresholds logged yet',
      csfEmptyDesc:
        'Complete a Strength (Adaptive Gabor) set at 3, 6, or 12 CPD to chart your contrast sensitivity curve here.',
      trendTitle: 'Saccade Speed & Peripheral Hit Rate',
      trendSubtitle: 'Recent Cardio reaction times (ms, lower is faster) and Awareness UFOV accuracy.',
      trendEmptyTitle: 'No Cardio or Awareness logs yet',
      trendEmptyDesc:
        'Run a Multi-Axis Saccades or Peripheral UFOV drill to track reaction speed and peripheral hit rate trends.',
      cardioAvgRt: 'Cardio Avg RT',
      noCardioYet: 'No Cardio sets yet',
      latestMs: (ms) => `${ms} ms latest`,
      ufovHitRate: 'UFOV Peripheral Hit Rate',
      noAwarenessYet: 'No Awareness sets yet',
      latestPct: (pct) => `${pct}% latest`,
      peripheralWord: 'peripheral',
    },
    notFound: {
      title: 'Station Not Found',
      desc: 'Unknown workout module:',
      back: 'Back to Gym Floor',
    },
    warmup: {
      shellTitle: '8-Way Eye Isometrics',
      phaseLabel: 'Warm-Up',
      setupTitle: '8-Way Eye Isometrics',
      setupDesc:
        'End-range gaze holds across all cardinal & diagonal directions without moving your head.',
      holdDuration: 'Hold Duration per Direction',
      holdOption: (s) => `${s}s (${s * 8}s total)`,
      bodyScanToggle: '5s Pre-Set "Body Scan" Cue',
      bodyScanToggleDesc: 'Exhale & unclench shoulders before direction 1.',
      returnToCenterToggle: 'Return to Center & Exhale (1.5s)',
      returnToCenterDesc: 'Rest briefly at center between directions to keep neck & breath relaxed.',
      centerRestBanner: 'Center — exhale & soften',
      startBtn: 'Start Warm-Up',
      bodyScanKicker: 'Body Scan Reset',
      bodyScanPrompt: 'Exhale, drop your shoulders, keep your eyes soft',
      hudHold: 'HOLD',
      hudDirection: 'DIRECTION',
      hudProgress: 'PROGRESS',
      holdBanner: (dir) => `Hold ${dir}`,
      summaryKicker: 'Warm-Up Complete',
      summaryTitle: '8 Directions Completed',
      summaryDesc: (s) =>
        `Held each end-range gaze target for ${s}s. Stop anytime if you feel strain or dizziness.`,
      directions: {
        r: 'Right',
        l: 'Left',
        u: 'Up',
        d: 'Down',
        ur: 'Up-Right',
        dl: 'Down-Left',
        ul: 'Up-Left',
        dr: 'Down-Right',
      },
    },
    cardio: {
      shellTitle: 'Wide-Field Saccades',
      phaseLabel: 'Cardio',
      setupTitle: 'Multi-Axis Saccades & Anti-Saccades',
      setupDesc: (hint) => `Keep your head still and move your eyes only. Respond with ${hint}.`,
      axisPattern: 'Axis Pattern',
      axes: {
        horizontal: 'Horizontal',
        vertical: 'Vertical',
        'diag-ne': 'Diag ↙↔↗',
        'diag-nw': 'Diag ↖↔↘',
        multi: '4-Way Multi',
      },
      drillMode: 'Drill Mode',
      proTitle: 'Pro-Saccade',
      proDesc: 'Press toward the flash',
      antiTitle: 'Anti-Saccade',
      antiDesc: 'Press opposite the flash',
      starTitle: '16-Pt Star',
      starDesc: 'Metronome diameter jumps',
      bpmLabel: 'Metronome Tempo (BPM)',
      durationLabel: 'Duration',
      audioTick: 'Soft Audio Beat Tick',
      starHint: (bpm) => `Keep head still · Jump 1→16 on the beat (${bpm} BPM) · Blink & breathe`,
      beatsLabel: 'BEATS',
      starSummaryDesc: (beats, bpm, sec) =>
        `Followed ${beats} rhythmic star jumps at ${bpm} BPM for ${sec}s.`,
      eccentricity: 'Target Eccentricity',
      span: (deg) => `(${deg}° span)`,
      repsPerSet: 'Reps per Set',
      targetSize: 'Target Size',
      startBtn: 'Start Cardio Set',
      restartBtn: 'Restart Set',
      hudRep: 'REP',
      hudAxis: 'AXIS',
      hudMode: 'MODE',
      hudEcc: 'ECC',
      hintPro: (keys) => `Keep head still · Press ${keys} toward flash`,
      hintAnti: (keys) => `Keep head still · Anti-saccade: press ${keys} opposite flash`,
      oppositeFeedback: 'Opposite!',
      missFeedback: 'Miss',
      summaryKicker: 'Cardio Set Complete',
      summaryTitle: (mode, axis) => `${mode} · ${axis}`,
      avgReaction: 'Avg Reaction',
      accuracy: 'Accuracy',
      bestJump: 'Best Jump',
      avgJumpSpeed: 'Avg Jump Speed',
    },
    flow: {
      shellTitle: 'Full-Span Smooth Pursuit',
      phaseLabel: 'Flow',
      setupTitle: 'Full-Span Smooth Pursuit',
      setupDesc: 'Keep your head still and exhale softly while tracking the moving center dot.',
      trackPath: 'Track Path',
      paths: {
        sinusoidal: 'Sine',
        figure8: 'Figure-8',
        lissajous: 'Lissajous',
        bigH: 'Big H',
        circle: 'Circles',
      },
      angularSpeed: 'Angular Speed',
      speedEasy: '10°/s (Easy)',
      speedAthletic: '30°/s (Athletic)',
      speedSprint: '60°/s (Sprint)',
      duration: 'Duration',
      subtleTrail: 'Subtle Trail',
      startBtn: 'Start Flow Set',
      restartBtn: 'Restart Flow',
      hudTime: 'TIME',
      hudPath: 'PATH',
      hudSpeed: 'SPEED',
      summaryKicker: 'Flow Set Complete',
      summaryTitle: 'Smooth Pursuit Logged',
      summaryDesc: (path, sec, speed) =>
        `Tracked edge-to-edge on the ${path} path for ${sec}s at ${speed}°/s.`,
      changePath: 'Change Path',
    },
    awareness: {
      shellTitle: 'Peripheral Divided Attention (UFOV)',
      phaseLabel: 'Awareness',
      setupTitle: 'Peripheral Divided Attention (UFOV)',
      setupDesc: 'Keep your eyes locked on the center letter while catching peripheral flashes.',
      whenCenterShows: 'when center shows',
      forPeripheralSide: 'for peripheral side',
      peripheralStimulus: 'Peripheral Stimulus',
      shapesTitle: 'High-Contrast Shapes',
      shapesDesc: 'Rings, diamonds & triangles',
      gaborTitle: 'Faint Gabor Patches',
      gaborDesc: 'Uses neutral mid-gray field',
      gaborContrast: 'Peripheral Gabor Contrast',
      eccBands: 'Eccentricity Bands',
      bandNear: 'NEAR',
      bandMid: 'MID',
      bandFar: 'FAR',
      totalFlashes: 'Total Peripheral Flashes',
      startBtn: 'Start Awareness Set',
      restartBtn: 'Restart Set',
      hudFlashes: 'FLASHES',
      hudPeriph: 'PERIPH',
      hudCenter: 'CENTER',
      bottomCenterCue: 'Space when center =',
      bottomPeriphCue: '← / → when peripheral flashes',
      wrongSide: 'Wrong side',
      notX: 'Not X',
      centerHit: 'Center ✓',
      summaryKicker: 'Awareness Complete',
      summaryTitle: 'Peripheral Hit Rate vs. Angle',
      centralVigilance: 'Central Fixation Vigilance ("X")',
      adjustSettings: 'Adjust Settings',
    },
    strength: {
      shellTitle: 'Adaptive Gabor Contrast',
      phaseLabel: 'Strength',
      setupTitle: 'Adaptive Gabor Patch Contrast',
      setupDesc: '3-down / 1-up staircase converges at your ~79.4% contrast threshold.',
      spatialFreq: 'Spatial Frequency (CPD)',
      pxPerCycle: 'px/cycle',
      nyquistOk: 'Nyquist OK',
      aliasingRisk: 'Aliasing risk',
      flankersTitle: 'Lateral Masking (Flankers)',
      flankersDesc: 'Places two collinear high-contrast flanker Gabors around the target.',
      midGrayTitle: 'Mid-Gray Field',
      midGrayDesc: 'Recommended for Michelson',
      startContrast: 'Start Contrast',
      startBtn: 'Start Strength Set',
      restartBtn: 'Restart Staircase',
      hudCpd: 'CPD',
      hudContrast: 'CONTRAST',
      hudRev: 'REV',
      hudTrial: 'TRIAL',
      staircaseLabel: '3-Down / 1-Up Staircase',
      hit: 'HIT',
      miss: 'MISS',
      reversalsCount: (rev) => `Reversals: ${rev}/8`,
      tiltLeft: '← Tilted Left ( \\ )',
      tiltRight: '→ Tilted Right ( / )',
      summaryKicker: 'Threshold Converged · Logged to CSF Curve',
      flankersTag: '(Flankers)',
      standardTag: '(Standard)',
      thresholdLabel: 'Contrast Threshold',
      sensitivityLabel: 'Sensitivity (1/T)',
      staircasePath: 'Staircase Path',
      trialsReversals: (trials, rev) => `${trials} trials · ${rev} reversals`,
      switchCpd: 'Switch CPD',
    },
    vergence: {
      shellTitle: 'Binocular Vergence (Free-Fusion)',
      phaseLabel: 'Vergence',
      setupTitle: 'Vergence Free-Fusion Trainer',
      setupDesc:
        'Experimental binocular eye-teaming drill inspired by the VisionGym fusion charts. Stop immediately if you feel eye strain or lingering double vision.',
      fusionMode: 'Fusion Mode',
      modes: {
        convergence: { title: 'Convergence (Cross)', desc: 'Focus slightly in front of screen' },
        divergence: { title: 'Divergence (Parallel)', desc: 'Relax gaze past the screen' },
        rock: { title: 'Vergence Rock (Both)', desc: 'Alternates cross ↔ parallel every 15s' },
      },
      targetStyle: 'Target Style',
      styles: {
        rings: 'Red/Green Rings',
        diamonds: 'Diamonds',
        concentric: 'Stereo Rings',
        crosses: '4-Dot Crosses',
        pearls: 'String of Pearls',
      },
      separation: 'Target Separation',
      duration: 'Duration',
      rampToggle: 'Ramp +0.5° / 10s',
      startBtn: 'Start Vergence Hold',
      hudMode: 'MODE',
      hudSep: 'SEP',
      hudTime: 'TIME',
      cueConvergence: 'Cross gently until 3 targets appear — hold the fused center',
      cueDivergence: 'Relax gaze past the screen until 3 targets appear — hold center',
      cueCrosses: 'All 4 white dots must stay visible in the fused center cross (anti-suppression)',
      cuePearls: 'Hold fusion and glide smoothly up & down the floating pearl chain',
      rockPhaseLabel: (sub) => `Rock → ${sub}`,
      pointerAssistToggle: 'Pointer Assist (Convergence Cue)',
      pointerAssistDesc: 'Shows exact tip distance from eyes to trigger 3 fused targets.',
      pointerAssistReadout: (dist) => `Hold pointer tip ~${dist} from eyes`,
      sepHint: (sep) => `← / → sep (${sep}°)`,
      summaryKicker: 'Vergence Complete',
      summaryDesc: (sec, sep, style) =>
        `Held ${sec}s ending at ${sep}° separation (${style}).`,
    },
    pointer: {
      shellTitle: 'Telescopic Pointer / Flagpole',
      phaseLabel: 'Depth',
      setupTitle: 'Physical Depth & Pointer Lab',
      setupDesc:
        'Hands-free voice-paced drills that pair a telescopic pointer with your 49" 32:9 monitor for true Z-axis depth.',
      tipPrepNote:
        'Tip prep: Tape a tiny matte letter (e.g. "E") on the pointer tip, mind screen clearance, switch hands if tired, and stop on dizziness.',
      modes: {
        pushups: {
          title: '3-Plane Push-Ups',
          desc: 'Near tip ↔ 49" screen letter ↔ far wall',
        },
        spirals: {
          title: 'Depth Spirals',
          desc: '30s spiral out + 30s spiral in',
        },
        vor: {
          title: 'VOR Gaze Lock',
          desc: 'Head turns on steady tip (beat)',
        },
        'split-depth': {
          title: 'Split-Depth UFOV',
          desc: 'Near tip + far bezel flashes',
        },
      },
      cyclesLabel: 'Cycles',
      beatSecLabel: 'Seconds per Plane',
      bpmLabel: 'Head-Turn Tempo (BPM)',
      audioTick: 'Soft Audio Beat Tick',
      startBtn: 'Start Pointer Drill',
      hudMode: 'DRILL',
      hudPhase: 'STEP',
      hudTime: 'TIME',
      hudFlashes: 'FLASHES',
      phaseTipIn: '1. TIP IN — Slowly bring pointer toward nose (stop before doubling)',
      phaseScreen: '2. SCREEN — Read the crisp center letter',
      phaseFar: '3. FAR — Look past the monitor to a distant landmark',
      spiralOut: 'Spiral outward slowly (extend pointer) · Keep head still',
      spiralIn: 'Spiral inward slowly toward your nose · Exhale softly',
      vorHoriz: 'Lock on tip letter · Gentle left ↔ right head turns on the beat',
      vorVert: 'Lock on tip letter · Gentle up ↕ down head nods on the beat',
      splitCue: 'Align pointer tip (~14 in away) with center ring · Notice left/right bezel flashes',
      summaryKicker: 'Pointer Drill Complete',
      summaryDesc: (mode, sec) => `Completed ${mode} for ${sec}s.`,
      flashesObserved: (n) => `${n} bezel flashes presented`,
    },
    accommodate: {
      shellTitle: 'Near / Far Hart Chart Rock',
      phaseLabel: 'Near/Far',
      setupTitle: 'Near / Far Hart Chart Rock',
      setupDesc:
        'Alternate crisp focus between a near target (your thumb/phone) and the highlighted 3-letter group on this PPD-calibrated chart.',
      letterHeight: 'Letter Height',
      beatCadence: 'Beat Cadence',
      cycles: 'Near↔Far Cycles',
      audioTick: 'Soft Audio Metronome Tick',
      startBtn: 'Start Accommodative Rock',
      hudCycle: 'CYCLE',
      hudFocus: 'FOCUS',
      hudSize: 'SIZE',
      nearLabel: 'NEAR',
      farLabel: 'FAR',
      nearCue: 'NEAR — Focus on your thumb or phone (~6–8 in away)',
      farCue: 'FAR — Read the 3 highlighted letters clearly on screen',
      summaryKicker: 'Near / Far Complete',
      summaryTitle: (cycles) => `${cycles} Cycles Logged`,
      summaryDesc: (sec) => `Switched focus cleanly at a ${sec}s beat cadence.`,
    },
    cooldown: {
      shellTitle: 'Visual Resets & 20-20-20 Recovery',
      phaseLabel: 'Cooldown',
      hudNextBreak: 'NEXT BREAK',
      hudBlinks: 'BLINKS',
      everySec: (s) => `Every ${s}s`,
      tabs: {
        pacer: 'Slow Blink',
        'rapid-blink': 'Rapid 10s',
        palming: 'Palming',
        'body-scan': 'Body Scan',
      },
      pacerKicker: 'Guided Blink-Rate Pacer · 15 / min',
      pacerIdle: 'Tear-Film Reset (60s)',
      pacerOpen: 'Open & Soften',
      pacerClose: 'Close Gently',
      pacerDesc: 'Follow the ring with soft, complete blinks — no squeezing.',
      rapidKicker: 'Quick Reset Between Sets · 10s',
      rapidIdle: 'Rapid Blinking Burst (10s)',
      rapidActive: 'Rapid Blink Flush!',
      rapidDesc: 'Light, fast blinking energizes your eyelids and clears dry screen fatigue.',
      palmingKicker: 'Pure Blackout Recovery',
      palmingTitle: (s) => `Palming Blackout (${s}s)`,
      palmingDesc:
        'Rub palms warm, cup gently over closed eyes (no pressure on the globe), and wait for the soft chime.',
      palmingOverlayCue: 'Cup warm palms over closed eyes — do not press on the eyeballs',
      palmingOverlayExit: 'A gentle chime plays when complete · Click or press ESC to exit',
      bodyScanKicker: 'Orbital-Rim Relaxation · 45s',
      bodyScanIdle: 'Body Scan & Bony Rim Massage',
      bodyScanDesc: 'Safe orbital-bone contact only — never press directly on your eyeballs.',
      bodyScanSteps: [
        { label: 'Exhale & Soften', cue: 'Drop your shoulders, unclench your jaw, and let your gaze rest softly.' },
        { label: 'Lower Orbital Rim', cue: 'Rest fingertips gently on the bony ridge below your eyes (never press the eyeball). Hold 5s.' },
        { label: 'Inner Bridge & Corners', cue: 'Lightly massage the inner nose bridge and outer bony corners for 5s each.' },
        { label: 'Brow Ridge Release', cue: 'Trace gently along the bony ridge beneath your eyebrows with slow exhales.' },
      ],
      startBlackout: 'Start Blackout',
      startFlush: 'Start 10s Flush',
      startScan: 'Start 45s Scan',
      startPacer: 'Start 60s Pacer',
      farGazeNow: '20s Far-Gaze Now',
      resetLogged: "Visual reset logged to today's streak.",
      timerTitle: '20-20-20 Background Timer',
      timerDesc: 'Automatically dims your screen while VisionGym is open.',
      enableOverlay: 'Enable 20-20-20 Break Overlay',
      nextBreakIn: (t) => `Next dimming break in ${t}`,
      timerPaused: 'Timer paused',
      intervalMin: 'Interval (minutes)',
      breakLenSec: 'Break Length (sec)',
      activeReminders: 'Active-Set Blink Reminders',
      activeRemindersDesc: 'Gentle top-pill cue during active drills.',
      blinkInterval: 'Blink Cue Interval',
      safetyNote:
        'Clinical safety note: Never press directly on the closed eyeball (especially with contact lenses or post-LASIK). Use only gentle bony orbital-rim contact, palming, and blinking.',
    },
    circuit: {
      kicker: 'Follow-Along Auto-Circuit',
      title: "Choose Today's Circuit",
      desc: 'Chains stations automatically with built-in eye resets between heavy sets.',
      rampLabel: 'Week 1–2 Ramp (~10 min)',
      rampDesc: 'Warm-Up → Saccades → 10s Blink Flush → Smooth Pursuit → Palming Cooldown',
      fullLabel: 'Week 3+ Full Circuit (~15 min)',
      fullDesc: 'Warm-Up → Saccades → Blink Flush → Flow → Gabor Strength → UFOV → Cooldown',
      backLink: '← Back to Gym Floor',
      completeTitle: 'Circuit Complete!',
      completeDesc: (count, plan) =>
        `Finished ${count} stations in ${plan}. Great daily visual conditioning!`,
      runAnother: 'Run Another',
      progressLabel: (cur, total) => `Circuit ${cur}/${total}`,
      steps: {
        warmup: 'Warm-Up Isometrics',
        cardio: 'Cardio Saccades',
        reset: '10s Rapid Blink Reset',
        flow: 'Flow Smooth Pursuit',
        strength: 'Strength Gabor',
        awareness: 'Awareness UFOV',
        cooldown: 'Cooldown Palming',
      },
    },
  },
  zh: {
    switchLangLabel: 'EN',
    common: {
      gymFloor: '训练大厅',
      setup: '设置',
      resume: '继续',
      cancel: '取消',
      save: '保存',
      saved: '已保存',
      settings: '设置',
      again: '再来一次',
      runAgain: '再练一组',
      restart: '重新开始',
      prevStation: '← 上一项',
      nextStation: '下一项 →',
      finishCircuit: '完成循环',
      newBadge: '新',
      loading: '加载中…',
      notTrainedYet: '尚未训练',
      completed: '已完成',
      keepHeadStill: '保持头部静止',
      breatheSteadily: '均匀呼吸',
      optional: '可选',
      preComfortLabel: '练前眼部舒适度',
      postComfortLabel: '练后眼部舒适度',
      comfortLabels: ['酸胀', '疲劳', '一般', '清晰', '锐利'],
      webcamTitle: '头部静止检查',
      webcamUnavailable: '当前浏览器不支持摄像头。',
      webcamDenied: '摄像头权限已拒绝。',
      webcamLocalOnly: '仅本地',
      webcamToggleTitle: '头部静止镜像摄像头（仅本地处理）',
      enterFullscreen: '进入全屏',
      exitFullscreen: '退出全屏',
      voiceOn: '语音开',
      voiceOff: '静音',
      voiceToggleTitle: '开启 / 关闭自然语音指导',
      listenIntro: '听引导',
      timerOff: '计时关闭',
      dayStreak: (days) => `连续 ${days} 天`,
      remaining: (time) => `剩余 ${time}`,
      left: '剩余',
      seconds: '秒',
      ready: '完成',
    },
    calibration: {
      title: '光学标定引擎 (PPD)',
      subtitle: '校准物理尺寸与视距，确保视角、扫视速度与 Gabor 空间频率 (CPD) 精确无误。',
      closeAria: '关闭标定窗口',
      preset49: '49" 32:9 预设 (5120×1440)',
      autoDetect: '自动检测屏幕与分辨率',
      detectedNotice: (label) =>
        `已检测到 ${label} — 物理宽度与曲率根据分辨率和长宽比估算，建议实测有效显示宽度以微调。`,
      inches: '英寸',
      cm: '厘米',
      physicalWidth: (unit) => `屏幕物理宽度 (${unit})`,
      physicalWidthHint: '49 英寸 32:9 带鱼屏有效宽度约为 47 in (119.4 cm)。',
      viewingDistance: (unit) => `观看距离 (${unit})`,
      viewingDistanceHint: '常见人体工学视距约为 28 in (71 cm)。',
      resWidth: '横向分辨率 (px)',
      resHeight: '纵向分辨率 (px)',
      curvature: '屏幕曲率',
      flat: '平面',
      aggressive1000R: '1000R（深曲率）',
      ambientLuminance: '环境背景亮度',
      lowGlare: '低眩光 (5%)',
      neutralDim: '柔和暗灰 (12%)',
      brightRoom: '明亮环境 (50%)',
      computedPPD: '计算 PPD',
      pxPerDeg: '像素 / 度',
      horizontalFOV: '水平视野 FOV',
      flatLabel: '平面',
      curvedLabel: (r) => `${r}R 曲面`,
      nyquistLimit: '奈奎斯特极限',
      maxCpd: '最高 CPD',
      oneDegRef: '1° 视角参考条：',
      resetData: '重置本地数据',
      confirmClear: '确认清空全部',
      saveCalibration: '保存标定',
    },
    cooldownOverlay: {
      blinkSoftly: '轻眨眼 · 缓呼气',
      recoveryBadge: '放松 — 20-20-20 护眼恢复',
      lookFarTitle: '远眺 20 英尺（约 6 米）外',
      lookFarDesc: '将视线移向窗外、远墙或树木，放松睫状肌并轻柔完整地眨眼两次。',
      snooze5: '延后 5 分钟',
      backToFloor: '返回训练大厅',
      completeEarly: '提前完成',
    },
    dashboard: {
      tagline: '32:9 超宽带鱼屏视觉体能训练厅',
      ambientAria: '环境背景亮度',
      breakPillTitle: '点击立即开始 20 秒远眺休息',
      recommendedKicker: '今日推荐训练循环 · 约 14 分钟',
      circuitComplete: '今日循环已全部完成 — 状态极佳！',
      stationsCompleted: (done, total) => `今日已完成 ${done} / ${total} 个训练站`,
      startCircuit: '开始跟练循环',
      startPhase: (phase) => `开始${phase}`,
      nextStep: (title) => `下一站：${title}`,
      stationsHeading: '训练大厅项目（v1 + v2 全部实验站）',
      avgComfortDelta: (delta, count) => `平均舒适度变化 ${delta}（${count} 组）`,
      autoCalibrated: (w, h) => `已自动校准：${w}×${h}`,
      recentWorkouts: '最近训练记录',
      storedLocally: '数据完全保存在本地 IndexedDB。',
      totalCount: (n) => `共 ${n} 条`,
      emptyLogTitle: '暂无训练记录',
      emptyLogDesc: '从上方任意训练站开始，系统会在本地自动记录反应时、次数与对比度阈值。',
      disclaimerPrefix:
        'VisionGym 是一款趣味性的视觉体能与眼动训练工具，专注于知觉学习、对比敏感度、平滑追踪、扫视、周边觉察、双眼协同与视疲劳恢复。本应用',
      disclaimerNot: '不',
      disclaimerSuffix:
        '诊断、治疗或治愈屈光不正（近视、远视、散光）或任何眼部疾病。如出现疼痛、头晕或持续重影请立即停止。所有数据 100% 存储在浏览器本地 IndexedDB 中。',
      stations: {
        warmup: {
          phase: '热身',
          title: '八向眼球等长保持',
          subtitle: '头部静止，向 8 个极值方向进行舒适的注视保持训练。',
          repsLabel: '8 方向 · 24–64 秒',
        },
        cardio: {
          phase: '有氧',
          title: '多轴快速扫视',
          subtitle: '水平、垂直、对角与四向跳跃扫视，支持反向扫视模式。',
          repsLabel: '20 次 · 1 组',
        },
        flow: {
          phase: '流态',
          title: '平滑追踪训练',
          subtitle: '正弦、8 字、利萨如、大 H 字与全视野圆周追踪。',
          repsLabel: '60–120 秒 · 精确 °/s',
        },
        awareness: {
          phase: '觉察',
          title: '周边分配注意 (UFOV)',
          subtitle: '中央字符警觉任务结合超宽视野图形 / Gabor 闪烁检测。',
          repsLabel: '18 次闪烁 · 3 环带',
        },
        strength: {
          phase: '力量',
          title: '自适应 Gabor 对比度',
          subtitle: '3-down / 1-up 阶梯法，支持共线侧向掩蔽干扰片。',
          repsLabel: '8 次反转 · CSF 曲线',
        },
        vergence: {
          phase: '聚散',
          title: '双眼自由融合训练',
          subtitle: '集合与散开双目标融合配对，内置游标抑制检测点。',
          repsLabel: '45–90 秒 · 2°–12° 间距',
        },
        accommodate: {
          phase: '远近',
          title: 'Hart 远近调节切换',
          subtitle: '按 PPD 校准的 11×8 字母表，节拍器引导远近焦点切换。',
          repsLabel: '10–16 循环 · 节拍器',
        },
        pointer: {
          phase: '景深',
          title: '伸缩指针 / 旗杆',
          subtitle: '三平面推拉、纵深螺旋、前庭稳视转头与双层景深周边觉察。',
          repsLabel: '4 项 Z 轴训练 · 语音',
        },
        cooldown: {
          phase: '放松',
          title: '视觉重置与 20-20-20',
          subtitle: '慢速眨眼引导、10 秒快眨冲洗、掌捂全黑放松与眼眶扫描。',
          repsLabel: '4 种模式 · 自动计时',
        },
      },
      routineDescriptions: {
        'warmup-isometrics': { phase: '热身', title: '八向眼球等长保持' },
        'cardio-saccades': { phase: '有氧', title: '多轴快速扫视' },
        'flow-pursuit': { phase: '流态', title: '平滑追踪训练' },
        'strength-gabor': { phase: '力量', title: '自适应 Gabor 对比度' },
        'awareness-ufov': { phase: '觉察', title: '周边分配注意 (UFOV)' },
        'cooldown-202020': { phase: '放松', title: '重置与掌捂放松' },
      },
    },
    charts: {
      csfTitle: '对比敏感度曲线 (CSF)',
      csfSubtitle: '3、6、12 CPD 下的敏感度（1 / 阈值）—— 越高越敏锐。',
      standardBest: '标准最佳',
      standardLatest: '标准最新',
      flankers: '侧掩蔽',
      csfEmptyTitle: '尚无 Gabor 阈值记录',
      csfEmptyDesc: '完成一次 3、6 或 12 CPD 的力量（自适应 Gabor）训练即可绘制对比敏感度曲线。',
      trendTitle: '扫视反应时与周边命中率',
      trendSubtitle: '近期有氧扫视平均反应时（ms，越低越快）与 UFOV 周边准确率。',
      trendEmptyTitle: '尚无有氧或觉察记录',
      trendEmptyDesc: '完成多轴扫视或周边 UFOV 训练即可查看趋势图。',
      cardioAvgRt: '扫视平均反应时',
      noCardioYet: '暂无扫视记录',
      latestMs: (ms) => `最新 ${ms} ms`,
      ufovHitRate: 'UFOV 周边命中率',
      noAwarenessYet: '暂无觉察记录',
      latestPct: (pct) => `最新 ${pct}%`,
      peripheralWord: '周边',
    },
    notFound: {
      title: '未找到该训练站',
      desc: '未知训练模块：',
      back: '返回训练大厅',
    },
    warmup: {
      shellTitle: '八向眼球等长保持',
      phaseLabel: '热身',
      setupTitle: '八向眼球等长保持',
      setupDesc: '头部保持静止，双眼依次向 8 个正交与对角极值方向平稳注视保持。',
      holdDuration: '每个方向保持时长',
      holdOption: (s) => `${s} 秒（共 ${s * 8} 秒）`,
      bodyScanToggle: '5 秒练前“身体扫描”引导',
      bodyScanToggleDesc: '在第一个方向前先呼气放松双肩。',
      returnToCenterToggle: '回到中心呼气过渡 (1.5 秒)',
      returnToCenterDesc: '每个方向之间回到中心放松片刻，保持颈部中正与呼吸均匀。',
      centerRestBanner: '回中 —— 呼气放松',
      startBtn: '开始热身',
      bodyScanKicker: '身体扫描放松',
      bodyScanPrompt: '缓缓呼气，沉下双肩，让双眼保持柔和',
      hudHold: '保持',
      hudDirection: '方向',
      hudProgress: '进度',
      holdBanner: (dir) => `注视 ${dir}`,
      summaryKicker: '热身完成',
      summaryTitle: '8 个方向全部完成',
      summaryDesc: (s) => `每个方向保持 ${s} 秒。如感酸胀或头晕请随时停止休息。`,
      directions: {
        r: '右',
        l: '左',
        u: '上',
        d: '下',
        ur: '右上',
        dl: '左下',
        ul: '左上',
        dr: '右下',
      },
    },
    cardio: {
      shellTitle: '宽视野快速扫视',
      phaseLabel: '有氧',
      setupTitle: '多轴快速扫视与反向扫视',
      setupDesc: (hint) => `保持头部静止，仅转动眼球，尽快按下 ${hint}。`,
      axisPattern: '扫视轴向',
      axes: {
        horizontal: '水平',
        vertical: '垂直',
        'diag-ne': '斜向 ↙↔↗',
        'diag-nw': '斜向 ↖↔↘',
        multi: '四向综合',
      },
      drillMode: '训练模式',
      proTitle: '正向扫视',
      proDesc: '按向闪烁目标方向',
      antiTitle: '反向扫视',
      antiDesc: '按向闪烁目标相反方向',
      starTitle: '16 点星图',
      starDesc: '节拍器引导对角跳跃',
      bpmLabel: '节拍速度 (BPM)',
      durationLabel: '训练时长',
      audioTick: '柔和节拍提示音',
      starHint: (bpm) => `头部静止 · 随节拍 1→16 跳视 (${bpm} BPM) · 记得眨眼呼气`,
      beatsLabel: '节拍',
      starSummaryDesc: (beats, bpm, sec) => `以 ${bpm} BPM 完成 ${beats} 次星图节拍扫视（${sec} 秒）。`,
      eccentricity: '目标离心角',
      span: (deg) => `（总跨度 ${deg}°）`,
      repsPerSet: '每组次数',
      targetSize: '目标尺寸',
      startBtn: '开始有氧扫视',
      restartBtn: '重新开始',
      hudRep: '次数',
      hudAxis: '轴向',
      hudMode: '模式',
      hudEcc: '离心角',
      hintPro: (keys) => `头部静止 · 按 ${keys} 指向闪烁目标`,
      hintAnti: (keys) => `头部静止 · 反向扫视：按 ${keys} 指向反方向`,
      oppositeFeedback: '反方向！',
      missFeedback: '失误',
      summaryKicker: '有氧扫视完成',
      summaryTitle: (mode, axis) => `${mode} · ${axis}`,
      avgReaction: '平均反应时',
      accuracy: '准确率',
      bestJump: '最快跳跃',
      avgJumpSpeed: '平均角速度',
    },
    flow: {
      shellTitle: '全幅平滑追踪',
      phaseLabel: '流态',
      setupTitle: '全幅平滑追踪',
      setupDesc: '保持头部静止、呼吸柔和，双眼平滑锁定移动的中心圆点。',
      trackPath: '追踪轨迹',
      paths: {
        sinusoidal: '正弦波',
        figure8: '8 字形',
        lissajous: '利萨如',
        bigH: '大 H 字',
        circle: '圆周',
      },
      angularSpeed: '角速度',
      speedEasy: '10°/s（舒缓）',
      speedAthletic: '30°/s（进阶）',
      speedSprint: '60°/s（高速）',
      duration: '时长',
      subtleTrail: '柔和尾迹',
      startBtn: '开始平滑追踪',
      restartBtn: '重新开始',
      hudTime: '时间',
      hudPath: '轨迹',
      hudSpeed: '速度',
      summaryKicker: '平滑追踪完成',
      summaryTitle: '追踪训练已记录',
      summaryDesc: (path, sec, speed) =>
        `已沿 ${path} 轨迹以 ${speed}°/s 完成 ${sec} 秒全幅平滑追踪。`,
      changePath: '切换轨迹',
    },
    awareness: {
      shellTitle: '周边分配注意 (UFOV)',
      phaseLabel: '觉察',
      setupTitle: '周边分配注意 (UFOV)',
      setupDesc: '双眼锁定中央字符，同时用余光捕捉左右两侧的闪烁目标。',
      whenCenterShows: '当中央出现',
      forPeripheralSide: '指示周边闪烁方位',
      peripheralStimulus: '周边刺激类型',
      shapesTitle: '高对比度图形',
      shapesDesc: '圆环、菱形与三角形',
      gaborTitle: '低对比 Gabor 斑',
      gaborDesc: '使用中性灰背景场',
      gaborContrast: '周边 Gabor 对比度',
      eccBands: '离心角环带',
      bandNear: '近区',
      bandMid: '中区',
      bandFar: '远区',
      totalFlashes: '周边闪烁总数',
      startBtn: '开始觉察训练',
      restartBtn: '重新开始',
      hudFlashes: '闪烁',
      hudPeriph: '周边命中',
      hudCenter: '中央命中',
      bottomCenterCue: '中央出现以下字符时按 Space：',
      bottomPeriphCue: '周边闪烁时按 ← / →',
      wrongSide: '方向错误',
      notX: '不是 X',
      centerHit: '中央 ✓',
      summaryKicker: '觉察训练完成',
      summaryTitle: '不同离心角周边命中率',
      centralVigilance: '中央注视警觉率 ("X")',
      adjustSettings: '调整设置',
    },
    strength: {
      shellTitle: '自适应 Gabor 对比度',
      phaseLabel: '力量',
      setupTitle: '自适应 Gabor 对比度训练',
      setupDesc: '3-down / 1-up 阶梯算法会精准收敛至你的 ~79.4% 对比度阈值。',
      spatialFreq: '空间频率 (CPD)',
      pxPerCycle: '像素/周期',
      nyquistOk: '符合奈奎斯特采样',
      aliasingRisk: '存在混叠风险',
      flankersTitle: '侧向掩蔽干扰片 (Flankers)',
      flankersDesc: '在目标两侧放置两个共线高对比度 Gabor 干扰斑。',
      midGrayTitle: '中性灰背景场',
      midGrayDesc: '推荐用于精确 Michelson 对比度',
      startContrast: '起始对比度',
      startBtn: '开始力量训练',
      restartBtn: '重置阶梯',
      hudCpd: 'CPD',
      hudContrast: '对比度',
      hudRev: '反转',
      hudTrial: '试次',
      staircaseLabel: '3-Down / 1-Up 阶梯曲线',
      hit: '命中',
      miss: '未中',
      reversalsCount: (rev) => `反转次数：${rev}/8`,
      tiltLeft: '← 向左倾斜 ( \\ )',
      tiltRight: '→ 向右倾斜 ( / )',
      summaryKicker: '阈值已收敛 · 已记录至 CSF 曲线',
      flankersTag: '（侧掩蔽）',
      standardTag: '（标准）',
      thresholdLabel: '对比度阈值',
      sensitivityLabel: '敏感度 (1/T)',
      staircasePath: '阶梯收敛路径',
      trialsReversals: (trials, rev) => `${trials} 次试次 · ${rev} 次反转`,
      switchCpd: '切换 CPD',
    },
    vergence: {
      shellTitle: '双眼聚散（自由融合）',
      phaseLabel: '聚散',
      setupTitle: '双眼自由融合训练',
      setupDesc:
        '受 VisionGym 融合图启发的实验性双眼协同训练。如出现眼痛或持续重影请立即停止。',
      fusionMode: '融合模式',
      modes: {
        convergence: { title: '集合（交叉融合）', desc: '将焦点略微落在屏幕前方' },
        divergence: { title: '散开（平行融合）', desc: '放松视线仿佛穿透屏幕看远处' },
        rock: { title: '聚散交替（双向）', desc: '每 15 秒在集合与散开间切换' },
      },
      targetStyle: '目标样式',
      styles: {
        rings: '红绿圆环',
        diamonds: '融合菱形',
        concentric: '立体同心环',
        crosses: '四点十字',
        pearls: '珍珠链',
      },
      separation: '双目标间距',
      duration: '保持时长',
      rampToggle: '每 10 秒递增 +0.5°',
      startBtn: '开始聚散保持',
      hudMode: '模式',
      hudSep: '间距',
      hudTime: '时间',
      cueConvergence: '轻柔交叉视线，直到出现 3 个图形并稳住中间融合像',
      cueDivergence: '放松视线望向屏幕后方，直到出现 3 个图形并稳住中间像',
      cueCrosses: '确认中间融合十字的 4 个白点同时清晰可见（抗抑制检测）',
      cuePearls: '保持融合状态，沿立体珍珠链上下平滑追踪',
      rockPhaseLabel: (sub) => `交替 → ${sub}`,
      pointerAssistToggle: '指针辅助（交叉融合引导）',
      pointerAssistDesc: '精确计算杆尖到双眼的距离，帮助你轻松融合出第三个图形。',
      pointerAssistReadout: (dist) => `将杆尖停在距眼睛约 ${dist} 处`,
      sepHint: (sep) => `← / → 调节间距 (${sep}°)`,
      summaryKicker: '聚散训练完成',
      summaryDesc: (sec, sep, style) => `保持 ${sec} 秒，结束间距 ${sep}°（${style}）。`,
    },
    pointer: {
      shellTitle: '伸缩指针 / 旗杆训练',
      phaseLabel: '景深',
      setupTitle: '物理景深与指针训练室',
      setupDesc: '全程语音引导，将伸缩指针与 49 寸带鱼屏结合，实现真实的 Z 轴光学景深训练。',
      tipPrepNote:
        '准备提示：在杆尖贴一小块带字母（如 E）的哑光胶带，注意与屏幕保持安全距离，累了可换手，头晕请立即停止。',
      modes: {
        pushups: {
          title: '三平面推拉',
          desc: '近处杆尖 ↔ 屏幕字母 ↔ 远处墙面',
        },
        spirals: {
          title: '纵深螺旋',
          desc: '向外螺旋 30 秒 + 收回 30 秒',
        },
        vor: {
          title: 'VOR 稳视转头',
          desc: '锁定杆尖随节拍轻柔转头',
        },
        'split-depth': {
          title: '双层景深觉察',
          desc: '近处杆尖 + 屏幕两侧边缘闪烁',
        },
      },
      cyclesLabel: '循环组数',
      beatSecLabel: '每平面时长（秒）',
      bpmLabel: '转头节拍 (BPM)',
      audioTick: '柔和节拍提示音',
      startBtn: '开始指针训练',
      hudMode: '模式',
      hudPhase: '阶段',
      hudTime: '时间',
      hudFlashes: '闪烁',
      phaseTipIn: '1. 杆尖拉近 — 缓缓移向鼻尖（停在重影出现前）',
      phaseScreen: '2. 看屏幕 — 清晰锁定中央字母',
      phaseFar: '3. 看远 — 越过屏幕望向远处目标',
      spiralOut: '缓缓向外螺旋伸展指针 · 保持头部静止',
      spiralIn: '缓缓向鼻尖螺旋收回 · 轻柔呼气',
      vorHoriz: '锁定杆尖字母 · 随节拍轻柔左右转头',
      vorVert: '锁定杆尖字母 · 随节拍轻柔上下点头',
      splitCue: '将杆尖（距眼约 35 cm）对齐中心圆环 · 用余光捕捉左右边缘闪烁',
      summaryKicker: '指针训练完成',
      summaryDesc: (mode, sec) => `已完成 ${mode}（${sec} 秒）。`,
      flashesObserved: (n) => `共呈现 ${n} 次边缘闪烁`,
    },
    accommodate: {
      shellTitle: 'Hart 远近调节切换',
      phaseLabel: '远近',
      setupTitle: 'Hart 远近字母表调节训练',
      setupDesc: '在近处目标（拇指/手机）与屏幕上按 PPD 校准的高亮 3 字母组之间交替对焦。',
      letterHeight: '字母高度',
      beatCadence: '节拍间隔',
      cycles: '远近切换次数',
      audioTick: '柔和节拍提示音',
      startBtn: '开始远近调节',
      hudCycle: '循环',
      hudFocus: '焦点',
      hudSize: '字号',
      nearLabel: '看近',
      farLabel: '看远',
      nearCue: '看近 — 对焦拇指或手机（约 15–20 cm）',
      farCue: '看远 — 清晰读出屏幕上高亮的 3 个字母',
      summaryKicker: '远近切换完成',
      summaryTitle: (cycles) => `已完成 ${cycles} 个循环`,
      summaryDesc: (sec) => `按每拍 ${sec} 秒完成清晰远近对焦切换。`,
    },
    cooldown: {
      shellTitle: '视觉重置与 20-20-20 恢复',
      phaseLabel: '放松',
      hudNextBreak: '下次休息',
      hudBlinks: '眨眼提醒',
      everySec: (s) => `每 ${s} 秒`,
      tabs: {
        pacer: '慢速眨眼',
        'rapid-blink': '10 秒快眨',
        palming: '掌捂全黑',
        'body-scan': '眼眶扫描',
      },
      pacerKicker: '眨眼节奏引导 · 15 次/分钟',
      pacerIdle: '泪膜放松重置 (60s)',
      pacerOpen: '轻启放松',
      pacerClose: '轻柔闭合',
      pacerDesc: '跟随圆环做柔和、完整的眨眼，切勿用力挤压。',
      rapidKicker: '组间快速唤醒 · 10s',
      rapidIdle: '快速眨眼冲洗 (10s)',
      rapidActive: '轻快眨眼！',
      rapidDesc: '轻盈快速的眨眼能促进泪液均匀分布，缓解屏幕干涩。',
      palmingKicker: '纯黑视觉休眠',
      palmingTitle: (s) => `掌捂全黑放松 (${s}s)`,
      palmingDesc: '双手搓热轻捂在闭着的双眼上（切勿按压眼球），静候柔和提示音结束。',
      palmingOverlayCue: '温热掌心轻覆闭眼处 —— 切勿按压眼球',
      palmingOverlayExit: '倒计时结束会播放柔和提示音 · 点击或按 ESC 退出',
      bodyScanKicker: '眼眶骨缘放松 · 45s',
      bodyScanIdle: '身体扫描与眼眶骨轻柔按揉',
      bodyScanDesc: '仅轻触眼眶骨缘 —— 绝对不要直接按压眼球。',
      bodyScanSteps: [
        { label: '呼气放松', cue: '沉下双肩、松开下颌，让视线保持柔和无压力。' },
        { label: '下眼眶骨缘', cue: '指腹轻放在眼下骨缘上（切勿按压眼球），停留轻揉 5 秒。' },
        { label: '鼻梁内侧与外眼角', cue: '在鼻梁内侧和外眼角骨缘各轻柔打圈 5 秒。' },
        { label: '眉骨舒缓', cue: '伴随缓慢呼气，沿眉下骨缘轻柔按压滑动。' },
      ],
      startBlackout: '开始全黑放松',
      startFlush: '开始 10 秒快眨',
      startScan: '开始 45 秒扫描',
      startPacer: '开始 60 秒引导',
      farGazeNow: '立即远眺 20 秒',
      resetLogged: '本次放松已计入今日连续记录。',
      timerTitle: '20-20-20 后台护眼计时器',
      timerDesc: '打开 VisionGym 期间自动暗屏提醒远眺休息。',
      enableOverlay: '启用 20-20-20 休息遮罩',
      nextBreakIn: (t) => `距离下次休息还有 ${t}`,
      timerPaused: '计时已暂停',
      intervalMin: '提醒间隔（分钟）',
      breakLenSec: '休息时长（秒）',
      activeReminders: '训练中眨眼轻提醒',
      activeRemindersDesc: '在主动训练组期间于顶部柔和提示眨眼。',
      blinkInterval: '眨眼提示间隔',
      safetyNote:
        '安全提示：切勿直接按压闭合的眼球（佩戴隐形眼镜或术后人群尤需注意）。仅可轻触眼眶骨缘、掌捂全黑与自然眨眼。',
    },
    circuit: {
      kicker: '自动跟练循环',
      title: '选择今日训练循环',
      desc: '自动串联多个训练站，并在高强度组间穿插眼部重置。',
      rampLabel: '第 1–2 周入门循环（约 10 分钟）',
      rampDesc: '热身 → 扫视 → 10 秒快眨 → 平滑追踪 → 掌捂放松',
      fullLabel: '第 3 周+ 完整循环（约 15 分钟）',
      fullDesc: '热身 → 扫视 → 快眨 → 追踪 → Gabor 力量 → UFOV 觉察 → 放松',
      backLink: '← 返回训练大厅',
      completeTitle: '循环训练完成！',
      completeDesc: (count, plan) => `已完成 ${plan} 的全部 ${count} 个训练站，表现很棒！`,
      runAnother: '再来一轮',
      progressLabel: (cur, total) => `循环 ${cur}/${total}`,
      steps: {
        warmup: '八向等长热身',
        cardio: '多轴快速扫视',
        reset: '10 秒快眨重置',
        flow: '平滑追踪训练',
        strength: 'Gabor 对比力量',
        awareness: 'UFOV 周边觉察',
        cooldown: '掌捂全黑放松',
      },
    },
  },
};

export function getTranslations(locale: Locale): Translations {
  return TRANSLATIONS[locale] ?? TRANSLATIONS.en;
}
