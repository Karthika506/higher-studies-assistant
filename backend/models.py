"""Normalized SQLAlchemy 2.x ORM models matching schema.sql."""


from __future__ import annotations


from datetime import date, datetime, timezone


from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship




def utc_now() -> datetime:
    return datetime.now(timezone.utc)




class Base(DeclarativeBase):
    pass




class StudentProfileORM(Base):
    __tablename__ = "student_profiles"


    student_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    target_degree: Mapped[str] = mapped_column(String(160), nullable=False)
    target_intake: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


    countries: Mapped[list["StudentCountryORM"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    exams: Mapped[list["StudentExamORM"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    learning_records: Mapped[list["LearningRecordORM"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    admission_records: Mapped[list["AdmissionRecordORM"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    resource_records: Mapped[list["ResourceRecordORM"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )




class AppStateORM(Base):
    __tablename__ = "app_state"
    __table_args__ = (CheckConstraint("id = 1", name="ck_app_state_singleton"),)


    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True, default=1)
    active_student_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("student_profiles.student_id", ondelete="SET NULL"), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)




class StudentCountryORM(Base):
    __tablename__ = "student_target_countries"
    __table_args__ = (UniqueConstraint("student_id", "country", name="uq_student_country"),)


    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    student_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("student_profiles.student_id", ondelete="CASCADE"), nullable=False
    )
    country: Mapped[str] = mapped_column(String(100), nullable=False)


    profile: Mapped[StudentProfileORM] = relationship(back_populates="countries")




class StudentExamORM(Base):
    __tablename__ = "student_target_exams"
    __table_args__ = (UniqueConstraint("student_id", "exam_name", name="uq_student_exam"),)


    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    student_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("student_profiles.student_id", ondelete="CASCADE"), nullable=False
    )
    exam_name: Mapped[str] = mapped_column(String(100), nullable=False)


    profile: Mapped[StudentProfileORM] = relationship(back_populates="exams")




class LearningRecordORM(Base):
    __tablename__ = "learning_records"
    __table_args__ = (
        CheckConstraint("status IN ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED')", name="ck_learning_status"),
        CheckConstraint("score_or_progress_pct >= 0", name="ck_learning_score_nonneg"),
        CheckConstraint("target_score > 0", name="ck_learning_target_pos"),
    )


    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    student_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("student_profiles.student_id", ondelete="CASCADE"), nullable=False, index=True
    )
    exam_or_subject: Mapped[str] = mapped_column(String(120), nullable=False)
    topic_name: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="IN_PROGRESS")
    score_or_progress_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    target_score: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    weak_areas: Mapped[str] = mapped_column(Text, nullable=False, default="None")
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    last_updated: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


    profile: Mapped[StudentProfileORM] = relationship(back_populates="learning_records")




class AdmissionRecordORM(Base):
    __tablename__ = "admission_records"
    __table_args__ = (
        CheckConstraint(
            "application_status IN ('SHORTLISTED', 'IN_PROGRESS', 'SUBMITTED', 'INTERVIEW', 'ADMITTED', 'REJECTED')",
            name="ck_admission_status",
        ),
    )


    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    student_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("student_profiles.student_id", ondelete="CASCADE"), nullable=False, index=True
    )
    university_name: Mapped[str] = mapped_column(String(200), nullable=False)
    program_name: Mapped[str] = mapped_column(String(200), nullable=False)
    country: Mapped[str] = mapped_column(String(100), nullable=False)
    intake_term: Mapped[str] = mapped_column(String(64), nullable=False)
    deadline: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    application_status: Mapped[str] = mapped_column(String(20), nullable=False, default="SHORTLISTED")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    last_updated: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


    profile: Mapped[StudentProfileORM] = relationship(back_populates="admission_records")
    checklist_items: Mapped[list["AdmissionChecklistItemORM"]] = relationship(
        back_populates="admission", cascade="all, delete-orphan"
    )




class AdmissionChecklistItemORM(Base):
    __tablename__ = "admission_checklist_items"
    __table_args__ = (UniqueConstraint("admission_id", "item_key", name="uq_admission_item_key"),)


    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    admission_id: Mapped[str] = mapped_column(
        String(80), ForeignKey("admission_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    item_key: Mapped[str] = mapped_column(String(120), nullable=False)
    item_value: Mapped[str] = mapped_column(String(120), nullable=False)


    admission: Mapped[AdmissionRecordORM] = relationship(back_populates="checklist_items")




class ResourceRecordORM(Base):
    __tablename__ = "resource_records"
    __table_args__ = (
        CheckConstraint(
            "category IN ('TEST_PREP', 'SCHOLARSHIP', 'STUDY_MATERIAL', 'UNIVERSITY_GUIDE')",
            name="ck_resource_category",
        ),
        UniqueConstraint("student_id", "normalized_url", name="uq_student_norm_url"),
    )


    id: Mapped[str] = mapped_column(String(80), primary_key=True)
    student_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("student_profiles.student_id", ondelete="CASCADE"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_url: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    target_exam_or_topic: Mapped[str] = mapped_column(String(200), nullable=False, default="General")
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_domain: Mapped[str] = mapped_column(String(200), nullable=False, default="web")
    is_saved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


    profile: Mapped[StudentProfileORM] = relationship(back_populates="resource_records")