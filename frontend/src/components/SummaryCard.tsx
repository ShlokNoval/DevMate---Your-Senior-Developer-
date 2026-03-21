"use client";

import { motion } from "framer-motion";
import { Brain, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";

interface SummaryCardProps {
  summary: string;
  repoUrl: string;
  showTechnicalLabels?: boolean;
}

export default function SummaryCard({
  summary,
  repoUrl,
  showTechnicalLabels = false,
}: SummaryCardProps) {
  // Extract repo name from URL
  const repoName = repoUrl.split("/").filter(Boolean).slice(-1)[0] || "Repository";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-6 transition-colors dark:border-white/10 dark:bg-gradient-to-br dark:from-[#0d0d14] dark:to-[#0a1628]"
    >
      {/* Decorative gradient */}
      <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-gradient-to-br from-blue-500/10 to-cyan-500/10 blur-3xl" />

      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-purple-500/20 to-blue-500/20 border border-purple-500/20">
              <Brain className="h-4 w-4 text-purple-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 transition-colors dark:text-white/90">
                AI Summary
              </h3>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 transition-colors dark:text-white/30">
                {showTechnicalLabels ? "B3 — Intelligent Analysis" : "Architecture Overview"}
              </span>
            </div>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400 border border-emerald-500/20">
            <Sparkles className="h-3 w-3" />
            AI Generated
          </span>
        </div>

        <h2 className="text-lg font-bold text-slate-900 mb-3 font-mono transition-colors dark:text-white">
          {repoName}
        </h2>

        <div className="prose prose-sm max-w-none prose-slate dark:prose-invert prose-p:my-2 prose-li:my-0 text-slate-600 dark:text-white/60">
          <ReactMarkdown>{summary}</ReactMarkdown>
        </div>
      </div>
    </motion.div>
  );
}
