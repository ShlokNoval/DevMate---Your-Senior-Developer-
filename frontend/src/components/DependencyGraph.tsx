"use client";

import React, { useCallback, useMemo } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeTypes,
  Handle,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import { useTheme } from "next-themes";
import type { DependencyGraph } from "@/types/analysis";

interface DependencyGraphViewProps {
  graph: DependencyGraph;
  criticalFiles?: string[];
  onFileClick?: (file: string) => void;
}

/** Custom node with dark-mode styling */
const CustomNode = React.memo(
  ({ data }: { data: { label: string; isCritical?: boolean } }) => {
    return (
      <div
        title={data.label}
        className={`relative rounded-lg border px-4 py-2.5 text-sm font-mono shadow-lg transition-all hover:scale-105 whitespace-nowrap ${
          data.isCritical
            ? "border-red-500/20 bg-red-50 text-red-600 shadow-red-500/10 cursor-pointer hover:shadow-red-500/30 dark:border-red-500/50 dark:bg-red-950/50 dark:text-red-300 dark:shadow-red-500/20"
            : "border-slate-200 bg-white text-slate-700 shadow-slate-200/50 dark:border-blue-500/30 dark:bg-[#0f1629] dark:text-blue-200 dark:shadow-blue-500/10"
        }`}
      >
        <Handle
          type="target"
          position={Position.Top}
          className="!bg-cyan-400 !border-none !w-2 !h-2"
        />
        <div className="flex items-center gap-2 max-w-[300px] overflow-hidden overflow-ellipsis">
          {data.isCritical && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
          )}
          <span className="truncate">{data.label}</span>
        </div>
        <Handle
          type="source"
          position={Position.Bottom}
          className="!bg-cyan-400 !border-none !w-2 !h-2"
        />
      </div>
    );
  }
);

CustomNode.displayName = "CustomNode";

const nodeTypes: NodeTypes = {
  default: CustomNode,
};

export default function DependencyGraphView({
  graph,
  criticalFiles = [],
  onFileClick,
}: DependencyGraphViewProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  // Enhance nodes with critical file detection
  const initialNodes: Node[] = useMemo(
    () =>
      graph.nodes.map((node) => ({
        ...node,
        data: {
          ...node.data,
          isCritical: criticalFiles.some((f) =>
            f.toLowerCase().includes(node.data.label.toLowerCase())
          ),
        },
        type: "default",
      })),
    [graph.nodes, criticalFiles]
  );

  const initialEdges: Edge[] = useMemo(
    () =>
      graph.edges.map((edge) => ({
        ...edge,
        style: { stroke: isDark ? "#3b82f6" : "#94a3b8", strokeWidth: 2 },
        labelStyle: { fill: isDark ? "#94a3b8" : "#475569", fontSize: 11, fontWeight: 500 },
        labelBgStyle: { fill: isDark ? "#0f1629" : "#ffffff", fillOpacity: 0.9 },
        labelBgPadding: [6, 4] as [number, number],
        labelBgBorderRadius: 4,
      })),
    [graph.edges, isDark]
  );

  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (node.data.isCritical && onFileClick) {
      const fullPath = criticalFiles.find((f) =>
        f.toLowerCase().includes(node.data.label.toLowerCase())
      );
      if (fullPath) onFileClick(fullPath);
    }
  }, [criticalFiles, onFileClick]);

  return (
    <div className="h-full w-full rounded-xl border border-slate-200 bg-slate-50 overflow-hidden transition-colors dark:border-white/10 dark:bg-[#08080e]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        nodesDraggable={true}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.3}
        maxZoom={2}
        className="!bg-transparent"
      >
        <Background color={isDark ? "#1e293b" : "#cbd5e1"} gap={20} size={1} />
        <Controls
          className="bg-white! border-slate-200! rounded-lg! shadow-sm! dark:bg-[#0f1629]! dark:border-white/10! dark:shadow-lg! [&>button]:bg-white! dark:[&>button]:bg-[#0f1629]! [&>button]:border-slate-200! dark:[&>button]:border-white/10! [&>button]:text-slate-500! dark:[&>button]:text-white/60! [&>button:hover]:bg-slate-100! dark:[&>button:hover]:bg-white/10!"
        />
        <MiniMap
          nodeColor={(node) =>
            node.data?.isCritical ? (isDark ? "#ef4444" : "#f87171") : (isDark ? "#3b82f6" : "#60a5fa")
          }
          maskColor={isDark ? "rgba(0,0,0,0.7)" : "rgba(255,255,255,0.7)"}
          className="bg-slate-100! border-slate-200! rounded-lg! dark:bg-[#0a0a12]! dark:border-white/10!"
        />
      </ReactFlow>
    </div>
  );
}
