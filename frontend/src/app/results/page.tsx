"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Download, Zap } from "lucide-react";
import dynamic from "next/dynamic";
import type { AnalysisData } from "@/types/analysis";
import SummaryCard from "@/components/SummaryCard";
import EntryPointCard from "@/components/EntryPointCard";
import ExecutionFlowCard from "@/components/ExecutionFlowCard";
import ArchitectureTree from "@/components/ArchitectureTree";
import AnalysisInsights from "@/components/AnalysisInsights";
import SourceOfTruthBadges from "@/components/SourceOfTruthBadges";
import FileAnalysisModal from "@/components/FileAnalysisModal";
import type { CriticalFileDetail } from "@/types/analysis";

// Dynamic import for React Flow (SSR-incompatible)
const DependencyGraphView = dynamic(
  () => import("@/components/DependencyGraph"),
  { ssr: false, loading: () => (
    <div className="flex h-full items-center justify-center text-white/30">
      Loading dependency graph...
    </div>
  )}
);

export default function ResultsPage() {
  const router = useRouter();
  const [report, setReport] = useState<AnalysisData | null>(null);
  const [selectedFileDetail, setSelectedFileDetail] = useState<CriticalFileDetail | null>(null);
  const [showTechnicalLabels, setShowTechnicalLabels] = useState(false);
  const [blastTargets, setBlastTargets] = useState<string[]>([]);
  const [blastPulseNonce, setBlastPulseNonce] = useState(0);

  useEffect(() => {
    // Retrieve report from sessionStorage
    const stored = sessionStorage.getItem("analysisReport");
    if (stored) {
      try {
        setReport(JSON.parse(stored));
      } catch {
        router.push("/");
      }
    } else {
      // No report found, redirect to home
      // In dev mode, load mock data for testing
      if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        import("@/data/static_demo.json").then((mock) => {
          setReport(mock.default.data as unknown as AnalysisData);
        });
      } else {
        router.push("/");
      }
    }
  }, [router]);

  if (!report) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
          <span className="text-sm text-slate-500 dark:text-white/40">Loading report...</span>
        </div>
      </div>
    );
  }

  const handleFileClick = (filePath: string) => {
    // Try to find a pre-computed detail from b1_critical_details
    if (report?.b1_critical_details && report.b1_critical_details.length > 0) {
      const detail = report.b1_critical_details.find(d => 
        d.file.toLowerCase() === filePath.toLowerCase() || 
        d.file.toLowerCase().endsWith(filePath.toLowerCase()) ||
        filePath.toLowerCase().endsWith(d.file.toLowerCase())
      );
      
      if (detail) {
        setSelectedFileDetail(detail);
        return;
      }
    }

    // Fallback: synthesize a detail from the file path
    const fileName = filePath.split("/").pop() || filePath;
    setSelectedFileDetail({
      file: filePath,
      description: `Critical infrastructure file identified during analysis.`,
      processing_flow: [
        `Located at ${filePath}`,
        `${fileName} is marked as critical for the project's execution pipeline`,
        "Review before making changes to dependent modules",
      ],
    });
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] bg-slate-50 transition-colors duration-300 dark:bg-[#07070d]">
      {/* Premium Background Layers */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-animated-gradient opacity-30 mix-blend-multiply dark:opacity-40 dark:mix-blend-screen" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(120,119,198,0.15)_0%,transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.15)_0%,transparent_70%)]" />
        <div className="absolute inset-0 bg-grid-pattern opacity-[0.15] dark:opacity-[0.05]" />
      </div>

      <div className="relative z-10 w-full">
        {/* Top bar */}
      <div className="border-b border-slate-200 bg-white/60 backdrop-blur-sm transition-colors dark:border-white/5 dark:bg-[#0a0a0f]/60 pt-20">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-3">
          <button
            id="back-button"
            onClick={() => router.push("/")}
            className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors dark:text-white/50 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            New Analysis
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowTechnicalLabels((value) => !value)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-all dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
            >
              {showTechnicalLabels ? "Hide Technical Labels" : "Show Technical Labels"}
            </button>
            <button
              id="export-button"
              onClick={() => {
                const blob = new Blob([JSON.stringify(report, null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "devmate-report.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-all dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>
      </div>

      {/* Dashboard grid */}
      <div className="mx-auto max-w-[1400px] px-6 py-6">
        <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <AnalysisInsights report={report} />
          </div>
          <div className="lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 transition-colors dark:border-white/10 dark:bg-[#0d0d14]">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-white/40">
                Source Of Truth
              </h3>
              <SourceOfTruthBadges report={report} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left column — Summary + Entry Point + Folder Tree */}
          <div className="lg:col-span-4 xl:col-span-3 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 transition-colors dark:border-white/10 dark:bg-[#0d0d14]">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-white/40">
                {showTechnicalLabels ? "Module Coverage" : "Analysis Coverage"}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ["[B1]", "Critical Files"],
                  ["[B2]", "Execution Flow"],
                  ["[B3]", "AI Summary"],
                  ["[M1]", "Folder Insights"],
                  ["[M2]", "Entry Point"],
                  ["[M3]", "Dependency Graph"],
                ].map(([code, label]) => (
                  <div
                    key={code}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-center transition-colors dark:border-white/10 dark:bg-white/5"
                  >
                    <div className="font-mono text-xs font-semibold text-slate-700 dark:text-white/80">
                      {showTechnicalLabels ? code : "Included"}
                    </div>
                    <div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-white/50">{label}</div>
                  </div>
                ))}
              </div>
            </div>
            <SummaryCard
              summary={report.b3_summary}
              repoUrl={report.repo_url}
              showTechnicalLabels={showTechnicalLabels}
            />
            <ExecutionFlowCard flow={report.b2_execution_flow} showTechnicalLabels={showTechnicalLabels} />
            <EntryPointCard entry={report.m2_entry} showTechnicalLabels={showTechnicalLabels} />

            <div className="rounded-xl border border-slate-200 bg-white p-5 max-h-[500px] overflow-y-auto transition-colors dark:border-white/10 dark:bg-[#0d0d14]">
              <ArchitectureTree
                folders={report.m1_folders}
                criticalFiles={report.b1_critical}
                onFileClick={handleFileClick}
                showTechnicalLabels={showTechnicalLabels}
              />
            </div>
          </div>

          {/* Right column — Dependency Graph (Hero) */}
          <div className="lg:col-span-8 xl:col-span-9">
            <div className="sticky top-20">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 transition-colors dark:text-white/40">
                  {showTechnicalLabels ? "M3 — Dependency Graph" : "Dependency Graph"}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const impact = report.impact_radius;
                      const targets = impact
                        ? [impact.target_file, ...impact.direct_and_transitive_impacted_files]
                        : [report.m2_entry.file];
                      setBlastTargets(targets.filter(Boolean));
                      setBlastPulseNonce((value) => value + 1);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Predict Blast Radius
                  </button>
                  <span className="text-xs text-slate-400 font-mono transition-colors dark:text-white/60">
                    {report.m3_graph.nodes.length} nodes · {report.m3_graph.edges.length} edges
                  </span>
                </div>
              </div>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="h-[calc(100vh-12rem)] min-h-[500px]"
              >
                <DependencyGraphView
                  graph={report.m3_graph}
                  criticalFiles={report.b1_critical}
                  entryFile={report.m2_entry.file}
                  blastTargets={blastTargets}
                  blastPulseNonce={blastPulseNonce}
                  onFileClick={handleFileClick}
                />
              </motion.div>
            </div>
          </div>
        </div>
        </div>
      </div>

      <FileAnalysisModal
        isOpen={!!selectedFileDetail}
        onClose={() => setSelectedFileDetail(null)}
        detail={selectedFileDetail}
      />
    </div>
  );
}
