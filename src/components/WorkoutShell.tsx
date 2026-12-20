'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Camera, Languages, Maximize2, Minimize2, Ruler, Settings2, Volume2, VolumeX } from 'lucide-react';
import { useVisionGym } from '@/context/VisionGymContext';
import { WebcamMirror } from '@/components/WebcamMirror';

interface WorkoutShellProps {
  title: string;
  phaseLabel: string;
  accentColor: string;
  hudStats?: React.ReactNode;
  isRunning?: boolean;
  onToggleConfig?: () => void;
  configOpen?: boolean;
  enableWebcamMirror?: boolean;
  circuitBanner?: React.ReactNode;
  children: React.ReactNode;
}

export function WorkoutShell({
  title,
  phaseLabel,
  accentColor,
  hudStats,
  isRunning = false,
  onToggleConfig,
  configOpen = false,
  enableWebcamMirror = false,
  circuitBanner,
  children,
}: WorkoutShellProps) {
  const { ppd, horizontalFovDeg, setCalibrationOpen, ambientHex, t, toggleLocale, voiceEnabled, toggleVoice } = useVisionGym();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mirrorOpen, setMirrorOpen] = useState(false);

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen permission errors gracefully
    }
  }

  return (
    <div
      className="relative h-screen w-screen overflow-hidden select-none text-zinc-100"
      style={{ backgroundColor: ambientHex }}
    >
      {children}

      <header
        className={`fixed inset-x-0 top-0 z-30 flex flex-col border-b border-white/8 bg-[#0e1015]/75 backdrop-blur-md transition-opacity duration-300 ${
          isRunning ? 'opacity-25 hover:opacity-100' : 'opacity-100'
        }`}
      >
        {circuitBanner && (
          <div className="border-b border-white/8 bg-sky-500/10 px-4 py-1.5">{circuitBanner}</div>
        )}
        <div className="flex items-center justify-between gap-4 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t.common.gymFloor}</span>
            </Link>

            <div className="flex items-center gap-2">
              <span
                className="rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-950"
                style={{ backgroundColor: accentColor }}
              >
                {phaseLabel}
              </span>
              <h1 className="text-sm font-semibold tracking-tight text-white">{title}</h1>
            </div>
          </div>

          {hudStats && (
            <div className="hidden items-center gap-4 font-mono text-xs text-zinc-300 md:flex">
              {hudStats}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoice}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                voiceEnabled
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                  : 'border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
              }`}
              title={t.common.voiceToggleTitle}
              aria-label={t.common.voiceToggleTitle}
            >
              {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{voiceEnabled ? t.common.voiceOn : t.common.voiceOff}</span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 hover:text-white"
              title="Switch language / 切换语言"
            >
              <Languages className="h-3.5 w-3.5 text-sky-400" />
              <span>{t.switchLangLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setCalibrationOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-zinc-300 transition hover:bg-white/10 sm:flex"
              title={t.calibration.title}
            >
              <Ruler className="h-3.5 w-3.5 text-sky-400" />
              <span>{ppd.toFixed(1)} PPD</span>
              <span className="text-zinc-500">·</span>
              <span>{horizontalFovDeg.toFixed(0)}°</span>
            </button>

            {enableWebcamMirror && (
              <button
                type="button"
                onClick={() => setMirrorOpen((o) => !o)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                  mirrorOpen
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
                aria-label={t.common.webcamToggleTitle}
                title={t.common.webcamToggleTitle}
              >
                <Camera className="h-4 w-4" />
              </button>
            )}

            {onToggleConfig && (
              <button
                type="button"
                onClick={onToggleConfig}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  configOpen
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
                title={t.common.setup}
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.common.setup}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
              aria-label={isFullscreen ? t.common.exitFullscreen : t.common.enterFullscreen}
              title={isFullscreen ? t.common.exitFullscreen : t.common.enterFullscreen}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {enableWebcamMirror && mirrorOpen && <WebcamMirror onClose={() => setMirrorOpen(false)} />}
    </div>
  );
}
