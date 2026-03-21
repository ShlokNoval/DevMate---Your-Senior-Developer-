# Wings RAGBuster (V1)

Wings RAGBuster is a multi-service repository analysis platform that combines deterministic codebase signals with AI-assisted summaries.

It provides:
- **M1**: repository summary and architecture understanding
- **M2**: critical files and execution flow hints
- **M3**: dependency graph (clustered/collapsible in UI)
- **B1/B2/B3**: code quality and deeper technical analysis enhancements

This README is platform-independent and focused on a clean V1 setup.

---

## 1) Prerequisites

Install the following on your machine:

- **Git** (2.30+)
- **Docker** and **Docker Compose** (recommended path)
- **Node.js** 18+ (if running frontend locally without Docker)
- **Python** 3.10+ (if running AI engine locally without Docker)
- **Go** 1.22+ (if running gateway locally without Docker)

Recommended minimum resources:
- 4 CPU cores
- 8 GB RAM
- Stable internet (for cloning test repositories)

---

## 2) Project Structure

Main services:

- `ai-engine/` — FastAPI analysis engine
- `gateway-go/` — Go Fiber API gateway + caching/proxy layer
- `frontend/` — Next.js UI
- `docker-compose.yml` — full local stack launcher

---

## 3) Environment Setup

Create a `.env` file in `Wings_RAGBuster/` (or export environment variables in your shell).

### Required

- `GEMINI_API_KEY` — Google AI Studio API key

### Optional / Recommended

- `FASTROUTER_API_KEY` — if your AI routing path requires it
- `DATABASE_URL` — Postgres URL (Neon or local Postgres)
- `REDIS_URL` — Redis connection URL
- `POSTGRES_URL` — explicit gateway Postgres URL if used by your compose/env wiring

Example:

```env
GEMINI_API_KEY=your_google_ai_studio_key
FASTROUTER_API_KEY=optional_router_key
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/wings
REDIS_URL=redis://redis:6379/0
POSTGRES_URL=postgres://postgres:postgres@postgres:5432/wings
```

---

## 4) Run with Docker (Recommended)

From `Wings_RAGBuster/`:

```bash
docker compose up --build
```

Expected endpoints:

- Frontend: `http://localhost:3000`
- Gateway API: `http://localhost:8080`
- AI Engine: `http://localhost:8000`

To stop:

```bash
docker compose down
```

To wipe containers + volumes for clean restart:

```bash
docker compose down -v
```

---

## 5) Local Run (Without Docker)

### AI Engine

```bash
cd ai-engine
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Gateway

```bash
cd gateway-go
go mod tidy
go run main.go
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## 6) Quick Validation Flow

1. Open `http://localhost:3000`
2. Analyze a public GitHub repository URL
3. Confirm UI sections render:
   - repository summary (M1)
   - critical files + flow (M2)
   - dependency graph (M3)
   - top insights and warnings panel
   - source-of-truth badges (Hot cache / NeonDB / Fresh AI)

Optional cache-bypass testing:
- add `force_refresh=1` on analyze requests (through gateway API) to force a fresh AI/analysis path.

---

## 7) Test Repository Set (V1)

Use this set to validate behavior across diverse codebases:

- `https://github.com/octocat/Hello-World`
- `https://github.com/vercel/next.js`
- `https://github.com/spring-projects/spring-boot`
- `https://github.com/microsoft/vscode`
- `https://github.com/facebook/react`
- `https://github.com/django/django`
- `https://github.com/tensorflow/tensorflow`
- `https://github.com/golang/go`
- `https://github.com/torvalds/linux`
- `https://github.com/kubernetes/kubernetes`
- `https://github.com/openai/openai-python`
- `https://github.com/fastapi/fastapi`

---

## 8) NeonDB Dashboard Access

If you use Neon for Postgres caching/persistence:

1. Sign in at `https://console.neon.tech/`
2. Open your project and database branch
3. Copy the connection string from **Connection Details**
4. Set it as `DATABASE_URL` (and/or `POSTGRES_URL` per your config)
5. Verify connectivity by checking gateway logs after startup

Notes:
- Keep SSL parameters required by Neon in your URL.
- Never commit credentials to the repository.

---

## 9) Troubleshooting

- **502 / upstream unavailable**:
  - ensure `ai-engine` is healthy before hitting gateway endpoints.
- **No graph edges for a large repo**:
  - check deterministic warnings/validation score in UI; repository may use patterns not resolved statically.
- **Slow first request**:
  - initial clone + analysis is expected; subsequent runs should benefit from cache.
- **Missing API key errors**:
  - verify `GEMINI_API_KEY` is loaded into the running service environment.

---

## 10) V1 Status

Wings RAGBuster V1 includes:
- mandatory analysis modules M1/M2/M3
- enhanced insights and progressive disclosure
- provenance/source badges
- deterministic validation checks surfaced in UI
- improved gateway resilience and caching behavior

For detailed V1 report and tested repository references, see the top-level project report:
- `../GOOGLE_AI_STUDIO_REPORT.md`
