"""Pydantic v2 request and response schemas."""


from __future__ import annotations


from typing import Literal


from pydantic import BaseModel, Field


LearningStatus = Literal["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]
ApplicationStatus = Literal["SHORTLISTED", "IN_PROGRESS", "SUBMITTED", "INTERVIEW", "ADMITTED", "REJECTED"]
ResourceCategory = Literal["TEST_PREP", "SCHOLARSHIP", "STUDY_MATERIAL", "UNIVERSITY_GUIDE"]




class ProfileUpdateRequest(BaseModel):
    name: str | None = None
    target_degree: str | None = None
    target_intake: str | None = None
    target_countries: list[str] | None = None
    target_exams: list[str] | None = None




class ActiveStudentRequest(BaseModel):
    student_id: str




class LearningCreateRequest(BaseModel):
    student_id: str
    exam_or_subject: str = Field(min_length=1)
    topic_name: str = Field(min_length=1)
    status: LearningStatus = "IN_PROGRESS"
    score_or_progress_pct: float = Field(ge=0, default=0)
    target_score: float = Field(gt=0, default=100)
    weak_areas: str = "None"
    due_date: str | None = None




class LearningUpdateRequest(BaseModel):
    exam_or_subject: str | None = None
    topic_name: str | None = None
    status: LearningStatus | None = None
    score_or_progress_pct: float | None = Field(default=None, ge=0)
    target_score: float | None = Field(default=None, gt=0)
    weak_areas: str | None = None
    due_date: str | None = None




class LearningStepRequest(BaseModel):
    delta: float




class AdmissionCreateRequest(BaseModel):
    student_id: str
    university_name: str = Field(min_length=1)
    program_name: str = Field(min_length=1)
    country: str = "USA"
    intake_term: str = "Fall 2027"
    deadline: str
    application_status: ApplicationStatus = "SHORTLISTED"
    checklist_json: dict[str, str] | None = None
    notes: str = ""




class AdmissionUpdateRequest(BaseModel):
    university_name: str | None = None
    program_name: str | None = None
    country: str | None = None
    intake_term: str | None = None
    deadline: str | None = None
    application_status: ApplicationStatus | None = None
    checklist_json: dict[str, str] | None = None
    notes: str | None = None




class ChecklistItemRequest(BaseModel):
    key: str = Field(min_length=1)
    value: str = "Pending"




class ResourceCreateRequest(BaseModel):
    student_id: str
    title: str = Field(min_length=1)
    url: str = Field(min_length=8)
    category: ResourceCategory = "STUDY_MATERIAL"
    target_exam_or_topic: str = "General"
    summary: str = ""
    is_saved: bool = True




class ResourceUpdateRequest(BaseModel):
    title: str | None = None
    url: str | None = None
    category: ResourceCategory | None = None
    target_exam_or_topic: str | None = None
    summary: str | None = None
    is_saved: bool | None = None




class ChatHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str




class ChatRequest(BaseModel):
    session_id: str
    student_id: str
    message: str = Field(min_length=1)
    history: list[ChatHistoryItem] = Field(default_factory=list)