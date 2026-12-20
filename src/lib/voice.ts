import voiceCues from './voice-cues.json';
import type { Locale } from './types';

export type VoiceCueId = keyof typeof voiceCues;
export const VOICE_CUES = voiceCues as Record<VoiceCueId, Record<Locale, string>>;

let activeAudio: HTMLAudioElement | null = null;
const audioCache = new Map<string, HTMLAudioElement>();
const voiceListeners = new Set<(playing: boolean) => void>();

function notifyVoiceState(playing: boolean): void {
  for (const listener of voiceListeners) {
    try {
      listener(playing);
    } catch {
      // Ignore listener errors
    }
  }
}

export function onVoiceStateChange(listener: (playing: boolean) => void): () => void {
  voiceListeners.add(listener);
  return () => {
    voiceListeners.delete(listener);
  };
}

export function isVoicePlaying(): boolean {
  if (activeAudio && !activeAudio.paused && !activeAudio.ended) {
    return true;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      return window.speechSynthesis.speaking;
    } catch {
      return false;
    }
  }
  return false;
}

export function stopVoice(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore audio reset errors
    }
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
  }
  notifyVoiceState(false);
}

function pickPreferredVoice(locale: Locale): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const prefix = locale === 'zh' ? 'zh' : 'en';
  const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
  if (candidates.length === 0) return null;

  const preferred = candidates.find((v) =>
    /natural|neural|ava|aria|xiaoxiao|yunxi|samantha|google/i.test(v.name)
  );
  return preferred ?? candidates[0];
}

function speakWithWebSpeech(text: string, locale: Locale, volume = 0.85): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale === 'zh' ? 'zh-CN' : 'en-US';
    utter.rate = 0.94;
    utter.volume = Math.min(1, Math.max(0.05, volume));
    const voice = pickPreferredVoice(locale);
    if (voice) utter.voice = voice;
    utter.onstart = () => notifyVoiceState(true);
    utter.onend = () => notifyVoiceState(false);
    utter.onerror = () => notifyVoiceState(false);
    notifyVoiceState(true);
    window.speechSynthesis.speak(utter);
  } catch {
    notifyVoiceState(false);
    // Silently ignore if speech synthesis is unavailable
  }
}

export interface SpeakOptions {
  enabled?: boolean;
  volume?: number;
  /** If false, skip playback when another voice cue is already playing. Defaults to true. */
  interrupt?: boolean;
}

/**
 * Plays a pre-generated neural voice clip from /audio/{locale}/{cueId}.mp3,
 * falling back cleanly to the browser Web Speech API if the clip cannot play.
 */
export function speakCue(
  cueId: VoiceCueId,
  locale: Locale,
  options: SpeakOptions = {}
): void {
  const { enabled = true, volume = 0.85, interrupt = true } = options;
  if (!enabled || typeof window === 'undefined') return;

  const entry = VOICE_CUES[cueId];
  if (!entry) return;

  if (!interrupt && isVoicePlaying()) {
    return;
  }

  stopVoice();

  const src = `/audio/${locale}/${cueId}.mp3`;
  try {
    let audio = audioCache.get(src);
    if (!audio) {
      audio = new Audio(src);
      audio.preload = 'auto';
      audioCache.set(src, audio);
    }
    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      notifyVoiceState(false);
    };
    audio.volume = Math.min(1, Math.max(0.05, volume));
    audio.currentTime = 0;
    activeAudio = audio;
    notifyVoiceState(true);

    const fallback = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      speakWithWebSpeech(entry[locale], locale, volume);
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        fallback();
      });
    }
  } catch {
    speakWithWebSpeech(entry[locale], locale, volume);
  }
}

/**
 * Lightweight preloader for station cue packs so transitions feel instant.
 */
export function preloadCues(cueIds: VoiceCueId[], locale: Locale): void {
  if (typeof window === 'undefined') return;
  for (const cueId of cueIds) {
    const src = `/audio/${locale}/${cueId}.mp3`;
    if (!audioCache.has(src)) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = src;
      audioCache.set(src, audio);
    }
  }
}
