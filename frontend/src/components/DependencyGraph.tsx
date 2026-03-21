"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactFlow, {
  MarkerType,
  Background,
  Controls,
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

type ViewMode = "file" | "folder" | "module";

interface DependencyGraphViewProps {
  graph: DependencyGraph;
  criticalFiles?: string[];
  entryFile?: string;
  blastTargets?: string[];
  blastPulseNonce?: number;
  onFileClick?: (file: string) => void;
}

interface VisualNodeData {
  label: string;
  sublabel?: string;
  isCritical?: boolean;
  isEntry?: boolean;
  isBlast?: boolean;
  isFocused?: boolean;
  count?: number;
  rawPaths: string[];
}

const CustomNode = React.memo(({ data }: { data: VisualNodeData }) => {
  return (
    <div
      title={data.rawPaths.join("\n")}
      className={`relative min-w-[270px] max-w-[340px] rounded-2xl border px-5 py-4 shadow-lg transition-all ${
        data.isFocused
          ? "border-amber-400 bg-amber-50 text-amber-900 shadow-amber-300/40 scale-105 dark:border-amber-400 dark:bg-amber-900/25 dark:text-amber-100"
          : data.isCritical
            ? "border-rose-400/60 bg-rose-50 text-rose-900 shadow-rose-300/40 dark:border-rose-400/70 dark:bg-rose-900/20 dark:text-rose-100"
            : data.isEntry
              ? "border-blue-400/70 bg-blue-50 text-blue-900 shadow-blue-300/40 dark:border-blue-400/70 dark:bg-blue-900/25 dark:text-blue-100"
              : "border-slate-300 bg-white text-slate-900 shadow-slate-300/40 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0 !w-2 !h-2 pointer-events-none" />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold leading-6">{data.label}</div>
          {data.sublabel && <div className="mt-1 truncate text-sm opacity-80">{data.sublabel}</div>}
        </div>
        {typeof data.count === "number" && data.count > 1 && (
          <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-100">
            {data.count}
          </span>
        )}
      </div>

      {data.isBlast && (
        <span className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-amber-400/70 animate-pulse" />
      )}

      <Handle type="source" position={Position.Bottom} className="!opacity-0 !w-2 !h-2 pointer-events-none" />
    </div>
  );
});

CustomNode.displayName = "CustomNode";

const nodeTypes: NodeTypes = {
  card: CustomNode,
};

function normalizeLabel(value: string): string {
  return String(value || "").replace(/^\//, "").toLowerCase();
}

function splitPath(raw: string): string[] {
  return normalizeLabel(raw).split("/").filter(Boolean);
}

function moduleFromPath(raw: string): string {
  const parts = splitPath(raw);
  return parts[0] || "root";
}

function folderFromPath(raw: string): string {
  const normalized = normalizeLabel(raw);
  const idx = normalized.lastIndexOf("/");
  if (idx <= 0) return "root";
  return normalized.slice(0, idx);
}

function basenameFromPath(raw: string): string {
  const parts = splitPath(raw);
  return parts[parts.length - 1] || raw;
}

function keyForPath(raw: string, mode: ViewMode): string {
  if (mode === "module") return `module:${moduleFromPath(raw)}`;
  if (mode === "folder") return `folder:${folderFromPath(raw)}`;
  return `file:${normalizeLabel(raw)}`;
}

function displayLabel(rawPaths: string[], mode: ViewMode): { label: string; sublabel?: string } {
  const first = rawPaths[0] || "unknown";
  const normalized = normalizeLabel(first);

  if (mode === "module") {
    const moduleName = normalized.replace(/^module:/, "").split(":").pop() || normalized;
    return { label: moduleName, sublabel: "module group" };
  }

  if (mode === "folder") {
    const folder = normalized.replace(/^folder:/, "").split(":").pop() || normalized;
    const folderName = folder.split("/").filter(Boolean).pop() || "root";
    return { label: folderName, sublabel: folder === "root" ? "root folder" : `/${folder}` };
  }

  const fileName = basenameFromPath(normalized);
  const parent = folderFromPath(normalized);
  return { label: fileName, sublabel: parent === "root" ? "/" : `/${parent}` };
}

export default function DependencyGraphView({
  graph,
  criticalFiles = [],
  entryFile = "",
  blastTargets = [],
  blastPulseNonce = 0,
  onFileClick,
}: DependencyGraphViewProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const [viewMode, setViewMode] = useState<ViewMode>("module");
  const [activeModules, setActiveModules] = useState<Set<string>>(new Set());
  const [flowInstance, setFlowInstance] = useState<ReactFlowInstance | null>(null);
  const [focusedNodePath, setFocusedNodePath] = useState<string | null>(null);
  const centeredKeyRef = useRef<string>("");

  const allModules = useMemo(() => {
    const values = new Set<string>();
    for (const node of graph.nodes) {
      values.add(moduleFromPath(String(node.data.label)));
    }
    return Array.from(values).sort((left, right) => left.localeCompare(right));
  }, [graph.nodes]);

  useEffect(() => {
    setActiveModules(new Set(allModules));
  }, [allModules]);

  const toggleModule = useCallback((moduleName: string) => {
    setActiveModules((prev) => {
      const next = new Set(prev);
      if (next.has(moduleName)) {
        next.delete(moduleName);
      } else {
        next.add(moduleName);
      }
      return next;
    });
  }, []);

  const entryNormalized = normalizeLabel(entryFile);
  const criticalSet = useMemo(() => new Set(criticalFiles.map((item) => normalizeLabel(item))), [criticalFiles]);
  const blastSet = useMemo(() => new Set(blastTargets.map((item) => normalizeLabel(item))), [blastTargets]);

  const displayGraph = useMemo(() => {
    const rawNodes = graph.nodes
      .map((node) => String(node.data.label || node.id || ""))
      .filter(Boolean)
      .filter((path) => activeModules.has(moduleFromPath(path)));

    const rawNodeSet = new Set(rawNodes);

    const aggregate = new Map<string, string[]>();
    for (const raw of rawNodes) {
      const key = keyForPath(raw, viewMode);
      const current = aggregate.get(key);
      if (current) {
        current.push(raw);
      } else {
        aggregate.set(key, [raw]);
      }
    }

    const nodes: Node<VisualNodeData>[] = [];
    for (const [id, rawPaths] of aggregate.entries()) {
      const { label, sublabel } = displayLabel(rawPaths, viewMode);
      const hasCritical = rawPaths.some((path) => criticalSet.has(normalizeLabel(path)) || Array.from(criticalSet).some((criticalPath) => normalizeLabel(path).endsWith(criticalPath)));
      const hasEntry = rawPaths.some((path) => {
        const normalized = normalizeLabel(path);
        return !!entryNormalized && (normalized === entryNormalized || normalized.endsWith(entryNormalized));
      });
      const hasBlast = rawPaths.some((path) => {
        const normalized = normalizeLabel(path);
        return blastSet.has(normalized) || Array.from(blastSet).some((blastPath) => normalized.endsWith(blastPath));
      });
      const isFocused = !!focusedNodePath && rawPaths.some((path) => normalizeLabel(path) === focusedNodePath || normalizeLabel(path).endsWith(focusedNodePath));

      nodes.push({
        id,
        type: "card",
        position: { x: 0, y: 0 },
        data: {
          label,
          sublabel,
          isCritical: hasCritical,
          isEntry: hasEntry,
          isBlast: hasBlast,
          isFocused,
          count: rawPaths.length,
          rawPaths,
        },
      });
    }

    const edgeAccumulator = new Map<string, { source: string; target: string; weight: number }>();
    for (const edge of graph.edges) {
      const sourceRaw = String(edge.source || "");
      const targetRaw = String(edge.target || "");
      if (!rawNodeSet.has(sourceRaw) || !rawNodeSet.has(targetRaw)) continue;

      const source = keyForPath(sourceRaw, viewMode);
      const target = keyForPath(targetRaw, viewMode);
      if (source === target) continue;

      const key = `${source}->${target}`;
      const existing = edgeAccumulator.get(key);
      if (existing) {
        existing.weight += 1;
      } else {
        edgeAccumulator.set(key, { source, target, weight: 1 });
      }
    }

    const groups = new Map<string, Node<VisualNodeData>[]>();
    for (const node of nodes) {
      const moduleName = moduleFromPath(node.data.rawPaths[0] || "root");
      if (!groups.has(moduleName)) groups.set(moduleName, []);
      groups.get(moduleName)?.push(node);
    }

    const orderedModules = Array.from(groups.keys()).sort((a, b) => a.localeCompare(b));
    const laidOutNodes: Node<VisualNodeData>[] = [];

    orderedModules.forEach((moduleName, moduleIndex) => {
      const list = groups.get(moduleName) || [];
      list.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      list.forEach((node, index) => {
        laidOutNodes.push({
          ...node,
          position: {
            x: moduleIndex * 420,
            y: index * 170,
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
  }, [activeModules, blastSet, criticalSet, entryNormalized, focusedNodePath, graph.edges, graph.nodes, viewMode]);

  useEffect(() => {
    if (!flowInstance) return;

    const entryNode = displayGraph.nodes.find((node) => node.data?.isEntry);
    if (!entryNode) return;

    const centerKey = `${viewMode}:${entryFile}:${displayGraph.nodes.length}:${blastPulseNonce}`;
    if (centeredKeyRef.current === centerKey) return;

    centeredKeyRef.current = centerKey;
    flowInstance.setCenter(entryNode.position.x + 120, entryNode.position.y + 40, {
      zoom: 1,
      duration: 600,
    });
  }, [blastPulseNonce, displayGraph.nodes, entryFile, flowInstance, viewMode]);

  useEffect(() => {
    const handleFocus = (event: Event) => {
      const customEvent = event as CustomEvent<{ nodeId: string }>;
      const target = normalizeLabel(customEvent.detail?.nodeId || "");
      if (!target) return;
      setFocusedNodePath(target);

      if (!flowInstance) return;
      const found = displayGraph.nodes.find((node) => node.data.rawPaths.some((path) => {
        const normalized = normalizeLabel(path);
        return normalized === target || normalized.endsWith(target);
      }));
      if (!found) return;

      flowInstance.setCenter(found.position.x + 120, found.position.y + 40, {
        zoom: 1.25,
        duration: 800,
      });
    };

    window.addEventListener("devmate-focus-node", handleFocus);
    return () => window.removeEventListener("devmate-focus-node", handleFocus);
  }, [displayGraph.nodes, flowInstance]);

  const decoratedEdges = useMemo(
    () =>
      displayGraph.edges.map((edge) => ({
        ...edge,
        style: { stroke: isDark ? "#93c5fd" : "#1d4ed8", strokeWidth: 2.8 },
        markerEnd: { type: MarkerType.ArrowClosed, color: isDark ? "#93c5fd" : "#1d4ed8" },
        labelStyle: { fill: isDark ? "#f1f5f9" : "#1e293b", fontSize: 13, fontWeight: 700 },
        labelBgStyle: { fill: isDark ? "#0f172a" : "#ffffff", fillOpacity: 0.95 },
        labelBgPadding: [7, 5] as [number, number],
        labelBgBorderRadius: 6,
      })),
    [displayGraph.edges, isDark]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node<VisualNodeData>) => {
      if (!onFileClick) return;
      const candidate = node.data.rawPaths.find((path) => criticalSet.has(normalizeLabel(path))) || node.data.rawPaths[0];
      if (candidate) {
        onFileClick(candidate.startsWith("/") ? candidate : `/${candidate}`);
      }
    },
    [criticalSet, onFileClick]
  );

  return (
    <div className="relative h-full w-full rounded-xl border border-slate-200 bg-slate-50 overflow-hidden transition-colors dark:border-slate-700 dark:bg-[#0b1220]">
      <div className="absolute left-3 top-3 z-10 flex max-w-[72%] flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white/95 p-2 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <div className="mr-2 flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <Layers className="h-3.5 w-3.5" />
          Elements
        </div>

        {(["file", "folder", "module"] as ViewMode[]).map((mode) => {
          const active = viewMode === mode;
          return (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {mode === "file" ? "Files" : mode === "folder" ? "Folders" : "Modules"}
            </button>
          );
        })}

        <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />

        {allModules.map((moduleName) => {
          const active = activeModules.has(moduleName);
          return (
            <button
              key={moduleName}
              onClick={() => toggleModule(moduleName)}
              className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                active
                  ? "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100"
                  : "border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500"
              }`}
            >
              {moduleName}
            </button>
          );
        })}
      </div>

      {decoratedEdges.length === 0 && displayGraph.nodes.length > 1 && (
        <div className="absolute right-3 top-3 z-10 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-700 dark:text-amber-300">
          No visible links in this view. Switch to Files or enable more modules.
        </div>
      )}

      <ReactFlow
        nodes={displayGraph.nodes}
        edges={decoratedEdges}
        onNodeClick={onNodeClick}
        onInit={setFlowInstance}
        nodeTypes={nodeTypes}
        nodesDraggable
        fitView
        fitViewOptions={{ padding: 0.32 }}
        minZoom={0.25}
        maxZoom={2}
        className="!bg-transparent"
      >
        <Background color={isDark ? "#334155" : "#cbd5e1"} gap={22} size={1} />
        <Controls
          className="bg-white! border-slate-200! rounded-lg! shadow-sm! dark:bg-slate-900! dark:border-slate-700! dark:shadow-slate-900/50! [&>button]:bg-white! dark:[&>button]:bg-slate-900! [&>button]:border-slate-200! dark:[&>button]:border-slate-700! [&>button]:text-slate-500! dark:[&>button]:text-slate-200! [&>button:hover]:bg-slate-100! dark:[&>button:hover]:bg-slate-800!"
        />
      </ReactFlow>
    </div>
  );
}
