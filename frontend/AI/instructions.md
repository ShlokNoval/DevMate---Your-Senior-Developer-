# Frontend Instructions

## Scope
Applies to all files under `frontend/`.

## Stack
- Next.js
- React Flow for dependency graph rendering

## Integration Requirements
- Consume analysis contract keys as-is:
	- b3_summary
	- m1_folders
	- m2_entry
	- b1_critical
	- m3_graph
- Render `m3_graph` using React Flow node/edge schema from AI engine.

## UI Rules
- Keep deterministic data visible and clearly separated from AI interpretations.
- Preserve strict typing for API payloads.
- Avoid changing contract field names.

## Status
- Frontend integration implementation pending.
