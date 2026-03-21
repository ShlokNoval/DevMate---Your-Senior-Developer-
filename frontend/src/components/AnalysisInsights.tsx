"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react";
import type { AnalysisData } from "@/types/analysis";

interface AnalysisInsightsProps {
  report: AnalysisData;
}

function buildInsights(report: AnalysisData): string[] {
  const insights: string[] = [];
  const nodeCount = report.m3_graph.nodes.length;
  const edgeCount = report.m3_graph.edges.length;
  const folderCount = report.m1_folders.length;
  const criticalCount = report.b1_critical.length;
  const validationScore = report.deterministic_validation?.score ?? 0;
  const warnings = report.deterministic_validation?.warnings ?? [];

  insights.push(`Detected ${criticalCount} critical files requiring highest review priority.`);
  insights.push(`Dependency graph built with ${nodeCount} nodes and ${edgeCount} edges.`);
  insights.push(`Repository structure includes ${folderCount} folders.`);
  insights.push(`Deterministic validation score is ${validationScore}/100.`);

  if (warnings.length > 0) {
    insights.push(`Validation warning: ${warnings[0]}`);
  }

  return insights.slice(0, 5);
}

export default function AnalysisInsights({ report }: AnalysisInsightsProps) {
  const [expanded, setExpanded] = useState(false);
  const insights = useMemo(() => buildInsights(report), [report]);
  const deepWarnings = report.deterministic_validation?.warnings ?? [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 transition-colors dark:border-white/10 dark:bg-[#0d0d14]">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-white/90">
          <Sparkles className="h-4 w-4 text-cyan-500" />
          Top 5 Important Insights
        </h3>
        <button
          onClick={() => setExpanded((value) => !value)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10"
        >
          {expanded ? (
            <>
              Hide Details <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Show Details <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      <ul className="space-y-2">
        {insights.map((insight) => (
          <li key={insight} className="text-sm text-slate-600 dark:text-white/70">
            • {insight}
          </li>
        ))}
      </ul>

      {expanded && (
        <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Technical Validation Warnings
          </div>
          {deepWarnings.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-white/50">No deterministic warnings detected.</p>
          ) : (
            <ul className="space-y-1">
              {deepWarnings.map((warning) => (
                <li key={warning} className="text-xs text-slate-600 dark:text-white/65">
                  - {warning}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
