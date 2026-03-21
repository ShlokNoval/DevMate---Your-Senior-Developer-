"use client";

import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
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

  insights.push(`Detected ${criticalCount} critical files requiring highest review priority.`);
  insights.push(`Dependency graph built with ${nodeCount} nodes and ${edgeCount} edges.`);
  insights.push(`Repository structure includes ${folderCount} folders.`);

  return insights.slice(0, 5);
}

export default function AnalysisInsights({ report }: AnalysisInsightsProps) {
  const insights = useMemo(() => buildInsights(report), [report]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 transition-colors dark:border-white/10 dark:bg-[#0a0101]">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-white/90">
          <Sparkles className="h-4 w-4 text-red-500" />
          Top Important Insights
        </h3>
      </div>

      <ul className="space-y-2">
        {insights.map((insight) => (
          <li key={insight} className="text-sm text-slate-600 dark:text-white/70">
            • {insight}
          </li>
        ))}
      </ul>
    </div>
  );
}
