'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Maximize2, Minimize2, Ruler, Settings2 } from 'lucide-react';
import { useVisionGym } from '@/context/VisionGymContext';

interface WorkoutShellProps {
  title: string;
  phaseLabel: string;
  accentColor: string;
  hudStats?: React.ReactNode;
  isRunning?: boolean;
  onToggleConfig?: () => void;
  configOpen?: boolean;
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
  children,
}: WorkoutShellProps) {
  const { ppd, horizontalFovDeg, setCalibrationOpen, ambientHex } = useVisionGym();
  const [isFullscreen, setIsFullscreen] = useState(false);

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
      {/* Full-span interactive content / canvas */}
      {children}

      {/* Top HUD bar — auto-dims while actively drilling */}
      <header
        className={`fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-4 border-b border-white/8 bg-[#0e1015]/75 px-4 py-2.5 backdrop-blur-md transition-opacity duration-300 ${
          isRunning ? 'opacity-25 hover:opacity-100' : 'opacity-100'
        }`}
      >
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Gym Floor</span>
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

        {/* Center live stats */}
        {hudStats && (
          <div className="hidden items-center gap-4 font-mono text-xs text-zinc-300 md:flex">
            {hudStats}
          </div>
        )}

        {/* Right utility controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCalibrationOpen(true)}
            className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-zinc-300 transition hover:bg-white/10 sm:flex"
            title="Open Calibration Engine"
          >
            <Ruler className="h-3.5 w-3.5 text-sky-400" />
            <span>{ppd.toFixed(1)} PPD</span>
            <span className="text-zinc-500">·</span>
            <span>{horizontalFovDeg.toFixed(0)}°</span>
          </button>

          {onToggleConfig && (
            <button
              type="button"
              onClick={onToggleConfig}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                configOpen
                  ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
              }`}
              title="Workout Settings"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Setup</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 transition hover:bg-white/10 hover:text-white"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>
    </div>
  );
}
