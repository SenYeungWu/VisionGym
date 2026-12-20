'use client';

import React, { useMemo } from 'react';
import type { WorkoutSession } from '@/lib/types';

interface ReactionTrendChartProps {
  sessions: WorkoutSession[];
}

export function ReactionTrendChart({ sessions }: ReactionTrendChartProps) {
  const cardioSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.module === 'cardio' && (s.summary.avgReactionTimeMs ?? 0) > 0)
        .slice(0, 10)
        .reverse(),
    [sessions]
  );

  const awarenessSessions = useMemo(
    () =>
      sessions
        .filter((s) => s.module === 'awareness' && typeof s.summary.peripheralHitRatePct === 'number')
        .slice(0, 10)
        .reverse(),
    [sessions]
  );

  const maxRt = useMemo(() => {
    const vals = cardioSessions.map((s) => s.summary.avgReactionTimeMs ?? 0);
    return Math.max(400, ...vals.map((v) => Math.ceil(v / 100) * 100));
  }, [cardioSessions]);

  return (
    <div className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#111419]/85 p-5">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-white">Saccade Speed &amp; Peripheral Hit Rate</h3>
        <p className="text-xs text-zinc-400">
          Recent Cardio reaction times (ms, lower is faster) and Awareness UFOV accuracy.
        </p>
      </div>

      {cardioSessions.length === 0 && awarenessSessions.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-10 text-center">
          <p className="text-xs font-medium text-zinc-300">No Cardio or Awareness logs yet</p>
          <p className="mt-1 max-w-xs text-[11px] text-zinc-500">
            Run a Wide-Field Saccades or Peripheral UFOV drill to track reaction speed and
            peripheral hit rate trends.
          </p>
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Cardio RT Bars */}
          <div className="flex flex-col rounded-xl border border-white/8 bg-black/25 p-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="font-medium text-rose-300">Cardio Avg RT</span>
              <span className="font-mono text-zinc-400">
                {cardioSessions.length
                  ? `${cardioSessions[cardioSessions.length - 1].summary.avgReactionTimeMs} ms latest`
                  : '—'}
              </span>
            </div>
            {cardioSessions.length === 0 ? (
              <p className="my-auto text-center text-[11px] text-zinc-500">No Cardio sets yet</p>
            ) : (
              <div className="mt-auto flex h-28 items-end gap-1.5">
                {cardioSessions.map((s) => {
                  const rt = s.summary.avgReactionTimeMs ?? 0;
                  const pct = Math.max(12, Math.min(100, (rt / maxRt) * 100));
                  return (
                    <div
                      key={s.id}
                      className="group flex flex-1 flex-col items-center justify-end gap-1"
                      title={`${rt} ms · ${s.summary.accuracyPct ?? 0}% acc (${s.summary.mode ?? 'pro'})`}
                    >
                      <span className="font-mono text-[9px] text-zinc-500 opacity-0 transition group-hover:opacity-100">
                        {rt}
                      </span>
                      <div
                        className="w-full rounded-t-md bg-rose-400/80 transition group-hover:bg-rose-300"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Awareness Peripheral Hit Rate Bars */}
          <div className="flex flex-col rounded-xl border border-white/8 bg-black/25 p-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px]">
              <span className="font-medium text-violet-300">UFOV Peripheral Hit Rate</span>
              <span className="font-mono text-zinc-400">
                {awarenessSessions.length
                  ? `${awarenessSessions[awarenessSessions.length - 1].summary.peripheralHitRatePct}% latest`
                  : '—'}
              </span>
            </div>
            {awarenessSessions.length === 0 ? (
              <p className="my-auto text-center text-[11px] text-zinc-500">No Awareness sets yet</p>
            ) : (
              <div className="mt-auto flex h-28 items-end gap-1.5">
                {awarenessSessions.map((s) => {
                  const rate = s.summary.peripheralHitRatePct ?? 0;
                  const pct = Math.max(10, Math.min(100, rate));
                  return (
                    <div
                      key={s.id}
                      className="group flex flex-1 flex-col items-center justify-end gap-1"
                      title={`${rate}% peripheral hit rate`}
                    >
                      <span className="font-mono text-[9px] text-zinc-500 opacity-0 transition group-hover:opacity-100">
                        {rate}%
                      </span>
                      <div
                        className="w-full rounded-t-md bg-violet-400/80 transition group-hover:bg-violet-300"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
