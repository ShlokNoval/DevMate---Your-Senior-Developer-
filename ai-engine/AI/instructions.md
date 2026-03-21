# AI Engine Instructions

## Scope
Applies to all files under `ai-engine/`.

## Runtime and Stack
- FastAPI service
- Deterministic analyzers (AST + regex + path traversal)
- FastRouter API for intelligence generation

## Required Contract Fields
- b3_summary
- m1_folders
- m2_entry
- b1_critical
- m3_graph

## Extended Intelligence Fields (Current Dev)
- b2_execution_flow
- security_sentinel
- evolution_tracer
- impact_radius

## Extraction Rules
- M1: clean sorted folder list
- M2: detect multiple candidates, choose closest-to-root
- M3: React Flow format
	- nodes: `{id, data: {label}}`
	- edges: `{id, source, target}`
- M3 `data.label` must be full repo-relative path.

## Intelligence Rules
- `generate_ai_insights(deterministic_data)` must consume M1/M2/M3 payload.
- B3: primary tech stack + 3-sentence architecture summary.
- B1: top 5 critical files with reasons.
- Security Sentinel: detect architectural security risks and emit risk score.
- Evolution Tracer: inspect git history and identify project evolution + churn hotspots.
- Impact Radius: compute deterministic blast radius from M3 reverse-dependency traversal.
- Secrets must come from env vars only.

## Hardening Rules
- Clone errors must return explicit, structured error codes.
- FastRouter calls must implement retry + backoff + timeout.
- Circuit breaker behavior required for repeated AI upstream failures.

## Operational Rules
- Clone target repos using shallow clone (`depth=1`).
- Always delete cloned temp repos after analysis.
- Run compile validation after updates.
