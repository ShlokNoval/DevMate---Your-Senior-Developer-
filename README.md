# Wings_RAGBuster

Codebase Intelligence Agent for WINGS-2K26 using Graph-Augmented Generation (GAG): deterministic code extraction + LLM reasoning.

## Architecture
- frontend: Next.js + React Flow (UI graph visualization)
- gateway-go: Go API layer (orchestration and persistence)
- ai-engine: FastAPI deterministic extraction + AI intelligence layer

## Master JSON Contract
All services must exchange the same analysis envelope:
- b3_summary
- m1_folders
- m2_entry
- b1_critical
- m3_graph (nodes/edges)

## AI Engine Status (dev)
- Deterministic extraction implemented:
	- M1: folder structure
	- M2: entry point detection (closest to root)
	- M3: import graph (React Flow format)
- B2 execution flow tracer implemented:
	- Entry-based deterministic execution-flow approximation from dependency edges
- Intelligence layer implemented:
	- B3 summary via FastRouter
	- B1 critical files via FastRouter
- Security Sentinel implemented:
	- Deterministic AI-VAPT style hotspot scan
	- Security risk score + leaked architectural secrets list
- Evolution Tracer implemented:
	- Git history analysis (first/latest commit + churn hotspots)
- Impact Radius predictor implemented:
	- Deterministic blast-radius from dependency graph
	- Dedicated `POST /impact-radius` endpoint with AI warning text
- Smoke test completed on dev branch (`/health`, `/analyze`).

## Environment Variables
AI engine reads:
- FASTRTR_API_KEY
- FASTRTR_BASE_URL
- FASTRTR_MODEL
- LOG_TRUNCATE_CHARS

## Run (AI Engine)
From repo root:
- `set -a && source ../.env.example && set +a`
- `uvicorn ai-engine.main:app --host 127.0.0.1 --port 8000`

## AI Hardening
- Clone failure mapping with explicit error codes/messages (private repo, not found, rate limit, clone failed)
- FastRouter retry + exponential backoff + timeout
- Circuit breaker behavior for repeated upstream AI failures

## Branching
- No direct development on main.
- Work through feature branches and merge into dev.
- Keep instructions and logs updated per folder.