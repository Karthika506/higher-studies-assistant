"""Zero-dependency Gemini Interactions API client (Python stdlib)."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

MODEL_NAME = "gemini-3.5-flash-lite"
INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"


def load_dotenv_file() -> None:
    """Load key=value pairs from root .env without overwriting existing environment variables."""
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if not env_path.exists():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val
    except Exception:
        pass


class GeminiAPIError(Exception):
    def __init__(self, message: str, status_code: int = 500, code: str = "AGENT_ERROR") -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


def get_api_key() -> str:
    load_dotenv_file()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "MY_GEMINI_API_KEY":
        raise GeminiAPIError(
            "Gemini API key is not configured on the server. Add GEMINI_API_KEY to your local .env file (or Settings > Secrets in AI Studio) to run AI agents.",
            status_code=400,
            code="API_KEY_MISSING",
        )
    return api_key


def create_interaction(
    *,
    input_text: str,
    system_instruction: str | None = None,
    tools: list[dict[str, Any]] | None = None,
    response_format: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Call Gemini Interactions API via stdlib urllib (v1beta)."""
    api_key = get_api_key()
    payload: dict[str, Any] = {
        "model": MODEL_NAME,
        "input": input_text,
        "store": False,
    }
    if system_instruction:
        payload["system_instruction"] = system_instruction
    if tools:
        payload["tools"] = tools
    if response_format:
        payload["response_format"] = response_format

    req = urllib.request.Request(
        INTERACTIONS_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
            "User-Agent": "aistudio-build",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        status = exc.code
        if status == 403 or "PERMISSION_DENIED" in body:
            raise GeminiAPIError(
                "Gemini API permission denied. Please verify GEMINI_API_KEY in your local .env file (or Settings > Secrets in AI Studio).",
                status_code=403,
                code="PERMISSION_DENIED",
            ) from exc
        if status == 429 or "RESOURCE_EXHAUSTED" in body:
            raise GeminiAPIError(
                "Gemini API quota reached. Please wait a moment and try again.",
                status_code=429,
                code="RESOURCE_EXHAUSTED",
            ) from exc
        if "API_KEY_INVALID" in body:
            raise GeminiAPIError(body, status_code=400, code="API_KEY_INVALID") from exc
        raise GeminiAPIError(body or f"Gemini API returned HTTP {status}.", status_code=status) from exc
    except Exception as exc:
        raise GeminiAPIError(str(exc) or "Unexpected Gemini API error.", status_code=500) from exc


def extract_output_text(interaction: dict[str, Any]) -> str:
    if isinstance(interaction.get("output_text"), str):
        return interaction["output_text"].strip()
    parts: list[str] = []
    for step in interaction.get("steps") or []:
        if step.get("type") == "model_output":
            for block in step.get("content") or []:
                if block.get("type") == "text" and block.get("text"):
                    parts.append(str(block["text"]))
    return "".join(parts).strip()


def extract_url_citations(interaction: dict[str, Any]) -> list[dict[str, str]]:
    results: list[dict[str, str]] = []
    seen: set[str] = set()
    for step in interaction.get("steps") or []:
        if step.get("type") != "model_output":
            continue
        for block in step.get("content") or []:
            if block.get("type") != "text":
                continue
            for ann in block.get("annotations") or []:
                if ann.get("type") == "url_citation" and ann.get("url"):
                    uri = str(ann["url"]).strip()
                    if not (uri.startswith("http://") or uri.startswith("https://")):
                        continue
                    if uri in seen:
                        continue
                    seen.add(uri)
                    try:
                        host = urlparse(uri).hostname or "web"
                        domain = host[4:] if host.lower().startswith("www.") else host
                    except Exception:
                        domain = "web"
                    results.append(
                        {
                            "url": uri,
                            "title": str(ann.get("title") or domain).strip(),
                            "domain": domain,
                        }
                    )
    return results
