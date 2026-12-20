'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_CALIBRATION,
  ambientLuminanceToHex,
  clamp,
  computeHorizontalFOVDeg,
  computeMaxSafeEccentricityDeg,
  computeNyquistLimitCpd,
  computePPD,
  detectBrowserDisplay,
} from '@/lib/calibration';
import {
  DEFAULT_COOLDOWN,
  addContrastThreshold,
  addWorkoutSession,
  clearAllData,
  getAgeGroup,
  getCalibrationSettings,
  getContrastThresholds,
  getCooldownSettings,
  getLocale,
  getMusicEnabled,
  getMusicVolume,
  getVoiceEnabled,
  getWorkoutSessions,
  saveAgeGroup,
  saveCalibrationSettings,
  saveCooldownSettings,
  saveLocale,
  saveMusicEnabled,
  saveMusicVolume,
  saveVoiceEnabled,
} from '@/lib/db';
import { getTranslations, type Translations } from '@/lib/i18n';
import { setMusicDucking, setMusicVolume, stopMusic } from '@/lib/music';
import { onVoiceStateChange, preloadCues, speakCue, stopVoice, type VoiceCueId } from '@/lib/voice';
import type {
  AgeGroup,
  CalibrationSettings,
  ContrastThresholdRecord,
  CooldownSettings,
  Locale,
  WorkoutSession,
} from '@/lib/types';

interface VisionGymContextValue {
  hydrated: boolean;
  locale: Locale;
  t: Translations;
  setLocale: (next: Locale) => Promise<void>;
  toggleLocale: () => void;
  voiceEnabled: boolean;
  toggleVoice: () => void;
  musicEnabled: boolean;
  toggleMusic: () => void;
  musicVolume: number;
  updateMusicVolume: (vol: number) => void;
  speak: (cueId: VoiceCueId, opts?: { interrupt?: boolean }) => void;
  stopSpeech: () => void;
  ageGroup: AgeGroup;
  updateAgeGroup: (next: AgeGroup) => Promise<void>;
  calibration: CalibrationSettings;
  ppd: number;
  horizontalFovDeg: number;
  nyquistLimitCpd: number;
  maxSafeEccentricityDeg: number;
  ambientHex: string;
  cooldown: CooldownSettings;
  sessions: WorkoutSession[];
  contrastThresholds: ContrastThresholdRecord[];
  isCalibrationOpen: boolean;
  setCalibrationOpen: (open: boolean) => void;
  updateCalibration: (next: CalibrationSettings) => Promise<void>;
  updateAmbientLuminance: (luminance: number) => void;
  updateCooldown: (next: CooldownSettings) => Promise<void>;
  logSession: (session: WorkoutSession) => Promise<void>;
  logContrastThreshold: (record: ContrastThresholdRecord) => Promise<void>;
  resetAllData: () => Promise<void>;
  // 20-20-20 timer & blink reminder state
  secondsUntilBreak: number;
  isBreakActive: boolean;
  breakSecondsLeft: number;
  isWorkoutActive: boolean;
  setWorkoutActive: (active: boolean) => void;
  triggerBreakNow: () => void;
  snoozeBreak: (minutes?: number) => void;
  dismissBreak: () => void;
  blinkPulseId: number;
}

const VisionGymContext = createContext<VisionGymContextValue | null>(null);

export function VisionGymProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [locale, setLocaleState] = useState<Locale>('en');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [musicVolume, setMusicVolumeState] = useState<number>(0.25);
  const [ageGroup, setAgeGroupState] = useState<AgeGroup>('none');
  const [calibration, setCalibration] = useState<CalibrationSettings>(DEFAULT_CALIBRATION);
  const [cooldown, setCooldown] = useState<CooldownSettings>(DEFAULT_COOLDOWN);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [contrastThresholds, setContrastThresholds] = useState<ContrastThresholdRecord[]>([]);
  const [isCalibrationOpen, setCalibrationOpen] = useState(false);

  const [secondsUntilBreak, setSecondsUntilBreak] = useState(DEFAULT_COOLDOWN.intervalMinutes * 60);
  const [isBreakActive, setIsBreakActive] = useState(false);
  const [breakSecondsLeft, setBreakSecondsLeft] = useState(DEFAULT_COOLDOWN.breakDurationSec);
  const [isWorkoutActive, setWorkoutActive] = useState(false);
  const [blinkPulseId, setBlinkPulseId] = useState(0);

  const saveLumTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestCalibrationRef = useRef<CalibrationSettings>(calibration);

  useEffect(() => {
    latestCalibrationRef.current = calibration;
  }, [calibration]);

  // Initial IndexedDB hydration
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const [
        savedCal,
        savedCooldown,
        savedSessions,
        savedThresholds,
        savedLocale,
        savedVoice,
        savedMusicEnabled,
        savedMusicVolume,
        savedAge,
      ] = await Promise.all([
        getCalibrationSettings(),
        getCooldownSettings(),
        getWorkoutSessions(),
        getContrastThresholds(),
        getLocale(),
        getVoiceEnabled(),
        getMusicEnabled(),
        getMusicVolume(),
        getAgeGroup(),
      ]);

      if (cancelled) return;

      setLocaleState(savedLocale);
      setVoiceEnabled(savedVoice);
      setMusicEnabled(savedMusicEnabled);
      setMusicVolumeState(savedMusicVolume);
      setAgeGroupState(savedAge);

      if (savedCal) {
        setCalibration({ ...DEFAULT_CALIBRATION, ...savedCal });
      } else {
        const detected = detectBrowserDisplay();
        if (detected) {
          setCalibration({
            ...DEFAULT_CALIBRATION,
            resolutionWidth: detected.resolutionWidth,
            resolutionHeight: detected.resolutionHeight,
            screenWidthCm: detected.screenWidthCm,
            curvatureRadiusMm: detected.curvatureRadiusMm,
          });
        }
      }

      setCooldown(savedCooldown);
      setSecondsUntilBreak(savedCooldown.intervalMinutes * 60);
      setBreakSecondsLeft(savedCooldown.breakDurationSec);
      setSessions(savedSessions);
      setContrastThresholds(savedThresholds);
      setHydrated(true);
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep global CSS custom property synced with ambient luminance
  const ambientHex = useMemo(
    () => ambientLuminanceToHex(calibration.ambientLuminance),
    [calibration.ambientLuminance]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--ambient-bg', ambientHex);
    }
  }, [ambientHex]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
    }
  }, [locale]);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    await saveLocale(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'en' ? 'zh' : 'en';
      void saveLocale(next);
      return next;
    });
  }, []);

  const t = useMemo(() => getTranslations(locale), [locale]);

  const toggleVoice = useCallback(() => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) stopVoice();
      void saveVoiceEnabled(next);
      return next;
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setMusicEnabled((prev) => {
      const next = !prev;
      if (!next) stopMusic(0.5);
      void saveMusicEnabled(next);
      return next;
    });
  }, []);

  const updateMusicVolume = useCallback((vol: number) => {
    const clamped = clamp(vol, 0.05, 0.8);
    setMusicVolumeState(clamped);
    setMusicVolume(clamped);
    void saveMusicVolume(clamped);
  }, []);

  // Automatically duck background music whenever the voice coach speaks
  useEffect(() => {
    return onVoiceStateChange((playing) => {
      setMusicDucking(playing);
    });
  }, []);

  useEffect(() => {
    setMusicVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    if (hydrated) {
      preloadCues(['complete', 'blink_exhale'], locale);
    }
  }, [hydrated, locale]);

  const speak = useCallback(
    (cueId: VoiceCueId, opts?: { interrupt?: boolean }) => {
      speakCue(cueId, locale, { enabled: voiceEnabled, interrupt: opts?.interrupt });
    },
    [locale, voiceEnabled]
  );

  const stopSpeech = useCallback(() => {
    stopVoice();
  }, []);

  const updateAgeGroup = useCallback(async (next: AgeGroup) => {
    setAgeGroupState(next);
    await saveAgeGroup(next);
  }, []);

  const updateCalibration = useCallback(async (next: CalibrationSettings) => {
    const normalized: CalibrationSettings = {
      ...next,
      screenWidthCm: Math.max(10, next.screenWidthCm),
      resolutionWidth: Math.max(320, Math.round(next.resolutionWidth)),
      resolutionHeight: Math.max(240, Math.round(next.resolutionHeight)),
      viewingDistanceCm: Math.max(15, next.viewingDistanceCm),
      ambientLuminance: clamp(next.ambientLuminance, 0.05, 0.5),
    };
    setCalibration(normalized);
    await saveCalibrationSettings(normalized);
  }, []);

  const updateAmbientLuminance = useCallback((luminance: number) => {
    const clamped = clamp(luminance, 0.05, 0.5);
    setCalibration((prev) => ({ ...prev, ambientLuminance: clamped }));
    if (saveLumTimerRef.current) clearTimeout(saveLumTimerRef.current);
    saveLumTimerRef.current = setTimeout(() => {
      void saveCalibrationSettings({
        ...latestCalibrationRef.current,
        ambientLuminance: clamped,
      });
    }, 250);
  }, []);

  const updateCooldown = useCallback(async (next: CooldownSettings) => {
    const normalized: CooldownSettings = {
      enabled: next.enabled,
      intervalMinutes: clamp(Math.round(next.intervalMinutes), 1, 90),
      breakDurationSec: clamp(Math.round(next.breakDurationSec), 5, 120),
      blinkRemindersEnabled: next.blinkRemindersEnabled,
      blinkIntervalSec: clamp(Math.round(next.blinkIntervalSec), 5, 60),
    };
    setCooldown(normalized);
    setSecondsUntilBreak(normalized.intervalMinutes * 60);
    setBreakSecondsLeft(normalized.breakDurationSec);
    await saveCooldownSettings(normalized);
  }, []);

  const logSession = useCallback(async (session: WorkoutSession) => {
    await addWorkoutSession(session);
    setSessions((prev) => [session, ...prev.filter((s) => s.id !== session.id)]);
  }, []);

  const logContrastThreshold = useCallback(async (record: ContrastThresholdRecord) => {
    await addContrastThreshold(record);
    setContrastThresholds((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
  }, []);

  const resetAllData = useCallback(async () => {
    await clearAllData();
    stopMusic(0.3);
    setMusicEnabled(true);
    setMusicVolumeState(0.25);
    setAgeGroupState('none');
    setCalibration(DEFAULT_CALIBRATION);
    setCooldown(DEFAULT_COOLDOWN);
    setSessions([]);
    setContrastThresholds([]);
    setSecondsUntilBreak(DEFAULT_COOLDOWN.intervalMinutes * 60);
    setBreakSecondsLeft(DEFAULT_COOLDOWN.breakDurationSec);
    setIsBreakActive(false);
  }, []);

  const triggerBreakNow = useCallback(() => {
    setBreakSecondsLeft(cooldown.breakDurationSec);
    setIsBreakActive(true);
  }, [cooldown.breakDurationSec]);

  const snoozeBreak = useCallback((minutes = 5) => {
    setIsBreakActive(false);
    setSecondsUntilBreak(minutes * 60);
    setBreakSecondsLeft(cooldown.breakDurationSec);
  }, [cooldown.breakDurationSec]);

  const dismissBreak = useCallback(() => {
    setIsBreakActive(false);
    setSecondsUntilBreak(cooldown.intervalMinutes * 60);
    setBreakSecondsLeft(cooldown.breakDurationSec);
  }, [cooldown.breakDurationSec, cooldown.intervalMinutes]);

  // 20-20-20 background countdown timer
  useEffect(() => {
    if (!hydrated) return;

    const timer = setInterval(() => {
      if (isBreakActive) {
        setBreakSecondsLeft((prev) => {
          if (prev <= 1) {
            return 0;
          }
          return prev - 1;
        });
        return;
      }

      if (!cooldown.enabled) return;

      setSecondsUntilBreak((prev) => {
        if (prev <= 1) {
          setBreakSecondsLeft(cooldown.breakDurationSec);
          setIsBreakActive(true);
          return cooldown.intervalMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [
    hydrated,
    cooldown.enabled,
    cooldown.intervalMinutes,
    cooldown.breakDurationSec,
    isBreakActive,
  ]);

  // Subtle blink reminder pulse during active workout sets
  useEffect(() => {
    if (!hydrated || !isWorkoutActive || !cooldown.blinkRemindersEnabled || isBreakActive) {
      return;
    }

    const interval = setInterval(() => {
      setBlinkPulseId((id) => id + 1);
    }, cooldown.blinkIntervalSec * 1000);

    return () => clearInterval(interval);
  }, [
    hydrated,
    isWorkoutActive,
    isBreakActive,
    cooldown.blinkRemindersEnabled,
    cooldown.blinkIntervalSec,
  ]);

  const ppd = useMemo(() => computePPD(calibration), [calibration]);
  const horizontalFovDeg = useMemo(() => computeHorizontalFOVDeg(calibration), [calibration]);
  const nyquistLimitCpd = useMemo(() => computeNyquistLimitCpd(ppd), [ppd]);
  const maxSafeEccentricityDeg = useMemo(
    () => computeMaxSafeEccentricityDeg(calibration),
    [calibration]
  );

  const value = useMemo<VisionGymContextValue>(
    () => ({
      hydrated,
      locale,
      t,
      setLocale,
      toggleLocale,
      voiceEnabled,
      toggleVoice,
      musicEnabled,
      toggleMusic,
      musicVolume,
      updateMusicVolume,
      speak,
      stopSpeech,
      ageGroup,
      updateAgeGroup,
      calibration,
      ppd,
      horizontalFovDeg,
      nyquistLimitCpd,
      maxSafeEccentricityDeg,
      ambientHex,
      cooldown,
      sessions,
      contrastThresholds,
      isCalibrationOpen,
      setCalibrationOpen,
      updateCalibration,
      updateAmbientLuminance,
      updateCooldown,
      logSession,
      logContrastThreshold,
      resetAllData,
      secondsUntilBreak,
      isBreakActive,
      breakSecondsLeft,
      isWorkoutActive,
      setWorkoutActive,
      triggerBreakNow,
      snoozeBreak,
      dismissBreak,
      blinkPulseId,
    }),
    [
      hydrated,
      locale,
      t,
      setLocale,
      toggleLocale,
      voiceEnabled,
      toggleVoice,
      musicEnabled,
      toggleMusic,
      musicVolume,
      updateMusicVolume,
      speak,
      stopSpeech,
      ageGroup,
      updateAgeGroup,
      calibration,
      ppd,
      horizontalFovDeg,
      nyquistLimitCpd,
      maxSafeEccentricityDeg,
      ambientHex,
      cooldown,
      sessions,
      contrastThresholds,
      isCalibrationOpen,
      updateCalibration,
      updateAmbientLuminance,
      updateCooldown,
      logSession,
      logContrastThreshold,
      resetAllData,
      secondsUntilBreak,
      isBreakActive,
      breakSecondsLeft,
      isWorkoutActive,
      triggerBreakNow,
      snoozeBreak,
      dismissBreak,
      blinkPulseId,
    ]
  );

  return <VisionGymContext.Provider value={value}>{children}</VisionGymContext.Provider>;
}

export function useVisionGym(): VisionGymContextValue {
  const ctx = useContext(VisionGymContext);
  if (!ctx) {
    throw new Error('useVisionGym must be used inside VisionGymProvider');
  }
  return ctx;
}
