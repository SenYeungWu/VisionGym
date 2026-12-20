'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Monitor, RotateCcw, Ruler, Sun, Trash2, X } from 'lucide-react';
import {
  DEFAULT_CALIBRATION,
  cmToInches,
  computeHorizontalFOVDeg,
  computeNyquistLimitCpd,
  computePPD,
  detectBrowserDisplay,
  inchesToCm,
} from '@/lib/calibration';
import type { AgeGroup, CalibrationSettings, CurvatureRadiusMm, UnitSystem } from '@/lib/types';
import { useVisionGym } from '@/context/VisionGymContext';

const AGE_GROUPS: AgeGroup[] = ['none', '18-29', '30-44', '45-59', '60+'];

export function CalibrationModal() {
  const {
    t,
    calibration,
    ageGroup,
    updateAgeGroup,
    isCalibrationOpen,
    setCalibrationOpen,
    updateCalibration,
    resetAllData,
  } = useVisionGym();

  const [draft, setDraft] = useState<CalibrationSettings>(calibration);
  const [draftAgeGroup, setDraftAgeGroup] = useState<AgeGroup>(ageGroup);
  const [confirmReset, setConfirmReset] = useState(false);
  const [detectedLabel, setDetectedLabel] = useState<string | null>(null);

  useEffect(() => {
    if (isCalibrationOpen) {
      setDraft(calibration);
      setDraftAgeGroup(ageGroup);
      setConfirmReset(false);
      setDetectedLabel(null);
    }
  }, [isCalibrationOpen, calibration, ageGroup]);

  const livePPD = useMemo(() => computePPD(draft), [draft]);
  const liveFOV = useMemo(() => computeHorizontalFOVDeg(draft), [draft]);
  const liveNyquist = useMemo(() => computeNyquistLimitCpd(livePPD), [livePPD]);

  if (!isCalibrationOpen) return null;

  const isImperial = draft.unitSystem === 'imperial';

  const displayWidth = isImperial
    ? Number(cmToInches(draft.screenWidthCm).toFixed(1))
    : Number(draft.screenWidthCm.toFixed(1));

  const displayDistance = isImperial
    ? Number(cmToInches(draft.viewingDistanceCm).toFixed(1))
    : Number(draft.viewingDistanceCm.toFixed(1));

  function handleUnitToggle(unit: UnitSystem) {
    setDraft((prev) => ({ ...prev, unitSystem: unit }));
  }

  function handleWidthChange(value: number) {
    if (!Number.isFinite(value) || value <= 0) return;
    setDraft((prev) => ({
      ...prev,
      screenWidthCm: prev.unitSystem === 'imperial' ? inchesToCm(value) : value,
    }));
  }

  function handleDistanceChange(value: number) {
    if (!Number.isFinite(value) || value <= 0) return;
    setDraft((prev) => ({
      ...prev,
      viewingDistanceCm: prev.unitSystem === 'imperial' ? inchesToCm(value) : value,
    }));
  }

  function handleAutoDetect() {
    const detected = detectBrowserDisplay();
    if (!detected) return;
    setDraft((prev) => ({
      ...prev,
      resolutionWidth: detected.resolutionWidth,
      resolutionHeight: detected.resolutionHeight,
      screenWidthCm: detected.screenWidthCm,
      curvatureRadiusMm: detected.curvatureRadiusMm,
    }));
    setDetectedLabel(detected.label);
  }

  function handlePreset49() {
    setDraft((prev) => ({
      ...DEFAULT_CALIBRATION,
      unitSystem: prev.unitSystem,
      ambientLuminance: prev.ambientLuminance,
    }));
  }

  async function handleSave() {
    await Promise.all([updateCalibration(draft), updateAgeGroup(draftAgeGroup)]);
    setCalibrationOpen(false);
  }

  async function handleReset() {
    await resetAllData();
    setCalibrationOpen(false);
  }

  const rulerCssPx = Math.min(
    260,
    Math.max(12, livePPD / (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.calibration.title}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/12 bg-[#12151c] p-6 text-zinc-100 shadow-2xl">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Ruler className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">{t.calibration.title}</h2>
              <p className="text-xs text-zinc-400">{t.calibration.subtitle}</p>
            </div>
          </div>
          <button
            onClick={() => setCalibrationOpen(false)}
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
            aria-label={t.calibration.closeAria}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePreset49}
              className="flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20"
            >
              <Monitor className="h-3.5 w-3.5" />
              {t.calibration.preset49}
            </button>
            <button
              type="button"
              onClick={handleAutoDetect}
              className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
            >
              {t.calibration.autoDetect}
            </button>
          </div>

          <div className="flex rounded-lg border border-white/10 bg-black/30 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => handleUnitToggle('imperial')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                isImperial ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.calibration.inches}
            </button>
            <button
              type="button"
              onClick={() => handleUnitToggle('metric')}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                !isImperial ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.calibration.cm}
            </button>
          </div>
        </div>

        {detectedLabel && (
          <div className="mb-4 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
            {t.calibration.detectedNotice(detectedLabel)}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              {t.calibration.physicalWidth(isImperial ? 'in' : 'cm')}
            </span>
            <input
              type="number"
              step="0.1"
              min="5"
              max="250"
              value={displayWidth}
              onChange={(e) => handleWidthChange(parseFloat(e.target.value))}
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm text-white outline-none focus:border-sky-400/60"
            />
            <span className="block text-[11px] text-zinc-500">{t.calibration.physicalWidthHint}</span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">
              {t.calibration.viewingDistance(isImperial ? 'in' : 'cm')}
            </span>
            <input
              type="number"
              step="0.5"
              min="10"
              max="200"
              value={displayDistance}
              onChange={(e) => handleDistanceChange(parseFloat(e.target.value))}
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm text-white outline-none focus:border-sky-400/60"
            />
            <span className="block text-[11px] text-zinc-500">
              {t.calibration.viewingDistanceHint}
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">{t.calibration.resWidth}</span>
            <input
              type="number"
              min="320"
              max="16384"
              value={draft.resolutionWidth}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  resolutionWidth: Math.max(320, Number(e.target.value) || 5120),
                }))
              }
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm text-white outline-none focus:border-sky-400/60"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-zinc-300">{t.calibration.resHeight}</span>
            <input
              type="number"
              min="240"
              max="8640"
              value={draft.resolutionHeight}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  resolutionHeight: Math.max(240, Number(e.target.value) || 1440),
                }))
              }
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm text-white outline-none focus:border-sky-400/60"
            />
          </label>
        </div>

        <div className="mt-4">
          <span className="mb-1.5 block text-xs font-medium text-zinc-300">
            {t.calibration.curvature}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {([
              { value: 0, label: t.calibration.flat },
              { value: 1800, label: '1800R' },
              { value: 1000, label: t.calibration.aggressive1000R },
            ] as { value: CurvatureRadiusMm; label: string }[]).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, curvatureRadiusMm: opt.value }))}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  draft.curvatureRadiusMm === opt.value
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-3.5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-zinc-300">
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              {t.calibration.ambientLuminance}
            </span>
            <span className="font-mono text-zinc-400">
              {Math.round(draft.ambientLuminance * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.05"
            max="0.5"
            step="0.01"
            value={draft.ambientLuminance}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, ambientLuminance: parseFloat(e.target.value) }))
            }
            className="w-full"
          />
          <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
            <span>{t.calibration.lowGlare}</span>
            <span>{t.calibration.neutralDim}</span>
            <span>{t.calibration.brightRoom}</span>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-3.5">
          <span className="block text-xs font-medium text-zinc-300">
            {t.calibration.ageGroupTitle}
          </span>
          <div className="mt-2 grid grid-cols-5 gap-1.5">
            {AGE_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setDraftAgeGroup(g)}
                className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                  draftAgeGroup === g
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                {t.calibration.ageGroupLabels[g]}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-500">{t.calibration.ageGroupHint}</p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl border border-sky-400/20 bg-sky-950/20 p-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              {t.calibration.computedPPD}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-sky-300">
              {livePPD.toFixed(1)}
            </p>
            <p className="text-[11px] text-zinc-500">{t.calibration.pxPerDeg}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              {t.calibration.horizontalFOV}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-300">
              {liveFOV.toFixed(1)}°
            </p>
            <p className="text-[11px] text-zinc-500">
              {draft.curvatureRadiusMm === 0
                ? t.calibration.flatLabel
                : t.calibration.curvedLabel(draft.curvatureRadiusMm)}
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              {t.calibration.nyquistLimit}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-300">
              {liveNyquist.toFixed(1)}
            </p>
            <p className="text-[11px] text-zinc-500">{t.calibration.maxCpd}</p>
          </div>

          <div className="col-span-3 mt-1 flex items-center gap-3 border-t border-white/10 pt-3">
            <span className="shrink-0 text-[11px] text-zinc-400">{t.calibration.oneDegRef}</span>
            <div className="relative h-2.5 rounded-full bg-sky-400/80" style={{ width: `${rulerCssPx}px` }}>
              <span className="absolute -top-0.5 left-0 h-3.5 w-0.5 bg-white" />
              <span className="absolute -top-0.5 right-0 h-3.5 w-0.5 bg-white" />
            </div>
            <span className="font-mono text-[11px] text-zinc-400">{Math.round(livePPD)} px</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-zinc-500 transition hover:bg-rose-500/10 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.calibration.resetData}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t.calibration.confirmClear}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                {t.common.cancel}
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCalibrationOpen(false)}
              className="rounded-lg border border-white/10 px-4 py-2 text-sm text-zinc-300 transition hover:bg-white/5"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-sky-500 px-5 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-sky-400"
            >
              {t.calibration.saveCalibration}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
