'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Move3d, Play, RotateCcw, Volume2 } from 'lucide-react';
import { WorkoutShell } from '@/components/WorkoutShell';
import { ComfortRating } from '@/components/ComfortRating';
import { StationGuideCard } from '@/components/StationGuideCard';
import { StationInsightCard } from '@/components/StationInsightCard';
import { useVisionGym } from '@/context/VisionGymContext';
import { playGentleChime, playSoftTick } from '@/lib/audio';
import { clamp, degToPx, eccentricityDegToPx } from '@/lib/calibration';
import { formatDuration } from '@/lib/routine';
import type { PointerDrillMode } from '@/lib/types';

type Phase = 'setup' | 'running' | 'summary';

const SCREEN_CLUSTERS = [
  'E H A',
  'K R M',
  'T N C',
  'F L P',
  'B V R',
  'D S G',
  'W Y Z',
  'J Q X',
];
const MODES: PointerDrillMode[] = ['pushups', 'spirals', 'vor', 'split-depth'];

const MODE_SCENERY: Record<PointerDrillMode, string> = {
  pushups: '/images/far-scenery.jpg',
  spirals: '/images/scenery-spirals.jpg',
  vor: '/images/scenery-vor.jpg',
  'split-depth': '/images/scenery-split.jpg',
};

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/**
 * Draws a lush green-blue twilight mountain/lake/lighthouse panorama fallback
 * whenever the active mode's photorealistic scenery asset is still loading.
 */
function drawProceduralScenery(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0a1f2c');
  sky.addColorStop(0.42, '#123e4d');
  sky.addColorStop(0.62, '#1f6466');
  sky.addColorStop(0.64, '#0f3f4a');
  sky.addColorStop(1, '#071c26');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Distant misty blue peaks
  ctx.fillStyle = 'rgba(22, 78, 99, 0.58)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.64);
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12) * w;
    const peak = h * (0.43 + Math.sin(i * 1.15) * 0.08 + Math.cos(i * 2.1) * 0.03);
    ctx.lineTo(x, peak);
  }
  ctx.lineTo(w, h * 0.64);
  ctx.closePath();
  ctx.fill();

  // Midground emerald ridge
  ctx.fillStyle = 'rgba(17, 94, 89, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.66);
  for (let i = 0; i <= 16; i++) {
    const x = (i / 16) * w;
    const peak = h * (0.52 + Math.sin(i * 0.85 + 1.1) * 0.06);
    ctx.lineTo(x, peak);
  }
  ctx.lineTo(w, h * 0.66);
  ctx.closePath();
  ctx.fill();

  // Distant lakeside lighthouse landmark
  const lx = w * 0.62;
  const ly = h * 0.62;
  ctx.fillStyle = 'rgba(204, 251, 241, 0.72)';
  ctx.fillRect(lx - w * 0.004, ly - h * 0.075, w * 0.008, h * 0.075);
  ctx.fillStyle = 'rgba(94, 234, 212, 0.45)';
  ctx.beginPath();
  ctx.arc(lx, ly - h * 0.078, h * 0.015, 0, Math.PI * 2);
  ctx.fill();

  // Soft water shimmer
  ctx.strokeStyle = 'rgba(153, 246, 228, 0.14)';
  ctx.lineWidth = Math.max(1, h * 0.002);
  for (let i = 0; i < 6; i++) {
    const wy = h * (0.68 + i * 0.042);
    const rw = w * (0.08 + i * 0.02);
    ctx.beginPath();
    ctx.moveTo(lx - rw, wy);
    ctx.lineTo(lx + rw, wy);
    ctx.stroke();
  }
}

export function PointerWorkout() {
  const {
    t,
    calibration,
    ppd,
    maxSafeEccentricityDeg,
    ambientHex,
    logSession,
    setWorkoutActive,
    speak,
    stopSpeech,
  } = useVisionGym();

  const [drillMode, setDrillMode] = useState<PointerDrillMode>('pushups');
  const [pushupCycles, setPushupCycles] = useState<number>(6);
  const [beatSec, setBeatSec] = useState<number>(5);
  const [vorBpm, setVorBpm] = useState<number>(75);
  const [audioTick, setAudioTick] = useState<boolean>(true);
  const [preComfort, setPreComfort] = useState<number | undefined>(undefined);
  const [postComfort, setPostComfort] = useState<number | undefined>(undefined);

  const [phase, setPhase] = useState<Phase>('setup');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [subPhase, setSubPhase] = useState<number>(0);
  const [currentCluster, setCurrentCluster] = useState<string>(SCREEN_CLUSTERS[0]);
  const [flashesShown, setFlashesShown] = useState<number>(0);
  const [savedFlag, setSavedFlag] = useState(false);
  const [sessionId, setSessionId] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneryImgsRef = useRef<Partial<Record<PointerDrillMode, HTMLImageElement>>>({});
  const sceneryAlphaRef = useRef<number>(0.22);
  const startedAtRef = useRef<number>(0);
  const lastSubPhaseRef = useRef<number>(-1);
  const activeFlashRef = useRef<{ side: 'left' | 'right'; until: number; shape: 'ring' | 'diamond' } | null>(null);
  const flashesCountRef = useRef<number>(0);
  const finishedRef = useRef<boolean>(false);

  const totalDurationSec = drillMode === 'pushups' ? pushupCycles * 3 * beatSec : 60;

  // Preload green-blue scenic landmark panoramas for all 4 pointer modes
  useEffect(() => {
    MODES.forEach((mode) => {
      const img = new Image();
      img.onload = () => {
        sceneryImgsRef.current[mode] = img;
      };
      img.src = MODE_SCENERY[mode];
    });
  }, []);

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
    async (id: string, postScore?: number) => {
      await logSession({
        id,
        module: 'pointer',
        startedAt: new Date(startedAtRef.current).toISOString(),
        durationSec: totalDurationSec,
        reps:
          drillMode === 'pushups'
            ? pushupCycles
            : drillMode === 'split-depth'
            ? flashesCountRef.current
            : 1,
        sets: 1,
        summary: {
          pointerMode: drillMode,
          bpm: drillMode === 'vor' ? vorBpm : undefined,
          preComfort,
          postComfort: postScore,
        },
      });
      setSavedFlag(true);
    },
    [drillMode, logSession, preComfort, pushupCycles, totalDurationSec, vorBpm]
  );

  const handlePostComfort = useCallback(
    (rating: number) => {
      setPostComfort(rating);
      if (sessionId) void persistSession(sessionId, rating);
    },
    [persistSession, sessionId]
  );

  const speakModeIntro = useCallback(
    (m: PointerDrillMode) => {
      switch (m) {
        case 'pushups':
          speak('pointer_pushups_intro');
          break;
        case 'spirals':
          speak('pointer_spirals_intro');
          break;
        case 'vor':
          speak('pointer_vor_intro');
          break;
        case 'split-depth':
          speak('pointer_split_intro');
          break;
      }
    },
    [speak]
  );

  const startSet = useCallback(() => {
    finishedRef.current = false;
    lastSubPhaseRef.current = 0;
    flashesCountRef.current = 0;
    activeFlashRef.current = null;
    setElapsedSec(0);
    setSubPhase(0);
    setFlashesShown(0);
    setCurrentCluster(SCREEN_CLUSTERS[0]);
    setSavedFlag(false);
    setPostComfort(undefined);
    setSessionId('');
    startedAtRef.current = Date.now();
    setPhase('running');

    if (drillMode === 'pushups') speak('pointer_tip_in');
    else if (drillMode === 'spirals') speak('pointer_spiral_out');
    else if (drillMode === 'vor') speak('pointer_vor_horizontal');
    else speak('pointer_split_intro');
  }, [drillMode, speak]);

  // Phase scheduler timer
  useEffect(() => {
    if (phase !== 'running') return;

    const tick = setInterval(() => {
      const eSec = (Date.now() - startedAtRef.current) / 1000;
      setElapsedSec(Math.min(totalDurationSec, Math.floor(eSec)));

      if (drillMode === 'pushups') {
        const sp = Math.floor(eSec / beatSec) % 3;
        if (sp !== lastSubPhaseRef.current && eSec < totalDurationSec) {
          lastSubPhaseRef.current = sp;
          setSubPhase(sp);
          if (sp === 0) {
            speak('pointer_tip_in');
          } else if (sp === 1) {
            setCurrentCluster(
              SCREEN_CLUSTERS[Math.floor(Math.random() * SCREEN_CLUSTERS.length)]
            );
            speak('pointer_screen_look');
          } else {
            speak('pointer_far_look');
          }
        }
      } else if (drillMode === 'spirals') {
        const sp = eSec >= 30 ? 1 : 0;
        if (sp !== lastSubPhaseRef.current && eSec < totalDurationSec) {
          lastSubPhaseRef.current = sp;
          setSubPhase(sp);
          speak(sp === 0 ? 'pointer_spiral_out' : 'pointer_spiral_in');
        }
      } else if (drillMode === 'vor') {
        const sp = eSec >= 30 ? 1 : 0;
        if (sp !== lastSubPhaseRef.current && eSec < totalDurationSec) {
          lastSubPhaseRef.current = sp;
          setSubPhase(sp);
          speak(sp === 0 ? 'pointer_vor_horizontal' : 'pointer_vor_vertical');
        }
      }

      if (eSec >= totalDurationSec && !finishedRef.current) {
        finishedRef.current = true;
        playGentleChime(528, 0.85);
        const id = `pointer-${Date.now()}`;
        setSessionId(id);
        setPhase('summary');
        void persistSession(id, postComfort);
      }
    }, 150);

    return () => clearInterval(tick);
  }, [beatSec, drillMode, persistSession, phase, postComfort, speak, totalDurationSec]);

  // VOR metronome beat loop
  useEffect(() => {
    if (phase !== 'running' || drillMode !== 'vor' || !audioTick) return;
    const ms = Math.max(400, Math.round(60000 / Math.max(45, vorBpm)));
    const tId = setInterval(() => {
      playSoftTick(380);
    }, ms);
    return () => clearInterval(tId);
  }, [audioTick, drillMode, phase, vorBpm]);

  // Split-Depth peripheral bezel flash scheduler
  useEffect(() => {
    if (phase !== 'running' || drillMode !== 'split-depth') return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    function queueNext() {
      if (!active) return;
      timer = setTimeout(() => {
        if (!active) return;
        const side = Math.random() < 0.5 ? 'left' : 'right';
        const shape = Math.random() < 0.5 ? 'ring' : 'diamond';
        activeFlashRef.current = { side, shape, until: performance.now() + 950 };
        flashesCountRef.current += 1;
        setFlashesShown(flashesCountRef.current);
        queueNext();
      }, 1700 + Math.random() * 1400);
    }

    queueNext();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [drillMode, phase]);

  // High-refresh canvas renderer with scenic backdrop + animated growing letters & wand cue
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    function resize() {
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }

    resize();
    window.addEventListener('resize', resize);

    function drawSceneryLayer(alpha: number, zoom: number, w: number, h: number) {
      if (!ctx || alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);

      const img = sceneryImgsRef.current[drillMode];
      if (img && img.complete && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const canvasAspect = w / h;
        let drawW = w;
        let drawH = h;
        if (canvasAspect > imgAspect) {
          drawW = w;
          drawH = w / imgAspect;
        } else {
          drawH = h;
          drawW = h * imgAspect;
        }
        drawW *= zoom;
        drawH *= zoom;
        ctx.drawImage(img, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
      } else {
        drawProceduralScenery(ctx, w, h);
      }

      // Soft low-glare vignette to keep edges restful
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.65);
      vig.addColorStop(0, 'rgba(6, 18, 26, 0.05)');
      vig.addColorStop(1, 'rgba(5, 10, 16, 0.58)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
    }

    function draw(now: number) {
      if (!canvas || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = ambientHex;
      ctx.fillRect(0, 0, w, h);

      // Smoothly crossfade scenic landmark opacity depending on mode & phase
      const targetAlpha =
        phase === 'setup'
          ? 0.36
          : phase === 'summary'
          ? 0.24
          : drillMode === 'pushups'
          ? subPhase === 2
            ? 0.94
            : 0.14
          : drillMode === 'spirals' || drillMode === 'vor'
          ? 0.38
          : 0.32;

      sceneryAlphaRef.current += (targetAlpha - sceneryAlphaRef.current) * 0.06;

      const eSec = phase === 'running' ? (Date.now() - startedAtRef.current) / 1000 : now / 1000;
      const beatProg = phase === 'running' && beatSec > 0 ? clamp((eSec % beatSec) / beatSec, 0, 1) : 0;
      const farBreathZoom =
        drillMode === 'pushups' && subPhase === 2
          ? 1.0 + Math.sin(beatProg * Math.PI) * 0.032
          : 1.0 + Math.sin(now / 7000) * 0.012;

      drawSceneryLayer(sceneryAlphaRef.current, farBreathZoom, w, h);

      if (phase === 'running') {
        if (drillMode === 'pushups') {
          if (subPhase === 0) {
            // 1. TIP IN — animated approaching wand / pointer tip cue
            const moveT = easeOutCubic(Math.min(1, beatProg / 0.68));
            const tipScale = 0.62 + moveT * 0.62;
            const tipY = cy + (1 - moveT) * 58 * dpr - 8 * dpr;
            const tipR = 26 * dpr * tipScale;

            // Tapered pointer shaft coming up from bottom
            const shaftGrad = ctx.createLinearGradient(cx, tipY, cx, h);
            shaftGrad.addColorStop(0, 'rgba(153, 246, 228, 0.85)');
            shaftGrad.addColorStop(1, 'rgba(15, 23, 42, 0.65)');
            ctx.strokeStyle = shaftGrad;
            ctx.lineWidth = Math.max(4, 10 * dpr * tipScale);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx, tipY + tipR * 0.85);
            ctx.lineTo(cx, h + 10 * dpr);
            ctx.stroke();

            // Progress ring around tip
            ctx.strokeStyle = 'rgba(255,255,255,0.14)';
            ctx.lineWidth = 3 * dpr;
            ctx.beginPath();
            ctx.arc(cx, tipY, tipR + 12 * dpr, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#2dd4bf';
            ctx.lineWidth = 3.5 * dpr;
            ctx.beginPath();
            ctx.arc(cx, tipY, tipR + 12 * dpr, -Math.PI / 2, -Math.PI / 2 + beatProg * Math.PI * 2);
            ctx.stroke();

            // Glowing tip disc with crisp matte "E"
            const halo = ctx.createRadialGradient(cx, tipY, tipR * 0.2, cx, tipY, tipR * 2.1);
            halo.addColorStop(0, 'rgba(45, 212, 191, 0.45)');
            halo.addColorStop(1, 'rgba(45, 212, 191, 0)');
            ctx.fillStyle = halo;
            ctx.beginPath();
            ctx.arc(cx, tipY, tipR * 2.1, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#0f2f35';
            ctx.strokeStyle = '#5eead4';
            ctx.lineWidth = 2.5 * dpr;
            ctx.beginPath();
            ctx.arc(cx, tipY, tipR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.font = `700 ${Math.round(tipR * 0.95)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ccfbf1';
            ctx.fillText('E', cx, tipY + 1 * dpr);
          } else if (subPhase === 1) {
            // 2. SCREEN — smoothly growing & settling 3-letter cluster
            const spring = easeOutBack(Math.min(1, beatProg / 0.42));
            const settleScale = 0.44 + spring * 0.56;
            const alphaIn = clamp(beatProg / 0.16, 0, 1);
            const fadeOut = beatProg > 0.88 ? clamp((1 - beatProg) / 0.12, 0, 1) : 1;
            const letterAlpha = alphaIn * fadeOut;

            const baseFontPx = clamp(degToPx(1.75, ppd), 42 * dpr, 118 * dpr);
            const fontPx = Math.round(baseFontPx * settleScale);
            const ringR = baseFontPx * (1.28 + easeOutCubic(beatProg) * 0.22);

            ctx.save();
            ctx.globalAlpha = letterAlpha;

            // Soft cyan radial focus halo
            const glow = ctx.createRadialGradient(cx, cy, fontPx * 0.15, cx, cy, ringR * 1.45);
            glow.addColorStop(0, 'rgba(56, 189, 248, 0.26)');
            glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(cx, cy, ringR * 1.45, 0, Math.PI * 2);
            ctx.fill();

            // Countdown ring
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 3 * dpr;
            ctx.beginPath();
            ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3.5 * dpr;
            ctx.beginPath();
            ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + beatProg * Math.PI * 2);
            ctx.stroke();

            // Growing 3-letter cluster with subtle spacing bloom
            const chars = currentCluster.split(' ');
            const spread = baseFontPx * (0.62 + easeOutCubic(Math.min(1, beatProg / 0.6)) * 0.44);
            ctx.font = `700 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#e0f2fe';

            chars.forEach((ch, idx) => {
              const offset = (idx - 1) * spread;
              ctx.fillText(ch, cx + offset, cy + 2 * dpr);
            });

            ctx.restore();
          } else {
            // 3. FAR — serene scenic landmark panorama with gentle distant focus ring around the lighthouse
            const pulse = 0.5 + 0.5 * Math.sin(beatProg * Math.PI * 2);
            const focusX = cx;
            const focusY = h * 0.54;
            const focusR = (38 + pulse * 10) * dpr;

            ctx.strokeStyle = 'rgba(153, 246, 228, 0.35)';
            ctx.lineWidth = 2 * dpr;
            ctx.beginPath();
            ctx.arc(focusX, focusY, focusR, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(94, 234, 212, 0.85)';
            ctx.lineWidth = 3 * dpr;
            ctx.beginPath();
            ctx.arc(focusX, focusY, focusR, -Math.PI / 2, -Math.PI / 2 + beatProg * Math.PI * 2);
            ctx.stroke();
          }
        } else if (drillMode === 'spirals') {
          const t30 = Math.min(1, (eSec % 30) / 30);
          const norm = subPhase === 0 ? t30 : 1 - t30;
          const ringR = 55 * dpr + norm * Math.min(w * 0.24, h * 0.32);
          const ang = (now / 1000) * 1.4;
          const dotX = cx + ringR * Math.cos(ang);
          const dotY = cy + ringR * Math.sin(ang);

          ctx.strokeStyle = 'rgba(94, 234, 212, 0.22)';
          ctx.lineWidth = Math.max(1.5, 2 * dpr);
          ctx.beginPath();
          ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(94, 234, 212, 0.85)';
          ctx.beginPath();
          ctx.arc(dotX, dotY, 10 * dpr, 0, Math.PI * 2);
          ctx.fill();
        } else if (drillMode === 'vor') {
          const freq = vorBpm / 60;
          const osc = Math.sin((now / 1000) * Math.PI * freq);
          const span = Math.min(w * 0.22, h * 0.28);
          const px = subPhase === 0 ? cx + osc * span : cx;
          const py = subPhase === 1 ? cy + osc * span * 0.7 : cy;

          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = Math.max(1.5, 2 * dpr);
          ctx.beginPath();
          if (subPhase === 0) {
            ctx.moveTo(cx - span, cy);
            ctx.lineTo(cx + span, cy);
          } else {
            ctx.moveTo(cx, cy - span * 0.7);
            ctx.lineTo(cx, cy + span * 0.7);
          }
          ctx.stroke();

          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(px, py, 9 * dpr, 0, Math.PI * 2);
          ctx.fill();
        } else if (drillMode === 'split-depth') {
          ctx.strokeStyle = 'rgba(94, 234, 212, 0.42)';
          ctx.lineWidth = Math.max(1.5, 2 * dpr);
          ctx.beginPath();
          ctx.arc(cx, cy, 22 * dpr, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = 'rgba(94, 234, 212, 0.78)';
          ctx.beginPath();
          ctx.arc(cx, cy, 4 * dpr, 0, Math.PI * 2);
          ctx.fill();

          const flash = activeFlashRef.current;
          if (flash && now < flash.until) {
            const ecc = Math.max(18, maxSafeEccentricityDeg - 2);
            const rawOff = eccentricityDegToPx(ecc, calibration);
            const off = Math.min(Math.abs(rawOff), w / 2 - 64 * dpr);
            const dir = flash.side === 'left' ? -1 : 1;
            const fx = cx + dir * off;
            const fr = 28 * dpr;

            ctx.strokeStyle = '#a78bfa';
            ctx.fillStyle = 'rgba(167, 139, 250, 0.28)';
            ctx.lineWidth = Math.max(2.5, 3.5 * dpr);
            if (flash.shape === 'ring') {
              ctx.beginPath();
              ctx.arc(fx, cy, fr, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.moveTo(fx, cy - fr * 1.15);
              ctx.lineTo(fx + fr * 1.15, cy);
              ctx.lineTo(fx, cy + fr * 1.15);
              ctx.lineTo(fx - fr * 1.15, cy);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [
    ambientHex,
    beatSec,
    calibration,
    currentCluster,
    drillMode,
    maxSafeEccentricityDeg,
    phase,
    ppd,
    subPhase,
    vorBpm,
  ]);

  const timeLeft = Math.max(0, totalDurationSec - elapsedSec);

  const activeBanner =
    drillMode === 'pushups'
      ? subPhase === 0
        ? t.pointer.phaseTipIn
        : subPhase === 1
        ? t.pointer.phaseScreen
        : t.pointer.phaseFar
      : drillMode === 'spirals'
      ? subPhase === 0
        ? t.pointer.spiralOut
        : t.pointer.spiralIn
      : drillMode === 'vor'
      ? subPhase === 0
        ? t.pointer.vorHoriz
        : t.pointer.vorVert
      : t.pointer.splitCue;

  return (
    <WorkoutShell
      title={t.pointer.shellTitle}
      phaseLabel={t.pointer.phaseLabel}
      accentColor="#2dd4bf"
      isRunning={phase === 'running'}
      musicMood="liquid-flow"
      enableWebcamMirror
      hudStats={
        <>
          <span>
            {t.pointer.hudMode}{' '}
            <strong className="text-teal-300">{t.pointer.modes[drillMode].title}</strong>
          </span>
          {drillMode === 'split-depth' && (
            <span>
              {t.pointer.hudFlashes} <strong className="text-violet-300">{flashesShown}</strong>
            </span>
          )}
          <span>
            {t.pointer.hudTime} <strong className="text-white">{formatDuration(timeLeft)}</strong>
          </span>
        </>
      }
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {phase === 'running' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-4">
          <div className="rounded-full border border-white/10 bg-black/65 px-5 py-1.5 text-center text-xs font-medium text-zinc-200 backdrop-blur-md">
            {activeBanner}
          </div>
        </div>
      )}

      {phase === 'setup' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c]/92 p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                  <Move3d className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">{t.pointer.setupTitle}</h2>
                  <p className="text-xs text-zinc-400">{t.pointer.setupDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => speakModeIntro(drillMode)}
                className="flex shrink-0 items-center gap-1 rounded-lg border border-teal-400/30 bg-teal-500/10 px-2.5 py-1.5 text-[11px] font-medium text-teal-200 transition hover:bg-teal-500/20"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {t.common.listenIntro}
              </button>
            </div>

            <div className="mb-4 rounded-xl border border-amber-400/20 bg-amber-500/5 px-3.5 py-2 text-[11px] text-amber-200/90">
              {t.pointer.tipPrepNote}
            </div>

            <div className="space-y-4">
              <StationGuideCard
                title={t.stationGuides.whyTitle}
                benefit={t.stationGuides.pointer.benefit}
                contextNote={t.stationGuides.pointer.modeContext[drillMode]}
                expectation={t.stationGuides.pointer.expectation}
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDrillMode(m)}
                    className={`rounded-xl border p-3 text-left transition ${
                      drillMode === m
                        ? 'border-teal-400/60 bg-teal-500/15 text-white'
                        : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5'
                    }`}
                  >
                    <p className="text-xs font-semibold">{t.pointer.modes[m].title}</p>
                    <p className="mt-0.5 text-[11px] opacity-80">{t.pointer.modes[m].desc}</p>
                  </button>
                ))}
              </div>

              {drillMode === 'pushups' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                      {t.pointer.cyclesLabel}
                    </span>
                    <div className="flex gap-1.5">
                      {[5, 6, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPushupCycles(n)}
                          className={`flex-1 rounded-lg border py-1.5 font-mono text-xs ${
                            pushupCycles === n
                              ? 'border-teal-400/60 bg-teal-500/15 text-teal-200'
                              : 'border-white/10 bg-black/30 text-zinc-400'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                      {t.pointer.beatSecLabel}
                    </span>
                    <div className="flex gap-1.5">
                      {[4, 5, 6].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setBeatSec(s)}
                          className={`flex-1 rounded-lg border py-1.5 font-mono text-xs ${
                            beatSec === s
                              ? 'border-teal-400/60 bg-teal-500/15 text-teal-200'
                              : 'border-white/10 bg-black/30 text-zinc-400'
                          }`}
                        >
                          {s}s
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {drillMode === 'vor' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-zinc-300">{t.pointer.bpmLabel}</span>
                      <span className="font-mono text-teal-300">{vorBpm} BPM</span>
                    </div>
                    <input
                      type="range"
                      min="60"
                      max="110"
                      step="5"
                      value={vorBpm}
                      onChange={(e) => setVorBpm(parseInt(e.target.value, 10))}
                      className="w-full"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs">
                    <span>{t.pointer.audioTick}</span>
                    <input
                      type="checkbox"
                      checked={audioTick}
                      onChange={(e) => setAudioTick(e.target.checked)}
                      className="h-4 w-4 accent-teal-400"
                    />
                  </label>
                </div>
              )}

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
                className="flex items-center gap-2 rounded-xl bg-teal-400 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-teal-300"
              >
                <Play className="h-4 w-4 fill-current" />
                {t.pointer.startBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'summary' && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/12 bg-[#12151c] p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-300">
              {t.pointer.summaryKicker} {savedFlag ? `· ${t.common.saved}` : ''}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-white">
              {t.pointer.modes[drillMode].title}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              {t.pointer.summaryDesc(t.pointer.modes[drillMode].title, totalDurationSec)}
              {drillMode === 'split-depth' ? ` · ${t.pointer.flashesObserved(flashesShown)}` : ''}
            </p>
            <div className="mt-4">
              <StationInsightCard
                heading={t.stationGuides.insightHeading}
                badgeTone="teal"
                takeaway={t.stationGuides.pointer.takeaway(
                  t.pointer.modes[drillMode].title,
                  totalDurationSec
                )}
                nextStepLabel={t.stationGuides.nextStepLabel}
                nextStep={t.stationGuides.pointer.nextStep}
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
                onClick={() => setPhase('setup')}
                className="flex-1 rounded-xl border border-white/12 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                {t.common.settings}
              </button>
              <button
                type="button"
                onClick={startSet}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-400 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-teal-300"
              >
                <RotateCcw className="h-4 w-4" />
                {t.common.again}
              </button>
            </div>
          </div>
        </div>
      )}
    </WorkoutShell>
  );
}
