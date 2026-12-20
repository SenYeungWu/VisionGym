import type { MusicMood, WorkoutModule } from './types';

export const MODULE_MUSIC_MOOD: Record<WorkoutModule, MusicMood> = {
  warmup: 'morning-breath',
  accommodate: 'morning-breath',
  cardio: 'crisp-pulse',
  awareness: 'crisp-pulse',
  flow: 'liquid-flow',
  pointer: 'liquid-flow',
  strength: 'deep-focus',
  vergence: 'deep-focus',
  cooldown: 'twilight-rest',
};

interface ActiveLayer {
  cleanup: () => void;
}

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let duckGain: GainNode | null = null;
let currentMood: MusicMood | null = null;
let currentLayer: ActiveLayer | null = null;
let targetVolume = 0.25;
let isDucking = false;
let sessionToken = 0;
let stopFadeTimer: ReturnType<typeof setTimeout> | null = null;

const mp3ExistsCache = new Map<MusicMood, boolean>();
const mp3AudioCache = new Map<MusicMood, { el: HTMLAudioElement; src: MediaElementAudioSourceNode }>();

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!audioCtx) {
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      duckGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      duckGain.gain.setValueAtTime(1.0, audioCtx.currentTime);
      masterGain.connect(duckGain);
      duckGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < sampleCount; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
    b6 = white * 0.115926;
  }
  return buffer;
}

function teardownCurrentLayer(): void {
  if (currentLayer) {
    try {
      currentLayer.cleanup();
    } catch {
      // Ignore cleanup errors
    }
    currentLayer = null;
  }
}

async function checkMp3Override(mood: MusicMood): Promise<boolean> {
  if (mp3ExistsCache.has(mood)) {
    return mp3ExistsCache.get(mood) === true;
  }
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    mp3ExistsCache.set(mood, false);
    return false;
  }
  try {
    const res = await fetch(`/audio/music/${mood}.mp3`, { method: 'HEAD' });
    const ok = res.ok;
    mp3ExistsCache.set(mood, ok);
    return ok;
  } catch {
    mp3ExistsCache.set(mood, false);
    return false;
  }
}

function startMp3Layer(ctx: AudioContext, dest: GainNode, mood: MusicMood): ActiveLayer | null {
  try {
    let entry = mp3AudioCache.get(mood);
    if (!entry) {
      const el = new Audio(`/audio/music/${mood}.mp3`);
      el.loop = true;
      el.preload = 'auto';
      const src = ctx.createMediaElementSource(el);
      entry = { el, src };
      mp3AudioCache.set(mood, entry);
    }
    entry.src.connect(dest);
    entry.el.volume = 1;
    void entry.el.play().catch(() => {
      // Ignore autoplay errors gracefully
    });

    const activeEntry = entry;
    return {
      cleanup: () => {
        try {
          activeEntry.el.pause();
          activeEntry.src.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      },
    };
  } catch {
    return null;
  }
}

function schedulePluck(
  ctx: AudioContext,
  dest: AudioNode,
  freqHz: number,
  gainPeak: number,
  durationSec: number,
  type: OscillatorType = 'sine'
): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqHz, now);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freqHz * 3.2, now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, freqHz * 1.1), now + durationSec);
  env.gain.setValueAtTime(0.0001, now);
  env.gain.exponentialRampToValueAtTime(gainPeak, now + 0.03);
  env.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(filter);
  filter.connect(env);
  env.connect(dest);
  osc.start(now);
  osc.stop(now + durationSec + 0.06);
}

function startProceduralLayer(ctx: AudioContext, dest: GainNode, mood: MusicMood): ActiveLayer {
  const layerBus = ctx.createGain();
  layerBus.gain.setValueAtTime(0.9, ctx.currentTime);
  layerBus.connect(dest);

  const oscNodes: (OscillatorNode | AudioBufferSourceNode)[] = [];
  const intervals: ReturnType<typeof setInterval>[] = [];

  // Shared warm low-pass harmonic pad
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  const padGain = ctx.createGain();
  padFilter.connect(padGain);
  padGain.connect(layerBus);

  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(mood === 'twilight-rest' ? 0.05 : 0.08, ctx.currentTime);
  lfoGain.gain.setValueAtTime(mood === 'deep-focus' ? 55 : 140, ctx.currentTime);
  lfo.connect(lfoGain);
  lfoGain.connect(padFilter.frequency);
  lfo.start();
  oscNodes.push(lfo);

  // Mood-specific chords & textures
  if (mood === 'morning-breath') {
    padFilter.frequency.setValueAtTime(420, ctx.currentTime);
    padGain.gain.setValueAtTime(0.18, ctx.currentTime);
    // Cmaj9 <-> Fmaj9
    const chords = [
      [130.81, 196.0, 246.94, 293.66],
      [174.61, 220.0, 261.63, 329.63],
    ];
    let chordIdx = 0;
    const voices = chords[0].map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 4, ctx.currentTime);
      osc.connect(padFilter);
      osc.start();
      oscNodes.push(osc);
      return osc;
    });
    intervals.push(
      setInterval(() => {
        chordIdx = (chordIdx + 1) % chords.length;
        const chord = chords[chordIdx];
        const t = ctx.currentTime;
        voices.forEach((osc, i) => osc.frequency.exponentialRampToValueAtTime(chord[i], t + 2.8));
      }, 9000)
    );
  } else if (mood === 'crisp-pulse') {
    padFilter.frequency.setValueAtTime(340, ctx.currentTime);
    padGain.gain.setValueAtTime(0.12, ctx.currentTime);
    const bassFreqs = [130.81, 196.0];
    bassFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(padFilter);
      osc.start();
      oscNodes.push(osc);
    });
    // Soft muted pentatonic pulse (~92 BPM = 652 ms per beat)
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    let step = 0;
    intervals.push(
      setInterval(() => {
        if (step % 2 === 0 || Math.random() < 0.45) {
          const note = scale[(step * 2 + (Math.random() < 0.35 ? 1 : 0)) % scale.length];
          schedulePluck(ctx, layerBus, note, 0.085, 0.52, 'triangle');
        }
        step += 1;
      }, 652)
    );
  } else if (mood === 'liquid-flow') {
    padFilter.frequency.setValueAtTime(380, ctx.currentTime);
    padGain.gain.setValueAtTime(0.15, ctx.currentTime);
    const freqs = [146.83, 220.0, 293.66, 329.63];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 3.5, ctx.currentTime);
      osc.connect(padFilter);
      osc.start();
      oscNodes.push(osc);
    });
    // Gentle pink-noise ocean breeze
    const noise = ctx.createBufferSource();
    noise.buffer = createPinkNoiseBuffer(ctx, 4);
    noise.loop = true;
    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.setValueAtTime(480, ctx.currentTime);
    breezeFilter.Q.setValueAtTime(0.7, ctx.currentTime);
    const breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(0.18, ctx.currentTime);
    noise.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(layerBus);
    noise.start();
    oscNodes.push(noise);

    const shimmer = [440, 493.88, 587.33, 659.25, 783.99];
    intervals.push(
      setInterval(() => {
        const note = shimmer[Math.floor(Math.random() * shimmer.length)];
        schedulePluck(ctx, layerBus, note, 0.055, 2.2, 'sine');
      }, 3600)
    );
  } else if (mood === 'deep-focus') {
    // Ultra-minimal warm fifth/ninth drone — zero rhythmic distractions
    padFilter.frequency.setValueAtTime(260, ctx.currentTime);
    padGain.gain.setValueAtTime(0.18, ctx.currentTime);
    const freqs = [110.0, 164.81, 220.0, 246.94];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 2.5, ctx.currentTime);
      osc.connect(padFilter);
      osc.start();
      oscNodes.push(osc);
    });
  } else {
    // twilight-rest: deep sub-pad + soft rain/breeze + sparse singing bowl chime
    padFilter.frequency.setValueAtTime(230, ctx.currentTime);
    padGain.gain.setValueAtTime(0.2, ctx.currentTime);
    const freqs = [98.0, 146.83, 196.0, 246.94];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 2, ctx.currentTime);
      osc.connect(padFilter);
      osc.start();
      oscNodes.push(osc);
    });

    const noise = ctx.createBufferSource();
    noise.buffer = createPinkNoiseBuffer(ctx, 4);
    noise.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.setValueAtTime(620, ctx.currentTime);
    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.22, ctx.currentTime);
    noise.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(layerBus);
    noise.start();
    oscNodes.push(noise);

    const bowlNotes = [392.0, 493.88, 587.33];
    let bIdx = 0;
    intervals.push(
      setInterval(() => {
        schedulePluck(ctx, layerBus, bowlNotes[bIdx % bowlNotes.length], 0.045, 3.6, 'sine');
        bIdx += 1;
      }, 9000)
    );
  }

  return {
    cleanup: () => {
      intervals.forEach((id) => clearInterval(id));
      oscNodes.forEach((node) => {
        try {
          node.stop();
          node.disconnect();
        } catch {
          // Ignore already stopped nodes
        }
      });
      try {
        padFilter.disconnect();
        padGain.disconnect();
        layerBus.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    },
  };
}

export function setMusicVolume(volume: number): void {
  targetVolume = Math.min(0.8, Math.max(0.05, volume));
  if (!audioCtx || !masterGain || !currentMood) return;
  try {
    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(targetVolume, now + 0.15);
  } catch {
    // Ignore audio ramp errors
  }
}

export function setMusicDucking(ducking: boolean): void {
  isDucking = ducking;
  if (!audioCtx || !duckGain) return;
  try {
    const now = audioCtx.currentTime;
    const goal = ducking ? 0.25 : 1.0;
    const rampSec = ducking ? 0.2 : 0.7;
    duckGain.gain.cancelScheduledValues(now);
    duckGain.gain.setValueAtTime(Math.max(0.0001, duckGain.gain.value), now);
    duckGain.gain.linearRampToValueAtTime(goal, now + rampSec);
  } catch {
    // Ignore audio ramp errors
  }
}

export function startMusic(mood: MusicMood, volume = 0.25): void {
  targetVolume = Math.min(0.8, Math.max(0.05, volume));
  if (stopFadeTimer) {
    clearTimeout(stopFadeTimer);
    stopFadeTimer = null;
  }

  const ctx = ensureContext();
  if (!ctx || !masterGain || !duckGain) return;

  if (currentMood === mood && currentLayer) {
    setMusicVolume(targetVolume);
    return;
  }

  const token = ++sessionToken;
  currentMood = mood;
  teardownCurrentLayer();

  // Apply current duck state immediately
  duckGain.gain.setValueAtTime(isDucking ? 0.25 : 1.0, ctx.currentTime);

  // Fade master gain smoothly from silent -> targetVolume over 1.4s
  const now = ctx.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.exponentialRampToValueAtTime(targetVolume, now + 1.4);

  void checkMp3Override(mood).then((hasMp3) => {
    if (token !== sessionToken || !audioCtx || !masterGain) return;
    if (hasMp3) {
      const mp3Layer = startMp3Layer(audioCtx, masterGain, mood);
      if (mp3Layer) {
        currentLayer = mp3Layer;
        return;
      }
    }
    currentLayer = startProceduralLayer(audioCtx, masterGain, mood);
  });
}

export function stopMusic(fadeSec = 0.9): void {
  sessionToken += 1;
  currentMood = null;
  if (stopFadeTimer) {
    clearTimeout(stopFadeTimer);
    stopFadeTimer = null;
  }

  if (!audioCtx || !masterGain) {
    teardownCurrentLayer();
    return;
  }

  try {
    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.08, fadeSec));
  } catch {
    // Ignore audio ramp errors
  }

  stopFadeTimer = setTimeout(() => {
    stopFadeTimer = null;
    if (!currentMood) {
      teardownCurrentLayer();
    }
  }, Math.round(fadeSec * 1000) + 60);
}
