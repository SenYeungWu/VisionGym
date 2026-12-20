'use client';

import React from 'react';
import { TrendingUp } from 'lucide-react';
import { BenchmarkRangeBar } from '@/components/BenchmarkRangeBar';
import type { BenchmarkRange } from '@/lib/interpretation';

export type InsightTone = 'sky' | 'amber' | 'emerald' | 'teal' | 'violet' | 'rose';

const BADGE_STYLES: Record<InsightTone, string> = {
  sky: 'border-sky-400/35 bg-sky-500/15 text-sky-200',
  amber: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
  emerald: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  teal: 'border-teal-300/40 bg-teal-400/15 text-teal-100',
  violet: 'border-violet-400/35 bg-violet-500/15 text-violet-200',
  rose: 'border-rose-400/35 bg-rose-500/15 text-rose-200',
};

export interface StationInsightCardProps {
  heading: string;
  badgeLabel?: string;
  badgeTone?: InsightTone;
  takeaway: string;
  detail?: string;
  benchmark?: BenchmarkRange | null;
  benchmarkLabel?: string;
  youLabel?: string;
  benchmarkPrompt?: {
    text: string;
    actionLabel: string;
    onAction: () => void;
  };
  nextStepLabel?: string;
  nextStep?: string;
  footnote?: string;
}

export function StationInsightCard({
  heading,
  badgeLabel,
  badgeTone = 'sky',
  takeaway,
  detail,
  benchmark,
  benchmarkLabel,
  youLabel,
  benchmarkPrompt,
  nextStepLabel,
  nextStep,
  footnote,
}: StationInsightCardProps) {
  return (
    <div className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-3.5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
          <TrendingUp className="h-3.5 w-3.5 text-sky-400" />
          {heading}
        </span>
        {badgeLabel && (
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${BADGE_STYLES[badgeTone]}`}
          >
            {badgeLabel}
          </span>
        )}
      </div>

      <p className="text-xs leading-relaxed text-zinc-200">{takeaway}</p>
      {detail && <p className="text-[11px] leading-relaxed text-emerald-300/95">{detail}</p>}

      {benchmark && benchmarkLabel && youLabel && (
        <BenchmarkRangeBar benchmark={benchmark} label={benchmarkLabel} youLabel={youLabel} />
      )}

      {!benchmark && benchmarkPrompt && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-black/20 px-3 py-2 text-[11px]">
          <span className="text-zinc-400">{benchmarkPrompt.text}</span>
          <button
            type="button"
            onClick={benchmarkPrompt.onAction}
            className="shrink-0 font-medium text-sky-300 underline decoration-sky-400/40 underline-offset-2 transition hover:text-sky-200"
          >
            {benchmarkPrompt.actionLabel}
          </button>
        </div>
      )}

      {nextStep && (
        <div className="rounded-lg border border-sky-400/20 bg-sky-500/8 px-3 py-2 text-[11px]">
          {nextStepLabel && <span className="font-semibold text-sky-300">{nextStepLabel}: </span>}
          <span className="text-zinc-200">{nextStep}</span>
        </div>
      )}

      {footnote && <p className="text-[10px] leading-relaxed text-zinc-500">{footnote}</p>}
    </div>
  );
}
