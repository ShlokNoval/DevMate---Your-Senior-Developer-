"use client";

import { useMemo, useState } from "react";
import ReactFlow, { Background, Controls, Node, Edge, Position } from "reactflow";
import { X, FolderTree, Info } from "lucide-react";
import { useTheme } from "next-themes";
import "reactflow/dist/style.css";
import type { FolderInfo } from "@/types/analysis";

interface ArchitectureDiagramModalProps {
  isOpen: boolean;
  onClose: () => void;
  folders: FolderInfo[];
}

export default function ArchitectureDiagramModal({ isOpen, onClose, folders }: ArchitectureDiagramModalProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [showAll, setShowAll] = useState(false);

  const { nodes, edges } = useMemo(() => {
    if (!folders || folders.length === 0) return { nodes: [], edges: [] };

    // Process folders to build a structural tree
    const generatedNodes: Node[] = [];
    const generatedEdges: Edge[] = [];
    
    // Calculate folder depths
    const levels = new Map<number, typeof folders>();
    let maxDepth = 0;

    folders.forEach(folder => {
      const depth = folder.path.split("/").filter(Boolean).length;
      if (!levels.has(depth)) levels.set(depth, []);
      levels.get(depth)!.push(folder);
      if (depth > maxDepth) maxDepth = depth;
    });

    // We assume the lowest depth is root
    // To position them nicely, we space elements evenly on each level
    levels.forEach((items, depth) => {
      // Find valid parent for edges
      items.forEach((item, index) => {
        const parts = item.path.split("/").filter(Boolean);
        const folderName = parts[parts.length - 1] || item.path;
        
        // Spacing logic
        const levelWidth = items.length * 250;
        const xOffset = -levelWidth / 2 + (index * 250) + 125;
        const yOffset = depth * 150;

        generatedNodes.push({
          id: item.path,
          position: { x: xOffset, y: yOffset },
          data: { label: folderName },
          type: "default",
          style: {
            background: isDark ? "#0a0101" : "#ffffff",
            borderColor: isDark ? "#f97316" : "#f59e0b", // Amber/Orange theme for folders
            borderWidth: 1.5,
            color: isDark ? "#fdba74" : "#b45309",
            borderRadius: "6px",
            padding: "8px 16px",
            fontFamily: "monospace",
            fontSize: "12px",
            minWidth: "150px",
            boxShadow: isDark ? "0 4px 6px -1px rgb(245 158 11 / 0.1)" : "0 4px 6px -1px rgb(245 158 11 / 0.15)",
          },
          sourcePosition: Position.Bottom,
          targetPosition: Position.Top,
        });

        // Try to find a parent edge
        if (depth > 1) {
          // Find the most immediate parent by finding the longest prefix path in the folders list
          const parentPaths = folders
            .map(f => f.path)
            .filter(p => item.path.startsWith(p) && p !== item.path)
            .sort((a, b) => b.length - a.length);
          
          if (parentPaths.length > 0) {
            const directParent = parentPaths[0];
            generatedEdges.push({
              id: `edge-${directParent}-${item.path}`,
              source: directParent,
              target: item.path,
              type: "smoothstep",
              style: { stroke: isDark ? "#fb923c" : "#f59e0b", strokeWidth: 1.5 },
            });
          }
        }
      });
    });

    return { nodes: generatedNodes, edges: generatedEdges };
  }, [folders, isDark]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 pb-20">
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity dark:bg-black/80"
        onClick={onClose}
      />

      <div className="relative flex h-[85vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl transition-all dark:border-orange-500/20 dark:bg-[#0a0101]">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/20 text-orange-500 border border-orange-500/30">
              <FolderTree className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-slate-800 dark:text-white/90">
                Architectural Breakdown
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 dark:text-white/50">
                Hierarchical filesystem distribution
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors dark:hover:bg-orange-500/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden bg-slate-50 dark:bg-transparent">
          <div className="w-full md:w-80 border-b md:border-b-0 md:border-r border-slate-200 bg-white p-6 overflow-y-auto dark:border-white/5 dark:bg-[#050000]">
            <div className="mb-6">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-orange-400/50 mb-3">
                Repository Architecture
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed dark:text-white/70">
                This diagram maps the macro-level organizational architecture of the repository derived from the intelligent backend engine.
              </p>
            </div>
            
            <div className="space-y-3">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-orange-400/50 mb-3">
                Submodules ({folders.length})
              </h3>
              {(showAll ? folders : folders.slice(0, 10)).map((folder, i) => (
                <div key={i} className="rounded-md border border-orange-500/10 bg-orange-50/50 p-2 dark:bg-orange-950/20">
                  <div className="font-mono text-xs text-orange-700 dark:text-orange-300 truncate font-semibold mb-1">
                    {folder.path}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-white/50 leading-snug">
                    {folder.description}
                  </div>
                </div>
              ))}
              {!showAll && folders.length > 10 && (
                <button 
                  onClick={() => setShowAll(true)}
                  className="w-full rounded-md py-2 text-center text-[10px] font-bold uppercase tracking-wider text-orange-600 hover:bg-orange-500/10 transition-colors dark:text-orange-500/70 dark:hover:bg-orange-500/20 dark:hover:text-orange-400"
                >
                  + Show {folders.length - 10} more directories...
                </button>
              )}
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
              <Background color={isDark ? "#f97316" : "#f59e0b"} gap={16} size={1} style={{ opacity: isDark ? 0.1 : 0.05 }} />
              <Controls 
                className="bg-white! border-slate-200! rounded-lg! shadow-sm! dark:bg-[#0a0101]! dark:border-orange-500/20! [&>button]:bg-white! dark:[&>button]:bg-[#0a0101]! [&>button]:border-slate-200! dark:[&>button]:border-orange-500/20! [&>button]:text-slate-500! dark:[&>button]:text-orange-400!"
              />
            </ReactFlow>
          </div>
        </div>
      </div>
    </div>
  );
}
