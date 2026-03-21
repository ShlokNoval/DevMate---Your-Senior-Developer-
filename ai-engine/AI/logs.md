# AI Engine Development Logs

## [21-March-2026 10:00] - Deterministic Extraction Delivery
- Implemented core analyze flow in `ai-engine/main.py`.
- Added shallow repo clone into unique temp paths.
- Implemented M1 folder extraction.
- Implemented M2 entrypoint detection with closest-to-root behavior.
- Implemented M3 dependency graph extraction from imports.

## [21-March-2026 10:30] - Intelligence Layer Delivery
- Added FastRouter integration via `generate_ai_insights(deterministic_data)`.
- Added B3 prompt for tech stack + 3-sentence architectural summary.
- Added B1 prompt for top 5 critical files with reasons.
- Integrated B3 and B1 outputs into final contract response.
- Added fallback behavior when upstream LLM call is unavailable.

## [21-March-2026 11:00] - Dev Branch Smoke Test (AI Engine)
- Branch validated: `dev`
- Server run command: `set -a && source ../.env.example && set +a && uvicorn ai-engine.main:app --host 127.0.0.1 --port 8000`
- Health check: `GET /health` returned `{"status":"ok"}`
- Smoke test request:
	- `POST /analyze`
	- Body: `{"repo_url":"https://github.com/octocat/Hello-World"}`
- Exact response shape observed:
	- Top-level: `repo_url`, `status`, `analysis`
	- `analysis`: `b3_summary`, `m1_folders`, `m2_entry`, `b1_critical`, `m3_graph`
	- `m3_graph`: `nodes`, `edges`
- Sample values from this run:
	- `status`: `success`
	- `m1_folders`: `[]`
	- `m2_entry`: `{ "file": "", "description": "No entry point found" }`
	- `b1_critical`: `[]`
	- `m3_graph`: `{ "nodes": [], "edges": [] }`
