"use client";

import { motion } from "framer-motion";
import { Play, FileCode, ArrowRight } from "lucide-react";
import type { EntryPoint } from "@/types/analysis";

interface EntryPointCardProps {
  entry: EntryPoint;
  showTechnicalLabels?: boolean;
}

export default function EntryPointCard({
  entry,
  showTechnicalLabels = false,
}: EntryPointCardProps) {
  // Parse boot_flow string into steps
  const steps = entry.boot_flow
    .split("->")
    .map((step) => step.trim())
    .filter(Boolean);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-6 transition-colors dark:border-white/10 dark:bg-gradient-to-br dark:from-[#0d0d14] dark:to-[#0a1628]"
    >
      {/* Decorative gradient */}
      <div className="absolute -left-12 -bottom-12 h-40 w-40 rounded-full bg-gradient-to-br from-green-500/10 to-cyan-500/10 blur-3xl" />

      <div className="relative">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/20">
              <Play className="h-4 w-4 text-green-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 transition-colors dark:text-white/90">
                Entry Point
              </h3>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 transition-colors dark:text-white/30">
                {showTechnicalLabels ? "M2 — Boot Sequence" : "Startup Path"}
              </span>
            </div>
          </div>
        </div>

        {/* Entry file */}
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-500/20 bg-green-950/20 px-3 py-2">
          <FileCode className="h-4 w-4 text-green-400" />
          <span className="font-mono text-sm text-green-300">{entry.file}</span>
        </div>

        {/* Boot flow steps */}
        <div className="space-y-0">
          {steps.map((step, index) => (
            <div key={index} className="flex items-start gap-2">
              {/* Step indicator */}
              <div className="flex flex-col items-center shrink-0 mt-1">
                <div
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                    index === 0
                      ? "bg-green-500/20 text-green-600 border border-green-500/30 dark:text-green-400"
                      : "bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/5 dark:text-white/40 dark:border-white/10"
                  }`}
                >
                  {index + 1}
                </div>
                {index < steps.length - 1 && (
                  <div className="h-4 w-px bg-slate-200 my-0.5 transition-colors dark:bg-white/10" />
                )}
              </div>
              <span className="text-xs text-slate-600 pt-0.5 leading-relaxed transition-colors dark:text-white/60">
                {step}
              </span>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
