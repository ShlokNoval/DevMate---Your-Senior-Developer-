"use client";

import React, { useCallback, useMemo, useState } from "react";
import ReactFlow, {
  MarkerType,
  Background,
  Controls,
  MiniMap,
  type Node,
  type Edge,
  type NodeTypes,
  Handle,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import { useTheme } from "next-themes";
import { Layers } from "lucide-react";
import type { DependencyGraph } from "@/types/analysis";

interface DependencyGraphViewProps {
  graph: DependencyGraph;
  criticalFiles?: string[];
  onFileClick?: (file: string) => void;
}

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
        <Handle type="target" position={Position.Top} className="!bg-cyan-400 !border-none !w-2 !h-2" />
        <div className="flex items-center gap-2 max-w-[300px] overflow-hidden overflow-ellipsis">
          {data.isCritical && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
          )}
          <span className="truncate">{data.label}</span>
        </div>
        <Handle type="source" position={Position.Bottom} className="!bg-cyan-400 !border-none !w-2 !h-2" />
      </div>
    );
  }
);

CustomNode.displayName = "CustomNode";

const nodeTypes: NodeTypes = {
  default: CustomNode,
};

function moduleFromLabel(label: string): string {
  const normalized = String(label || "").replace(/^\//, "");
  const first = normalized.split("/")[0];
  return first || "root";
}

export default function DependencyGraphView({ graph, criticalFiles = [], onFileClick }: DependencyGraphViewProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [collapsedModules, setCollapsedModules] = useState<Set<string>>(new Set());

  const modules = useMemo(() => {
    const values = new Set<string>();
    for (const node of graph.nodes) {
      values.add(moduleFromLabel(node.data.label));
    }
    return Array.from(values).sort((left, right) => left.localeCompare(right));
  }, [graph.nodes]);

  const toggleModule = useCallback((moduleName: string) => {
    setCollapsedModules((previous) => {
      const next = new Set(previous);
      if (next.has(moduleName)) {
        next.delete(moduleName);
      } else {
        next.add(moduleName);
      }
      return next;
    });
  }, []);

  const displayGraph = useMemo(() => {
    const nodeById = new Map(graph.nodes.map((node) => [String(node.id), node]));

    const toDisplayId = (node: Node): string => {
      const moduleName = moduleFromLabel(node.data.label);
      if (collapsedModules.has(moduleName)) {
        return `cluster:${moduleName}`;
      }
      return String(node.id);
    };

    const displayNodeMap = new Map<string, Node>();

    for (const node of graph.nodes) {
      const moduleName = moduleFromLabel(node.data.label);
      const displayId = toDisplayId(node as unknown as Node);

      if (displayId.startsWith("cluster:")) {
        displayNodeMap.set(displayId, {
          id: displayId,
          type: "default",
          position: { x: 0, y: 0 },
          data: {
            label: `${moduleName}/ (collapsed)`,
            isCritical: criticalFiles.some((item) => item.toLowerCase().includes(moduleName.toLowerCase())),
          },
        });
      } else {
        displayNodeMap.set(displayId, {
          id: String(node.id),
          type: "default",
          position: { x: 0, y: 0 },
          data: {
            label: node.data.label,
            isCritical: criticalFiles.some((item) =>
              item.toLowerCase().includes(String(node.data.label).toLowerCase())
            ),
          },
        });
      }
    }

    const edgeAccumulator = new Map<string, { source: string; target: string; weight: number }>();
    for (const edge of graph.edges) {
      const sourceNode = nodeById.get(String(edge.source));
      const targetNode = nodeById.get(String(edge.target));
      if (!sourceNode || !targetNode) continue;

      const mappedSource = toDisplayId(sourceNode as unknown as Node);
      const mappedTarget = toDisplayId(targetNode as unknown as Node);
      if (mappedSource === mappedTarget) continue;

      const key = `${mappedSource}->${mappedTarget}`;
      const existing = edgeAccumulator.get(key);
      if (existing) {
        existing.weight += 1;
      } else {
        edgeAccumulator.set(key, { source: mappedSource, target: mappedTarget, weight: 1 });
      }
    }

    const groupedNodes = new Map<string, Node[]>();
    for (const node of displayNodeMap.values()) {
      const moduleName = moduleFromLabel(String(node.data?.label || ""));
      if (!groupedNodes.has(moduleName)) groupedNodes.set(moduleName, []);
      groupedNodes.get(moduleName)?.push(node);
    }

    const orderedModules = Array.from(groupedNodes.keys()).sort((left, right) => left.localeCompare(right));
    const laidOutNodes: Node[] = [];

    orderedModules.forEach((moduleName, moduleIndex) => {
      const list = groupedNodes.get(moduleName) || [];
      list.sort((left, right) => String(left.id).localeCompare(String(right.id)));
      list.forEach((node, index) => {
        laidOutNodes.push({
          ...node,
          position: {
            x: moduleIndex * 260,
            y: index * 110,
          },
        });
      });
    });

    const laidOutEdges: Edge[] = Array.from(edgeAccumulator.values()).map((item) => ({
      id: `edge:${item.source}:${item.target}`,
      source: item.source,
      target: item.target,
      label: item.weight > 1 ? `${item.weight} links` : "imports",
      type: "smoothstep",
      animated: item.weight > 2,
    }));

    return { nodes: laidOutNodes, edges: laidOutEdges };
  }, [collapsedModules, criticalFiles, graph.edges, graph.nodes]);

  const decoratedEdges = useMemo(
    () =>
      displayGraph.edges.map((edge) => ({
        ...edge,
        style: { stroke: isDark ? "#22d3ee" : "#2563eb", strokeWidth: 2.6 },
        markerEnd: { type: MarkerType.ArrowClosed, color: isDark ? "#22d3ee" : "#2563eb" },
        labelStyle: { fill: isDark ? "#94a3b8" : "#475569", fontSize: 11, fontWeight: 500 },
        labelBgStyle: { fill: isDark ? "#0f1629" : "#ffffff", fillOpacity: 0.9 },
        labelBgPadding: [6, 4] as [number, number],
        labelBgBorderRadius: 4,
      })),
    [displayGraph.edges, isDark]
  );

  const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
    if (String(node.id).startsWith("cluster:")) {
      toggleModule(String(node.id).replace("cluster:", ""));
      return;
    }

    if (node.data.isCritical && onFileClick) {
      const fullPath = criticalFiles.find((filePath) =>
        filePath.toLowerCase().includes(String(node.data.label).toLowerCase())
      );
      if (fullPath) onFileClick(fullPath);
    }
  }, [criticalFiles, onFileClick, toggleModule]);

  return (
    <div className="relative h-full w-full rounded-xl border border-slate-200 bg-slate-50 overflow-hidden transition-colors dark:border-white/10 dark:bg-[#08080e]">
      <div className="absolute left-3 top-3 z-10 flex max-w-[55%] flex-wrap gap-2 rounded-lg border border-slate-200 bg-white/90 p-2 backdrop-blur dark:border-white/10 dark:bg-[#0b1220]/90">
        <div className="mr-2 flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-white/70">
          <Layers className="h-3.5 w-3.5" />
          Modules
        </div>
        {modules.map((moduleName) => {
          const isCollapsed = collapsedModules.has(moduleName);
          return (
            <button
              key={moduleName}
              onClick={() => toggleModule(moduleName)}
              className={`rounded-md border px-2 py-1 text-[11px] transition-colors ${
                isCollapsed
                  ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-white/60"
              }`}
            >
              {moduleName} {isCollapsed ? "(collapsed)" : "(expanded)"}
            </button>
          );
        })}
      </div>

      {decoratedEdges.length === 0 && displayGraph.nodes.length > 1 && (
        <div className="absolute right-3 top-3 z-10 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-700 dark:text-amber-300">
          No edges detected. Try expanding modules or review validation warnings.
        </div>
      )}

      <ReactFlow
        nodes={displayGraph.nodes}
        edges={decoratedEdges}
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
