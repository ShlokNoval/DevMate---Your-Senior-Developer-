"use client";

import { useMemo } from "react";
import ReactFlow, { Background, Controls, Node, Edge, Position } from "reactflow";
import { X, Route, FileCode } from "lucide-react";
import { useTheme } from "next-themes";
import "reactflow/dist/style.css";
import type { B2ExecutionFlow, EntryPoint } from "@/types/analysis";

interface UserflowDiagramModalProps {
  isOpen: boolean;
  onClose: () => void;
  flow?: B2ExecutionFlow;
  entry?: EntryPoint;
}

export default function UserflowDiagramModal({ isOpen, onClose, flow, entry }: UserflowDiagramModalProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const { nodes, edges } = useMemo(() => {
    if (!entry?.boot_flow) return { nodes: [], edges: [] };
    
    const steps = entry.boot_flow.split("->").map(s => s.trim()).filter(Boolean);
    const generatedNodes: Node[] = [];
    const generatedEdges: Edge[] = [];

    steps.forEach((step, index) => {
      const isStart = index === 0;

      generatedNodes.push({
        id: `step-${index}`,
        position: { x: 250, y: index * 120 },
        data: { label: step },
        type: "default",
        style: {
          background: isStart ? (isDark ? "#450a0a" : "#fef2f2") : (isDark ? "#0a0101" : "#ffffff"),
          borderColor: isStart ? (isDark ? "#fca5a5" : "#ef4444") : (isDark ? "#ef4444" : "#dc2626"),
          borderWidth: isStart ? 2 : 1,
          color: isDark ? "#fca5a5" : "#991b1b",
          borderRadius: "8px",
          padding: "10px 20px",
          fontFamily: "monospace",
          fontSize: "12px",
          boxShadow: isDark ? "0 4px 6px -1px rgb(239 68 68 / 0.1)" : "0 4px 6px -1px rgb(239 68 68 / 0.15)",
        },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
      });

      if (index > 0) {
        generatedEdges.push({
          id: `edge-${index - 1}-${index}`,
          source: `step-${index - 1}`,
          target: `step-${index}`,
          type: "smoothstep",
          animated: true,
          style: { stroke: isDark ? "#ef4444" : "#dc2626", strokeWidth: 2.5 },
        });
      }
    });

    return { nodes: generatedNodes, edges: generatedEdges };
  }, [entry?.boot_flow, isDark]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pb-20">
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity dark:bg-black/80"
        onClick={onClose}
      />

      <div className="relative flex h-[85vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all dark:border-red-500/20 dark:bg-[#0a0101]">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/20 text-orange-500 border border-orange-500/30">
              <Route className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-800 dark:text-white/90">
                Userflow / Execution Path
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 dark:text-white/50">
                Visualizing runtime sequence for {entry?.file}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors dark:hover:bg-red-500/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-50 dark:bg-transparent">
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 bg-white p-6 overflow-y-auto dark:border-white/5 dark:bg-[#050000]">
            <div className="mb-6">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-red-400/50 mb-3">
                Flow Explanation
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed dark:text-white/70">
                {flow?.explanation || "Execution flow details unavailable."}
              </p>
            </div>
            
            <div>
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-red-400/50 mb-3">
                Entry Target
              </h3>
              <div className="flex items-center gap-2 rounded-md border border-orange-500/20 bg-orange-50 px-3 py-2 dark:bg-orange-950/20">
                <FileCode className="h-4 w-4 text-orange-400" />
                <span className="font-mono text-xs text-orange-700 dark:text-orange-300">
                  {entry?.file}
                </span>
              </div>
            </div>
          </div>

          <div className="flex-1 relative bg-white dark:bg-[#0a0101]">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              fitView
              fitViewOptions={{ padding: 0.3 }}
              minZoom={0.2}
              maxZoom={2}
            >
              <Background color={isDark ? "#ef4444" : "#dc2626"} gap={16} size={1} />
              <Controls 
                className="bg-white! border-slate-200! rounded-lg! shadow-sm! dark:bg-[#0a0101]! dark:border-red-500/20! [&>button]:bg-white! dark:[&>button]:bg-[#0a0101]! [&>button]:border-slate-200! dark:[&>button]:border-red-500/20! [&>button]:text-slate-500! dark:[&>button]:text-red-400!"
              />
            </ReactFlow>
          </div>
        </div>
      </div>
    </div>
  );
}
