from __future__ import annotations

import ast
import json
import logging
import os
import re
import shutil
import threading
import time
import uuid
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import FastAPI, HTTPException
from git import Repo
from pydantic import BaseModel, HttpUrl

try:
    import redis  # type: ignore
except Exception:  # pragma: no cover - graceful fallback when redis dependency is absent
    redis = None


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


class ImpactRadiusRequest(BaseModel):
    repo_url: HttpUrl
    target_file: str


class AnalyzeResponse(BaseModel):
    repo_url: str
    status: str
    analysis: dict[str, Any]


app = FastAPI(title="RAGBuster AI Engine")
logger = logging.getLogger("ragbuster.ai")
if not logging.getLogger().handlers:
    logging.basicConfig(level=logging.INFO)


class ApiError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


_circuit_lock = threading.Lock()
_circuit_failures = 0
_circuit_open_until = 0.0

_redis_lock = threading.Lock()
_redis_client: Any | None = None


def _redis_enabled() -> bool:
    return os.getenv("REDIS_ENABLED", "true").strip().lower() in {"1", "true", "yes", "on"}


def _redis_url() -> str:
    return os.getenv("REDIS_URL", "redis://localhost:6379/0").strip()


def _redis_ttl_seconds() -> int:
    return int(os.getenv("REDIS_TTL_SECONDS", "3600"))


def _redis_cache_key(repo_url: str) -> str:
    return f"ragbuster:{repo_url}"


def _get_redis_client() -> Any | None:
    global _redis_client
    if not _redis_enabled() or redis is None:
        return None

    with _redis_lock:
        if _redis_client is not None:
            return _redis_client
        try:
            client = redis.from_url(_redis_url(), decode_responses=True)
            client.ping()
            _redis_client = client
        except Exception:
            _redis_client = None
        return _redis_client


def _get_cached_analysis(repo_url: str) -> dict[str, Any] | None:
    client = _get_redis_client()
    if client is None:
        return None

    try:
        raw_value = client.get(_redis_cache_key(repo_url))
        if not raw_value:
            return None
        parsed = json.loads(raw_value)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        return None
    return None


def _set_cached_analysis(repo_url: str, payload: dict[str, Any]) -> None:
    client = _get_redis_client()
    if client is None:
        return

    try:
        client.set(_redis_cache_key(repo_url), json.dumps(payload, ensure_ascii=False), ex=_redis_ttl_seconds())
    except Exception:
        return


def _ai_retry_max() -> int:
    return int(os.getenv("AI_MAX_RETRIES", "3"))


def _ai_timeout() -> int:
    return int(os.getenv("AI_TIMEOUT_SECONDS", "45"))


def _ai_backoff_base() -> float:
    return float(os.getenv("AI_RETRY_BASE_SECONDS", "1.0"))


def _circuit_threshold() -> int:
    return int(os.getenv("AI_CIRCUIT_FAILURE_THRESHOLD", "3"))


def _circuit_cooldown() -> int:
    return int(os.getenv("AI_CIRCUIT_COOLDOWN_SECONDS", "60"))


def _is_circuit_open() -> bool:
    with _circuit_lock:
        return time.time() < _circuit_open_until


def _record_ai_success() -> None:
    global _circuit_failures, _circuit_open_until
    with _circuit_lock:
        _circuit_failures = 0
        _circuit_open_until = 0.0


def _record_ai_failure() -> None:
    global _circuit_failures, _circuit_open_until
    with _circuit_lock:
        _circuit_failures += 1
        if _circuit_failures >= _circuit_threshold():
            _circuit_open_until = time.time() + _circuit_cooldown()


def _to_http_exception(error: ApiError) -> HTTPException:
    return HTTPException(
        status_code=error.status_code,
        detail={"code": error.code, "message": error.message},
    )


def clone_repo_shallow(repo_url: str) -> Path:
    TMP_ROOT.mkdir(parents=True, exist_ok=True)
    clone_path = TMP_ROOT / f"repo_{uuid.uuid4().hex}"
    try:
        Repo.clone_from(repo_url, clone_path, depth=1)
    except Exception as exc:
        lowered = str(exc).lower()
        shutil.rmtree(clone_path, ignore_errors=True)
        if "authentication failed" in lowered or "could not read username" in lowered or "access denied" in lowered:
            raise ApiError(401, "REPO_AUTH_FAILED", "Repository authentication failed or access is denied.") from exc
        if "not found" in lowered:
            raise ApiError(404, "REPO_NOT_FOUND", "Repository URL not found.") from exc
        if "rate limit" in lowered or "too many requests" in lowered:
            raise ApiError(429, "REPO_RATE_LIMITED", "Git provider rate limit exceeded while cloning repository.") from exc
        raise ApiError(502, "REPO_CLONE_FAILED", "Repository clone failed due to upstream git error.") from exc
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
    if _is_circuit_open():
        raise ApiError(503, "AI_CIRCUIT_OPEN", "AI provider circuit is open after consecutive failures. Try again shortly.")

    api_key = os.getenv("FASTRTR_API_KEY", "").strip()
    base_url = os.getenv("FASTRTR_BASE_URL", "https://go.fastrouter.ai/api/v1").rstrip("/")
    model = os.getenv("FASTRTR_MODEL", "anthropic/claude-sonnet-4-20250514")

    if not api_key:
        raise ApiError(500, "AI_CONFIG_MISSING_KEY", "FASTRTR_API_KEY is missing from environment.")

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

    last_error_message = ""
    for attempt in range(1, _ai_retry_max() + 1):
        try:
            with urlopen(request, timeout=_ai_timeout()) as response:
                body = response.read().decode("utf-8")
            _record_ai_success()
            break
        except HTTPError as error:
            detail = error.read().decode("utf-8", errors="ignore") if error.fp else str(error)
            last_error_message = f"{error.code} {detail}"
            retryable = error.code in {408, 409, 425, 429, 500, 502, 503, 504}
            _record_ai_failure()
            if retryable and attempt < _ai_retry_max():
                time.sleep(_ai_backoff_base() * (2 ** (attempt - 1)))
                continue
            if error.code == 401:
                raise ApiError(502, "AI_AUTH_FAILED", "FastRouter authentication failed. Verify credentials.") from error
            if error.code == 429:
                raise ApiError(429, "AI_RATE_LIMITED", "FastRouter rate limit exceeded.") from error
            raise ApiError(502, "AI_UPSTREAM_HTTP", f"FastRouter upstream error: {last_error_message}") from error
        except URLError as error:
            last_error_message = str(error)
            _record_ai_failure()
            if attempt < _ai_retry_max():
                time.sleep(_ai_backoff_base() * (2 ** (attempt - 1)))
                continue
            raise ApiError(504, "AI_UPSTREAM_TIMEOUT", f"FastRouter connection failed: {last_error_message}") from error
    else:
        raise ApiError(502, "AI_UPSTREAM_RETRY_EXHAUSTED", f"FastRouter failed after retries: {last_error_message}")

    parsed = json.loads(body)
    choices = parsed.get("choices", [])
    if not choices:
        raise ApiError(502, "AI_EMPTY_RESPONSE", "FastRouter returned no completion choices.")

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


def _extract_json_object(content: str) -> dict[str, Any] | None:
    cleaned = content.strip()
    if not cleaned:
        return None

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start_index = cleaned.find("{")
    end_index = cleaned.rfind("}")
    if start_index == -1 or end_index == -1 or end_index <= start_index:
        return None

    candidate = cleaned[start_index : end_index + 1]
    try:
        parsed = json.loads(candidate)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        return None
    return None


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
    combined_prompt = (
        "Analyze the deterministic repository data and return ONLY strict JSON object with this schema: "
        "{\"b3_summary\": \"<exactly 3 sentences>\", "
        "\"b1_critical\": [{\"file\": \"/<repo-relative-path>\", \"reason\": \"<concise reason>\"}]}. "
        "Rules: include up to 5 critical files, keep reasons concrete, and output valid JSON only."
    )

    raw = _call_fastrouter(combined_prompt, deterministic_data)
    parsed = _extract_json_object(raw)
    if not parsed:
        raise ApiError(502, "AI_PARSE_FAILED", "Unable to parse structured AI insights.")

    b3_summary = str(parsed.get("b3_summary", "")).strip()
    critical_raw = parsed.get("b1_critical", [])
    b1_critical: list[dict[str, str]] = []
    if isinstance(critical_raw, list):
        for item in critical_raw[:5]:
            if not isinstance(item, dict):
                continue
            file_value = str(item.get("file", "")).strip()
            reason_value = str(item.get("reason", "")).strip()
            if file_value:
                b1_critical.append({"file": file_value, "reason": reason_value})

    if not b3_summary:
        raise ApiError(502, "AI_EMPTY_SUMMARY", "AI summary is empty.")

    return {
        "b3_summary": b3_summary,
        "b1_critical": b1_critical,
    }


def _collect_code_files(path: Path) -> list[Path]:
    files: list[Path] = []
    for root, dirnames, filenames in os.walk(path):
        dirnames[:] = [item for item in dirnames if item not in EXCLUDED_DIRS]
        for filename in filenames:
            if filename.endswith((".py", ".js", ".ts", ".go", ".java", ".jsx", ".tsx")):
                files.append(Path(root) / filename)
    return files


def security_sentinel(path: Path, deterministic_data: dict[str, Any]) -> dict[str, Any]:
    findings: list[dict[str, str]] = []
    security_files = {
        "auth.py",
        "auth.js",
        "middleware.py",
        "middleware.js",
        "security.py",
        "jwt.py",
        "auth.middleware.go",
        "auth_middleware.go",
    }
    sanitizer_tokens = ["sanitize", "validator", "validation", "escape", "prepared", "parameterized"]
    db_tokens = ["select ", "insert ", "update ", "delete ", "db.", "cursor.execute", "query("]
    privileged_route_tokens = ["/admin", "/delete", "/internal", "router.delete", "app.delete", "@app.delete"]

    files = _collect_code_files(path)
    has_auth_layer = False
    has_input_sanitization = False
    has_privileged_routes = False
    has_db_access = False

    for file_path in files:
        rel = normalize_path(file_path, path)
        lower_name = file_path.name.lower()
        source = file_path.read_text(encoding="utf-8", errors="ignore").lower()

        if lower_name in security_files or "auth" in lower_name and "middleware" in lower_name:
            has_auth_layer = True
        if any(token in source for token in sanitizer_tokens):
            has_input_sanitization = True
        if any(token in source for token in privileged_route_tokens):
            has_privileged_routes = True
        if any(token in source for token in db_tokens):
            has_db_access = True

        if "password" in source or "secret" in source or "api_key" in source:
            findings.append(
                {
                    "file": rel,
                    "risk": "Potential sensitive token exposure",
                    "why": "Detected password/secret/api_key token in source; verify no hardcoded secrets.",
                }
            )

    if has_privileged_routes and not has_auth_layer:
        findings.append(
            {
                "file": "/",
                "risk": "Privileged routes without visible auth middleware",
                "why": "Detected admin/delete style routes but no explicit auth middleware layer found.",
            }
        )
    if has_db_access and not has_input_sanitization:
        findings.append(
            {
                "file": "/",
                "risk": "Database access without visible sanitization/validation",
                "why": "Detected DB access patterns but no clear sanitizer/validator usage.",
            }
        )

    capped = findings[:15]
    risk_score = min(100, len(capped) * 15)
    severity = "low"
    if risk_score >= 70:
        severity = "high"
    elif risk_score >= 40:
        severity = "medium"

    return {
        "security_risk_score": risk_score,
        "severity": severity,
        "leaked_architectural_secrets": capped,
        "method": "deterministic-heuristic-vapt",
    }


def evolution_tracer(path: Path) -> dict[str, Any]:
    repo = Repo(path)
    history: list[Any] = list(repo.iter_commits("HEAD", max_count=400))
    latest_commit = history[0] if history else None
    oldest_commit = history[-1] if history else None

    churn_counts: dict[str, int] = {}
    try:
        changed_files_log = repo.git.log("--name-only", "--pretty=format:", "--", ".")
        for line in changed_files_log.splitlines():
            file_path = line.strip()
            if file_path:
                churn_counts[file_path] = churn_counts.get(file_path, 0) + 1
    except Exception:
        churn_counts = {}

    churn_sorted = sorted(churn_counts.items(), key=lambda item: (-item[1], item[0]))
    most_churned = [
        {"file": file_name, "touches": touches}
        for file_name, touches in churn_sorted[:5]
    ]

    latest_msg = latest_commit.message.strip() if latest_commit else ""
    oldest_msg = oldest_commit.message.strip() if oldest_commit else ""
    total_commits = len(history)

    insight = (
        f"Project evolution shows {total_commits} observed commits in local history. "
        f"Initial milestone: '{oldest_msg[:120]}'. Latest milestone: '{latest_msg[:120]}'."
    )

    if most_churned:
        insight += f" Highest churn file: {most_churned[0]['file']} ({most_churned[0]['touches']} touches)."

    return {
        "total_commits_observed": total_commits,
        "first_commit": {
            "hash": oldest_commit.hexsha if oldest_commit else "",
            "message": oldest_msg,
        },
        "latest_commit": {
            "hash": latest_commit.hexsha if latest_commit else "",
            "message": latest_msg,
        },
        "most_churned_files": most_churned,
        "evolution_insight": insight,
    }


def impact_radius_from_graph(m3_graph: dict[str, Any], target_file: str) -> dict[str, Any]:
    normalized_target = target_file.lstrip("/")
    edges = m3_graph.get("edges", [])

    reverse_map: dict[str, set[str]] = {}
    for edge in edges:
        source = str(edge.get("source", "")).lstrip("/")
        target = str(edge.get("target", "")).lstrip("/")
        reverse_map.setdefault(target, set()).add(source)

    impacted: set[str] = set()
    queue = [normalized_target]
    while queue:
        current = queue.pop(0)
        for parent in reverse_map.get(current, set()):
            if parent not in impacted:
                impacted.add(parent)
                queue.append(parent)

    return {
        "target_file": f"/{normalized_target}" if normalized_target else "",
        "direct_and_transitive_impacted_files": sorted(f"/{file}" for file in impacted),
        "impacted_count": len(impacted),
    }


def impact_radius_warning(target_file: str, impacted_files: list[str]) -> str:
    impacted_count = len(impacted_files)
    preview = ", ".join(impacted_files[:3]) if impacted_files else "no direct dependents detected"
    return (
        f"Contract changes in {target_file} can propagate to {impacted_count} dependent files ({preview}). "
        "Ship this change behind strict compatibility checks and integration tests before release."
    )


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
    repo_url = str(request.repo_url)

    try:
        cached_response = _get_cached_analysis(repo_url)
        if cached_response:
            logger.info("Redis Cache Hit | key=%s", _redis_cache_key(repo_url))
            return AnalyzeResponse(**cached_response)
        logger.info("Redis Cache Miss | key=%s", _redis_cache_key(repo_url))

        repo_path = clone_repo_shallow(repo_url)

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

        security_report = security_sentinel(repo_path, deterministic_data)
        evolution_report = evolution_tracer(repo_path)

        target_for_impact = m2_entry.get("file", "")
        impact_report = impact_radius_from_graph(m3_graph, target_for_impact)
        impact_warning = impact_radius_warning(
            impact_report["target_file"],
            impact_report["direct_and_transitive_impacted_files"][:20],
        )

        response_payload = {
            "repo_url": repo_url,
            "status": "success",
            "analysis": {
                "b3_summary": b3_summary,
                "m1_folders": m1_folders,
                "m2_entry": m2_entry,
                "b2_execution_flow": {
                    "entry": m2_entry.get("file", ""),
                    "step_count": len(m3_graph.get("edges", [])),
                    "explanation": "Execution flow approximated from deterministic import dependency edges.",
                },
                "b1_critical": b1_critical,
                "m3_graph": m3_graph,
                "security_sentinel": security_report,
                "evolution_tracer": evolution_report,
                "impact_radius": {
                    **impact_report,
                    "developer_warning": impact_warning,
                },
            },
        }

        _set_cached_analysis(repo_url, response_payload)
        return AnalyzeResponse(**response_payload)

    except ApiError as api_error:
        raise _to_http_exception(api_error) from api_error
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail={"code": "ANALYSIS_FAILED", "message": f"Analysis failed: {exc}"},
        ) from exc

    finally:
        if repo_path and repo_path.exists():
            shutil.rmtree(repo_path, ignore_errors=True)


@app.post("/impact-radius")
def analyze_impact_radius(request: ImpactRadiusRequest) -> dict[str, Any]:
    repo_path: Path | None = None
    try:
        repo_path = clone_repo_shallow(str(request.repo_url))
        graph = extract_dependencies(repo_path)
        impact = impact_radius_from_graph(graph, request.target_file)
        warning = impact_radius_warning(
            impact["target_file"],
            impact["direct_and_transitive_impacted_files"][:20],
        )

        return {
            "repo_url": str(request.repo_url),
            "status": "success",
            "impact_radius": {
                **impact,
                "developer_warning": warning,
            },
        }
    except ApiError as api_error:
        raise _to_http_exception(api_error) from api_error
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail={"code": "IMPACT_RADIUS_FAILED", "message": f"Impact radius analysis failed: {exc}"},
        ) from exc
    finally:
        if repo_path and repo_path.exists():
            shutil.rmtree(repo_path, ignore_errors=True)
