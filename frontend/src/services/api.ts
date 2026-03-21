// ============================================================
// API SERVICE LAYER — Backend Integration Entry Points
// ============================================================
// INTEGRATION GUIDE FOR FRIEND A:
// 1. Set NEXT_PUBLIC_API_URL in .env.local to the Go Gateway URL
// 2. Set NEXT_PUBLIC_USE_MOCK=false to switch to real backend
// 3. All API calls go through this single file
// ============================================================

import axios from "axios";
import type { AnalysisResponse } from "@/types/analysis";
import mockReport from "@/data/mock_report.json";
import staticDemo from "@/data/static_demo.json";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";
const STREAM_RETRY_LIMIT = 2;
const STREAM_RETRY_DELAY_MS = 1200;

function normalizeGraph(graph: unknown) {
  const graphObj = (graph && typeof graph === "object") ? graph as Record<string, unknown> : {};
  const nodesRaw = Array.isArray(graphObj.nodes) ? graphObj.nodes : [];
  const edgesRaw = Array.isArray(graphObj.edges) ? graphObj.edges : [];

  const nodes = nodesRaw.map((node, index) => {
    const current = (node && typeof node === "object") ? node as Record<string, unknown> : {};
    const data = (current.data && typeof current.data === "object") ? current.data as Record<string, unknown> : {};
    const rawPosition = (current.position && typeof current.position === "object")
      ? current.position as Record<string, unknown>
      : {};
    const x = typeof rawPosition.x === "number" ? rawPosition.x : (index % 6) * 220;
    const y = typeof rawPosition.y === "number" ? rawPosition.y : Math.floor(index / 6) * 120;
    return {
      id: String(current.id ?? `n-${index}`),
      type: String(current.type ?? "default"),
      data: { label: String(data.label ?? current.id ?? `node-${index}`) },
      position: { x, y },
    };
  });

  const edges = edgesRaw.map((edge, index) => {
    const current = (edge && typeof edge === "object") ? edge as Record<string, unknown> : {};
    return {
      id: String(current.id ?? `e-${index}`),
      source: String(current.source ?? ""),
      target: String(current.target ?? ""),
      label: String(current.label ?? "imports"),
      animated: Boolean(current.animated ?? false),
    };
  });

  return { nodes, edges };
}

function normalizeAnalysisResponse(raw: unknown): AnalysisResponse {
  const candidate = (raw && typeof raw === "object") ? raw as Record<string, unknown> : {};

  if (candidate.data && typeof candidate.data === "object") {
    return candidate as unknown as AnalysisResponse;
  }

  const analysis = (candidate.analysis && typeof candidate.analysis === "object")
    ? candidate.analysis as Record<string, unknown>
    : {};

  const entry = (analysis.m2_entry && typeof analysis.m2_entry === "object")
    ? analysis.m2_entry as Record<string, unknown>
    : {};

  const executionFlow = (analysis.b2_execution_flow && typeof analysis.b2_execution_flow === "object")
    ? analysis.b2_execution_flow as Record<string, unknown>
    : {};

  const gatewayMeta = (candidate.gateway_meta && typeof candidate.gateway_meta === "object")
    ? candidate.gateway_meta as Record<string, unknown>
    : {};

  const deterministicValidation = (analysis.deterministic_validation && typeof analysis.deterministic_validation === "object")
    ? analysis.deterministic_validation as Record<string, unknown>
    : {};

  const validationChecksRaw = Array.isArray(deterministicValidation.checks) ? deterministicValidation.checks : [];
  const validationWarningsRaw = Array.isArray(deterministicValidation.warnings) ? deterministicValidation.warnings : [];

  const criticalRaw = Array.isArray(analysis.b1_critical) ? analysis.b1_critical : [];
  const criticalFiles = criticalRaw
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object") {
        const maybeFile = (item as Record<string, unknown>).file;
        return typeof maybeFile === "string" ? maybeFile : "";
      }
      return "";
    })
    .filter(Boolean);

  return {
    status: (candidate.status === "error" ? "error" : "success"),
    data: {
      repo_url: String(candidate.repo_url ?? ""),
      b3_summary: String(analysis.b3_summary ?? ""),
      m1_folders: Array.isArray(analysis.m1_folders) ? analysis.m1_folders as any[] : [],
      m2_entry: {
        file: String(entry.file ?? ""),
        boot_flow: String(entry.boot_flow ?? entry.description ?? "No boot flow available"),
      },
      b2_execution_flow: {
        entry: String(executionFlow.entry ?? entry.file ?? ""),
        step_count: Number(executionFlow.step_count ?? 0),
        explanation: String(executionFlow.explanation ?? "Execution flow unavailable."),
      },
      b1_critical: criticalFiles,
      b1_critical_details: (() => {
        // Use backend-provided details if available
        if (Array.isArray(analysis.b1_critical_details) && analysis.b1_critical_details.length > 0) {
          return analysis.b1_critical_details as any[];
        }
        // Synthesize from raw b1_critical ({file, reason} objects)
        return criticalRaw
          .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
          .map((item) => {
            const file = String((item as Record<string, unknown>).file ?? "");
            const reason = String((item as Record<string, unknown>).reason ?? "Critical infrastructure component");
            return {
              file,
              description: reason,
              processing_flow: [
                `Located at ${file}`,
                reason,
                "Review before making changes to dependent modules",
              ],
            };
          })
          .filter((detail) => detail.file);
      })(),
      m3_graph: normalizeGraph(analysis.m3_graph),
      gateway_meta: {
        source: String(gatewayMeta.source ?? "unknown"),
        cache_hit: Boolean(gatewayMeta.cache_hit ?? false),
        generated_at: String(gatewayMeta.generated_at ?? ""),
      },
      deterministic_validation: {
        score: Number(deterministicValidation.score ?? 0),
        checks: validationChecksRaw
          .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
          .map((item) => ({
            name: String(item.name ?? "unknown-check"),
            passed: Boolean(item.passed ?? false),
            detail: String(item.detail ?? ""),
          })),
        warnings: validationWarningsRaw
          .filter((item): item is string => typeof item === "string")
          .slice(0, 10),
      },
      impact_radius: (analysis.impact_radius && typeof analysis.impact_radius === "object")
        ? {
            target_file: String((analysis.impact_radius as Record<string, unknown>).target_file ?? ""),
            direct_and_transitive_impacted_files: Array.isArray((analysis.impact_radius as Record<string, unknown>).direct_and_transitive_impacted_files)
              ? ((analysis.impact_radius as Record<string, unknown>).direct_and_transitive_impacted_files as unknown[])
                  .filter((item): item is string => typeof item === "string")
              : [],
            impacted_count: Number((analysis.impact_radius as Record<string, unknown>).impacted_count ?? 0),
            developer_warning: String((analysis.impact_radius as Record<string, unknown>).developer_warning ?? ""),
          }
        : undefined,
    },
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const detailMessage = error.response?.data?.detail?.message;
    const detailCode = error.response?.data?.detail?.code;
    const plainMessage = error.response?.data?.error;
    if (typeof detailMessage === "string" && detailMessage.trim()) {
      return detailCode ? `${detailMessage} (${detailCode})` : detailMessage;
    }
    if (typeof plainMessage === "string" && plainMessage.trim()) {
      return plainMessage;
    }
    if (typeof error.message === "string" && error.message.trim()) {
      return error.message;
    }
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

/**
 * ============================================================
 * ENTRY POINT #1 — Submit a GitHub repo for analysis
 * ============================================================
 * Backend endpoint: GET {API_BASE_URL}/api/analyze?url={github_url}
 * Returns: AnalysisResponse { status, data }
 *
 * When integrating with real backend:
 *   - Set NEXT_PUBLIC_USE_MOCK=false
 *   - Ensure Go Gateway is running on API_BASE_URL
 */
export async function analyzeRepository(
  githubUrl: string
): Promise<AnalysisResponse> {
  if (USE_MOCK) {
    // Simulate network delay for realistic UX testing
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return (staticDemo as AnalysisResponse) ?? (mockReport as AnalysisResponse);
  }

  const response = await axios.get<unknown>(
    `${API_BASE_URL}/api/analyze`,
    {
      params: { url: githubUrl },
      timeout: 120000, // 2 min timeout for large repos
    }
  );

  return normalizeAnalysisResponse(response.data);
}

/**
 * ============================================================
 * ENTRY POINT #2 — SSE Stream for live analysis updates
 * ============================================================
 * Backend endpoint: GET {API_BASE_URL}/api/analyze/stream?url={github_url}
 * Returns: Server-Sent Events stream
 *
 * Event format: { type: "system"|"ai"|"progress"|"complete"|"error", message: string }
 *
 * When integrating with real backend:
 *   - Ensure Go Gateway supports SSE at this endpoint
 *   - Events are received in real-time as analysis progresses
 */
export function createAnalysisStream(
  githubUrl: string,
  onEvent: (event: { type: string; message: string }) => void,
  onComplete: (data: AnalysisResponse) => void,
  onError: (error: string) => void
): () => void {
  if (USE_MOCK) {
    return createMockStream(onEvent, onComplete);
  }

  let eventSource: EventSource | null = null;
  let isClosed = false;
  let retryCount = 0;

  const cleanup = () => {
    isClosed = true;
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
  };

  const fallbackToRest = async (reason: string) => {
    if (isClosed) return;

    onEvent({ type: "system", message: `${reason} Falling back to direct analysis...` });
    try {
      const response = await analyzeRepository(githubUrl);
      if (!isClosed) {
        onComplete(response);
      }
    } catch (error) {
      if (!isClosed) {
        onError(getErrorMessage(error, "Analysis failed after stream fallback."));
      }
    } finally {
      cleanup();
    }
  };

  const connect = () => {
    if (isClosed) return;

    eventSource = new EventSource(
      `${API_BASE_URL}/api/analyze/stream?url=${encodeURIComponent(githubUrl)}`
    );

    eventSource.onmessage = (event) => {
      if (isClosed) return;
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.type === "complete") {
          onComplete(normalizeAnalysisResponse(parsed.data));
          cleanup();
        } else if (parsed.type === "error") {
          void fallbackToRest(parsed.message || "Stream returned an error.");
        } else {
          onEvent(parsed);
        }
      } catch {
        onEvent({ type: "system", message: event.data });
      }
    };

    eventSource.onerror = () => {
      if (isClosed) return;
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }

      if (retryCount < STREAM_RETRY_LIMIT) {
        retryCount += 1;
        const retryDelay = STREAM_RETRY_DELAY_MS * retryCount;
        onEvent({
          type: "system",
          message: `Stream interrupted. Retrying (${retryCount}/${STREAM_RETRY_LIMIT})...`,
        });
        setTimeout(connect, retryDelay);
        return;
      }

      void fallbackToRest("Live stream unavailable.");
    };
  };

  connect();
  return cleanup;
}

/**
 * Mock SSE stream for development — simulates backend processing steps
 */
function createMockStream(
  onEvent: (event: { type: string; message: string }) => void,
  onComplete: (data: AnalysisResponse) => void
): () => void {
  const mockEvents = [
    { type: "system", message: "Connecting to GitHub...", delay: 400 },
    { type: "system", message: "Cloning repository (depth=1)...", delay: 800 },
    { type: "system", message: "Clone complete. Analyzing file structure...", delay: 1200 },
    { type: "system", message: "Extracting Abstract Syntax Trees...", delay: 600 },
    { type: "progress", message: "Parsing /gateway-go — 12 files processed", delay: 500 },
    { type: "progress", message: "Parsing /ai-engine — 8 files processed", delay: 500 },
    { type: "progress", message: "Parsing /frontend — 15 files processed", delay: 400 },
    { type: "ai", message: "Sending AST skeleton to LLM (FastRouter)...", delay: 1000 },
    { type: "ai", message: "Generating architecture summary...", delay: 1500 },
    { type: "ai", message: "Mapping dependency graph...", delay: 1200 },
    { type: "system", message: "Identifying critical files...", delay: 600 },
    { type: "system", message: "Detecting entry points...", delay: 500 },
    { type: "system", message: "Analysis complete! Building report...", delay: 400 },
  ];

  let cancelled = false;
  let timeoutId: NodeJS.Timeout;

  const runEvents = async () => {
    for (const event of mockEvents) {
      if (cancelled) return;
      await new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, event.delay);
      });
      if (cancelled) return;
      onEvent({ type: event.type, message: event.message });
    }
    if (!cancelled) {
      await new Promise<void>((resolve) => {
        timeoutId = setTimeout(resolve, 500);
      });
      onComplete((staticDemo as AnalysisResponse) ?? (mockReport as AnalysisResponse));
    }
  };

  runEvents();

  return () => {
    cancelled = true;
    clearTimeout(timeoutId);
  };
}
