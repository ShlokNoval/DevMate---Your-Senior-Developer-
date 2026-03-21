"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Zap,
  GitBranch,
  Network,
  Shield,
  FileSearch,
  Cpu,
  ArrowRight,
  Sparkles,
  Globe,
  ChevronRight,
} from "lucide-react";
import GitHubInput from "@/components/GitHubInput";
import LiveTerminal from "@/components/LiveTerminal";
import ParticleNetwork from "@/components/ParticleNetwork";
import FloatingCode from "@/components/FloatingCode";
import { useAnalysis } from "@/hooks/useAnalysis";
import { useEffect } from "react";

const features = [
  {
    icon: FileSearch,
    label: "Folder Analysis",
    code: "M1",
    desc: "Understand every directory's purpose in plain English",
    color: "text-blue-400",
    borderColor: "border-blue-500/20",
    bgColor: "from-blue-500/10 to-blue-600/5",
    iconBg: "bg-blue-500/10",
  },
  {
    icon: Zap,
    label: "Entry Detection",
    code: "M2",
    desc: "Auto-detect application boot sequence and startup flow",
    color: "text-emerald-400",
    borderColor: "border-emerald-500/20",
    bgColor: "from-emerald-500/10 to-emerald-600/5",
    iconBg: "bg-emerald-500/10",
  },
  {
    icon: Network,
    label: "Dependency Map",
    code: "M3",
    desc: "Interactive node graph showing how files connect",
    color: "text-cyan-400",
    borderColor: "border-cyan-500/20",
    bgColor: "from-cyan-500/10 to-cyan-600/5",
    iconBg: "bg-cyan-500/10",
  },
  {
    icon: Shield,
    label: "Critical Files",
    code: "B1",
    desc: "Flag mission-critical code like auth, DB, and configs",
    color: "text-rose-400",
    borderColor: "border-rose-500/20",
    bgColor: "from-rose-500/10 to-rose-600/5",
    iconBg: "bg-rose-500/10",
  },
  {
    icon: GitBranch,
    label: "Execution Flow",
    code: "B2",
    desc: "Trace request paths: Route → Controller → Service → DB",
    color: "text-amber-400",
    borderColor: "border-amber-500/20",
    bgColor: "from-amber-500/10 to-amber-600/5",
    iconBg: "bg-amber-500/10",
  },
  {
    icon: Cpu,
    label: "AI Summary",
    code: "B3",
    desc: "LLM-powered overview of tech stack and architecture",
    color: "text-violet-400",
    borderColor: "border-violet-500/20",
    bgColor: "from-violet-500/10 to-violet-600/5",
    iconBg: "bg-violet-500/10",
  },
];

const stats = [
  { value: "< 60s", label: "Analysis Time" },
  { value: "40K+", label: "Lines Supported" },
  { value: "6", label: "Intelligence Modules" },
  { value: "0", label: "Hallucinations" },
];

export default function HomePage() {
  const router = useRouter();
  const { phase, logs, report, error, startAnalysis } = useAnalysis();

  useEffect(() => {
    if (phase === "complete" && report) {
      sessionStorage.setItem("analysisReport", JSON.stringify(report));
      const timeout = setTimeout(() => {
        router.push("/results");
      }, 800);
      return () => clearTimeout(timeout);
    }
  }, [phase, report, router]);

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
      {/* ── Dynamic background layers ── */}
      <div className="absolute inset-0 bg-slate-50 transition-colors duration-300 dark:bg-[#050510]" />

      {/* Particle network — interactive canvas */}
      <ParticleNetwork className="z-0 opacity-60 dark:opacity-100" particleCount={90} connectionDistance={140} mouseRadius={180} />

      {/* Premium Aurora Background */}
      <div className="absolute top-0 inset-x-0 h-[800px] overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[60%] h-[70%] rounded-full bg-gradient-to-br from-indigo-400/30 to-fuchsia-400/30 dark:from-indigo-600/20 dark:to-purple-900/40 blur-[120px] mix-blend-multiply dark:mix-blend-screen animate-pulse duration-[8000ms]" />
        <div className="absolute top-[10%] right-[10%] w-[50%] h-[60%] rounded-full bg-gradient-to-bl from-cyan-300/30 to-blue-400/30 dark:from-cyan-500/20 dark:to-blue-600/20 blur-[100px] mix-blend-multiply dark:mix-blend-screen animate-pulse duration-[10000ms] delay-1000" />
      </div>

      {/* Floating code snippets */}
      <FloatingCode className="z-[1]" />

      {/* Grid pattern */}
      <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none z-[1]" />

      {/* ── Main Content ── */}
      <div className="relative z-10 mx-auto max-w-5xl px-6 pt-32 pb-20">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex justify-center mb-8"
        >
          <div className="inline-flex items-center gap-2.5 rounded-full border border-cyan-500/20 bg-cyan-500/5 pl-3 pr-4 py-1.5 backdrop-blur-sm">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400/10">
              <Sparkles className="h-3 w-3 text-cyan-400" />
            </span>
            <span className="text-xs font-medium text-cyan-600 tracking-wide dark:text-cyan-300/90">
              Your senior developer
            </span>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="text-center mb-6"
        >
          <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-[1.1]">
            <span className="text-slate-900 transition-colors dark:text-white">Understand any</span>
            <br />
            <span className="relative inline-block mt-2">
              <span className="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-500 dark:from-blue-400 dark:via-cyan-300 dark:to-blue-400 bg-clip-text text-transparent">
                codebase instantly
              </span>
              {/* Underline glow */}
              <span className="absolute -bottom-2 left-0 right-0 h-px bg-gradient-to-r from-transparent via-blue-500/40 dark:via-cyan-400/50 to-transparent" />
            </span>
          </h1>
        </motion.div>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="text-center text-base sm:text-lg text-slate-500 max-w-xl mx-auto mb-10 leading-relaxed transition-colors dark:text-white/35"
        >
          Paste a GitHub URL. Our AI clones, parses ASTs, and maps every dependency — revealing architecture in{" "}
          <span className="text-cyan-600 font-medium dark:text-cyan-400/70">under 60 seconds</span>.
        </motion.p>

        {/* Stats bar */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex justify-center gap-8 sm:gap-12 mb-12"
        >
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-xl sm:text-2xl font-bold text-slate-800 font-mono transition-colors dark:text-white/90">{stat.value}</div>
              <div className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-widest mt-1 transition-colors dark:text-white/30">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* GitHub Input */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mb-8"
        >
          <GitHubInput
            onSubmit={startAnalysis}
            isLoading={phase === "streaming"}
            disabled={phase === "streaming"}
          />
        </motion.div>

        {/* Error */}
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mb-6 mx-auto max-w-2xl rounded-xl border border-red-500/20 bg-red-950/20 px-4 py-3 text-center text-sm text-red-400 backdrop-blur-sm"
          >
            {error}
          </motion.div>
        )}

        {/* Live Terminal */}
        {(phase === "streaming" || logs.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-12"
          >
            <LiveTerminal logs={logs} isActive={phase === "streaming"} />
          </motion.div>
        )}

        {/* ── Features Section ── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
        >
          {/* Section header */}
          <div className="flex items-center gap-3 mb-6">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-slate-200 dark:to-white/10 transition-colors" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-white/25 transition-colors">
              Intelligence Modules
            </span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-slate-200 dark:to-white/10 transition-colors" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feature, index) => (
              <motion.div
                key={feature.code}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 + index * 0.08 }}
                className={`group relative rounded-2xl border ${feature.borderColor} bg-white/40 dark:bg-black/20 bg-gradient-to-br ${feature.bgColor} p-6 backdrop-blur-md transition-all duration-300 hover:border-slate-300 dark:hover:border-white/20 hover:shadow-xl hover:shadow-blue-500/5 hover:-translate-y-1`}
              >
                {/* Feature code badge */}
                <div className="absolute top-4 right-4">
                  <span className={`text-[10px] font-bold font-mono ${feature.color} opacity-40 group-hover:opacity-80 transition-opacity`}>
                    {feature.code}
                  </span>
                </div>

                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${feature.iconBg} border border-white/5 mb-3`}>
                  <feature.icon className={`h-5 w-5 ${feature.color}`} />
                </div>

                <h3 className="text-sm font-semibold text-slate-800 mb-2 transition-colors dark:text-white/90 dark:group-hover:text-white">
                  {feature.label}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed transition-colors dark:text-white/40 dark:group-hover:text-white/60">
                  {feature.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* ── How It Works ── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.8 }}
          className="mt-16"
        >
          <div className="flex items-center gap-3 mb-8">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent to-slate-200 dark:to-white/10 transition-colors" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 dark:text-white/25 transition-colors">
              How It Works
            </span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent to-slate-200 dark:to-white/10 transition-colors" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Paste URL",
                desc: "Enter any public GitHub repository URL",
                icon: Globe,
                color: "text-blue-400",
              },
              {
                step: "02",
                title: "AI Analyzes",
                desc: "Ephemeral clone → AST parsing → LLM reasoning",
                icon: Cpu,
                color: "text-cyan-400",
              },
              {
                step: "03",
                title: "Explore Results",
                desc: "Interactive graphs, summaries, and architecture maps",
                icon: Network,
                color: "text-violet-400",
              },
            ].map((item, index) => (
              <div key={item.step} className="relative text-center">
                {/* Connecting line */}
                {index < 2 && (
                  <div className="hidden sm:block absolute top-8 -right-3 w-6">
                    <ChevronRight className="h-4 w-4 text-white/10" />
                  </div>
                )}

                <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white mb-4 transition-colors dark:border-white/6 dark:bg-white/2">
                  <item.icon className={`h-7 w-7 ${item.color}`} />
                </div>
                <div className="text-[10px] font-mono text-slate-400 mb-1 transition-colors dark:text-white/20">STEP {item.step}</div>
                <h4 className="text-sm font-semibold text-slate-800 mb-1 transition-colors dark:text-white/80">{item.title}</h4>
                <p className="text-xs text-slate-500 transition-colors dark:text-white/30">{item.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
