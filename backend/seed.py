"""Idempotent demo data seeder using relative dates so all 4 deadline status colors appear immediately."""


from __future__ import annotations


from datetime import date, timedelta


from sqlalchemy.orm import Session


from backend.domain import extract_domain, normalize_url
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




def seed_database(db: Session, force_reset: bool = False) -> None:
    if force_reset:
        db.query(AdmissionChecklistItemORM).delete()
        db.query(AdmissionRecordORM).delete()
        db.query(LearningRecordORM).delete()
        db.query(ResourceRecordORM).delete()
        db.query(StudentCountryORM).delete()
        db.query(StudentExamORM).delete()
        db.query(AppStateORM).delete()
        db.query(StudentProfileORM).delete()
        db.commit()


    if db.query(StudentProfileORM).count() > 0:
        return


    today = date.today()


    alex = StudentProfileORM(
        student_id="demo_student_1",
        name="Alex Chen",
        target_degree="MS Computer Science",
        target_intake="Fall 2027",
        countries=[
            StudentCountryORM(country="USA"),
            StudentCountryORM(country="Germany"),
        ],
        exams=[
            StudentExamORM(exam_name="GRE"),
            StudentExamORM(exam_name="TOEFL"),
        ],
    )
    maya = StudentProfileORM(
        student_id="demo_student_2",
        name="Maya Patel",
        target_degree="MBA (Tech & Strategy)",
        target_intake="Fall 2027",
        countries=[
            StudentCountryORM(country="USA"),
            StudentCountryORM(country="UK"),
        ],
        exams=[
            StudentExamORM(exam_name="GMAT Focus"),
            StudentExamORM(exam_name="IELTS"),
        ],
    )
    db.add_all([alex, maya])
    db.flush()


    db.add(AppStateORM(id=1, active_student_id="demo_student_1"))


    # Learning records (covers Completed Green, Due Soon Orange-Red, On Track Yellow-Green)
    db.add_all([
        LearningRecordORM(
            id="learn_gre_quant",
            student_id="demo_student_1",
            exam_or_subject="GRE",
            topic_name="Quantitative Reasoning",
            status="IN_PROGRESS",
            score_or_progress_pct=156,
            target_score=165,
            weak_areas="Probability, Combinatorics",
            due_date=today + timedelta(days=14),
        ),
        LearningRecordORM(
            id="learn_gre_verbal",
            student_id="demo_student_1",
            exam_or_subject="GRE",
            topic_name="Verbal Reasoning",
            status="IN_PROGRESS",
            score_or_progress_pct=152,
            target_score=158,
            weak_areas="Text Completion",
            due_date=today + timedelta(days=55),
        ),
        LearningRecordORM(
            id="learn_toefl_mock",
            student_id="demo_student_1",
            exam_or_subject="TOEFL",
            topic_name="Full Mock",
            status="COMPLETED",
            score_or_progress_pct=106,
            target_score=100,
            weak_areas="None",
            due_date=today - timedelta(days=10),
        ),
        LearningRecordORM(
            id="learn_gmat_di",
            student_id="demo_student_2",
            exam_or_subject="GMAT Focus",
            topic_name="Data Insights",
            status="IN_PROGRESS",
            score_or_progress_pct=78,
            target_score=85,
            weak_areas="Multi-Source Reasoning, Two-Part Analysis",
            due_date=today + timedelta(days=18),
        ),
    ])


    # Admissions records (Georgia Tech overdue Red, TU Munich nearing Orange-Red, ASU safe Yellow-Green)
    gatech = AdmissionRecordORM(
        id="adm_gatech",
        student_id="demo_student_1",
        university_name="Georgia Tech",
        program_name="MS CS",
        country="USA",
        intake_term="Fall 2027",
        deadline=today - timedelta(days=7),
        application_status="IN_PROGRESS",
        notes="Target GRE Q: 165, V: 155, TOEFL: 100",
        checklist_items=[
            AdmissionChecklistItemORM(item_key="SOP", item_value="Draft"),
            AdmissionChecklistItemORM(item_key="LORs", item_value="2/3"),
            AdmissionChecklistItemORM(item_key="Transcript", item_value="Ready"),
        ],
    )
    tum = AdmissionRecordORM(
        id="adm_tum",
        student_id="demo_student_1",
        university_name="TU Munich",
        program_name="MSc Informatics",
        country="Germany",
        intake_term="Fall 2027",
        deadline=today + timedelta(days=20),
        application_status="SHORTLISTED",
        notes="Target GRE Q: 162, TOEFL: 100",
        checklist_items=[
            AdmissionChecklistItemORM(item_key="SOP", item_value="Not Started"),
            AdmissionChecklistItemORM(item_key="LORs", item_value="0/2"),
            AdmissionChecklistItemORM(item_key="Transcript", item_value="Ready"),
        ],
    )
    asu = AdmissionRecordORM(
        id="adm_asu",
        student_id="demo_student_1",
        university_name="Arizona State University",
        program_name="MS CS",
        country="USA",
        intake_term="Fall 2027",
        deadline=today + timedelta(days=45),
        application_status="SHORTLISTED",
        notes="Target GRE Q: 155, TOEFL: 90",
        checklist_items=[
            AdmissionChecklistItemORM(item_key="SOP", item_value="Not Started"),
            AdmissionChecklistItemORM(item_key="LORs", item_value="0/3"),
            AdmissionChecklistItemORM(item_key="Transcript", item_value="Pending"),
        ],
    )
    lbs = AdmissionRecordORM(
        id="adm_lbs",
        student_id="demo_student_2",
        university_name="London Business School",
        program_name="MBA",
        country="UK",
        intake_term="Fall 2027",
        deadline=today + timedelta(days=24),
        application_status="IN_PROGRESS",
        notes="Target GMAT Focus: 685+, Round 2 intake",
        checklist_items=[
            AdmissionChecklistItemORM(item_key="Essays", item_value="Draft"),
            AdmissionChecklistItemORM(item_key="LORs", item_value="1/2"),
            AdmissionChecklistItemORM(item_key="CV", item_value="Finalized"),
        ],
    )
    db.add_all([gatech, tum, asu, lbs])


    ets_url = "https://www.ets.org/gre/test-takers/general-test/prepare/content/quantitative-reasoning.html"
    daad_url = "https://www.daad.de/en/studying-in-germany/scholarships/"
    db.add_all([
        ResourceRecordORM(
            id="res_ets_quant",
            student_id="demo_student_1",
            title="Official ETS GRE Quant Overview",
            url=ets_url,
            normalized_url=normalize_url(ets_url),
            category="TEST_PREP",
            target_exam_or_topic="GRE Quantitative Reasoning",
            summary="Official ETS guide covering problem-solving formats, quantitative comparison strategies, and math review topics.",
            source_domain=extract_domain(ets_url),
            is_saved=True,
        ),
        ResourceRecordORM(
            id="res_daad_portal",
            student_id="demo_student_1",
            title="DAAD Scholarship Portal",
            url=daad_url,
            normalized_url=normalize_url(daad_url),
            category="SCHOLARSHIP",
            target_exam_or_topic="Germany MS Scholarships",
            summary="Official German Academic Exchange Service funding database for international master's and doctoral candidates.",
            source_domain=extract_domain(daad_url),
            is_saved=True,
        ),
    ])


    db.commit()