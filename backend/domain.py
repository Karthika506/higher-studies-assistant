"""Pure business logic: deadline classification, readiness math, pie chart aggregation & overviews."""


from __future__ import annotations


import re
from datetime import date
from typing import Any
from urllib.parse import urlparse, urlunparse


DEADLINE_STATUS_META: dict[str, dict[str, str]] = {
    "overdue": {
        "status": "overdue",
        "label": "Overdue / Missed",
        "short_label": "Overdue",
        "description": "Past deadline and still pending",
        "color": "#EF4444",
        "hover_color": "#DC2626",
    },
    "pending_soon": {
        "status": "pending_soon",
        "label": "Pending (Nearing Deadline)",
        "short_label": "Due Soon",
        "description": "0 to 30 days remaining",
        "color": "#F97316",
        "hover_color": "#EA580C",
    },
    "pending_safe": {
        "status": "pending_safe",
        "label": "Pending (Plenty of Time)",
        "short_label": "On Track",
        "description": "More than 30 days remaining",
        "color": "#84CC16",
        "hover_color": "#65A30D",
    },
    "completed": {
        "status": "completed",
        "label": "Completed",
        "short_label": "Completed",
        "description": "Finished or submitted",
        "color": "#22C55E",
        "hover_color": "#16A34A",
    },
}


STATUS_ORDER = ["overdue", "pending_soon", "pending_safe", "completed"]
STATUS_RANK = {k: i for i, k in enumerate(STATUS_ORDER)}




def extract_domain(url: str) -> str:
    try:
        host = urlparse(url.strip()).hostname or "web"
        return host[4:] if host.lower().startswith("www.") else host
    except Exception:
        return "web"




def normalize_url(url: str) -> str:
    try:
        parsed = urlparse(url.strip())
        path = parsed.path.rstrip("/") or "/"
        return urlunparse((parsed.scheme.lower(), parsed.netloc.lower(), path, "", parsed.query, ""))
    except Exception:
        return url.strip().lower()




def compute_topic_readiness_pct(score: float, target: float, status: str) -> int:
    if status == "COMPLETED" and target <= 0:
        return 100
    if target <= 0:
        return max(0, min(100, round(score)))
    return max(0, min(100, round((score / target) * 100)))




def is_learning_completed(score: float, target: float, status: str) -> bool:
    return status == "COMPLETED" or (target > 0 and score >= target)




def is_admission_completed(application_status: str) -> bool:
    return application_status in {"SUBMITTED", "ADMITTED", "REJECTED"}




def get_days_until(due: date | None, today: date | None = None) -> int | None:
    if due is None:
        return None
    ref = today or date.today()
    return (due - ref).days




def classify_deadline_status(due: date | None, is_completed: bool, today: date | None = None) -> str:
    if is_completed:
        return "completed"
    days_left = get_days_until(due, today)
    if days_left is None:
        return "pending_safe"
    if days_left < 0:
        return "overdue"
    if days_left <= 30:
        return "pending_soon"
    return "pending_safe"




def format_countdown(days_left: int | None, deadline_status: str) -> str:
    if deadline_status == "completed":
        return "Completed"
    if days_left is None:
        return "No due date"
    if days_left < 0:
        return f"{abs(days_left)}d overdue"
    if days_left == 0:
        return "Due today"
    return f"{days_left}d left"




def parse_weak_areas(weak_areas: str) -> list[str]:
    if not weak_areas or weak_areas.strip().lower() == "none":
        return []
    return [part.strip() for part in weak_areas.split(",") if part.strip() and part.strip().lower() != "none"]




def is_checklist_item_complete(value: str) -> bool:
    norm = value.strip().lower()
    if norm in {"ready", "finalized", "submitted", "done", "completed", "complete", "waived"}:
        return True
    match = re.match(r"^(\d+)\s*/\s*(\d+)$", norm)
    if match:
        done, total = int(match.group(1)), int(match.group(2))
        return total > 0 and done >= total
    return False




def all_checklist_complete(checklist: dict[str, str]) -> bool:
    return bool(checklist) and all(is_checklist_item_complete(v) for v in checklist.values())




def cycle_checklist_value(key: str, current_val: str) -> str:
    ratio = re.match(r"^(\d+)\s*/\s*(\d+)$", current_val.strip())
    if ratio:
        done, total = int(ratio.group(1)), int(ratio.group(2))
        if total > 0:
            return f"{0 if done >= total else done + 1}/{total}"


    lower = current_val.strip().lower()
    if "sop" in key.lower() or "essay" in key.lower():
        if lower == "not started":
            return "Draft"
        if lower == "draft":
            return "Finalized"
        return "Not Started"
    if lower in {"pending", "not started"}:
        return "Ready"
    if lower == "draft":
        return "Finalized"
    return "Not Started"




def should_celebrate_learning(prev_status: str | None, prev_score: float | None, next_status: str, next_score: float, target: float) -> bool:
    newly_completed = next_status == "COMPLETED" and prev_status != "COMPLETED"
    met_target_now = target > 0 and next_score >= target and (prev_score is None or prev_score < target)
    return newly_completed or met_target_now




def should_celebrate_admission(
    prev_status: str | None,
    prev_checklist: dict[str, str] | None,
    next_status: str,
    next_checklist: dict[str, str],
) -> bool:
    reached_milestone = next_status in {"SUBMITTED", "ADMITTED"} and prev_status != next_status
    checklist_just_done = all_checklist_complete(next_checklist) and not all_checklist_complete(prev_checklist or {})
    return reached_milestone or checklist_just_done




def build_pie_slices(counts: dict[str, int]) -> list[dict[str, Any]]:
    total = sum(counts.values())
    slices = []
    for status in STATUS_ORDER:
        meta = DEADLINE_STATUS_META[status]
        value = counts.get(status, 0)
        pct = round((value / total) * 100) if total > 0 else 0
        slices.append({
            **meta,
            "count": value,
            "pct": pct,
        })
    return slices




def build_workspace_view(
    learning_rows: list[dict[str, Any]],
    admission_rows: list[dict[str, Any]],
    resource_rows: list[dict[str, Any]],
    today: date | None = None,
) -> dict[str, Any]:
    """Compute Home Pie Chart, unified data objects, and per-tab Overview summaries server-side."""
    ref = today or date.today()
    data_objects: list[dict[str, Any]] = []


    learning_counts = {k: 0 for k in STATUS_ORDER}
    readiness_sum = 0
    for row in learning_rows:
        ds = row["deadline_status"]
        learning_counts[ds] += 1
        readiness_sum += row["readiness_pct"]
        data_objects.append({
            "id": row["id"],
            "object_type": "learning",
            "title": f"{row['exam_or_subject']}: {row['topic_name']}",
            "subtitle": f"Focus: {row['weak_areas']}" if row["weak_areas"] and row["weak_areas"] != "None" else "All areas steady",
            "due_date": row["due_date"],
            "days_left": row["days_left"],
            "countdown_label": row["countdown_label"],
            "deadline_status": ds,
            "status_color": row["status_color"],
            "status_label": row["status_short_label"],
            "progress_label": f"{row['score_or_progress_pct']:g}/{row['target_score']:g} ({row['readiness_pct']}%)",
            "is_completed": row["is_completed"],
        })


    admission_counts = {k: 0 for k in STATUS_ORDER}
    for row in admission_rows:
        ds = row["deadline_status"]
        admission_counts[ds] += 1
        data_objects.append({
            "id": row["id"],
            "object_type": "admissions",
            "title": row["university_name"],
            "subtitle": f"{row['program_name']} · {row['country']}",
            "due_date": row["deadline"],
            "days_left": row["days_left"],
            "countdown_label": row["countdown_label"],
            "deadline_status": ds,
            "status_color": row["status_color"],
            "status_label": row["status_short_label"],
            "progress_label": f"{row['checklist_done_count']}/{row['checklist_total_count']} docs",
            "is_completed": row["is_completed"],
        })


    data_objects.sort(key=lambda item: (STATUS_RANK[item["deadline_status"]], item["days_left"] if item["days_left"] is not None else 9999))


    home_counts = {k: learning_counts[k] + admission_counts[k] for k in STATUS_ORDER}
    avg_readiness = round(readiness_sum / len(learning_rows)) if learning_rows else 0


    category_counts: dict[str, int] = {
        "TEST_PREP": 0,
        "SCHOLARSHIP": 0,
        "STUDY_MATERIAL": 0,
        "UNIVERSITY_GUIDE": 0,
    }
    saved_count = 0
    for r in resource_rows:
        if r["is_saved"]:
            saved_count += 1
        cat = r["category"]
        category_counts[cat] = category_counts.get(cat, 0) + 1


    return {
        "generated_date": ref.isoformat(),
        "home": {
            "total_objects": len(data_objects),
            "resources_count": len(resource_rows),
            "status_counts": home_counts,
            "pie_slices": build_pie_slices(home_counts),
            "data_objects": data_objects,
        },
        "learning_overview": {
            "total": len(learning_rows),
            "avg_readiness_pct": avg_readiness,
            "status_counts": learning_counts,
        },
        "admissions_overview": {
            "total": len(admission_rows),
            "status_counts": admission_counts,
        },
        "resources_overview": {
            "total": len(resource_rows),
            "saved": saved_count,
            "test_prep": category_counts["TEST_PREP"],
            "scholarship": category_counts["SCHOLARSHIP"],
            "guides_and_study": category_counts["STUDY_MATERIAL"] + category_counts["UNIVERSITY_GUIDE"],
            "category_counts": category_counts,
        },
    }