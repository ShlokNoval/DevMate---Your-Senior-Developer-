"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Terminal as TerminalIcon } from "lucide-react";
import type { SSEEvent } from "@/types/analysis";
import { soundEngine } from "@/utils/sounds";

interface LiveTerminalProps {
  logs: SSEEvent[];
  isActive?: boolean;
}

const typeColorMap: Record<string, string> = {
  system: "text-green-400",
  ai: "text-red-400",
  progress: "text-yellow-400",
  complete: "text-emerald-400",
  error: "text-red-500",
};

const typePrefixMap: Record<string, string> = {
  system: "SYSTEM",
  ai: "AI",
  progress: "PROGRESS",
  complete: "DONE",
  error: "ERROR",
};

export default function LiveTerminal({ logs, isActive = false }: LiveTerminalProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  useEffect(() => {
    if (isActive) {
      soundEngine.startWhir();
    } else {
      soundEngine.stopWhir();
    }
    return () => soundEngine.stopWhir();
  }, [isActive]);

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Terminal header */}
      <div className="flex items-center gap-2 rounded-t-xl border border-b-0 border-slate-200 bg-slate-100 px-4 py-2.5 transition-colors dark:border-white/10 dark:bg-[#0d0d14]">
        <div className="flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-red-400 dark:bg-red-500/80" />
          <span className="h-3 w-3 rounded-full bg-yellow-400 dark:bg-yellow-500/80" />
          <span className="h-3 w-3 rounded-full bg-green-400 dark:bg-green-500/80" />
        </div>
        <div className="flex items-center gap-2 ml-3">
          <TerminalIcon className="h-3.5 w-3.5 text-slate-500 dark:text-white/40" />
          <span className="text-xs font-mono text-slate-500 transition-colors dark:text-white/40">devmate — analysis</span>
        </div>
        {isActive && (
          <span className="ml-auto flex items-center gap-1.5 text-xs text-green-400">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
            </span>
            Live
          </span>
        )}
      </div>

      {/* Terminal body */}
      <div
        ref={scrollRef}
        className="h-64 overflow-y-auto rounded-b-xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm scrollbar-thin scrollbar-track-transparent scrollbar-thumb-slate-200 transition-colors dark:border-white/10 dark:bg-[#08080e] dark:scrollbar-thumb-white/10"
      >
        {logs.length === 0 && (
          <div className="flex h-full items-center justify-center text-slate-400 transition-colors dark:text-white/20">
            <span>Awaiting analysis...</span>
          </div>
        )}

        <AnimatePresence>
          {logs.map((log, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="py-0.5"
            >
              <span className="text-slate-400 mr-2 transition-colors dark:text-white/30">{">"}</span>
              <span className={`font-bold ${typeColorMap[log.type] || "text-slate-500 dark:text-white/60"}`}>
                [{typePrefixMap[log.type] || log.type.toUpperCase()}]
              </span>
              <span className="text-slate-700 ml-2 transition-colors dark:text-white/80">{log.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Blinking cursor */}
        {isActive && (
          <div className="py-0.5">
            <span className="text-slate-400 mr-2 transition-colors dark:text-white/30">{">"}</span>
            <span className="inline-block w-2 h-4 bg-red-500 animate-pulse dark:bg-red-400" />
          </div>
        )}
      </div>
    </div>
  );
}
