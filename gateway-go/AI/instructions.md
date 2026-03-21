# Gateway Instructions

## Scope
Applies to all files under `gateway-go/`.

## Stack
- Go service layer
- Responsible for mediation between frontend and ai-engine

## Contract Rules
- Forward and persist analysis payloads without renaming core keys:
	- b3_summary
	- m1_folders
	- m2_entry
	- b1_critical
	- m3_graph
- Enforce strict error handling for all external calls.

## Operational Rules
- Keep request/response schema aligned with AI engine contract versions.
- Add observability logs around AI engine calls and response validation.

## Status
- Gateway integration implementation pending.
