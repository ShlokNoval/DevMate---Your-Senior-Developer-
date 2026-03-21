# RAGBuster Repository Instructions (Global)

## Scope
These instructions apply to the entire repository. Folder-level AI instructions can add stricter local rules.

## System Architecture
- frontend (Next.js, React Flow)
- gateway-go (Go API)
- ai-engine (Python FastAPI)

## Contract Requirements
Analysis responses must include:
- b3_summary
- m1_folders
- m2_entry
- b1_critical
- m3_graph

## Engineering Rules
- Keep deterministic extraction logic as the primary source of structural truth.
- Use type hints and modular functions in Python services.
- Avoid hardcoding secrets; use environment variables.
- Keep Docker and compose structure stable.

## Branching and Logging
- Use feature branches, merge into dev.
- Maintain logs in:
	- logs.md (repo root)
	- service-level logs under each module's AI folder
- Keep documentation current with each milestone.
