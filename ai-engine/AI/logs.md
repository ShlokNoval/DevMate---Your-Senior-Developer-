# AI Engine Development Logs

## [21-March-2026 09:40] - Deterministic Extraction Engine Baseline
- Implemented FastAPI `RepoRequest` based `/analyze` workflow in `ai-engine/main.py`.
- Added GitPython shallow clone (`depth=1`) to unique folder under `./tmp_repos/`.
- Added M1 extraction via `get_folder_structure(path)`.
- Added M2 extraction via `find_entry_point(path)` with deterministic candidate scanning.
- Added M3 extraction via import parsing (Python AST + JS/TS regex).
- Added contract response payload with keys: `b3_summary`, `m1_folders`, `m2_entry`, `b1_critical`, `m3_graph`.
- Added mandatory cleanup (`shutil.rmtree`) in `finally` block.

## [21-March-2026 09:55] - React Flow Graph Alignment
- Refactored M3 output for React Flow compatibility:
	- Nodes: `{id, data: {label}}`
	- Edges: `{id, source, target}`
- Added deterministic edge IDs derived from source and target node IDs.

## [21-March-2026 10:10] - Path Normalization & Robust Entry Selection
- Normalized every M3 `data.label` to full repo-relative path.
- Cleaned M1 folder output to a deduplicated, stably sorted flat list.
- Improved M2 to evaluate all detected candidates and pick the one closest to repo root.
- Extended entry candidates to include `manage.py`.

## [21-March-2026 10:20] - Documentation Synchronization
- Updated local AI instructions in `ai-engine/AI/instructions.md`.
- Maintained prompt traceability by updating `ai-engine/prompt.txt`.

## [21-March-2026 10:45] - LLM Orchestrator Intelligence Layer
- Switched implementation to `feat/ai-llm-orchestrator` branch context.
- Added `generate_ai_insights(deterministic_data)` integration with FastRouter Chat Completions API.
- Passed deterministic `m1_folders`, `m2_entry`, and `m3_graph` payload to B3 and B1 prompts.
- Wired AI outputs into final contract fields:
	- `b3_summary`: model-generated 3-sentence architectural summary.
	- `b1_critical`: model-generated top 5 critical files with reasons.
- Added resilient fallback behavior for B3/B1 when LLM call fails.

