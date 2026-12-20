'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Focus, Play, RotateCcw, Volume2 } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { playGentleChime, playSoftTick } from '@/lib/audio';
import { clamp, degToPx } from '@/lib/calibration';

type Phase = 'setup' | 'running' | 'summary';

// Deterministic 11×8 Hart-style chart matrix (inspired by VisionGym Far Chart)
const HART_LETTERS = [
  'J', 'P', 'H', 'K', 'M', 'G', 'N', 'F', 'R', 'O', 'D',
  'T', 'Y', 'V', 'W', 'L', 'S', 'X', 'Y', 'S', 'B', 'P',
  'R', 'S', 'V', 'J', 'L', 'U', 'X', 'B', 'Q', 'G', 'N',
  'O', 'I', 'M', 'N', 'I', 'Y', 'D', 'G', 'F', 'H', 'L',
  'D', 'R', 'V', 'N', 'H', 'Y', 'W', 'X', 'N', 'N', 'U',
  'S', 'Q', 'X', 'I', 'G', 'D', 'M', 'P', 'K', 'F', 'K',
  'B', 'F', 'C', 'J', 'L', 'K', 'I', 'T', 'E', 'P', 'B',
  'L', 'Y', 'R', 'F', 'K', 'P', 'O', 'I', 'Q', 'E', 'S',
];

export interface AccommodateWorkoutProps {
  circuitBanner?: React.ReactNode;
  onCircuitNext?: () => void;
}

export function AccommodateWorkout({
  circuitBanner,
  onCircuitNext,
}: AccommodateWorkoutProps = {}) {
  const { t, ppd, ambientHex, logSession, setWorkoutActive, speak, stopSpeech } = useVisionGym();

  const [letterSizeDeg, setLetterSizeDeg] = useState<number>(0.6);
  const [cadenceSec, setCadenceSec] = useState<number>(3);
  const [targetCycles, setTargetCycles] = useState<number>(12);
  const [audioTick, setAudioTick] = useState<boolean>(true);
  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [step, setStep] = useState<number>(0); // even = NEAR, odd = FAR
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const startedAtRef = useRef<string>('');

  const totalSteps = targetCycles * 2;
  const isNearBeat = step % 2 === 0;
  const farGroupIndex = Math.floor(step / 2);
  const activeStart = (farGroupIndex * 3) % HART_LETTERS.length;
  const activeIndices = useMemo(
    () =>
      new Set([
        activeStart,
        (activeStart + 1) % HART_LETTERS.length,
        (activeStart + 2) % HART_LETTERS.length,
      ]),
    [activeStart]
  );

  // Convert visual degrees to CSS px using DPR approximation (clamped readable)
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const letterFontPx = Math.round(clamp(degToPx(letterSizeDeg, ppd) / dpr, 16, 62));

  useEffect(() => {
    setWorkoutActive(phase === 'running');
    return () => setWorkoutActive(false);
  }, [phase, setWorkoutActive]);

  useEffect(() => {
    if (phase === 'summary') {
      speak('complete');
    }
  }, [phase, speak]);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const persistSession = useCallback(
    async (id: string, startedIso: string, postScore?: number) => {
      await logSession({
        id,
        module: 'accommodate',
        startedAt: startedIso,
        durationSec: totalSteps * cadenceSec,
        reps: targetCycles,
        sets: 1,
        summary: {
          hartCycles: targetCycles,
          cadenceSec,
          preComfort,
          postComfort: postScore,
        },
      });
      setSavedFlag(true);
    },
    [cadenceSec, logSession, preComfort, targetCycles, totalSteps]
  );

  const startSet = useCallback(() => {
    setStep(0);
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    startedAtRef.current = new Date().toISOString();
    if (audioTick) playSoftTick(330);
    speak('near_beat');
    setPhase('running');
  }, [audioTick, speak]);

  // Metronome alternating Near <-> Far every cadenceSec
  useEffect(() => {
    if (phase !== 'running') return;
    if (!startedAtRef.current) {
      startedAtRef.current = new Date().toISOString();
    }

    const interval = setInterval(() => {
      setStep((prev) => {
        const next = prev + 1;
        if (next >= totalSteps) {
          clearInterval(interval);
          playGentleChime(528, 0.85);
          const id = `accommodate-${Date.now()}`;
          setSessionId(id);
          setPhase('summary');
          void persistSession(id, startedAtRef.current, postComfort);
          return prev;
        }
        if (audioTick) {
          playSoftTick(next % 2 === 0 ? 330 : 480);
        }
        speak(next % 2 === 0 ? 'near_beat' : 'far_beat');
        return next;
      });
    }, cadenceSec * 1000);

    return () => clearInterval(interval);
  }, [audioTick, cadenceSec, persistSession, phase, postComfort, speak, totalSteps]);

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId) {
        void persistSession(sessionId, startedAtRef.current || new Date().toISOString(), rating);
      }
    },
    [persistSession, sessionId]
  );

  return (
    <WorkoutShell
      title={t.accommodate.shellTitle}
      phaseLabel={t.accommodate.phaseLabel}
      accentColor="#fb923c"
      isRunning={phase === 'running'}
      musicMood="morning-breath"
      circuitBanner={circuitBanner}
      hudStats={
        <>
          <span>
            {t.accommodate.hudCycle}{' '}
            <strong className="text-orange-300">
              {Math.min(targetCycles, Math.floor(step / 2) + 1)}
            </strong>
            /{targetCycles}
          </span>
          <span>
            {t.accommodate.hudFocus}{' '}
            <strong className="text-white">
              {isNearBeat ? t.accommodate.nearLabel : t.accommodate.farLabel}
            </strong>
          </span>
          <span>
            {t.accommodate.hudSize} <strong className="text-white">{letterSizeDeg.toFixed(1)}°</strong>
          </span>
        </>
      }
    >
      <div
        className="flex h-full w-full flex-col items-center justify-center px-6 pt-16 pb-14"
        style={{ backgroundColor: ambientHex }}
      >
        <div
          className={`grid grid-cols-11 gap-x-6 gap-y-4 transition-opacity duration-300 ${
            phase === 'running' && isNearBeat ? 'opacity-20' : 'opacity-100'
          }`}
        >
          {HART_LETTERS.map((ch, idx) => {
            const isHighlighted = phase === 'running' && !isNearBeat && activeIndices.has(idx);
            return (
              <span
                key={idx}
                className={`text-center font-mono font-bold transition ${
                  isHighlighted
                    ? 'scale-125 text-orange-300 drop-shadow-[0_0_12px_rgba(251,146,60,0.6)]'
                    : 'text-zinc-300/75'
                }`}
                style={{ fontSize: `${letterFontPx}px`, lineHeight: 1.15 }}
              >
                {ch}
              </span>
            );
          })}
        </div>

        {phase === 'running' && (
          <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center">
            <div
              className={`rounded-full border px-5 py-2 text-sm font-semibold backdrop-blur-md transition ${
                isNearBeat
                  ? 'border-sky-400/50 bg-sky-950/80 text-sky-200'
                  : 'border-orange-400/50 bg-orange-950/80 text-orange-200'
              }`}
            >
              {isNearBeat ? t.accommodate.nearCue : t.accommodate.farCue}
            </div>
          </div>
        )}
      </div>

      {phase === 'setup' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c]/95 p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/15 text-orange-300">
                  <Focus className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.accommodate.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">{t.accommodate.setupDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => speak('accommodate_intro')}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-orange-400/30 bg-orange-500/10 px-2.5 py-1.5 text-[11px] font-medium text-orange-200 transition hover:bg-orange-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="space-y-4">
              <StationGuideCard
                title={t.stationGuides.whyTitle}
                benefit={t.stationGuides.accommodate.benefit}
                contextNote={t.stationGuides.accommodate.cadenceNote(cadenceSec)}
                expectation={t.stationGuides.accommodate.expectation}
              />

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium text-zinc-300">{t.accommodate.letterHeight}</span>
                  <span className="font-mono text-orange-300">
                    {letterSizeDeg.toFixed(1)}° (~{letterFontPx} px)
                  </span>
                </div>
                <input
                  type="range"
                  min="0.4"
                  max="1.2"
                  step="0.1"
                  value={letterSizeDeg}
                  onChange={(e) => setLetterSizeDeg(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.accommodate.beatCadence}
                  </span>
                  <div className="flex gap-1.5">
                    {[2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setCadenceSec(s)}
                        className={`flex-1 rounded-lg border py-1.5 font-mono text-xs ${
                          cadenceSec === s
                            ? 'border-orange-400/60 bg-orange-500/15 text-orange-200'
                            : 'border-white/10 bg-black/30 text-zinc-400'
                        }`}
                      >
                        {s}s
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                    {t.accommodate.cycles}
                  </span>
                  <div className="flex gap-1.5">
                    {[10, 12, 16].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setTargetCycles(n)}
                        className={`flex-1 rounded-lg border py-1.5 font-mono text-xs ${
                          targetCycles === n
                            ? 'border-orange-400/60 bg-orange-500/15 text-orange-200'
                            : 'border-white/10 bg-black/30 text-zinc-400'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs">
                <span className="font-medium text-zinc-200">{t.accommodate.audioTick}</span>
                <input
                  type="checkbox"
                  checked={audioTick}
                  onChange={(e) => setAudioTick(e.target.checked)}
                  className="h-4 w-4 accent-orange-400"
                />
              </label>

              <ComfortRating
                label={t.common.preComfortLabel}
                value={preComfort}
                onChange={setPreComfort}
              />
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={startSet}
                className="flex items-center gap-2 rounded-xl bg-orange-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-orange-300"
              >
                <Play className="h-4 w-4 fill-current" />
                {t.accommodate.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-orange-300">
              {t.accommodate.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {t.accommodate.summaryTitle(targetCycles)}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">{t.accommodate.summaryDesc(cadenceSec)}</p>
            <div className="mt-4">
              <StationInsightCard
                heading={t.stationGuides.insightHeading}
                badgeTone="amber"
                takeaway={t.stationGuides.accommodate.takeaway(targetCycles, cadenceSec)}
                nextStepLabel={t.stationGuides.nextStepLabel}
                nextStep={t.stationGuides.accommodate.nextStep}
                footnote={t.stationGuides.conditioningNote}
              />
            </div>
            <div className="mt-4">
              <ComfortRating
                label={t.common.postComfortLabel}
                value={postComfort}
                onChange={handlePostComfort}
              />
            </div>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={startSet}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/12 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                <RotateCcw className="h-4 w-4" />
                {t.common.again}
              </button>
              {onCircuitNext && (
                <button
                  type="button"
                  onClick={onCircuitNext}
                  className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-sky-400"
                >
                  {t.common.nextStation}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
