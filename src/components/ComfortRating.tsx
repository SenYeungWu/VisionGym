'use client';

import React from 'react';
import { useVisionGym } from '@/context/VisionGymContext';

interface ComfortRatingProps {
  label?: string;
  value?: number;
  onChange: (rating: number) => void;
}

export function ComfortRating({ label, value, onChange }: ComfortRatingProps) {
  const { t } = useVisionGym();
  const labels = t.common.comfortLabels;

  return (
    <div className="rounded-xl border border-white/10 bg-black/25 p-3">
      <div className="mb-2 flex items-center justify-between text-[11px]">
        <span className="font-medium text-zinc-300">{label ?? t.common.preComfortLabel}</span>
        <span className="font-mono text-zinc-400">
          {value ? `${value}/5 · ${labels[value - 1]}` : t.common.optional}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`rounded-lg border py-1.5 font-mono text-xs font-semibold transition ${
              value === n
                ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-black/30 text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
            }`}
            title={labels[n - 1]}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
