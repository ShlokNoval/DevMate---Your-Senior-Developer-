# Wings RAGBuster (V1)

AI-powered Codebase Intelligence Agent for rapid onboarding into large repositories.

![Wings RAGBuster V1 Architecture](docs/architecture-v1.svg)

## Quick Start (3 Commands)

```bash
cp .env.example .env
```

```bash
docker compose up --build
```

```bash
curl "http://localhost:8080/api/analyze?url=https://github.com/octocat/Hello-World"
```

## What It Solves

Given a GitHub repository URL, RAGBuster generates a structured understanding of:
- `[M1]` folder/module structure with purpose descriptions
- `[M2]` entry point and startup/execution path
- `[M3]` dependency graph with interactive visualization
- `[B1/B2/B3]` critical files, execution flow narrative, and intelligent summary

## Architecture

- `frontend` (Next.js + React Flow): user input, live updates, visualization
- `gateway-go` (Go Fiber): orchestration, SSE, CORS, dual-tier cache metadata
- `ai-engine` (FastAPI): deterministic extraction + AI enrichment
- `redis` + `postgres/neondb`: hot cache + persistent `analysis_json`

## GAG vs RAG (Technical)

- **Traditional RAG**: retrieves chunks from vector stores and generates text from those chunks.
- **GAG (Graph-Augmented Generation)** in RAGBuster: builds deterministic code structure first (entry, dependencies, critical paths), then uses LLM output as an enrichment layer over that graph-aware foundation.
- Result: lower hallucination risk, better architecture explainability, and better onboarding signals for large repos.

## Environment Variables

Use `.env.example` as source-of-truth. Required keys include:
- `NEON_DB_URL`
- `AI_ENGINE_URL`
- `FASTRTR_API_KEY`
- `FASTRTR_MODEL`
- `REDIS_URL`

For Docker Compose networking, keep:
- `AI_ENGINE_URL=http://ai-engine:8000`

## Local Endpoints

- Frontend: `http://localhost:3001`
- Gateway: `http://localhost:8080`
- AI Engine: `http://localhost:8000`

## Judge-Machine Reliability Notes

- `docker compose up --build` runs the full stack with health-gated startup dependencies.
- Gateway is configured with `ReadTimeout=120s` and `WriteTimeout=120s` for deep analysis runs.
- CORS is `*` to allow UI launch from any port.
- `frontend/src/data/static_demo.json` is included for offline demo fallback.

## NeonDB Dashboard Access

1. Open `https://console.neon.tech/`
2. Select project/branch/database
3. Copy connection string
4. Set `NEON_DB_URL` in `.env`

## Test Repository Set (V1)

- `https://github.com/programiz/Calculator.git`
- `https://github.com/javascriptbear/todo_react_app.git`
- `https://github.com/zeeshan-0010/Placement-Portal.git`
- `https://github.com/justEhmadSaeed/timetable-scheduler.git`
- `https://github.com/Pswaikar1742/FSD-LAB-`
- `https://github.com/Pswaikar1742/DOOM-1993-recreation-using-Python`
- `https://github.com/Pswaikar1742/map-in-cpp`
- `https://github.com/Pswaikar1742/CDACsolutionPSW`
