"use client";

import { motion } from "framer-motion";
import { GitBranch, Route } from "lucide-react";
import ReactMarkdown from "react-markdown";
import type { B2ExecutionFlow } from "@/types/analysis";

interface ExecutionFlowCardProps {
  flow?: B2ExecutionFlow;
  showTechnicalLabels?: boolean;
}

export default function ExecutionFlowCard({
  flow,
  showTechnicalLabels = false,
}: ExecutionFlowCardProps) {
  const entry = flow?.entry || "Not detected";
  const stepCount = typeof flow?.step_count === "number" ? flow.step_count : 0;
  const explanation = flow?.explanation || "Execution flow unavailable.";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-6 transition-colors dark:border-white/10 dark:bg-gradient-to-br dark:from-[#0d0d14] dark:to-[#0a1628]"
    >
      <div className="absolute -right-12 -bottom-12 h-40 w-40 rounded-full bg-gradient-to-br from-amber-500/10 to-orange-500/10 blur-3xl" />

      <div className="relative">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/20 bg-gradient-to-br from-amber-500/20 to-orange-500/20">
              <GitBranch className="h-4 w-4 text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 transition-colors dark:text-white/90">
                Execution Flow
              </h3>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 transition-colors dark:text-white/30">
                {showTechnicalLabels ? "B2 — Runtime Path" : "Runtime Path"}
              </span>
            </div>
          </div>
          <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-600 dark:text-amber-400">
            {stepCount} steps
          </span>
        </div>

        <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-50 px-3 py-2 dark:bg-amber-950/20">
          <Route className="h-4 w-4 text-amber-500" />
          <span className="font-mono text-sm text-amber-700 dark:text-amber-300">{entry}</span>
        </div>

        <div className="prose prose-sm max-w-none prose-slate dark:prose-invert prose-p:my-2 prose-li:my-0 text-slate-600 dark:text-white/60">
          <ReactMarkdown>{explanation}</ReactMarkdown>
        </div>
      </div>
    </motion.div>
  );
}
