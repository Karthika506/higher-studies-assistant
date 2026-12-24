"""SQLite persistence layer for Higher Studies Assistant."""

from __future__ import annotations

import json
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from seed_data import create_seed_data

DB_PATH = Path(__file__).resolve().parent / "higher_studies.db"
_LOCK = threading.Lock()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def extract_domain(url: str) -> str:
    try:
        host = urlparse(url.strip()).hostname or "web"
        return host[4:] if host.lower().startswith("www.") else host
    except Exception:
        return "web"


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _LOCK:
        with _connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS app_meta (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS profiles (
                    student_id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    target_degree TEXT NOT NULL,
                    target_countries TEXT NOT NULL,
                    target_intake TEXT NOT NULL,
                    target_exams TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS learning (
                    id TEXT PRIMARY KEY,
                    student_id TEXT NOT NULL,
                    exam_or_subject TEXT NOT NULL,
                    topic_name TEXT NOT NULL,
                    status TEXT NOT NULL,
                    score_or_progress_pct REAL NOT NULL,
                    target_score REAL NOT NULL,
                    weak_areas TEXT NOT NULL,
                    due_date TEXT,
                    last_updated TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS admissions (
                    id TEXT PRIMARY KEY,
                    student_id TEXT NOT NULL,
                    university_name TEXT NOT NULL,
                    program_name TEXT NOT NULL,
                    country TEXT NOT NULL,
                    intake_term TEXT NOT NULL,
                    deadline TEXT NOT NULL,
                    application_status TEXT NOT NULL,
                    checklist_json TEXT NOT NULL,
                    notes TEXT NOT NULL,
                    last_updated TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS resources (
                    id TEXT PRIMARY KEY,
                    student_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    url TEXT NOT NULL,
                    category TEXT NOT NULL,
                    target_exam_or_topic TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    source_domain TEXT NOT NULL,
                    is_saved INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL
                );
                """
            )
            # Lightweight column migration if upgrading an older DB file
            cols = {row["name"] for row in conn.execute("PRAGMA table_info(learning)").fetchall()}
            if "due_date" not in cols:
                conn.execute("ALTER TABLE learning ADD COLUMN due_date TEXT")

            count = conn.execute("SELECT COUNT(*) FROM profiles").fetchone()[0]
            if count == 0:
                _seed_connection(conn)
            conn.commit()


def _seed_connection(conn: sqlite3.Connection) -> None:
    seed = create_seed_data()
    conn.execute("DELETE FROM app_meta")
    conn.execute("DELETE FROM profiles")
    conn.execute("DELETE FROM learning")
    conn.execute("DELETE FROM admissions")
    conn.execute("DELETE FROM resources")

    conn.execute(
        "INSERT INTO app_meta (key, value) VALUES (?, ?)",
        ("activeStudentId", seed["activeStudentId"]),
    )
    for p in seed["profiles"]:
        conn.execute(
            """
            INSERT INTO profiles (student_id, name, target_degree, target_countries, target_intake, target_exams)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                p["student_id"],
                p["name"],
                p["target_degree"],
                json.dumps(p["target_countries"]),
                p["target_intake"],
                json.dumps(p["target_exams"]),
            ),
        )
    for l in seed["learning"]:
        conn.execute(
            """
            INSERT INTO learning (id, student_id, exam_or_subject, topic_name, status, score_or_progress_pct, target_score, weak_areas, due_date, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                l["id"],
                l["student_id"],
                l["exam_or_subject"],
                l["topic_name"],
                l["status"],
                l["score_or_progress_pct"],
                l["target_score"],
                l["weak_areas"],
                l.get("due_date") or "",
                l["last_updated"],
            ),
        )
    for a in seed["admissions"]:
        conn.execute(
            """
            INSERT INTO admissions (id, student_id, university_name, program_name, country, intake_term, deadline, application_status, checklist_json, notes, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                a["id"],
                a["student_id"],
                a["university_name"],
                a["program_name"],
                a["country"],
                a["intake_term"],
                a["deadline"],
                a["application_status"],
                json.dumps(a["checklist_json"]),
                a["notes"],
                a["last_updated"],
            ),
        )
    for r in seed["resources"]:
        conn.execute(
            """
            INSERT INTO resources (id, student_id, title, url, category, target_exam_or_topic, summary, source_domain, is_saved, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                r["id"],
                r["student_id"],
                r["title"],
                r["url"],
                r["category"],
                r["target_exam_or_topic"],
                r["summary"],
                r["source_domain"],
                1 if r.get("is_saved", True) else 0,
                r["created_at"],
            ),
        )


def _row_to_profile(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "student_id": row["student_id"],
        "name": row["name"],
        "target_degree": row["target_degree"],
        "target_countries": json.loads(row["target_countries"]),
        "target_intake": row["target_intake"],
        "target_exams": json.loads(row["target_exams"]),
    }


def _row_to_learning(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "student_id": row["student_id"],
        "exam_or_subject": row["exam_or_subject"],
        "topic_name": row["topic_name"],
        "status": row["status"],
        "score_or_progress_pct": row["score_or_progress_pct"],
        "target_score": row["target_score"],
        "weak_areas": row["weak_areas"],
        "due_date": row["due_date"] or "",
        "last_updated": row["last_updated"],
    }


def _row_to_admission(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "student_id": row["student_id"],
        "university_name": row["university_name"],
        "program_name": row["program_name"],
        "country": row["country"],
        "intake_term": row["intake_term"],
        "deadline": row["deadline"],
        "application_status": row["application_status"],
        "checklist_json": json.loads(row["checklist_json"]),
        "notes": row["notes"],
        "last_updated": row["last_updated"],
    }


def _row_to_resource(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "student_id": row["student_id"],
        "title": row["title"],
        "url": row["url"],
        "category": row["category"],
        "target_exam_or_topic": row["target_exam_or_topic"],
        "summary": row["summary"],
        "source_domain": row["source_domain"],
        "is_saved": bool(row["is_saved"]),
        "created_at": row["created_at"],
    }


def get_workspace() -> dict[str, Any]:
    with _LOCK:
        with _connect() as conn:
            profiles = [_row_to_profile(r) for r in conn.execute("SELECT * FROM profiles").fetchall()]
            meta = conn.execute("SELECT value FROM app_meta WHERE key = 'activeStudentId'").fetchone()
            active_id = meta["value"] if meta else (profiles[0]["student_id"] if profiles else "demo_student_1")
            learning = [_row_to_learning(r) for r in conn.execute("SELECT * FROM learning ORDER BY last_updated DESC").fetchall()]
            admissions = [_row_to_admission(r) for r in conn.execute("SELECT * FROM admissions ORDER BY deadline ASC").fetchall()]
            resources = [_row_to_resource(r) for r in conn.execute("SELECT * FROM resources ORDER BY created_at DESC").fetchall()]
            return {
                "activeStudentId": active_id,
                "profiles": profiles,
                "learning": learning,
                "admissions": admissions,
                "resources": resources,
            }


def set_active_student(student_id: str) -> dict[str, Any]:
    with _LOCK:
        with _connect() as conn:
            exists = conn.execute("SELECT 1 FROM profiles WHERE student_id = ?", (student_id,)).fetchone()
            if not exists:
                raise ValueError(f"Profile '{student_id}' not found.")
            conn.execute(
                "INSERT INTO app_meta (key, value) VALUES ('activeStudentId', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (student_id,),
            )
            conn.commit()
    return get_workspace()


def reset_workspace() -> dict[str, Any]:
    with _LOCK:
        with _connect() as conn:
            _seed_connection(conn)
            conn.commit()
    return get_workspace()


def update_profile(student_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    with _LOCK:
        with _connect() as conn:
            row = conn.execute("SELECT * FROM profiles WHERE student_id = ?", (student_id,)).fetchone()
            if not row:
                raise ValueError(f"Profile '{student_id}' not found.")
            name = str(payload.get("name", row["name"])).strip() or row["name"]
            target_degree = str(payload.get("target_degree", row["target_degree"])).strip() or row["target_degree"]
            target_countries = payload.get("target_countries", json.loads(row["target_countries"]))
            target_intake = str(payload.get("target_intake", row["target_intake"])).strip() or row["target_intake"]
            target_exams = payload.get("target_exams", json.loads(row["target_exams"]))
            conn.execute(
                """
                UPDATE profiles
                SET name = ?, target_degree = ?, target_countries = ?, target_intake = ?, target_exams = ?
                WHERE student_id = ?
                """,
                (
                    name,
                    target_degree,
                    json.dumps(list(target_countries)),
                    target_intake,
                    json.dumps(list(target_exams)),
                    student_id,
                ),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM profiles WHERE student_id = ?", (student_id,)).fetchone()
            return _row_to_profile(updated)


def list_learning(student_id: str | None = None) -> list[dict[str, Any]]:
    with _LOCK:
        with _connect() as conn:
            if student_id:
                rows = conn.execute("SELECT * FROM learning WHERE student_id = ? ORDER BY last_updated DESC", (student_id,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM learning ORDER BY last_updated DESC").fetchall()
            return [_row_to_learning(r) for r in rows]


def create_learning(payload: dict[str, Any]) -> dict[str, Any]:
    rec_id = str(payload.get("id") or f"learn_{uuid.uuid4().hex[:10]}")
    now = utc_now_iso()
    record = {
        "id": rec_id,
        "student_id": str(payload["student_id"]),
        "exam_or_subject": str(payload.get("exam_or_subject", "")).strip() or "General",
        "topic_name": str(payload.get("topic_name", "")).strip() or "Untitled Topic",
        "status": str(payload.get("status", "IN_PROGRESS")),
        "score_or_progress_pct": float(payload.get("score_or_progress_pct", 0)),
        "target_score": float(payload.get("target_score", 100)),
        "weak_areas": str(payload.get("weak_areas", "None")).strip() or "None",
        "due_date": str(payload.get("due_date", "") or "").strip(),
        "last_updated": now,
    }
    with _LOCK:
        with _connect() as conn:
            conn.execute(
                """
                INSERT INTO learning (id, student_id, exam_or_subject, topic_name, status, score_or_progress_pct, target_score, weak_areas, due_date, last_updated)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record["id"],
                    record["student_id"],
                    record["exam_or_subject"],
                    record["topic_name"],
                    record["status"],
                    record["score_or_progress_pct"],
                    record["target_score"],
                    record["weak_areas"],
                    record["due_date"],
                    record["last_updated"],
                ),
            )
            conn.commit()
    return record


def update_learning(rec_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    with _LOCK:
        with _connect() as conn:
            row = conn.execute("SELECT * FROM learning WHERE id = ?", (rec_id,)).fetchone()
            if not row:
                raise ValueError(f"Learning record '{rec_id}' not found.")
            now = utc_now_iso()
            exam = str(payload.get("exam_or_subject", row["exam_or_subject"])).strip() or row["exam_or_subject"]
            topic = str(payload.get("topic_name", row["topic_name"])).strip() or row["topic_name"]
            status = str(payload.get("status", row["status"]))
            score = float(payload.get("score_or_progress_pct", row["score_or_progress_pct"]))
            target = float(payload.get("target_score", row["target_score"]))
            weak = str(payload.get("weak_areas", row["weak_areas"])).strip() or "None"
            due_date = str(payload.get("due_date", row["due_date"] or "") or "").strip()
            conn.execute(
                """
                UPDATE learning
                SET exam_or_subject = ?, topic_name = ?, status = ?, score_or_progress_pct = ?,
                    target_score = ?, weak_areas = ?, due_date = ?, last_updated = ?
                WHERE id = ?
                """,
                (exam, topic, status, score, target, weak, due_date, now, rec_id),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM learning WHERE id = ?", (rec_id,)).fetchone()
            return _row_to_learning(updated)


def delete_learning(rec_id: str) -> bool:
    with _LOCK:
        with _connect() as conn:
            cur = conn.execute("DELETE FROM learning WHERE id = ?", (rec_id,))
            conn.commit()
            return cur.rowcount > 0


def list_admissions(student_id: str | None = None) -> list[dict[str, Any]]:
    with _LOCK:
        with _connect() as conn:
            if student_id:
                rows = conn.execute("SELECT * FROM admissions WHERE student_id = ? ORDER BY deadline ASC", (student_id,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM admissions ORDER BY deadline ASC").fetchall()
            return [_row_to_admission(r) for r in rows]


def create_admission(payload: dict[str, Any]) -> dict[str, Any]:
    rec_id = str(payload.get("id") or f"adm_{uuid.uuid4().hex[:10]}")
    now = utc_now_iso()
    checklist = payload.get("checklist_json")
    if not isinstance(checklist, dict):
        checklist = {"SOP": "Not Started", "LORs": "0/3", "Transcript": "Pending"}
    record = {
        "id": rec_id,
        "student_id": str(payload["student_id"]),
        "university_name": str(payload.get("university_name", "")).strip() or "University",
        "program_name": str(payload.get("program_name", "")).strip() or "MS Computer Science",
        "country": str(payload.get("country", "USA")).strip() or "USA",
        "intake_term": str(payload.get("intake_term", "Fall 2027")).strip() or "Fall 2027",
        "deadline": str(payload.get("deadline", "")).strip() or "2027-01-15",
        "application_status": str(payload.get("application_status", "SHORTLISTED")),
        "checklist_json": checklist,
        "notes": str(payload.get("notes", "") or "").strip(),
        "last_updated": now,
    }
    with _LOCK:
        with _connect() as conn:
            conn.execute(
                """
                INSERT INTO admissions (id, student_id, university_name, program_name, country, intake_term, deadline, application_status, checklist_json, notes, last_updated)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record["id"],
                    record["student_id"],
                    record["university_name"],
                    record["program_name"],
                    record["country"],
                    record["intake_term"],
                    record["deadline"],
                    record["application_status"],
                    json.dumps(record["checklist_json"]),
                    record["notes"],
                    record["last_updated"],
                ),
            )
            conn.commit()
    return record


def update_admission(rec_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    with _LOCK:
        with _connect() as conn:
            row = conn.execute("SELECT * FROM admissions WHERE id = ?", (rec_id,)).fetchone()
            if not row:
                raise ValueError(f"Admission record '{rec_id}' not found.")
            now = utc_now_iso()
            existing_checklist = json.loads(row["checklist_json"])
            checklist = payload.get("checklist_json", existing_checklist)
            if not isinstance(checklist, dict):
                checklist = existing_checklist
            conn.execute(
                """
                UPDATE admissions
                SET university_name = ?, program_name = ?, country = ?, intake_term = ?,
                    deadline = ?, application_status = ?, checklist_json = ?, notes = ?, last_updated = ?
                WHERE id = ?
                """,
                (
                    str(payload.get("university_name", row["university_name"])).strip() or row["university_name"],
                    str(payload.get("program_name", row["program_name"])).strip() or row["program_name"],
                    str(payload.get("country", row["country"])).strip() or row["country"],
                    str(payload.get("intake_term", row["intake_term"])).strip() or row["intake_term"],
                    str(payload.get("deadline", row["deadline"])).strip() or row["deadline"],
                    str(payload.get("application_status", row["application_status"])),
                    json.dumps(checklist),
                    str(payload.get("notes", row["notes"]) or "").strip(),
                    now,
                    rec_id,
                ),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM admissions WHERE id = ?", (rec_id,)).fetchone()
            return _row_to_admission(updated)


def delete_admission(rec_id: str) -> bool:
    with _LOCK:
        with _connect() as conn:
            cur = conn.execute("DELETE FROM admissions WHERE id = ?", (rec_id,))
            conn.commit()
            return cur.rowcount > 0


def list_resources(student_id: str | None = None) -> list[dict[str, Any]]:
    with _LOCK:
        with _connect() as conn:
            if student_id:
                rows = conn.execute("SELECT * FROM resources WHERE student_id = ? ORDER BY created_at DESC", (student_id,)).fetchall()
            else:
                rows = conn.execute("SELECT * FROM resources ORDER BY created_at DESC").fetchall()
            return [_row_to_resource(r) for r in rows]


def create_resource(payload: dict[str, Any]) -> dict[str, Any]:
    url = str(payload.get("url", "")).strip()
    rec_id = str(payload.get("id") or f"res_{uuid.uuid4().hex[:10]}")
    now = utc_now_iso()
    record = {
        "id": rec_id,
        "student_id": str(payload["student_id"]),
        "title": str(payload.get("title", "")).strip() or extract_domain(url),
        "url": url,
        "category": str(payload.get("category", "STUDY_MATERIAL")),
        "target_exam_or_topic": str(payload.get("target_exam_or_topic", "General")).strip() or "General",
        "summary": str(payload.get("summary", "") or "").strip(),
        "source_domain": str(payload.get("source_domain", "")).strip() or extract_domain(url),
        "is_saved": bool(payload.get("is_saved", True)),
        "created_at": now,
    }
    with _LOCK:
        with _connect() as conn:
            conn.execute(
                """
                INSERT INTO resources (id, student_id, title, url, category, target_exam_or_topic, summary, source_domain, is_saved, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record["id"],
                    record["student_id"],
                    record["title"],
                    record["url"],
                    record["category"],
                    record["target_exam_or_topic"],
                    record["summary"],
                    record["source_domain"],
                    1 if record["is_saved"] else 0,
                    record["created_at"],
                ),
            )
            conn.commit()
    return record


def update_resource(rec_id: str, payload: dict[str, Any]) -> dict[str, Any]:
    with _LOCK:
        with _connect() as conn:
            row = conn.execute("SELECT * FROM resources WHERE id = ?", (rec_id,)).fetchone()
            if not row:
                raise ValueError(f"Resource record '{rec_id}' not found.")
            url = str(payload.get("url", row["url"])).strip() or row["url"]
            domain = str(payload.get("source_domain", extract_domain(url))).strip() or extract_domain(url)
            is_saved = bool(payload["is_saved"]) if "is_saved" in payload else bool(row["is_saved"])
            conn.execute(
                """
                UPDATE resources
                SET title = ?, url = ?, category = ?, target_exam_or_topic = ?,
                    summary = ?, source_domain = ?, is_saved = ?
                WHERE id = ?
                """,
                (
                    str(payload.get("title", row["title"])).strip() or row["title"],
                    url,
                    str(payload.get("category", row["category"])),
                    str(payload.get("target_exam_or_topic", row["target_exam_or_topic"])).strip() or row["target_exam_or_topic"],
                    str(payload.get("summary", row["summary"]) or "").strip(),
                    domain,
                    1 if is_saved else 0,
                    rec_id,
                ),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM resources WHERE id = ?", (rec_id,)).fetchone()
            return _row_to_resource(updated)


def delete_resource(rec_id: str) -> bool:
    with _LOCK:
        with _connect() as conn:
            cur = conn.execute("DELETE FROM resources WHERE id = ?", (rec_id,))
            conn.commit()
            return cur.rowcount > 0
