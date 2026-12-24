"""Multi-agent orchestration powered by google-genai Interactions API & SQLAlchemy persistence."""


from __future__ import annotations


import json
import time
import uuid
from datetime import date
from typing import Any


from google import genai
from sqlalchemy.orm import Session


from backend.config import get_gemini_api_key, get_gemini_model
from backend.domain import (
    extract_domain,
    normalize_url,
    should_celebrate_admission,
    should_celebrate_learning,
)
from backend.models import (
    AdmissionChecklistItemORM,
    AdmissionRecordORM,
    LearningRecordORM,
    ResourceRecordORM,
)




def _get_client() -> genai.Client:
    return genai.Client(
        api_key=get_gemini_api_key(),
        http_options={"headers": {"User-Agent": "aistudio-build"}},
    )




def _parse_json_safe(raw: str | None, fallback: Any) -> Any:
    if not raw:
        return fallback
    try:
        return json.loads(raw.strip())
    except Exception:
        return fallback




def _get_attr(obj: Any, key: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)




def _extract_url_citations(interaction: Any) -> list[dict[str, str]]:
    found: list[dict[str, str]] = []
    seen: set[str] = set()
    for step in _get_attr(interaction, "steps") or []:
        if _get_attr(step, "type") != "model_output":
            continue
        for block in _get_attr(step, "content") or []:
            if _get_attr(block, "type") != "text":
                continue
            for ann in _get_attr(block, "annotations") or []:
                if _get_attr(ann, "type") != "url_citation":
                    continue
                url = str(_get_attr(ann, "url") or "").strip()
                if not url.startswith(("http://", "https://")) or url in seen:
                    continue
                seen.add(url)
                found.append({
                    "url": url,
                    "title": str(_get_attr(ann, "title") or extract_domain(url)).strip(),
                    "domain": extract_domain(url),
                })
    return found




def run_multi_agent_chat(
    db: Session,
    message: str,
    history: list[dict[str, str]],
    profile: dict[str, Any],
    learning_rows: list[dict[str, Any]],
    admission_rows: list[dict[str, Any]],
    resource_rows: list[dict[str, Any]],
) -> dict[str, Any]:
    client = _get_client()
    model = get_gemini_model()
    student_id = profile["student_id"]


    traces: list[dict[str, Any]] = []
    agents_invoked: list[str] = []
    citations: list[dict[str, Any]] = []
    refresh_tables: list[str] = []
    mutated_ids: list[str] = []
    completed_summaries: list[str] = []
    response_sections: list[str] = []
    celebrate = False


    # 1. Orchestrator Routing
    t0 = time.perf_counter()
    orch = client.interactions.create(
        model=model,
        input=json.dumps({
            "student_profile": profile,
            "recent_conversation": history[-8:],
            "user_message": message,
        }),
        system_instruction=(
            "You are the Orchestrator for Higher Studies Assistant. Route the user message to one or more specialized agents:\n"
            '- "learning_tracking": logging mock scores, adding/updating study topics, marking topics COMPLETED, weak areas, or due dates.\n'
            '- "admission_tracking": adding universities, updating application_status, checklists (SOP/LORs/Transcript), deadlines, or notes.\n'
            '- "resource_discovery": searching the web for study materials, practice tests, scholarships, or university guides.\n'
            '- "advisory": read-only analysis of readiness, deadlines, focus priorities, or study strategy.\n'
            "Return at least 1 agent. Chain multiple agents when appropriate (e.g., logging a score and asking what to focus on)."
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
                            "enum": ["learning_tracking", "admission_tracking", "resource_discovery", "advisory"],
                        },
                    },
                    "routing_summary": {"type": "string"},
                },
                "required": ["agents", "routing_summary"],
            },
        },
        store=False,
    )
    orch_data = _parse_json_safe(orch.output_text, {})
    planned = orch_data.get("agents") if isinstance(orch_data.get("agents"), list) else []
    ordered = [a for a in ["learning_tracking", "admission_tracking", "resource_discovery", "advisory"] if a in planned]
    if not ordered:
        ordered = ["advisory"]


    agents_invoked.append("orchestrator")
    traces.append({
        "agent": "orchestrator",
        "action": f"Routed → {' → '.join(ordered)}",
        "db_tables_touched": ["student_profiles"],
        "latency_ms": round((time.perf_counter() - t0) * 1000),
        "summary": orch_data.get("routing_summary") or "Routed to specialized agents.",
    })


    # 2. Execute Agents Sequentially (Write -> Discovery -> Advisory)
    for agent_id in ordered:
        if agent_id == "learning_tracking":
            ts = time.perf_counter()
            inter = client.interactions.create(
                model=model,
                input=json.dumps({
                    "student_profile": profile,
                    "current_learning_rows": learning_rows,
                    "user_message": message,
                }),
                system_instruction=(
                    "You are the Learning Tracking Agent. Parse the user request against current_learning_rows.\n"
                    "- Match existing rows by `existing_id` when updating.\n"
                    "- For new topics omit `existing_id`.\n"
                    "- Format `due_date` as YYYY-MM-DD when specified or preserved.\n"
                    "- Set status to COMPLETED if target_score is met or explicitly requested.\n"
                    "- Never fabricate scores; return mutations: [] if only asked for a study plan."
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
                                        "status": {"type": "string", "enum": ["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]},
                                        "score_or_progress_pct": {"type": "number"},
                                        "target_score": {"type": "number"},
                                        "weak_areas": {"type": "string"},
                                        "due_date": {"type": "string"},
                                    },
                                    "required": ["exam_or_subject", "topic_name", "status", "score_or_progress_pct", "target_score", "weak_areas"],
                                },
                            },
                            "assistant_summary": {"type": "string"},
                            "study_plan_markdown": {"type": "string"},
                        },
                        "required": ["mutations", "assistant_summary"],
                    },
                },
                store=False,
            )
            payload = _parse_json_safe(inter.output_text, {})
            mutations = payload.get("mutations") or []
            for m in mutations:
                existing = None
                if m.get("existing_id"):
                    existing = db.query(LearningRecordORM).filter_by(id=m["existing_id"], student_id=student_id).first()
                if not existing:
                    existing = (
                        db.query(LearningRecordORM)
                        .filter(
                            LearningRecordORM.student_id == student_id,
                            LearningRecordORM.exam_or_subject.ilike(m["exam_or_subject"]),
                            LearningRecordORM.topic_name.ilike(m["topic_name"]),
                        )
                        .first()
                    )


                due_val = None
                if m.get("due_date"):
                    try:
                        due_val = date.fromisoformat(str(m["due_date"])[:10])
                    except ValueError:
                        due_val = existing.due_date if existing else None
                elif existing:
                    due_val = existing.due_date


                prev_status = existing.status if existing else None
                prev_score = existing.score_or_progress_pct if existing else None
                next_score = float(m.get("score_or_progress_pct", 0))
                next_target = float(m.get("target_score", 100)) or 100.0
                next_status = "COMPLETED" if m["status"] == "COMPLETED" or next_score >= next_target else m["status"]


                if existing:
                    existing.exam_or_subject = m["exam_or_subject"]
                    existing.topic_name = m["topic_name"]
                    existing.status = next_status
                    existing.score_or_progress_pct = next_score
                    existing.target_score = next_target
                    existing.weak_areas = m.get("weak_areas") or "None"
                    existing.due_date = due_val
                    rec_id = existing.id
                else:
                    rec_id = f"learn_{uuid.uuid4().hex[:10]}"
                    db.add(LearningRecordORM(
                        id=rec_id,
                        student_id=student_id,
                        exam_or_subject=m["exam_or_subject"],
                        topic_name=m["topic_name"],
                        status=next_status,
                        score_or_progress_pct=next_score,
                        target_score=next_target,
                        weak_areas=m.get("weak_areas") or "None",
                        due_date=due_val,
                    ))


                if should_celebrate_learning(prev_status, prev_score, next_status, next_score, next_target):
                    celebrate = True
                mutated_ids.append(rec_id)
                citations.append({
                    "label": f"{m['exam_or_subject']} · {m['topic_name']}",
                    "record_type": "Learning",
                    "record_id": rec_id,
                    "detail": f"Score {next_score:g}/{next_target:g} ({next_status}) · Weak: {m.get('weak_areas') or 'None'}",
                })


            if mutations:
                db.commit()
                if "learning" not in refresh_tables:
                    refresh_tables.append("learning")


            summary = "\n\n".join(filter(None, [payload.get("assistant_summary"), payload.get("study_plan_markdown")]))
            if summary:
                completed_summaries.append(summary)
                if "advisory" not in ordered:
                    response_sections.append(summary)


            agents_invoked.append("learning_tracking")
            traces.append({
                "agent": "learning_tracking",
                "action": f"Updated {len(mutations)} learning record(s)" if mutations else "Reviewed learning tracker",
                "db_tables_touched": ["learning_records"] if mutations else ["learning_records (read)"],
                "latency_ms": round((time.perf_counter() - ts) * 1000),
                "summary": payload.get("assistant_summary", ""),
            })


        elif agent_id == "admission_tracking":
            ts = time.perf_counter()
            inter = client.interactions.create(
                model=model,
                input=json.dumps({
                    "student_profile": profile,
                    "current_admissions_rows": admission_rows,
                    "user_message": message,
                }),
                system_instruction=(
                    "You are the Admission Tracking Agent. Parse the user message against current_admissions_rows.\n"
                    "- Use `existing_id` when updating an existing university.\n"
                    "- Put ONLY changed/added checklist entries in `checklist_updates` as `{ key, value }`.\n"
                    "- Format `deadline` strictly as YYYY-MM-DD."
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
                                            "enum": ["SHORTLISTED", "IN_PROGRESS", "SUBMITTED", "INTERVIEW", "ADMITTED", "REJECTED"],
                                        },
                                        "checklist_updates": {
                                            "type": "array",
                                            "items": {
                                                "type": "object",
                                                "properties": {"key": {"type": "string"}, "value": {"type": "string"}},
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
                store=False,
            )
            payload = _parse_json_safe(inter.output_text, {})
            mutations = payload.get("mutations") or []
            for m in mutations:
                existing = None
                if m.get("existing_id"):
                    existing = db.query(AdmissionRecordORM).filter_by(id=m["existing_id"], student_id=student_id).first()
                if not existing:
                    existing = (
                        db.query(AdmissionRecordORM)
                        .filter(
                            AdmissionRecordORM.student_id == student_id,
                            AdmissionRecordORM.university_name.ilike(m["university_name"]),
                        )
                        .first()
                    )


                prev_status = existing.application_status if existing else None
                prev_checklist = {c.item_key: c.item_value for c in existing.checklist_items} if existing else {}


                deadline_val = existing.deadline if existing else date(date.today().year + 1, 1, 15)
                if m.get("deadline"):
                    try:
                        deadline_val = date.fromisoformat(str(m["deadline"])[:10])
                    except ValueError:
                        pass


                next_status = m.get("application_status") or prev_status or "SHORTLISTED"
                if existing:
                    existing.university_name = m.get("university_name") or existing.university_name
                    existing.program_name = m.get("program_name") or existing.program_name
                    existing.country = m.get("country") or existing.country
                    existing.intake_term = m.get("intake_term") or existing.intake_term
                    existing.deadline = deadline_val
                    existing.application_status = next_status
                    if "notes" in m and m["notes"] is not None:
                        existing.notes = m["notes"]
                    target_adm = existing
                else:
                    target_adm = AdmissionRecordORM(
                        id=f"adm_{uuid.uuid4().hex[:10]}",
                        student_id=student_id,
                        university_name=m["university_name"],
                        program_name=m["program_name"],
                        country=m.get("country") or (profile["target_countries"][0] if profile["target_countries"] else "USA"),
                        intake_term=m.get("intake_term") or profile["target_intake"],
                        deadline=deadline_val,
                        application_status=next_status,
                        notes=m.get("notes") or "",
                    )
                    db.add(target_adm)
                    db.flush()
                    for k, v in [("SOP", "Not Started"), ("LORs", "0/3"), ("Transcript", "Pending")]:
                        db.add(AdmissionChecklistItemORM(admission_id=target_adm.id, item_key=k, item_value=v))
                    db.flush()


                for entry in m.get("checklist_updates") or []:
                    key, val = str(entry.get("key") or "").strip(), str(entry.get("value") or "").strip()
                    if not key or not val:
                        continue
                    match_item = next((c for c in target_adm.checklist_items if c.item_key.lower() == key.lower()), None)
                    if match_item:
                        match_item.item_value = val
                    else:
                        db.add(AdmissionChecklistItemORM(admission_id=target_adm.id, item_key=key, item_value=val))
                db.flush()


                next_checklist = {c.item_key: c.item_value for c in target_adm.checklist_items}
                if should_celebrate_admission(prev_status, prev_checklist, next_status, next_checklist):
                    celebrate = True
                mutated_ids.append(target_adm.id)
                citations.append({
                    "label": f"{target_adm.university_name} ({target_adm.program_name})",
                    "record_type": "Admissions",
                    "record_id": target_adm.id,
                    "detail": f"Deadline {target_adm.deadline.isoformat()} · Status: {next_status}",
                })


            if mutations:
                db.commit()
                if "admissions" not in refresh_tables:
                    refresh_tables.append("admissions")


            summary = payload.get("assistant_summary") or ""
            if summary:
                completed_summaries.append(summary)
                if "advisory" not in ordered:
                    response_sections.append(summary)


            agents_invoked.append("admission_tracking")
            traces.append({
                "agent": "admission_tracking",
                "action": f"Updated {len(mutations)} admission record(s)" if mutations else "Reviewed admissions",
                "db_tables_touched": ["admission_records", "admission_checklist_items"] if mutations else ["admission_records (read)"],
                "latency_ms": round((time.perf_counter() - ts) * 1000),
                "summary": summary,
            })


        elif agent_id == "resource_discovery":
            ts = time.perf_counter()
            search_inter = client.interactions.create(
                model=model,
                input=(
                    f"Student goal: {profile['target_degree']} in {', '.join(profile['target_countries'])} ({profile['target_intake']}). "
                    f"Target exams: {', '.join(profile['target_exams'])}.\n"
                    f"Request: {message}\n"
                    "Find authoritative, currently accessible study guides, practice tests, or scholarship portals."
                ),
                tools=[{"type": "google_search"}],
                store=False,
            )
            search_text = (search_inter.output_text or "").strip()
            candidates = _extract_url_citations(search_inter)
            saved_items: list[dict[str, Any]] = []
            skipped = 0


            if candidates:
                existing_norm = {normalize_url(r["url"]) for r in resource_rows}
                classify_inter = client.interactions.create(
                    model=model,
                    input=json.dumps({
                        "user_request": message,
                        "verified_grounding_results": candidates[:8],
                        "search_notes": search_text[:2000],
                    }),
                    system_instruction=(
                        "Classify ONLY URLs present in verified_grounding_results. "
                        "Copy each `url` character-for-character; never invent or alter URLs."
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
                                            "category": {"type": "string", "enum": ["TEST_PREP", "SCHOLARSHIP", "STUDY_MATERIAL", "UNIVERSITY_GUIDE"]},
                                            "target_exam_or_topic": {"type": "string"},
                                            "summary": {"type": "string"},
                                        },
                                        "required": ["url", "title", "category", "target_exam_or_topic", "summary"],
                                    },
                                }
                            },
                            "required": ["resources"],
                        },
                    },
                    store=False,
                )
                verified_urls = {c["url"] for c in candidates}
                classified = _parse_json_safe(classify_inter.output_text, {"resources": []})
                for item in classified.get("resources") or []:
                    url = str(item.get("url") or "").strip()
                    if url not in verified_urls:
                        continue
                    norm = normalize_url(url)
                    if norm in existing_norm:
                        skipped += 1
                        continue
                    existing_norm.add(norm)
                    rec = ResourceRecordORM(
                        id=f"res_{uuid.uuid4().hex[:10]}",
                        student_id=student_id,
                        title=str(item.get("title") or extract_domain(url)).strip(),
                        url=url,
                        normalized_url=norm,
                        category=item.get("category") or "STUDY_MATERIAL",
                        target_exam_or_topic=str(item.get("target_exam_or_topic") or "General").strip(),
                        summary=str(item.get("summary") or "").strip(),
                        source_domain=extract_domain(url),
                        is_saved=True,
                    )
                    db.add(rec)
                    mutated_ids.append(rec.id)
                    saved_items.append({"id": rec.id, "title": rec.title, "url": rec.url, "domain": rec.source_domain, "summary": rec.summary, "category": rec.category})
                    citations.append({
                        "label": rec.title,
                        "record_type": "Web",
                        "record_id": rec.id,
                        "url": rec.url,
                        "detail": f"{rec.source_domain} · {rec.category}",
                    })
                if saved_items:
                    db.commit()
                    if "resources" not in refresh_tables:
                        refresh_tables.append("resources")


            md = search_text
            if saved_items:
                bullets = "\n".join(f"- **[{i['title']}]({i['url']})** ({i['domain']}) — {i['summary']}" for i in saved_items)
                md = f"{md}\n\n**Verified Resources Saved ({len(saved_items)}):**\n{bullets}".strip()
            if md:
                completed_summaries.append(md)
                response_sections.append(md)


            agents_invoked.append("resource_discovery")
            traces.append({
                "agent": "resource_discovery",
                "action": f"Google Search Grounding ({len(candidates)} found, {len(saved_items)} saved)",
                "db_tables_touched": ["resource_records"] if saved_items else ["resource_records (read)"],
                "latency_ms": round((time.perf_counter() - ts) * 1000),
                "summary": f"Saved {len(saved_items)} new links; skipped {skipped} duplicates.",
            })


        elif agent_id == "advisory":
            ts = time.perf_counter()
            inter = client.interactions.create(
                model=model,
                input=json.dumps({
                    "today_date": date.today().isoformat(),
                    "student_profile": profile,
                    "learning_rows": learning_rows,
                    "admissions_rows": admission_rows,
                    "saved_resources": resource_rows,
                    "actions_completed_this_turn": "\n".join(completed_summaries),
                    "recent_conversation": history[-8:],
                    "user_question": message,
                }),
                system_instruction=(
                    "You are the read-only Advisory Agent. Quote exact scores, weak areas, deadlines, and checklist statuses "
                    "from the provided JSON. If referencing external portal dates/fees not in the database, include: "
                    '"Please confirm final dates on the official university admissions portal." Format cleanly in Markdown.'
                ),
                store=False,
            )
            adv_md = (inter.output_text or "").strip()
            if adv_md:
                response_sections.append(adv_md)
            citations.append({
                "label": f"{profile['name']} ({profile['target_degree']})",
                "record_type": "StudentProfile",
                "record_id": student_id,
                "detail": f"{', '.join(profile['target_countries'])} · {profile['target_intake']}",
            })
            agents_invoked.append("advisory")
            traces.append({
                "agent": "advisory",
                "action": "Read-only cross-table synthesis & timeline audit",
                "db_tables_touched": ["student_profiles", "learning_records", "admission_records", "resource_records"],
                "latency_ms": round((time.perf_counter() - ts) * 1000),
                "summary": f"Reviewed {len(learning_rows)} learning, {len(admission_rows)} admissions, {len(resource_rows)} resources.",
            })


    return {
        "reply": "\n\n---\n\n".join(filter(None, response_sections)) or "Done! Your dashboard has been updated.",
        "agents_invoked": list(dict.fromkeys(agents_invoked)),
        "traces": traces,
        "citations": citations,
        "refresh_tables": refresh_tables,
        "mutated_ids": mutated_ids,
        "celebrate": celebrate,
    }