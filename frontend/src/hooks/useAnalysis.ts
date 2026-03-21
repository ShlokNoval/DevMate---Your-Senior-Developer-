"use client";

import { useState, useCallback, useRef } from "react";
import type { AnalysisData, SSEEvent } from "@/types/analysis";
import { analyzeRepository, createAnalysisStream } from "@/services/api";

export type AnalysisPhase = "idle" | "streaming" | "complete" | "error";

export interface UseAnalysisReturn {
  /** Current phase of the analysis process */
  phase: AnalysisPhase;
  /** Array of SSE log entries for the live terminal */
  logs: SSEEvent[];
  /** The analysis result data (null until complete) */
  report: AnalysisData | null;
  /** Error message if analysis failed */
  error: string | null;
  /** Start analysis for a GitHub URL */
  startAnalysis: (url: string) => void;
  /** Reset to idle state */
  reset: () => void;
}

/**
 * Custom hook encapsulating the full analysis lifecycle.
 * Handles SSE streaming → result fetching → state management.
 *
 * Usage:
 *   const { phase, logs, report, error, startAnalysis, reset } = useAnalysis();
 */
export function useAnalysis(): UseAnalysisReturn {
  const [phase, setPhase] = useState<AnalysisPhase>("idle");
  const [logs, setLogs] = useState<SSEEvent[]>([]);
  const [report, setReport] = useState<AnalysisData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const reset = useCallback(() => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    setPhase("idle");
    setLogs([]);
    setReport(null);
    setError(null);
  }, []);

  const startAnalysis = useCallback(
    (url: string) => {
      reset();
      setPhase("streaming");

      const cleanup = createAnalysisStream(
        url,
        // On each SSE event
        (event) => {
          const sseEvent: SSEEvent = {
            type: event.type as SSEEvent["type"],
            message: event.message,
            timestamp: new Date().toISOString(),
          };
          setLogs((prev) => [...prev, sseEvent]);
        },
        // On analysis complete
        (response) => {
          setReport(response.data);
          setPhase("complete");
          cleanupRef.current = null;
        },
        // On error
        (errorMsg) => {
          setError(errorMsg);
          setPhase("error");
          cleanupRef.current = null;
        }
      );

      cleanupRef.current = cleanup;
    },
    [reset]
  );

  return { phase, logs, report, error, startAnalysis, reset };
}

/**
 * Simple non-streaming analysis hook (fallback).
 * Calls the REST endpoint directly without SSE.
 */
export function useSimpleAnalysis() {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AnalysisData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const analyze = useCallback(async (url: string) => {
    setLoading(true);
    setError(null);
    setReport(null);
    try {
      const response = await analyzeRepository(url);
      setReport(response.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Analysis failed. Ensure URL is public."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  return { loading, report, error, analyze };
}
