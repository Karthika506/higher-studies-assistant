-- Normalized PostgreSQL schema for Higher Studies Assistant.
-- Run against your target database with:
--   psql "$DATABASE_URL" -f schema.sql


CREATE TABLE IF NOT EXISTS student_profiles (
    student_id     VARCHAR(64) PRIMARY KEY,
    name           VARCHAR(160) NOT NULL,
    target_degree  VARCHAR(160) NOT NULL,
    target_intake  VARCHAR(64)  NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS app_state (
    id                 SMALLINT PRIMARY KEY CHECK (id = 1),
    active_student_id  VARCHAR(64) REFERENCES student_profiles(student_id) ON DELETE SET NULL,
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE TABLE IF NOT EXISTS student_target_countries (
    id          BIGSERIAL PRIMARY KEY,
    student_id  VARCHAR(64) NOT NULL REFERENCES student_profiles(student_id) ON DELETE CASCADE,
    country     VARCHAR(100) NOT NULL,
    UNIQUE (student_id, country)
);


CREATE TABLE IF NOT EXISTS student_target_exams (
    id          BIGSERIAL PRIMARY KEY,
    student_id  VARCHAR(64) NOT NULL REFERENCES student_profiles(student_id) ON DELETE CASCADE,
    exam_name   VARCHAR(100) NOT NULL,
    UNIQUE (student_id, exam_name)
);


CREATE TABLE IF NOT EXISTS learning_records (
    id                    VARCHAR(80) PRIMARY KEY,
    student_id            VARCHAR(64) NOT NULL REFERENCES student_profiles(student_id) ON DELETE CASCADE,
    exam_or_subject       VARCHAR(120) NOT NULL,
    topic_name            VARCHAR(200) NOT NULL,
    status                VARCHAR(20) NOT NULL CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED')),
    score_or_progress_pct DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (score_or_progress_pct >= 0),
    target_score          DOUBLE PRECISION NOT NULL DEFAULT 100 CHECK (target_score > 0),
    weak_areas            TEXT NOT NULL DEFAULT 'None',
    due_date              DATE,
    last_updated          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE INDEX IF NOT EXISTS idx_learning_student ON learning_records (student_id);
CREATE INDEX IF NOT EXISTS idx_learning_due_date ON learning_records (due_date);


CREATE TABLE IF NOT EXISTS admission_records (
    id                  VARCHAR(80) PRIMARY KEY,
    student_id          VARCHAR(64) NOT NULL REFERENCES student_profiles(student_id) ON DELETE CASCADE,
    university_name     VARCHAR(200) NOT NULL,
    program_name        VARCHAR(200) NOT NULL,
    country             VARCHAR(100) NOT NULL,
    intake_term         VARCHAR(64)  NOT NULL,
    deadline            DATE         NOT NULL,
    application_status  VARCHAR(20)  NOT NULL CHECK (
        application_status IN ('SHORTLISTED', 'IN_PROGRESS', 'SUBMITTED', 'INTERVIEW', 'ADMITTED', 'REJECTED')
    ),
    notes               TEXT NOT NULL DEFAULT '',
    last_updated        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


CREATE INDEX IF NOT EXISTS idx_admissions_student_deadline ON admission_records (student_id, deadline);


CREATE TABLE IF NOT EXISTS admission_checklist_items (
    id            BIGSERIAL PRIMARY KEY,
    admission_id  VARCHAR(80) NOT NULL REFERENCES admission_records(id) ON DELETE CASCADE,
    item_key      VARCHAR(120) NOT NULL,
    item_value    VARCHAR(120) NOT NULL,
    UNIQUE (admission_id, item_key)
);


CREATE INDEX IF NOT EXISTS idx_checklist_admission ON admission_checklist_items (admission_id);


CREATE TABLE IF NOT EXISTS resource_records (
    id                    VARCHAR(80) PRIMARY KEY,
    student_id            VARCHAR(64) NOT NULL REFERENCES student_profiles(student_id) ON DELETE CASCADE,
    title                 VARCHAR(300) NOT NULL,
    url                   TEXT NOT NULL,
    normalized_url        TEXT NOT NULL,
    category              VARCHAR(32) NOT NULL CHECK (
        category IN ('TEST_PREP', 'SCHOLARSHIP', 'STUDY_MATERIAL', 'UNIVERSITY_GUIDE')
    ),
    target_exam_or_topic  VARCHAR(200) NOT NULL DEFAULT 'General',
    summary               TEXT NOT NULL DEFAULT '',
    source_domain         VARCHAR(200) NOT NULL DEFAULT 'web',
    is_saved              BOOLEAN NOT NULL DEFAULT TRUE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_id, normalized_url)
);


CREATE INDEX IF NOT EXISTS idx_resources_student ON resource_records (student_id);