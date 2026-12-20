'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info } from 'lucide-react';

export interface StationGuideCardProps {
  title: string;
  benefit: string;
  contextNote?: string;
  extraNote?: string;
  expectation?: string;
  defaultOpen?: boolean;
}

export function StationGuideCard({
  title,
  benefit,
  contextNote,
  extraNote,
  expectation,
  defaultOpen = false,
}: StationGuideCardProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-sky-400/20 bg-sky-500/5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
      >
        <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
          <Info className="h-3.5 w-3.5 shrink-0" />
          {title}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-sky-300" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-sky-300" />
        )}
      </button>
      {open && (
        <div className="space-y-1.5 border-t border-sky-400/15 px-3.5 pb-3 pt-2 text-[11px] leading-relaxed text-zinc-300">
          <p>{benefit}</p>
          {contextNote && <p className="font-medium text-sky-200/95">{contextNote}</p>}
          {extraNote && <p className="text-amber-200/90">{extraNote}</p>}
          {expectation && <p className="text-zinc-400">{expectation}</p>}
        </div>
      )}
    </div>
  );
}
