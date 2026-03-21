# 🔗 Frontend Integration Guide

## For Friend A (Backend Integrator)

This guide explains how to connect the frontend to the Go Gateway backend.

---

## Quick Start

```bash
cd frontend
npm install
npm run dev
# Open http://localhost:3000
```

---

## Step 1: Switch from Mock to Real Backend

Edit `frontend/.env.local`:

```diff
- NEXT_PUBLIC_USE_MOCK=true
+ NEXT_PUBLIC_USE_MOCK=false
```

Set the Go Gateway URL (default is already `http://localhost:8080`):

```
NEXT_PUBLIC_API_URL=http://localhost:8080
```

---

## Step 2: API Entry Points

All backend calls go through **one file**: `src/services/api.ts`

### Entry Point #1 — REST Analysis

```
GET {API_URL}/api/analyze?url={github_url}
```

Response format (Master JSON Contract):

```json
{
  "status": "success",
  "data": {
    "repo_url": "string",
    "b3_summary": "string",
    "m1_folders": [{ "path": "string", "description": "string" }],
    "m2_entry": { "file": "string", "boot_flow": "string" },
    "b1_critical": ["string"],
    "m3_graph": {
      "nodes": [{ "id": "string", "type": "default", "data": { "label": "string" }, "position": { "x": 0, "y": 0 } }],
      "edges": [{ "id": "string", "source": "string", "target": "string", "label": "string", "animated": true }]
    }
  }
}
```

### Entry Point #2 — SSE Stream (Optional, for live terminal)

```
GET {API_URL}/api/analyze/stream?url={github_url}
```

SSE event format:

```json
{ "type": "system|ai|progress|complete|error", "message": "string" }
```

When `type` is `"complete"`, the `data` field should contain the full analysis response.

---

## Step 3: Key Files to Know

| File | Purpose |
|------|---------|
| `src/services/api.ts` | **All API calls** — edit only this file to change backend URLs |
| `src/types/analysis.ts` | TypeScript types matching backend JSON |
| `src/data/mock_report.json` | Mock data for offline development |
| `src/hooks/useAnalysis.ts` | React hook managing analysis lifecycle |
| `.env.local` | Environment variables (API URL, mock toggle) |

---

## Step 4: Error Handling

The frontend expects error responses in this format:

```json
{ "error": "message" }
```

Status codes: `400` for bad input, `500` for server errors.

---

## CORS

The Go Gateway must allow `http://localhost:3000` (or `*`) in CORS headers.

---

## Docker

```bash
docker build -t ragbuster-frontend .
docker run -p 3000:3000 ragbuster-frontend
```
