"""Python backend server for Higher Studies Assistant (CRUD + Multi-Agent AI)."""

from __future__ import annotations

import json
import os
import sys
import time
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

# Allow importing sibling modules regardless of working directory
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import db
from gemini_client import (
    MODEL_NAME,
    GeminiAPIError,
    create_interaction,
    extract_output_text,
    extract_url_citations,
    load_dotenv_file,
)


def _json_dumps(data: Any) -> bytes:
    return json.dumps(data, ensure_ascii=False).encode("utf-8")


def _safe_parse_json(raw: str, fallback: Any) -> Any:
    try:
        return json.loads(raw.strip())
    except Exception:
        return fallback


class AppHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:
        # Keep stdout clean in dev/preview logs
        pass

    def _send_json(self, status: int, data: Any) -> None:
        body = _json_dumps(data)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8", errors="replace")
        parsed = _safe_parse_json(raw, {})
        return parsed if isinstance(parsed, dict) else {}

    def _handle_error(self, err: Exception) -> None:
        if isinstance(err, GeminiAPIError):
            self._send_json(err.status_code, {"error": err.message, "code": err.code})
            return
        if isinstance(err, ValueError):
            self._send_json(404, {"error": str(err), "code": "NOT_FOUND"})
            return
        self._send_json(500, {"error": str(err) or "Internal server error", "code": "SERVER_ERROR"})

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        qs = parse_qs(parsed.query)
        student_id = qs.get("student_id", [None])[0]

        try:
            if path == "/api/health":
                self._send_json(200, {"ok": True, "backend": "python", "model": MODEL_NAME})
                return
            if path == "/api/workspace":
                self._send_json(200, db.get_workspace())
                return
            if path == "/api/learning":
                self._send_json(200, db.list_learning(student_id))
                return
            if path == "/api/admissions":
                self._send_json(200, db.list_admissions(student_id))
                return
            if path == "/api/resources":
                self._send_json(200, db.list_resources(student_id))
                return
            self._send_json(404, {"error": f"Route not found: GET {path}"})
        except Exception as err:
            self._handle_error(err)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"

        try:
            body = self._read_json()

            if path == "/api/workspace/reset":
                self._send_json(200, db.reset_workspace())
                return
            if path == "/api/learning":
                self._send_json(201, db.create_learning(body))
                return
            if path == "/api/admissions":
                self._send_json(201, db.create_admission(body))
                return
            if path == "/api/resources":
                self._send_json(201, db.create_resource(body))
                return

            # Multi-Agent AI Routes (Interactions API + gemini-3.5-flash-lite)
            if path == "/api/agents/orchestrate":
                self._handle_orchestrate(body)
                return
            if path == "/api/agents/resources":
                self._handle_resources_agent(body)
                return
            if path == "/api/agents/learning":
                self._handle_learning_agent(body)
                return
            if path == "/api/agents/admission":
                self._handle_admission_agent(body)
                return
            if path == "/api/agents/advisory":
                self._handle_advisory_agent(body)
                return

            self._send_json(404, {"error": f"Route not found: POST {path}"})
        except Exception as err:
            self._handle_error(err)

    def do_PUT(self) -> None:
        self._handle_update_request()

    def do_PATCH(self) -> None:
        self._handle_update_request()

    def _handle_update_request(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        try:
            body = self._read_json()
            if path == "/api/workspace/active-student":
                student_id = str(body.get("student_id", "")).strip()
                self._send_json(200, db.set_active_student(student_id))
                return
            if path.startswith("/api/profiles/"):
                student_id = path[len("/api/profiles/"):]
                self._send_json(200, db.update_profile(student_id, body))
                return
            if path.startswith("/api/learning/"):
                rec_id = path[len("/api/learning/"):]
                self._send_json(200, db.update_learning(rec_id, body))
                return
            if path.startswith("/api/admissions/"):
                rec_id = path[len("/api/admissions/"):]
                self._send_json(200, db.update_admission(rec_id, body))
                return
            if path.startswith("/api/resources/"):
                rec_id = path[len("/api/resources/"):]
                self._send_json(200, db.update_resource(rec_id, body))
                return
            self._send_json(404, {"error": f"Route not found: PUT {path}"})
        except Exception as err:
            self._handle_error(err)

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        try:
            if path.startswith("/api/learning/"):
                rec_id = path[len("/api/learning/"):]
                deleted = db.delete_learning(rec_id)
                self._send_json(200 if deleted else 404, {"ok": deleted, "id": rec_id})
                return
            if path.startswith("/api/admissions/"):
                rec_id = path[len("/api/admissions/"):]
                deleted = db.delete_admission(rec_id)
                self._send_json(200 if deleted else 404, {"ok": deleted, "id": rec_id})
                return
            if path.startswith("/api/resources/"):
                rec_id = path[len("/api/resources/"):]
                deleted = db.delete_resource(rec_id)
                self._send_json(200 if deleted else 404, {"ok": deleted, "id": rec_id})
                return
            self._send_json(404, {"error": f"Route not found: DELETE {path}"})
        except Exception as err:
            self._handle_error(err)

    # ---------------- Agent Handlers ----------------

    def _handle_orchestrate(self, body: dict[str, Any]) -> None:
        started = time.time()
        message = body.get("message", "")
        history = (body.get("history") or [])[-8:]
        profile = body.get("profile") or {}

        interaction = create_interaction(
            input_text=json.dumps({
                "student_profile": profile,
                "recent_conversation": history,
                "user_message": message,
            }),
            system_instruction=(
                "You are the Orchestrator for Higher Studies Assistant. Classify the user message into one or more specialized agents to invoke in sequence:\n"
                '- "learning_tracking": logging test/mock scores, adding study topics, marking topics COMPLETED, updating weak areas, or requesting a study plan update.\n'
                '- "admission_tracking": adding universities, updating application_status (SHORTLISTED, IN_PROGRESS, SUBMITTED, INTERVIEW, ADMITTED, REJECTED), updating checklist items (SOP, LORs, Transcript, etc.), or updating notes/deadlines.\n'
                '- "resource_discovery": finding external study materials, free practice tests, scholarships, guides, or web links.\n'
                '- "advisory": analyzing readiness, advising on deadlines/focus areas, answering questions about the student profile/progress/plan, or summarizing next steps after updates.\n'
                "Rules:\n"
                '1. Support multi-agent chaining! For example, if a user logs a score AND asks what to focus on, invoke ["learning_tracking", "advisory"]. If they update an application and ask if they are on track, invoke ["admission_tracking", "advisory"].\n'
                '2. If the user only updates learning or admissions, also include "advisory" only if they asked an analytical/advice question; otherwise keep it crisp.\n'
                "3. Return at least 1 agent."
            ),
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": {
                    "type": "object",
                    "properties": {
                        "agents": {
                            "type": "array",
                            "items": {
                                "type": "string",
                                "enum": [
                                    "learning_tracking",
                                    "admission_tracking",
                                    "resource_discovery",
                                    "advisory",
                                ],
                            },
                        },
                        "routing_summary": {"type": "string"},
                    },
                    "required": ["agents", "routing_summary"],
                },
            },
        )
        parsed = _safe_parse_json(extract_output_text(interaction), {})
        agents = parsed.get("agents")
        if not isinstance(agents, list) or len(agents) == 0:
            agents = ["advisory"]
        self._send_json(
            200,
            {
                "agents": agents,
                "routing_summary": parsed.get("routing_summary") or "Routed to specialized agents.",
                "latency_ms": int((time.time() - started) * 1000),
            },
        )

    def _handle_resources_agent(self, body: dict[str, Any]) -> None:
        started = time.time()
        message = body.get("message", "")
        profile = body.get("profile") or {}
        existing_urls = body.get("existingUrls") or []

        search_interaction = create_interaction(
            input_text=(
                f"Student goal: {profile.get('target_degree', 'MS')} in {', '.join(profile.get('target_countries', []))} "
                f"({profile.get('target_intake', 'Fall 2027')}). Target exams: {', '.join(profile.get('target_exams', []))}.\n"
                f"User request: {message}\n"
                "Find high-authority, real, currently accessible resources (official exam prep, university pages, DAAD/Fulbright/institutional scholarship portals, or trusted free study materials like Khan Academy, ETS, MIT OCW). Provide a helpful summary with key highlights."
            ),
            tools=[{"type": "google_search"}],
        )

        search_text = extract_output_text(search_interaction)
        verified_candidates = extract_url_citations(search_interaction)

        if not verified_candidates:
            self._send_json(
                200,
                {
                    "resources": [],
                    "summary_markdown": search_text or "No verifiable web URLs were returned in Google Search grounding citations for this query.",
                    "grounding_count": 0,
                    "latency_ms": int((time.time() - started) * 1000),
                },
            )
            return

        classify_interaction = create_interaction(
            input_text=json.dumps({
                "user_request": message,
                "already_saved_urls": existing_urls,
                "verified_grounding_results": verified_candidates[:8],
                "search_notes": search_text[:2000],
            }),
            system_instruction=(
                "You are the Resource Discovery Agent. Classify ONLY the items present in verified_grounding_results. "
                "CRITICAL RULE: Copy the exact `url` character-for-character from verified_grounding_results. "
                "Never modify or invent a URL. Select up to 6 most relevant, non-duplicate resources."
            ),
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": {
                    "type": "object",
                    "properties": {
                        "resources": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "url": {"type": "string"},
                                    "title": {"type": "string"},
                                    "category": {
                                        "type": "string",
                                        "enum": [
                                            "TEST_PREP",
                                            "SCHOLARSHIP",
                                            "STUDY_MATERIAL",
                                            "UNIVERSITY_GUIDE",
                                        ],
                                    },
                                    "target_exam_or_topic": {"type": "string"},
                                    "summary": {"type": "string"},
                                },
                                "required": [
                                    "url",
                                    "title",
                                    "category",
                                    "target_exam_or_topic",
                                    "summary",
                                ],
                            },
                        }
                    },
                    "required": ["resources"],
                },
            },
        )
        classified = _safe_parse_json(extract_output_text(classify_interaction), {"resources": []})
        verified_set = {c["url"] for c in verified_candidates}
        safe_resources = []
        for item in classified.get("resources") or []:
            if isinstance(item, dict) and item.get("url") in verified_set:
                item["source_domain"] = db.extract_domain(item["url"])
                safe_resources.append(item)

        self._send_json(
            200,
            {
                "resources": safe_resources,
                "summary_markdown": search_text,
                "grounding_count": len(verified_candidates),
                "latency_ms": int((time.time() - started) * 1000),
            },
        )

    def _handle_learning_agent(self, body: dict[str, Any]) -> None:
        started = time.time()
        message = body.get("message", "")
        profile = body.get("profile") or {}
        learning_rows = body.get("learningRows") or []

        interaction = create_interaction(
            input_text=json.dumps({
                "student_profile": profile,
                "current_learning_rows": learning_rows,
                "user_message": message,
            }),
            system_instruction=(
                "You are the Learning Tracking Agent. Parse the user message against current_learning_rows and return structured mutations.\n"
                "- Match existing rows by `existing_id` when updating.\n"
                "- If adding a brand new topic/exam not in current_learning_rows, omit `existing_id` and provide `exam_or_subject`, `topic_name`, `status`, `score_or_progress_pct`, `target_score`, and `weak_areas`.\n"
                "- Include `due_date` (YYYY-MM-DD) only if mentioned or preserved.\n"
                "- If the user explicitly hits or exceeds target_score, or asks to mark complete, set status to COMPLETED.\n"
                "- Never fabricate test scores the user did not state; if only asking for a study plan, return mutations: [] and provide `study_plan_markdown`."
            ),
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": {
                    "type": "object",
                    "properties": {
                        "mutations": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "existing_id": {"type": "string"},
                                    "exam_or_subject": {"type": "string"},
                                    "topic_name": {"type": "string"},
                                    "status": {
                                        "type": "string",
                                        "enum": ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"],
                                    },
                                    "score_or_progress_pct": {"type": "number"},
                                    "target_score": {"type": "number"},
                                    "weak_areas": {"type": "string"},
                                    "due_date": {"type": "string"},
                                },
                                "required": [
                                    "exam_or_subject",
                                    "topic_name",
                                    "status",
                                    "score_or_progress_pct",
                                    "target_score",
                                    "weak_areas",
                                ],
                            },
                        },
                        "assistant_summary": {"type": "string"},
                        "study_plan_markdown": {"type": "string"},
                    },
                    "required": ["mutations", "assistant_summary"],
                },
            },
        )
        parsed = _safe_parse_json(extract_output_text(interaction), {})
        self._send_json(
            200,
            {
                "mutations": parsed.get("mutations") if isinstance(parsed.get("mutations"), list) else [],
                "assistant_summary": parsed.get("assistant_summary") or "Learning tracker processed.",
                "study_plan_markdown": parsed.get("study_plan_markdown") or "",
                "latency_ms": int((time.time() - started) * 1000),
            },
        )

    def _handle_admission_agent(self, body: dict[str, Any]) -> None:
        started = time.time()
        message = body.get("message", "")
        profile = body.get("profile") or {}
        admission_rows = body.get("admissionRows") or []

        interaction = create_interaction(
            input_text=json.dumps({
                "student_profile": profile,
                "current_admissions_rows": admission_rows,
                "user_message": message,
            }),
            system_instruction=(
                "You are the Admission Tracking Agent. Parse the user message against current_admissions_rows and return structured mutations.\n"
                "- When updating an existing university, set `existing_id` to its matching id.\n"
                "- CRITICAL FOR CHECKLISTS: Put ONLY the changed or added checklist entries in `checklist_updates` as `{ key, value }` objects.\n"
                "- Format `deadline` strictly as `YYYY-MM-DD`, infer reasonable `country` and `intake_term` from student_profile if omitted."
            ),
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": {
                    "type": "object",
                    "properties": {
                        "mutations": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "existing_id": {"type": "string"},
                                    "university_name": {"type": "string"},
                                    "program_name": {"type": "string"},
                                    "country": {"type": "string"},
                                    "intake_term": {"type": "string"},
                                    "deadline": {"type": "string"},
                                    "application_status": {
                                        "type": "string",
                                        "enum": [
                                            "SHORTLISTED",
                                            "IN_PROGRESS",
                                            "SUBMITTED",
                                            "INTERVIEW",
                                            "ADMITTED",
                                            "REJECTED",
                                        ],
                                    },
                                    "checklist_updates": {
                                        "type": "array",
                                        "items": {
                                            "type": "object",
                                            "properties": {
                                                "key": {"type": "string"},
                                                "value": {"type": "string"},
                                            },
                                            "required": ["key", "value"],
                                        },
                                    },
                                    "notes": {"type": "string"},
                                },
                                "required": ["university_name", "program_name"],
                            },
                        },
                        "assistant_summary": {"type": "string"},
                    },
                    "required": ["mutations", "assistant_summary"],
                },
            },
        )
        parsed = _safe_parse_json(extract_output_text(interaction), {})
        self._send_json(
            200,
            {
                "mutations": parsed.get("mutations") if isinstance(parsed.get("mutations"), list) else [],
                "assistant_summary": parsed.get("assistant_summary") or "Admissions tracker processed.",
                "latency_ms": int((time.time() - started) * 1000),
            },
        )

    def _handle_advisory_agent(self, body: dict[str, Any]) -> None:
        started = time.time()
        interaction = create_interaction(
            input_text=json.dumps({
                "today_date": body.get("todayIso") or date.today().isoformat(),
                "student_profile": body.get("profile") or {},
                "learning_rows": body.get("learningRows") or [],
                "admissions_rows": body.get("admissionRows") or [],
                "saved_resources": body.get("resourceRows") or [],
                "actions_just_completed_this_turn": body.get("priorActionsSummary") or "",
                "recent_conversation": (body.get("history") or [])[-8:],
                "user_question": body.get("message", ""),
            }),
            system_instruction=(
                "You are the Advisory Agent for Higher Studies Assistant. You are STRICTLY READ-ONLY.\n"
                "1. Quote exact scores, weak areas, target scores, deadlines, checklist items, and saved resources from the JSON provided.\n"
                '2. Whenever citing any external dates, tuition/application fees, or requirements not present in the DB, include: "Please confirm final dates on the official university admissions portal."\n'
                "3. Format your response cleanly in Markdown with short headers, bold key figures, and crisp bullet points."
            ),
        )
        self._send_json(
            200,
            {
                "markdown": extract_output_text(interaction),
                "latency_ms": int((time.time() - started) * 1000),
            },
        )


def main() -> None:
    load_dotenv_file()
    db.init_db()
    port = int(os.environ.get("PYTHON_PORT") or os.environ.get("BACKEND_PORT") or "8000")
    host = os.environ.get("PYTHON_HOST", "127.0.0.1")
    server = ThreadingHTTPServer((host, port), AppHandler)
    print(f"Higher Studies Assistant Python backend listening on http://{host}:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
