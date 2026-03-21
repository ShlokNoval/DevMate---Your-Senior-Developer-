// ============================================================
// MASTER TYPE DEFINITIONS — Backend JSON Contract
// These types mirror the exact JSON structure returned by the
// Go Gateway at GET /api/analyze?url={github_url}
// ============================================================

/** Top-level API response wrapper */
export interface AnalysisResponse {
  status: "success" | "error";
  data: AnalysisData;
}

/** Core analysis payload */
export interface AnalysisData {
  /** The GitHub repository URL that was analyzed */
  repo_url: string;

  /** B3 — Intelligent Repository Summary (tech stack, architecture, design decisions) */
  b3_summary: string;

  /** M1 — Folder Structure Analysis (path + plain-English description) */
  m1_folders: FolderInfo[];

  /** M2 — Entry Point Detection (file + boot flow sequence) */
  m2_entry: EntryPoint;

  /** B2 — Execution flow explanation derived from dependency analysis */
  b2_execution_flow?: B2ExecutionFlow;

  /** B1 — Critical File Identification (files critical to repo operation) */
  b1_critical: string[];

  /** B1 Extended — Deep analysis for critical files (optional) */
  b1_critical_details?: CriticalFileDetail[];

  /** M3 — Dependency Mapping (React Flow compatible graph) */
  m3_graph: DependencyGraph;

  /** Gateway source metadata for transparency and caching context */
  gateway_meta?: GatewayMeta;

  /** Deterministic backend validation checks */
  deterministic_validation?: DeterministicValidation;

  /** Impact radius analysis for blast prediction */
  impact_radius?: ImpactRadius;
}

export interface ImpactRadius {
  target_file: string;
  direct_and_transitive_impacted_files: string[];
  impacted_count: number;
  developer_warning?: string;
}

export interface GatewayMeta {
  source: "hot-cache" | "neondb-cache" | "ai-engine" | string;
  cache_hit: boolean;
  generated_at: string;
}

export interface ValidationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface DeterministicValidation {
  score: number;
  checks: ValidationCheck[];
  warnings: string[];
}

/** A single folder and its purpose (M1) */
export interface FolderInfo {
  path: string;
  description: string;
}

/** Application entry point and boot sequence (M2) */
export interface EntryPoint {
  file: string;
  boot_flow: string;
}

export interface B2ExecutionFlow {
  entry: string;
  step_count: number;
  explanation: string;
}

/** Dependency graph data compatible with React Flow (M3) */
export interface DependencyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

/** A single node in the dependency graph */
export interface GraphNode {
  id: string;
  type: string;
  data: { label: string };
  position: { x: number; y: number };
}

/** A single edge (relationship) in the dependency graph */
export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  animated?: boolean;
}

/** Deep processing analysis for a specific critical file */
export interface CriticalFileDetail {
  file: string;
  description: string;
  processing_flow: string[];
}

/** SSE streaming event from the backend */
export interface SSEEvent {
  type: "system" | "ai" | "progress" | "complete" | "error";
  message: string;
  timestamp?: string;
}
