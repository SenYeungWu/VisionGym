'use client';

import React, { useMemo } from 'react';
import { aggregateContrastCurve, STANDARD_CPDS } from '@/lib/routine';
import type { ContrastThresholdRecord } from '@/lib/types';

interface ContrastCurveChartProps {
  records: ContrastThresholdRecord[];
}

export function ContrastCurveChart({ records }: ContrastCurveChartProps) {
  const aggregated = useMemo(() => aggregateContrastCurve(records, STANDARD_CPDS), [records]);

  const hasData = records.length > 0;

  const width = 460;
  const height = 210;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxSens = useMemo(() => {
    const vals = records.map((r) => r.contrastSensitivity);
    const peak = vals.length ? Math.max(...vals) : 40;
    return Math.max(20, Math.ceil((peak * 1.18) / 10) * 10);
  }, [records]);

  const xForIndex = (i: number) => padL + (i / (STANDARD_CPDS.length - 1)) * plotW;

  const yForSens = (sens: number) => padT + plotH - Math.min(1, Math.max(0, sens / maxSens)) * plotH;

  function buildPolyline(
    getter: (row: (typeof aggregated)[number]) => ContrastThresholdRecord | null
  ): string {
    const pts: string[] = [];
    aggregated.forEach((row, i) => {
      const rec = getter(row);
      if (rec) {
        pts.push(`${xForIndex(i).toFixed(1)},${yForSens(rec.contrastSensitivity).toFixed(1)}`);
      }
    });
    return pts.join(' ');
  }

  const standardBestLine = buildPolyline((r) => r.standardBest);
  const standardLatestLine = buildPolyline((r) => r.standardLatest);
  const flankersLatestLine = buildPolyline((r) => r.flankersLatest);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#111419]/85 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">Contrast Sensitivity Curve (CSF)</h3>
          <p className="text-xs text-zinc-400">
            Sensitivity (1 / threshold) across 3, 6 &amp; 12 CPD — higher is sharper.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Standard Best
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400" />
            Standard Latest
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Flankers
          </span>
        </div>
      </div>

      {!hasData ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-10 text-center">
          <p className="text-xs font-medium text-zinc-300">No Gabor thresholds logged yet</p>
          <p className="mt-1 max-w-xs text-[11px] text-zinc-500">
            Complete a Strength (Adaptive Gabor) set at 3, 6, or 12 CPD to chart your contrast
            sensitivity curve here.
          </p>
        </div>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
          {/* Y-axis gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const val = Math.round(maxSens * t);
            const y = padT + plotH * (1 - t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-zinc-500 font-mono text-[10px]"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* X-axis labels */}
          {aggregated.map((row, i) => (
            <text
              key={row.cpd}
              x={xForIndex(i)}
              y={height - 10}
              textAnchor="middle"
              className="fill-zinc-400 font-mono text-[11px]"
            >
              {row.cpd} CPD
            </text>
          ))}

          {/* Curves */}
          {standardBestLine && (
            <polyline
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeDasharray="5 3"
              points={standardBestLine}
            />
          )}
          {standardLatestLine && (
            <polyline
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinejoin="round"
              points={standardLatestLine}
            />
          )}
          {flankersLatestLine && (
            <polyline
              fill="none"
              stroke="#34d399"
              strokeWidth="2.5"
              strokeLinejoin="round"
              points={flankersLatestLine}
            />
          )}

          {/* Data points */}
          {aggregated.map((row, i) => {
            const x = xForIndex(i);
            return (
              <g key={row.cpd}>
                {row.standardBest && (
                  <circle
                    cx={x}
                    cy={yForSens(row.standardBest.contrastSensitivity)}
                    r="4.5"
                    fill="#fbbf24"
                  />
                )}
                {row.standardLatest && (
                  <circle
                    cx={x}
                    cy={yForSens(row.standardLatest.contrastSensitivity)}
                    r="4"
                    fill="#38bdf8"
                    stroke="#0b0d12"
                    strokeWidth="1.5"
                  />
                )}
                {row.flankersLatest && (
                  <circle
                    cx={x}
                    cy={yForSens(row.flankersLatest.contrastSensitivity)}
                    r="4"
                    fill="#34d399"
                    stroke="#0b0d12"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
