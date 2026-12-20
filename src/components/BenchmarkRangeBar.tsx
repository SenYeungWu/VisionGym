'use client';

import React from 'react';
import type { BenchmarkRange } from '@/lib/interpretation';

export interface BenchmarkRangeBarProps {
  benchmark: BenchmarkRange;
  label: string;
  youLabel: string;
}

/**
 * Low-glare horizontal reference bar showing where the user's score sits
 * relative to a typical desktop conditioning range for their selected age group.
 * Always orients "better" toward the right side (inverting lower-is-better RT scales).
 */
export function BenchmarkRangeBar({ benchmark, label, youLabel }: BenchmarkRangeBarProps) {
  const { min, max, typicalLow, typicalHigh, value, higherIsBetter, unit } = benchmark;
  const span = Math.max(0.0001, max - min);

  const toPct = (v: number) => {
    const raw = (v - min) / span;
    const oriented = higherIsBetter ? raw : 1 - raw;
    return Math.min(100, Math.max(0, oriented * 100));
  };

  const zoneA = toPct(typicalLow);
  const zoneB = toPct(typicalHigh);
  const zoneLeft = Math.min(zoneA, zoneB);
  const zoneWidth = Math.max(4, Math.abs(zoneB - zoneA));
  const markerLeft = toPct(value);

  const formatVal = (v: number) => {
    if (unit === 'ms') return `${Math.round(v)} ms`;
    if (unit === '%') return `${Math.round(v)}%`;
    return v >= 10 ? v.toFixed(0) : v.toFixed(1);
  };

  const leftScale = higherIsBetter ? formatVal(min) : formatVal(max);
  const rightScale = higherIsBetter ? formatVal(max) : formatVal(min);
  const typicalText = higherIsBetter
    ? `${formatVal(typicalLow)}–${formatVal(typicalHigh)}`
    : `${formatVal(typicalLow)}–${formatVal(typicalHigh)}`;

  return (
    <div className="space-y-1.5 rounded-lg border border-white/8 bg-black/25 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono text-sky-300">{typicalText}</span>
      </div>

      <div className="relative h-2.5 w-full rounded-full bg-white/10">
        <div
          className="absolute inset-y-0 rounded-full border border-sky-400/40 bg-sky-400/25"
          style={{ left: `${zoneLeft}%`, width: `${zoneWidth}%` }}
        />
        <span
          className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-zinc-950 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
          style={{ left: `${markerLeft}%` }}
          title={`${youLabel}: ${formatVal(value)}`}
        />
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
        <span>{leftScale}</span>
        <span className="font-sans text-[10px] text-emerald-300">
          {youLabel}: <strong className="font-mono">{formatVal(value)}</strong>
        </span>
        <span>{rightScale}</span>
      </div>
    </div>
  );
}
