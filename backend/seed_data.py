"""Seed data for Higher Studies Assistant SQLite database."""

from datetime import date, timedelta


def create_seed_data() -> dict:
    today = date.today()
    now = today.isoformat() + "T10:00:00.000Z"

    # Relative dates ensure all 4 deadline status categories render clearly on first load:
    # - Overdue (Red): Georgia Tech (-7 days)
    # - Completed (Green): TOEFL Full Mock (status COMPLETED)
    # - Pending nearing deadline (Yellow-Red / Orange-Red): TU Munich (+20 days), GRE Quant (+14 days)
    # - Pending plenty of time (Yellow-Green / Lime): ASU (+45 days), GRE Verbal (+55 days)
    d_overdue = (today - timedelta(days=7)).isoformat()
    d_completed = (today - timedelta(days=10)).isoformat()
    d_soon_1 = (today + timedelta(days=14)).isoformat()
    d_soon_2 = (today + timedelta(days=20)).isoformat()
    d_safe_1 = (today + timedelta(days=45)).isoformat()
    d_safe_2 = (today + timedelta(days=55)).isoformat()
    d_lbs = (today + timedelta(days=18)).isoformat()
    d_gmat = (today + timedelta(days=40)).isoformat()

    return {
        "activeStudentId": "demo_student_1",
        "profiles": [
            {
                "student_id": "demo_student_1",
                "name": "Alex Chen",
                "target_degree": "MS Computer Science",
                "target_countries": ["USA", "Germany"],
                "target_intake": "Fall 2027",
                "target_exams": ["GRE", "TOEFL"],
            },
            {
                "student_id": "demo_student_2",
                "name": "Maya Patel",
                "target_degree": "MBA (Tech & Strategy)",
                "target_countries": ["USA", "UK"],
                "target_intake": "Fall 2027",
                "target_exams": ["GMAT Focus", "IELTS"],
            },
        ],
        "learning": [
            {
                "id": "learn_gre_quant",
                "student_id": "demo_student_1",
                "exam_or_subject": "GRE",
                "topic_name": "Quantitative Reasoning",
                "status": "IN_PROGRESS",
                "score_or_progress_pct": 156,
                "target_score": 165,
                "weak_areas": "Probability, Combinatorics",
                "due_date": d_soon_1,
                "last_updated": now,
            },
            {
                "id": "learn_gre_verbal",
                "student_id": "demo_student_1",
                "exam_or_subject": "GRE",
                "topic_name": "Verbal Reasoning",
                "status": "IN_PROGRESS",
                "score_or_progress_pct": 152,
                "target_score": 158,
                "weak_areas": "Text Completion",
                "due_date": d_safe_2,
                "last_updated": now,
            },
            {
                "id": "learn_toefl_mock",
                "student_id": "demo_student_1",
                "exam_or_subject": "TOEFL",
                "topic_name": "Full Mock",
                "status": "COMPLETED",
                "score_or_progress_pct": 106,
                "target_score": 100,
                "weak_areas": "None",
                "due_date": d_completed,
                "last_updated": now,
            },
            {
                "id": "learn_gmat_quant",
                "student_id": "demo_student_2",
                "exam_or_subject": "GMAT Focus",
                "topic_name": "Data Insights",
                "status": "IN_PROGRESS",
                "score_or_progress_pct": 78,
                "target_score": 85,
                "weak_areas": "Multi-Source Reasoning, Two-Part Analysis",
                "due_date": d_gmat,
                "last_updated": now,
            },
        ],
        "admissions": [
            {
                "id": "adm_gatech",
                "student_id": "demo_student_1",
                "university_name": "Georgia Tech",
                "program_name": "MS CS",
                "country": "USA",
                "intake_term": "Fall 2027",
                "deadline": d_overdue,
                "application_status": "IN_PROGRESS",
                "checklist_json": {
                    "SOP": "Draft",
                    "LORs": "2/3",
                    "Transcript": "Ready",
                },
                "notes": "Target GRE Q: 165, V: 155, TOEFL: 100",
                "last_updated": now,
            },
            {
                "id": "adm_tum",
                "student_id": "demo_student_1",
                "university_name": "TU Munich",
                "program_name": "MSc Informatics",
                "country": "Germany",
                "intake_term": "Fall 2027",
                "deadline": d_soon_2,
                "application_status": "SHORTLISTED",
                "checklist_json": {
                    "SOP": "Not Started",
                    "LORs": "0/2",
                    "Transcript": "Ready",
                },
                "notes": "Target GRE Q: 162, TOEFL: 100",
                "last_updated": now,
            },
            {
                "id": "adm_asu",
                "student_id": "demo_student_1",
                "university_name": "Arizona State University",
                "program_name": "MS CS",
                "country": "USA",
                "intake_term": "Fall 2027",
                "deadline": d_safe_1,
                "application_status": "SHORTLISTED",
                "checklist_json": {
                    "SOP": "Not Started",
                    "LORs": "0/3",
                    "Transcript": "Pending",
                },
                "notes": "Target GRE Q: 155, TOEFL: 90",
                "last_updated": now,
            },
            {
                "id": "adm_lbs",
                "student_id": "demo_student_2",
                "university_name": "London Business School",
                "program_name": "MBA",
                "country": "UK",
                "intake_term": "Fall 2027",
                "deadline": d_lbs,
                "application_status": "IN_PROGRESS",
                "checklist_json": {
                    "Essays": "Draft",
                    "LORs": "1/2",
                    "CV": "Finalized",
                },
                "notes": "Target GMAT Focus: 685+, Round 2 intake",
                "last_updated": now,
            },
        ],
        "resources": [
            {
                "id": "res_ets_quant",
                "student_id": "demo_student_1",
                "title": "Official ETS GRE Quant Overview",
                "url": "https://www.ets.org/gre/test-takers/general-test/prepare/content/quantitative-reasoning.html",
                "category": "TEST_PREP",
                "target_exam_or_topic": "GRE Quantitative Reasoning",
                "summary": "Official ETS guide covering problem-solving formats, quantitative comparison strategies, and math review topics.",
                "source_domain": "ets.org",
                "is_saved": True,
                "created_at": now,
            },
            {
                "id": "res_daad_portal",
                "student_id": "demo_student_1",
                "title": "DAAD Scholarship Portal",
                "url": "https://www.daad.de/en/studying-in-germany/scholarships/",
                "category": "SCHOLARSHIP",
                "target_exam_or_topic": "Germany MS Scholarships",
                "summary": "Official German Academic Exchange Service funding database for international master's and doctoral candidates.",
                "source_domain": "daad.de",
                "is_saved": True,
                "created_at": now,
            },
        ],
    }
