from __future__ import annotations

import ast
import json
import os
import re
import shutil
import uuid
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import FastAPI, HTTPException
from git import Repo
from pydantic import BaseModel, HttpUrl


TMP_ROOT = Path("./tmp_repos")
EXCLUDED_DIRS = {
    ".git",
    "__pycache__",
    ".next",
    "node_modules",
    ".venv",
    "venv",
    "dist",
    "build",
    "coverage",
    ".pytest_cache",
}
ENTRY_CANDIDATES = ["package.json", "main.py", "server.js", "index.js", "manage.py"]


class RepoRequest(BaseModel):
    repo_url: HttpUrl


class AnalyzeResponse(BaseModel):
    repo_url: str
    status: str
    analysis: dict[str, Any]


app = FastAPI(title="RAGBuster AI Engine")


def clone_repo_shallow(repo_url: str) -> Path:
    TMP_ROOT.mkdir(parents=True, exist_ok=True)
    clone_path = TMP_ROOT / f"repo_{uuid.uuid4().hex}"
    Repo.clone_from(repo_url, clone_path, depth=1)
    return clone_path


def normalize_path(path: Path, base: Path) -> str:
    return f"/{path.relative_to(base).as_posix()}"


def _node_id(file_path: Path, repo_root: Path) -> str:
    return file_path.relative_to(repo_root).as_posix()


def get_folder_structure(path: Path) -> list[dict[str, str]]:
    folder_paths: set[str] = set()

    for root, dirnames, _ in os.walk(path):
        dirnames[:] = [item for item in dirnames if item not in EXCLUDED_DIRS]
        current = Path(root)
        if current == path:
            continue
        folder_paths.add(normalize_path(current, path))

    return [{"path": item, "description": ""} for item in sorted(folder_paths)]


def find_entry_point(path: Path) -> dict[str, str]:
    priority = {name: index for index, name in enumerate(ENTRY_CANDIDATES)}
    matches: list[tuple[Path, str]] = []

    for root, dirnames, filenames in os.walk(path):
        dirnames[:] = [item for item in dirnames if item not in EXCLUDED_DIRS]
        filename_set = set(filenames)
        for candidate in ENTRY_CANDIDATES:
            if candidate in filename_set:
                matches.append((Path(root) / candidate, candidate))

    if not matches:
        return {"file": "", "description": "No entry point found"}

    best_path, best_candidate = min(
        matches,
        key=lambda value: (
            len(value[0].relative_to(path).parts),
            priority[value[1]],
            value[0].relative_to(path).as_posix(),
        ),
    )

    return {
        "file": normalize_path(best_path, path),
        "description": f"Detected by deterministic scan for {best_candidate} (closest to repository root)",
    }


def _python_import_targets(file_path: Path) -> list[str]:
    targets: list[str] = []
    try:
        source = file_path.read_text(encoding="utf-8", errors="ignore")
        tree = ast.parse(source)
    except SyntaxError:
        return targets

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name:
                    targets.append(alias.name)
        elif isinstance(node, ast.ImportFrom) and node.module:
            targets.append(node.module)

    return targets


def _js_import_targets(file_path: Path) -> list[str]:
    source = file_path.read_text(encoding="utf-8", errors="ignore")
    import_re = re.compile(r"import\s+(?:[^\n]*?\s+from\s+)?['\"]([^'\"]+)['\"]", re.MULTILINE)
    require_re = re.compile(r"require\(\s*['\"]([^'\"]+)['\"]\s*\)")
    targets = import_re.findall(source)
    targets.extend(require_re.findall(source))
    return targets


def _resolve_local_target(source_file: Path, import_target: str, repo_root: Path) -> Path | None:
    if not import_target.startswith((".", "/")):
        return None

    source_dir = source_file.parent
    candidate = repo_root / import_target.lstrip("/") if import_target.startswith("/") else source_dir / import_target
    possible_files = [
        candidate,
        candidate.with_suffix(".py"),
        candidate.with_suffix(".js"),
        candidate.with_suffix(".ts"),
        candidate / "__init__.py",
        candidate / "index.js",
        candidate / "index.ts",
    ]

    for item in possible_files:
        if item.exists() and item.is_file():
            return item.resolve()

    return None


def extract_dependencies(path: Path) -> dict[str, list[dict[str, Any]]]:
    nodes_by_id: dict[str, dict[str, Any]] = {}
    edges: list[dict[str, str]] = []
    seen_edges: set[tuple[str, str]] = set()

    files: list[Path] = []
    for root, dirnames, filenames in os.walk(path):
        dirnames[:] = [item for item in dirnames if item not in EXCLUDED_DIRS]
        for filename in filenames:
            if filename.endswith((".py", ".js", ".ts")):
                files.append(Path(root) / filename)

    for file_path in files:
        source_id = _node_id(file_path, path)
        nodes_by_id[source_id] = {"id": source_id, "data": {"label": source_id}}

    for file_path in files:
        source_id = _node_id(file_path, path)
        imports = _python_import_targets(file_path) if file_path.suffix == ".py" else _js_import_targets(file_path)

        for import_target in imports:
            resolved = _resolve_local_target(file_path, import_target, path)
            if not resolved:
                continue

            target_path = Path(resolved)
            if path not in target_path.parents and target_path != path:
                continue

            target_id = _node_id(target_path, path)
            if target_id not in nodes_by_id:
                nodes_by_id[target_id] = {"id": target_id, "data": {"label": target_id}}

            edge_key = (source_id, target_id)
            if edge_key in seen_edges:
                continue

            seen_edges.add(edge_key)
            edge_id = f"e-{source_id.replace('/', '_')}-{target_id.replace('/', '_')}"
            edges.append({"id": edge_id, "source": source_id, "target": target_id})

    nodes = [nodes_by_id[key] for key in sorted(nodes_by_id)]
    edge_list = sorted(edges, key=lambda edge: (edge["source"], edge["target"]))
    return {"nodes": nodes, "edges": edge_list}


def _truncate_payload(payload: dict[str, Any]) -> str:
    limit = int(os.getenv("LOG_TRUNCATE_CHARS", "2000"))
    raw = json.dumps(payload, ensure_ascii=False)
    return raw if len(raw) <= limit else f"{raw[:limit]}... [truncated]"


def _call_fastrouter(prompt: str, deterministic_data: dict[str, Any]) -> str:
    api_key = os.getenv("FASTRTR_API_KEY", "").strip()
    base_url = os.getenv("FASTRTR_BASE_URL", "https://go.fastrouter.ai/api/v1").rstrip("/")
    model = os.getenv("FASTRTR_MODEL", "anthropic/claude-sonnet-4-20250514")

    if not api_key:
        raise ValueError("FASTRTR_API_KEY is missing")

    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": "You are a senior software architect. Be precise and deterministic. Return only the requested output format.",
            },
            {
                "role": "user",
                "content": f"{prompt}\n\nDeterministic repository data (JSON):\n{_truncate_payload(deterministic_data)}",
            },
        ],
        "temperature": 0.2,
    }

    request = Request(
        url=f"{base_url}/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=45) as response:
            body = response.read().decode("utf-8")
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="ignore") if error.fp else str(error)
        raise RuntimeError(f"FastRouter HTTP error: {error.code} {detail}") from error
    except URLError as error:
        raise RuntimeError(f"FastRouter connection error: {error}") from error

    parsed = json.loads(body)
    choices = parsed.get("choices", [])
    if not choices:
        raise RuntimeError("FastRouter returned no choices")

    content = choices[0].get("message", {}).get("content", "")
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts = [item.get("text", "") for item in content if isinstance(item, dict)]
        return "\n".join(part for part in parts if part).strip()
    return str(content).strip()


def _parse_b1_response(content: str) -> list[dict[str, str]]:
    cleaned = content.strip()

    try:
        maybe_json = json.loads(cleaned)
        if isinstance(maybe_json, list):
            items: list[dict[str, str]] = []
            for item in maybe_json[:5]:
                if isinstance(item, dict):
                    file_value = str(item.get("file", "")).strip()
                    reason_value = str(item.get("reason", "")).strip()
                    if file_value:
                        items.append({"file": file_value, "reason": reason_value})
            if items:
                return items
    except json.JSONDecodeError:
        pass

    lines = [line.strip("-• \t") for line in cleaned.splitlines() if line.strip()]
    fallback_items: list[dict[str, str]] = []
    for line in lines[:5]:
        if ":" in line:
            file_value, reason_value = line.split(":", 1)
            fallback_items.append({"file": file_value.strip(), "reason": reason_value.strip()})
        else:
            fallback_items.append({"file": line, "reason": "Identified by AI as execution-critical"})
    return fallback_items


def _deterministic_critical_files(path: Path) -> list[dict[str, str]]:
    pattern_reasons = {
        "config.py": "Configuration bootstrap",
        "settings.py": "Application settings",
        "db.py": "Database initialization",
        "database.py": "Database connectivity",
        "auth.py": "Authentication or authorization flow",
        "security.py": "Security middleware or policy",
        "server.js": "Node.js server entry",
        "app.js": "Application bootstrapping",
        "main.py": "Python entrypoint or runner",
    }

    findings: list[dict[str, str]] = []
    for root, dirnames, filenames in os.walk(path):
        dirnames[:] = [item for item in dirnames if item not in EXCLUDED_DIRS]
        for filename in filenames:
            if filename in pattern_reasons:
                findings.append(
                    {
                        "file": normalize_path(Path(root) / filename, path),
                        "reason": pattern_reasons[filename],
                    }
                )

    unique: dict[str, str] = {}
    for item in findings:
        unique[item["file"]] = item["reason"]
    return [{"file": file_path, "reason": unique[file_path]} for file_path in sorted(unique)][:5]


def generate_ai_insights(deterministic_data: dict[str, Any]) -> dict[str, Any]:
    b3_prompt = (
        "Based on this folder structure and dependency map, identify the primary tech stack "
        "and write a 3-sentence architectural summary."
    )
    b1_prompt = (
        "Identify the top 5 most critical files for system execution and explain WHY they are critical. "
        "Return STRICT JSON array only in this format: "
        "[{\"file\": \"<repo-relative-path>\", \"reason\": \"<why>\"}]"
    )

    b3_summary = _call_fastrouter(b3_prompt, deterministic_data)
    b1_raw = _call_fastrouter(b1_prompt, deterministic_data)
    b1_critical = _parse_b1_response(b1_raw)

    return {
        "b3_summary": b3_summary,
        "b1_critical": b1_critical,
    }


def build_fallback_summary(path: Path, deterministic_data: dict[str, Any]) -> str:
    folder_count = len(deterministic_data.get("m1_folders", []))
    node_count = len(deterministic_data.get("m3_graph", {}).get("nodes", []))
    edge_count = len(deterministic_data.get("m3_graph", {}).get("edges", []))
    entry = deterministic_data.get("m2_entry", {}).get("file") or "not detected"
    return (
        f"Deterministic analysis for {path.name}: {folder_count} folders, entry point {entry}, "
        f"and dependency graph with {node_count} nodes/{edge_count} edges."
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/analyze", response_model=AnalyzeResponse)
def analyze_repo(request: RepoRequest) -> AnalyzeResponse:
    repo_path: Path | None = None

    try:
        repo_path = clone_repo_shallow(str(request.repo_url))

        m1_folders = get_folder_structure(repo_path)
        m2_entry = find_entry_point(repo_path)
        m3_graph = extract_dependencies(repo_path)

        deterministic_data = {
            "m1_folders": m1_folders,
            "m2_entry": m2_entry,
            "m3_graph": m3_graph,
        }

        try:
            ai_insights = generate_ai_insights(deterministic_data)
            b3_summary = ai_insights["b3_summary"]
            b1_critical = ai_insights["b1_critical"]
        except Exception:
            b3_summary = build_fallback_summary(repo_path, deterministic_data)
            b1_critical = _deterministic_critical_files(repo_path)

        return AnalyzeResponse(
            repo_url=str(request.repo_url),
            status="success",
            analysis={
                "b3_summary": b3_summary,
                "m1_folders": m1_folders,
                "m2_entry": m2_entry,
                "b1_critical": b1_critical,
                "m3_graph": m3_graph,
            },
        )

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"analysis_failed: {exc}") from exc

    finally:
        if repo_path and repo_path.exists():
            shutil.rmtree(repo_path, ignore_errors=True)
