"use client";

import type { AnalysisData } from "@/types/analysis";

interface SourceOfTruthBadgesProps {
  report: AnalysisData;
}

export default function SourceOfTruthBadges({ report }: SourceOfTruthBadgesProps) {
  const source = report.gateway_meta?.source || "unknown";
  const sourceLabel =
    source === "hot-cache"
      ? "Hot Cache"
      : source === "neondb-cache"
        ? "NeonDB"
        : source === "ai-engine"
          ? "Fresh AI"
          : "Unknown Source";

  const cacheLabel = report.gateway_meta?.cache_hit ? "Cache Hit" : "Cache Miss";
  const validationScore = report.deterministic_validation?.score ?? 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-medium text-cyan-700 dark:text-cyan-300">
        Source: {sourceLabel}
      </span>
      <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
        {cacheLabel}
      </span>
      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        Validation: {validationScore}/100
      </span>
    </div>
  );
}
