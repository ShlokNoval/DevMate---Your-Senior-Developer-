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

## [21-March-2026 11:35] - Security + Evolution + Impact Upgrade
- Added hardening for clone and LLM paths:
	- explicit structured API error codes/messages for clone/auth/not-found/rate-limit/upstream cases
	- FastRouter retry/backoff + timeout
	- in-memory circuit breaker for repeated FastRouter failures
- Added `b2_execution_flow` output for deterministic execution flow tracing.
- Added `security_sentinel` module:
	- security risk score
	- severity classification
	- leaked architectural secrets / hotspot findings
- Added `evolution_tracer` module:
	- first and latest commit insights
	- most churned files
	- evolution summary string
- Added `impact_radius` module:
	- direct + transitive impacted files for a target node
	- AI-generated developer warning sentence(s)
- Added `POST /impact-radius` endpoint for targeted blast radius requests.

## [21-March-2026 11:52] - Live Smoke Test (Analyze + Impact Radius)
- Runtime: `uvicorn ai-engine.main:app --host 127.0.0.1 --port 8000`
- Health check: `GET /health` => HTTP `200`
- `POST /analyze` test repo: `https://github.com/octocat/Hello-World`
	- HTTP status: `200`
	- Response included: `b3_summary`, `m1_folders`, `m2_entry`, `b2_execution_flow`, `b1_critical`, `m3_graph`, `security_sentinel`, `evolution_tracer`, `impact_radius`
- `POST /impact-radius` test repo: `https://github.com/expressjs/express` with target `lib/response.js`
	- HTTP status: `200`
	- Response included: `target_file`, `direct_and_transitive_impacted_files`, `impacted_count`, `developer_warning`
- Lock gate result: ✅ both critical endpoints returned HTTP 200. Codebase lock condition satisfied.

## [21-March-2026 12:20] - Infra Redis Cache Layer (Analyze Endpoint)
- Created branch `feat/infra-redis-cache` for infrastructure performance upgrade.
- Added Redis cache check before expensive analysis in `POST /analyze`:
	- cache key format: `ragbuster:<repo_url>`
	- on cache hit: return cached JSON response immediately
	- on cache miss: execute full analysis flow
- Added write-through caching after successful analysis response with TTL = 1 hour (`3600s`).
- Added Redis environment controls:
	- `REDIS_ENABLED` (default `true`)
	- `REDIS_URL` (default `redis://localhost:6379/0`)
	- `REDIS_TTL_SECONDS` (default `3600`)
- Added graceful fallback behavior: if Redis package/connection is unavailable, analysis continues without cache.

## [21-March-2026 12:25] - Main Branch Containerized E2E Validation
- Runtime topology validated via Docker Compose:
	- `ragbuster-ai-engine`
	- `ragbuster-go-gateway`
	- `ragbuster-frontend`
	- `ragbuster-redis` (healthy)
	- `ragbuster-postgres` (healthy)
- Added explicit Redis cache observability in analyze path logs (`Redis Cache Hit/Miss`).

## [21-March-2026 12:26] - Analyze Endpoint Performance + Contract Verification
- Test repo: `https://github.com/octocat/Spoon-Knife`
- Cache reset performed before cold request:
	- deleted Redis key `ragbuster:<repo_url>`
	- deleted Postgres cache row(s) from gateway table `codebase_reports`
- Measured via gateway `/api/analyze`:
	- cold path: `1.131408s`
	- warm path: `0.000749s`
- Response verification:
	- `status=success`
	- `analysis.security_sentinel` present
	- `analysis.m3_graph` present
- Persistence verification:
	- Postgres cache row count for test repo = `1` after analyze call.
- Log evidence verification:
	- observed both `Redis Cache Miss` and `Redis Cache Hit` entries in AI container logs.

## [21-March-2026 12:27] - Impact Radius API Validation
- Endpoint: `POST /impact-radius`
- Request payload requirement confirmed: use `target_file` field.
- Successful response sample properties:
	- top-level `status=success`
	- top-level `impact_radius` object
	- `impact_radius.target_file`
	- `impact_radius.direct_and_transitive_impacted_files`
	- `impact_radius.impacted_count`

## [21-March-2026 14:20] - User-Requested Graph Accuracy and Math Integrity Pass
- User requested stronger dependency edge quality for mixed and large repos.
- Refined deterministic import resolution and edge extraction reliability, including validation safeguards for graph consistency.
- Added explicit audit-level integrity checks to prevent invalid node/edge relationships from passing readiness gates.
- Verified service health, extraction output shape, and post-fix end-to-end audit success criteria.
