"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Cpu, GitMerge, FileCode2, TerminalSquare } from "lucide-react";
import type { CriticalFileDetail } from "@/types/analysis";

interface FileAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  detail: CriticalFileDetail | null;
}

export default function FileAnalysisModal({ isOpen, onClose, detail }: FileAnalysisModalProps) {
  if (!isOpen || !detail) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 sm:p-6 backdrop-blur-md bg-slate-900/40 dark:bg-[#04040a]/70">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-[-1]"
          onClick={onClose}
        />
        
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white/90 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] backdrop-blur-2xl dark:border-cyan-500/20 dark:bg-[#0a0a14]/90 dark:shadow-[0_20px_60px_-15px_rgba(6,182,212,0.15)]"
        >
          {/* Decorative glowing top line */}
          <div className="absolute left-0 top-0 h-1 w-full bg-linear-to-r from-transparent via-cyan-400 to-transparent opacity-50 dark:via-cyan-400" />
          
          <div className="flex items-center justify-between border-b border-slate-200/50 p-6 dark:border-white/5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/20">
                <FileCode2 className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider">Critical File Analysis</h2>
                <div className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 mt-1.5 px-2 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-100 dark:border-cyan-500/20 inline-block">
                  {detail.file}
                </div>
              </div>
            </div>
            
            <button
              onClick={onClose}
              className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6 md:p-8 space-y-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
            {/* Description Section */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-white/40">
                <Cpu className="h-4 w-4" />
                Purpose Overview
              </h3>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-white/70">
                {detail.description}
              </p>
            </div>

            {/* Processing Flow Section */}
            <div className="space-y-4">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-white/40">
                <GitMerge className="h-4 w-4" />
                Execution Flow
              </h3>
              
              <div className="relative border-l-2 border-slate-200 dark:border-white/10 ml-3 space-y-6">
                {detail.processing_flow.map((step, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 + idx * 0.1 }}
                    className="relative pl-6"
                  >
                    <span className="absolute -left-[9px] top-1 flex h-4 w-4 items-center justify-center rounded-full bg-slate-50 border-2 border-cyan-400 dark:bg-[#0a0a14] dark:border-cyan-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400" />
                    </span>
                    <div className="rounded-xl border border-slate-200/50 bg-slate-50 p-4 transition-colors hover:border-cyan-300/50 hover:bg-white dark:border-white/5 dark:bg-white/[0.02] dark:hover:border-cyan-500/30 dark:hover:bg-cyan-500/5">
                      <div className="flex items-start gap-3">
                        <TerminalSquare className="h-4 w-4 shrink-0 text-slate-400 dark:text-cyan-500 mt-0.5" />
                        <span className="text-sm text-slate-700 dark:text-white/80 font-mono tracking-tight">
                          {step}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
          
          <div className="border-t border-slate-200/50 bg-slate-50 px-6 py-4 dark:border-white/5 dark:bg-[#06060c]">
            <p className="text-center text-xs text-slate-500 dark:text-white/40">
              Deep inspection data provided by DevMate AI Engine
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
