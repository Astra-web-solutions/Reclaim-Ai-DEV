"use client";

import React from "react";
import type { Provenance, Stage } from "@/engine/types";

const PROVENANCE_STYLES: Record<Provenance, { label: string; className: string }> = {
  "ai-suggested": {
    label: "AI-suggested",
    className: "bg-violet-50 text-violet-700 border-violet-200",
  },
  confirmed: {
    label: "Confirmed",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  engine: {
    label: "Engine",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  sample: {
    label: "Sample",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  manual: {
    label: "Manual",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export function ProvenanceBadge({ type }: { type: Provenance }) {
  const style = PROVENANCE_STYLES[type];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.className}`}
    >
      {style.label}
    </span>
  );
}

const STAGE_STYLES: Record<Stage, string> = {
  0: "bg-slate-100 text-slate-700 border-slate-200",
  1: "bg-sky-50 text-sky-700 border-sky-200",
  2: "bg-amber-50 text-amber-800 border-amber-200",
  3: "bg-orange-50 text-orange-800 border-orange-200",
  4: "bg-rose-50 text-rose-700 border-rose-200",
};

export function StageBadge({ stage, label }: { stage: Stage; label: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STAGE_STYLES[stage]}`}
    >
      {label}
    </span>
  );
}
