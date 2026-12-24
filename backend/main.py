"""FastAPI entry point: strict two-tier backend serving CRUD, business logic, and Gemini agents."""


from __future__ import annotations


import uuid
from contextlib import asynccontextmanager
from datetime import date
from typing import Any


from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, selectinload


from backend.agents import run_multi_agent_chat
from backend.config import get_frontend_origins, get_gemini_model, should_auto_seed
from backend.database import SessionLocal, get_db, init_tables
from backend.domain import (
    DEADLINE_STATUS_META,
    build_workspace_view,
    classify_deadline_status,
    compute_topic_readiness_pct,
    cycle_checklist_value,
    extract_domain,
    format_countdown,
    get_days_until,
    is_admission_completed,
    is_checklist_item_complete,
    is_learning_completed,
    normalize_url,
    parse_weak_areas,
    should_celebrate_admission,
    should_celebrate_learning,
)
from backend.models import (
    AdmissionChecklistItemORM,
    AdmissionRecordORM,
    AppStateORM,
    LearningRecordORM,
    ResourceRecordORM,
    StudentCountryORM,
    StudentExamORM,
    StudentProfileORM,
)
from backend.schemas import (
    ActiveStudentRequest,
    AdmissionCreateRequest,
    AdmissionUpdateRequest,
    ChatRequest,
    ChecklistItemRequest,
    LearningCreateRequest,
    LearningStepRequest,
    LearningUpdateRequest,
    ProfileUpdateRequest,
    ResourceCreateRequest,
    ResourceUpdateRequest,
)
from backend.seed import seed_database




def _serialize_profile(p: StudentProfileORM) -> dict[str, Any]:
    return {
        "student_id": p.student_id,
        "name": p.name,
        "target_degree": p.target_degree,
        "target_intake": p.target_intake,
        "target_countries": [c.country for c in p.countries],
        "target_exams": [e.exam_name for e in p.exams],
    }




def _serialize_learning(l: LearningRecordORM, today: date | None = None) -> dict[str, Any]:
    completed = is_learning_completed(l.score_or_progress_pct, l.target_score, l.status)
    ds = classify_deadline_status(l.due_date, completed, today)
    days_left = get_days_until(l.due_date, today)
    meta = DEADLINE_STATUS_META[ds]
    return {
        "id": l.id,
        "student_id": l.student_id,
        "exam_or_subject": l.exam_or_subject,
        "topic_name": l.topic_name,
        "status": l.status,
        "score_or_progress_pct": l.score_or_progress_pct,
        "target_score": l.target_score,
        "weak_areas": l.weak_areas,
        "weak_areas_list": parse_weak_areas(l.weak_areas),
        "due_date": l.due_date.isoformat() if l.due_date else "",
        "days_left": days_left,
        "countdown_label": format_countdown(days_left, ds),
        "readiness_pct": compute_topic_readiness_pct(l.score_or_progress_pct, l.target_score, l.status),
        "gap_to_target": round(l.target_score - l.score_or_progress_pct, 2),
        "is_completed": completed,
        "deadline_status": ds,
        "status_color": meta["color"],
        "status_short_label": meta["short_label"],
        "last_updated": l.last_updated.isoformat(),
    }




def _serialize_admission(a: AdmissionRecordORM, today: date | None = None) -> dict[str, Any]:
    checklist = {item.item_key: item.item_value for item in a.checklist_items}
    completed = is_admission_completed(a.application_status)
    ds = classify_deadline_status(a.deadline, completed, today)
    days_left = get_days_until(a.deadline, today)
    meta = DEADLINE_STATUS_META[ds]
    done_count = sum(1 for v in checklist.values() if is_checklist_item_complete(v))
    return {
        "id": a.id,
        "student_id": a.student_id,
        "university_name": a.university_name,
        "program_name": a.program_name,
        "country": a.country,
        "intake_term": a.intake_term,
        "deadline": a.deadline.isoformat(),
        "days_left": days_left,
        "countdown_label": format_countdown(days_left, ds),
        "application_status": a.application_status,
        "checklist_json": checklist,
        "checklist_done_count": done_count,
        "checklist_total_count": len(checklist),
        "checklist_complete_keys": [k for k, v in checklist.items() if is_checklist_item_complete(v)],
        "notes": a.notes,
        "is_completed": completed,
        "deadline_status": ds,
        "status_color": meta["color"],
        "status_short_label": meta["short_label"],
        "last_updated": a.last_updated.isoformat(),
    }




def _serialize_resource(r: ResourceRecordORM) -> dict[str, Any]:
    return {
        "id": r.id,
        "student_id": r.student_id,
        "title": r.title,
        "url": r.url,
        "category": r.category,
        "target_exam_or_topic": r.target_exam_or_topic,
        "summary": r.summary,
        "source_domain": r.source_domain,
        "is_saved": r.is_saved,
        "created_at": r.created_at.isoformat(),
    }




def _build_workspace_response(db: Session, active_student_override: str | None = None) -> dict[str, Any]:
    profiles = (
        db.query(StudentProfileORM)
        .options(selectinload(StudentProfileORM.countries), selectinload(StudentProfileORM.exams))
        .order_by(StudentProfileORM.created_at.asc())
        .all()
    )
    if not profiles:
        raise HTTPException(status_code=500, detail="No student profiles found. Run seed or reset.")


    state = db.query(AppStateORM).filter_by(id=1).first()
    active_id = active_student_override or (state.active_student_id if state else None) or profiles[0].student_id
    if not any(p.student_id == active_id for p in profiles):
        active_id = profiles[0].student_id


    today = date.today()
    learning_rows = (
        db.query(LearningRecordORM)
        .filter_by(student_id=active_id)
        .order_by(LearningRecordORM.last_updated.desc())
        .all()
    )
    admission_rows = (
        db.query(AdmissionRecordORM)
        .options(selectinload(AdmissionRecordORM.checklist_items))
        .filter_by(student_id=active_id)
        .order_by(AdmissionRecordORM.deadline.asc())
        .all()
    )
    resource_rows = (
        db.query(ResourceRecordORM)
        .filter_by(student_id=active_id)
        .order_by(ResourceRecordORM.created_at.desc())
        .all()
    )


    learning = [_serialize_learning(r, today) for r in learning_rows]
    admissions = [_serialize_admission(r, today) for r in admission_rows]
    resources = [_serialize_resource(r) for r in resource_rows]


    return {
        "activeStudentId": active_id,
        "profiles": [_serialize_profile(p) for p in profiles],
        "learning": learning,
        "admissions": admissions,
        "resources": resources,
        "views": build_workspace_view(learning, admissions, resources, today),
    }




def _parse_optional_date(raw: str | None) -> date | None:
    if not raw or not raw.strip():
        return None
    try:
        return date.fromisoformat(raw.strip()[:10])
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid ISO date '{raw}'. Use YYYY-MM-DD.") from exc




@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_tables()
    if should_auto_seed():
        with SessionLocal() as db:
            seed_database(db, force_reset=False)
    yield




app = FastAPI(title="Higher Studies Assistant API", lifespan=lifespan)


app.add_middleware(
    CORSMiddleware,
    allow_origins=get_frontend_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)




@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"ok": True, "backend": "python-fastapi", "model": get_gemini_model()}




@app.post("/api/session/init")
def init_session(db: Session = Depends(get_db)) -> dict[str, Any]:
    """Always initialize a brand-new empty chat session ID with current SQL workspace state."""
    workspace = _build_workspace_response(db)
    return {
        "session_id": f"sess_{uuid.uuid4().hex}",
        "chat_messages": [],
        "workspace": workspace,
    }




@app.get("/api/workspace")
def get_workspace(db: Session = Depends(get_db)) -> dict[str, Any]:
    return _build_workspace_response(db)




@app.put("/api/workspace/active-student")
def set_active_student(req: ActiveStudentRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    profile = db.query(StudentProfileORM).filter_by(student_id=req.student_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Student profile not found.")
    state = db.query(AppStateORM).filter_by(id=1).first()
    if state:
        state.active_student_id = req.student_id
    else:
        db.add(AppStateORM(id=1, active_student_id=req.student_id))
    db.commit()
    return {
        "session_id": f"sess_{uuid.uuid4().hex}",
        "chat_messages": [],
        "workspace": _build_workspace_response(db, active_student_override=req.student_id),
    }




@app.post("/api/workspace/reset")
def reset_workspace(db: Session = Depends(get_db)) -> dict[str, Any]:
    seed_database(db, force_reset=True)
    return {
        "session_id": f"sess_{uuid.uuid4().hex}",
        "chat_messages": [],
        "workspace": _build_workspace_response(db),
    }




@app.put("/api/profiles/{student_id}")
def update_profile(student_id: str, req: ProfileUpdateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    profile = (
        db.query(StudentProfileORM)
        .options(selectinload(StudentProfileORM.countries), selectinload(StudentProfileORM.exams))
        .filter_by(student_id=student_id)
        .first()
    )
    if not profile:
        raise HTTPException(status_code=404, detail="Student profile not found.")
    if req.name is not None:
        profile.name = req.name.strip() or profile.name
    if req.target_degree is not None:
        profile.target_degree = req.target_degree.strip() or profile.target_degree
    if req.target_intake is not None:
        profile.target_intake = req.target_intake.strip() or profile.target_intake
    if req.target_countries is not None:
        profile.countries.clear()
        db.flush()
        for c in req.target_countries:
            if c.strip():
                profile.countries.append(StudentCountryORM(country=c.strip()))
    if req.target_exams is not None:
        profile.exams.clear()
        db.flush()
        for e in req.target_exams:
            if e.strip():
                profile.exams.append(StudentExamORM(exam_name=e.strip()))
    db.commit()
    return {"workspace": _build_workspace_response(db)}




# ---------- Learning CRUD ----------


@app.post("/api/learning", status_code=201)
def create_learning(req: LearningCreateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    status = "COMPLETED" if req.status == "COMPLETED" or req.score_or_progress_pct >= req.target_score else req.status
    rec = LearningRecordORM(
        id=f"learn_{uuid.uuid4().hex[:10]}",
        student_id=req.student_id,
        exam_or_subject=req.exam_or_subject.strip(),
        topic_name=req.topic_name.strip(),
        status=status,
        score_or_progress_pct=req.score_or_progress_pct,
        target_score=req.target_score,
        weak_areas=req.weak_areas.strip() or "None",
        due_date=_parse_optional_date(req.due_date),
    )
    db.add(rec)
    db.commit()
    celebrate = should_celebrate_learning(None, None, status, rec.score_or_progress_pct, rec.target_score)
    return {"record_id": rec.id, "celebrate": celebrate, "workspace": _build_workspace_response(db)}




@app.put("/api/learning/{record_id}")
def update_learning(record_id: str, req: LearningUpdateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = db.query(LearningRecordORM).filter_by(id=record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Learning record not found.")
    prev_status, prev_score = rec.status, rec.score_or_progress_pct
    if req.exam_or_subject is not None:
        rec.exam_or_subject = req.exam_or_subject.strip() or rec.exam_or_subject
    if req.topic_name is not None:
        rec.topic_name = req.topic_name.strip() or rec.topic_name
    if req.score_or_progress_pct is not None:
        rec.score_or_progress_pct = req.score_or_progress_pct
    if req.target_score is not None:
        rec.target_score = req.target_score
    if req.weak_areas is not None:
        rec.weak_areas = req.weak_areas.strip() or "None"
    if req.due_date is not None:
        rec.due_date = _parse_optional_date(req.due_date)
    requested_status = req.status if req.status is not None else rec.status
    rec.status = "COMPLETED" if requested_status == "COMPLETED" or rec.score_or_progress_pct >= rec.target_score else requested_status
    db.commit()
    celebrate = should_celebrate_learning(prev_status, prev_score, rec.status, rec.score_or_progress_pct, rec.target_score)
    return {"record_id": rec.id, "celebrate": celebrate, "workspace": _build_workspace_response(db)}




@app.post("/api/learning/{record_id}/step-score")
def step_learning_score(record_id: str, req: LearningStepRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = db.query(LearningRecordORM).filter_by(id=record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Learning record not found.")
    prev_status, prev_score = rec.status, rec.score_or_progress_pct
    rec.score_or_progress_pct = max(0.0, rec.score_or_progress_pct + req.delta)
    if rec.score_or_progress_pct >= rec.target_score:
        rec.status = "COMPLETED"
    elif rec.status == "NOT_STARTED":
        rec.status = "IN_PROGRESS"
    db.commit()
    celebrate = should_celebrate_learning(prev_status, prev_score, rec.status, rec.score_or_progress_pct, rec.target_score)
    return {"record_id": rec.id, "celebrate": celebrate, "workspace": _build_workspace_response(db)}




@app.delete("/api/learning/{record_id}")
def delete_learning(record_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = db.query(LearningRecordORM).filter_by(id=record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Learning record not found.")
    db.delete(rec)
    db.commit()
    return {"ok": True, "workspace": _build_workspace_response(db)}




# ---------- Admissions CRUD ----------


@app.post("/api/admissions", status_code=201)
def create_admission(req: AdmissionCreateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    deadline_date = _parse_optional_date(req.deadline)
    if deadline_date is None:
        raise HTTPException(status_code=400, detail="Deadline is required.")
    checklist = req.checklist_json or {"SOP": "Not Started", "LORs": "0/3", "Transcript": "Pending"}
    rec = AdmissionRecordORM(
        id=f"adm_{uuid.uuid4().hex[:10]}",
        student_id=req.student_id,
        university_name=req.university_name.strip(),
        program_name=req.program_name.strip(),
        country=req.country.strip() or "USA",
        intake_term=req.intake_term.strip() or "Fall 2027",
        deadline=deadline_date,
        application_status=req.application_status,
        notes=req.notes.strip(),
        checklist_items=[AdmissionChecklistItemORM(item_key=k.strip(), item_value=v.strip()) for k, v in checklist.items()],
    )
    db.add(rec)
    db.commit()
    celebrate = should_celebrate_admission(None, None, rec.application_status, checklist)
    return {"record_id": rec.id, "celebrate": celebrate, "workspace": _build_workspace_response(db)}




@app.put("/api/admissions/{record_id}")
def update_admission(record_id: str, req: AdmissionUpdateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = (
        db.query(AdmissionRecordORM)
        .options(selectinload(AdmissionRecordORM.checklist_items))
        .filter_by(id=record_id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Admission record not found.")
    prev_status = rec.application_status
    prev_checklist = {c.item_key: c.item_value for c in rec.checklist_items}
    if req.university_name is not None:
        rec.university_name = req.university_name.strip() or rec.university_name
    if req.program_name is not None:
        rec.program_name = req.program_name.strip() or rec.program_name
    if req.country is not None:
        rec.country = req.country.strip() or rec.country
    if req.intake_term is not None:
        rec.intake_term = req.intake_term.strip() or rec.intake_term
    if req.deadline is not None:
        parsed = _parse_optional_date(req.deadline)
        if parsed:
            rec.deadline = parsed
    if req.application_status is not None:
        rec.application_status = req.application_status
    if req.notes is not None:
        rec.notes = req.notes.strip()
    if req.checklist_json is not None:
        rec.checklist_items.clear()
        db.flush()
        for k, v in req.checklist_json.items():
            if k.strip():
                rec.checklist_items.append(AdmissionChecklistItemORM(item_key=k.strip(), item_value=str(v).strip()))
    db.commit()
    next_checklist = {c.item_key: c.item_value for c in rec.checklist_items}
    celebrate = should_celebrate_admission(prev_status, prev_checklist, rec.application_status, next_checklist)
    return {"record_id": rec.id, "celebrate": celebrate, "workspace": _build_workspace_response(db)}




@app.post("/api/admissions/{record_id}/checklist")
def add_checklist_item(record_id: str, req: ChecklistItemRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = (
        db.query(AdmissionRecordORM)
        .options(selectinload(AdmissionRecordORM.checklist_items))
        .filter_by(id=record_id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Admission record not found.")
    prev_checklist = {c.item_key: c.item_value for c in rec.checklist_items}
    match = next((c for c in rec.checklist_items if c.item_key.lower() == req.key.strip().lower()), None)
    if match:
        match.item_value = req.value.strip() or "Pending"
    else:
        db.add(AdmissionChecklistItemORM(admission_id=rec.id, item_key=req.key.strip(), item_value=req.value.strip() or "Pending"))
    db.commit()
    db.refresh(rec)
    next_checklist = {c.item_key: c.item_value for c in rec.checklist_items}
    celebrate = should_celebrate_admission(rec.application_status, prev_checklist, rec.application_status, next_checklist)
    return {"record_id": rec.id, "celebrate": celebrate, "workspace": _build_workspace_response(db)}




@app.post("/api/admissions/{record_id}/checklist/{item_key}/cycle")
def cycle_checklist(record_id: str, item_key: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = (
        db.query(AdmissionRecordORM)
        .options(selectinload(AdmissionRecordORM.checklist_items))
        .filter_by(id=record_id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Admission record not found.")
    prev_checklist = {c.item_key: c.item_value for c in rec.checklist_items}
    match = next((c for c in rec.checklist_items if c.item_key == item_key), None)
    if not match:
        raise HTTPException(status_code=404, detail="Checklist item not found.")
    match.item_value = cycle_checklist_value(match.item_key, match.item_value)
    db.commit()
    next_checklist = {c.item_key: c.item_value for c in rec.checklist_items}
    celebrate = should_celebrate_admission(rec.application_status, prev_checklist, rec.application_status, next_checklist)
    return {"record_id": rec.id, "celebrate": celebrate, "workspace": _build_workspace_response(db)}




@app.delete("/api/admissions/{record_id}")
def delete_admission(record_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = db.query(AdmissionRecordORM).filter_by(id=record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Admission record not found.")
    db.delete(rec)
    db.commit()
    return {"ok": True, "workspace": _build_workspace_response(db)}




# ---------- Resources CRUD ----------


@app.post("/api/resources", status_code=201)
def create_resource(req: ResourceCreateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    clean_url = req.url.strip()
    if not clean_url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="URL must start with http:// or https://.")
    norm = normalize_url(clean_url)
    exists = db.query(ResourceRecordORM).filter_by(student_id=req.student_id, normalized_url=norm).first()
    if exists:
        return {"record_id": exists.id, "duplicate": True, "workspace": _build_workspace_response(db)}
    rec = ResourceRecordORM(
        id=f"res_{uuid.uuid4().hex[:10]}",
        student_id=req.student_id,
        title=req.title.strip(),
        url=clean_url,
        normalized_url=norm,
        category=req.category,
        target_exam_or_topic=req.target_exam_or_topic.strip() or "General",
        summary=req.summary.strip(),
        source_domain=extract_domain(clean_url),
        is_saved=req.is_saved,
    )
    db.add(rec)
    db.commit()
    return {"record_id": rec.id, "duplicate": False, "workspace": _build_workspace_response(db)}




@app.put("/api/resources/{record_id}")
def update_resource(record_id: str, req: ResourceUpdateRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = db.query(ResourceRecordORM).filter_by(id=record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Resource not found.")
    if req.title is not None:
        rec.title = req.title.strip() or rec.title
    if req.url is not None:
        clean_url = req.url.strip()
        if not clean_url.startswith(("http://", "https://")):
            raise HTTPException(status_code=400, detail="URL must start with http:// or https://.")
        rec.url = clean_url
        rec.normalized_url = normalize_url(clean_url)
        rec.source_domain = extract_domain(clean_url)
    if req.category is not None:
        rec.category = req.category
    if req.target_exam_or_topic is not None:
        rec.target_exam_or_topic = req.target_exam_or_topic.strip() or rec.target_exam_or_topic
    if req.summary is not None:
        rec.summary = req.summary.strip()
    if req.is_saved is not None:
        rec.is_saved = req.is_saved
    db.commit()
    return {"record_id": rec.id, "workspace": _build_workspace_response(db)}




@app.delete("/api/resources/{record_id}")
def delete_resource(record_id: str, db: Session = Depends(get_db)) -> dict[str, Any]:
    rec = db.query(ResourceRecordORM).filter_by(id=record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Resource not found.")
    db.delete(rec)
    db.commit()
    return {"ok": True, "workspace": _build_workspace_response(db)}




# ---------- Multi-Agent AI Chat Endpoint ----------


@app.post("/api/chat")
def chat(req: ChatRequest, db: Session = Depends(get_db)) -> dict[str, Any]:
    snapshot = _build_workspace_response(db, active_student_override=req.student_id)
    profile = next((p for p in snapshot["profiles"] if p["student_id"] == req.student_id), None)
    if not profile:
        raise HTTPException(status_code=404, detail="Student profile not found.")
    try:
        result = run_multi_agent_chat(
            db=db,
            message=req.message,
            history=[h.model_dump() for h in req.history],
            profile=profile,
            learning_rows=snapshot["learning"],
            admission_rows=snapshot["admissions"],
            resource_rows=snapshot["resources"],
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI orchestration error: {exc}") from exc


    return {
        **result,
        "workspace": _build_workspace_response(db, active_student_override=req.student_id),
    }