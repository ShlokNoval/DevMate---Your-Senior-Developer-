"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactFlow, {
  MarkerType,
  Background,
  Controls,
  MiniMap,
  type ReactFlowInstance,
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
  entryFile?: string;
  blastTargets?: string[];
  blastPulseNonce?: number;
  onFileClick?: (file: string) => void;
}

const CustomNode = React.memo(
  ({ data }: { data: { label: string; isCritical?: boolean; isEntry?: boolean; isBlast?: boolean; isFocused?: boolean } }) => {
    return (
      <div
        title={data.label}
        className={`relative rounded-lg border px-4 py-2.5 text-sm font-mono shadow-lg transition-all hover:scale-105 whitespace-nowrap ${
          data.isFocused
            ? "border-yellow-400 bg-yellow-100 text-yellow-800 shadow-yellow-400/60 scale-110 z-50 dark:border-yellow-400 dark:bg-yellow-900/60 dark:text-yellow-200 dark:shadow-yellow-400/40"
            : data.isCritical
            ? "border-red-500/20 bg-red-50 text-red-600 shadow-red-500/10 cursor-pointer hover:shadow-red-500/30 dark:border-red-500/50 dark:bg-red-950/50 dark:text-red-300 dark:shadow-red-500/20"
            : data.isEntry
              ? "border-orange-500/30 bg-orange-50 text-orange-700 shadow-orange-500/15 dark:border-orange-400/50 dark:bg-orange-950/40 dark:text-orange-200"
            : "border-slate-200 bg-white text-slate-700 shadow-slate-200/50 dark:border-red-500/30 dark:bg-[#0a0101] dark:text-red-200 dark:shadow-red-500/10"
        }`}
      >
        <Handle type="target" position={Position.Top} className="!bg-red-500 !border-none !w-2 !h-2" />
        <div className="flex items-center gap-2 max-w-[300px] overflow-hidden overflow-ellipsis">
          {data.isCritical && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
            </span>
          )}
          {data.isEntry && !data.isCritical && (
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-2 w-2 animate-ping rounded-full bg-orange-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-500" />
            </span>
          )}
          {data.isBlast && (
            <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1 text-[9px] uppercase tracking-wide text-amber-500">
              blast
            </span>
          )}
          <span className="truncate">{data.label}</span>
        </div>
        {data.isBlast && (
          <span className="pointer-events-none absolute inset-0 rounded-lg ring-2 ring-amber-400/60 animate-pulse" />
        )}
        {data.isFocused && (
          <span className="pointer-events-none absolute -inset-2 rounded-xl ring-4 ring-yellow-400/80 shadow-[0_0_30px_rgba(250,204,21,0.8)] animate-pulse z-50" />
        )}
        <Handle type="source" position={Position.Bottom} className="!bg-red-500 !border-none !w-2 !h-2" />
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

function normalizeLabel(value: string): string {
  return String(value || "").replace(/^\//, "").toLowerCase();
}

export default function DependencyGraphView({ graph, criticalFiles = [], entryFile = "", blastTargets = [], blastPulseNonce = 0, onFileClick }: DependencyGraphViewProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [collapsedModules, setCollapsedModules] = useState<Set<string>>(new Set());
  const [flowInstance, setFlowInstance] = useState<ReactFlowInstance | null>(null);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  const centeredKeyRef = useRef<string>("");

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

  const entryNormalized = normalizeLabel(entryFile);
  const blastSet = useMemo(
    () => new Set(blastTargets.map((item) => normalizeLabel(item))),
    [blastTargets]
  );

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
            isEntry: false,
            isBlast: false,
          },
        });
      } else {
        const normalizedLabel = normalizeLabel(node.data.label);
        displayNodeMap.set(displayId, {
          id: String(node.id),
          type: "default",
          position: { x: 0, y: 0 },
          data: {
            label: node.data.label,
            isCritical: criticalFiles.some((item) =>
              item.toLowerCase().includes(String(node.data.label).toLowerCase())
            ),
            isEntry: !!entryNormalized && (normalizedLabel === entryNormalized || normalizedLabel.endsWith(entryNormalized)),
            isBlast: blastSet.has(normalizedLabel) || Array.from(blastSet).some((target) => normalizedLabel.endsWith(target)),
            isFocused: String(node.id) === focusedNodeId,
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
  }, [blastSet, collapsedModules, criticalFiles, entryNormalized, graph.edges, graph.nodes]);

  useEffect(() => {
    if (!flowInstance) return;
    const entryNode = displayGraph.nodes.find((node) => node.data?.isEntry && !String(node.id).startsWith("cluster:"));
    if (!entryNode) return;

    const centerKey = `${entryFile}:${displayGraph.nodes.length}:${blastPulseNonce}`;
    if (centeredKeyRef.current === centerKey) {
      return;
    }

    centeredKeyRef.current = centerKey;
    flowInstance.setCenter(entryNode.position.x + 100, entryNode.position.y + 30, {
      zoom: 1.1,
      duration: 600,
    });
  }, [blastPulseNonce, displayGraph.nodes, entryFile, flowInstance]);

  useEffect(() => {
    const handleFocus = (e: Event) => {
      const customEvent = e as CustomEvent<{ nodeId: string }>;
      const targetId = customEvent.detail.nodeId;
      setFocusedNodeId(targetId);
      
      if (flowInstance) {
        // Retrieve internal node coords
        const node = flowInstance.getNode(targetId);
        if (node) {
          flowInstance.setCenter(node.position.x + 100, node.position.y + 30, {
            zoom: 1.5,
            duration: 1000,
          });
        }
      }
    };
    window.addEventListener('devmate-focus-node', handleFocus);
    return () => window.removeEventListener('devmate-focus-node', handleFocus);
  }, [flowInstance]);

  const decoratedEdges = useMemo(
    () =>
      displayGraph.edges.map((edge) => ({
        ...edge,
        style: { stroke: isDark ? "#ef4444" : "#dc2626", strokeWidth: 2.6 },
        markerEnd: { type: MarkerType.ArrowClosed, color: isDark ? "#ef4444" : "#dc2626" },
        labelStyle: { fill: isDark ? "#fca5a5" : "#7f1d1d", fontSize: 11, fontWeight: 500 },
        labelBgStyle: { fill: isDark ? "#0a0101" : "#ffffff", fillOpacity: 0.9 },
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
                  ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300"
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
          No edges detected. Try expanding modules.
        </div>
      )}

      <ReactFlow
        nodes={displayGraph.nodes}
        edges={decoratedEdges}
        onNodeClick={onNodeClick}
        onInit={setFlowInstance}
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
          className="bg-white! border-slate-200! rounded-lg! shadow-sm! dark:bg-[#0a0101]! dark:border-red-500/20! dark:shadow-red-500/10! [&>button]:bg-white! dark:[&>button]:bg-[#0a0101]! [&>button]:border-slate-200! dark:[&>button]:border-red-500/20! [&>button]:text-slate-500! dark:[&>button]:text-red-400! [&>button:hover]:bg-slate-100! dark:[&>button:hover]:bg-red-500/10!"
        />
        <MiniMap
          nodeColor={(node) =>
            node.data?.isCritical ? (isDark ? "#ef4444" : "#f87171") : (isDark ? "#f97316" : "#fb923c")
          }
          maskColor={isDark ? "rgba(0,0,0,0.7)" : "rgba(255,255,255,0.7)"}
          className="bg-slate-100! border-slate-200! rounded-lg! dark:bg-[#0a0101]! dark:border-white/10!"
        />
      </ReactFlow>
    </div>
  );
}
