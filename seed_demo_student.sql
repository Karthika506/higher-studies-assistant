BEGIN;


INSERT INTO student_profiles (
  student_id, name, target_degree, target_intake, created_at, updated_at
)
VALUES (
  'demo-maya-lin',
  'Maya Lin',
  'MS Computer Science',
  'Fall 2027',
  NOW(),
  NOW()
)
ON CONFLICT (student_id) DO UPDATE SET
  name = EXCLUDED.name,
  target_degree = EXCLUDED.target_degree,
  target_intake = EXCLUDED.target_intake,
  updated_at = NOW();


INSERT INTO app_state (id, active_student_id, updated_at)
VALUES (1, 'demo-maya-lin', NOW())
ON CONFLICT (id) DO UPDATE SET
  active_student_id = EXCLUDED.active_student_id,
  updated_at = NOW();


INSERT INTO student_target_countries (student_id, country)
VALUES
  ('demo-maya-lin', 'United States'),
  ('demo-maya-lin', 'United Kingdom'),
  ('demo-maya-lin', 'Switzerland'),
  ('demo-maya-lin', 'Canada')
ON CONFLICT (student_id, country) DO NOTHING;


INSERT INTO student_target_exams (student_id, exam_name)
VALUES
  ('demo-maya-lin', 'GRE'),
  ('demo-maya-lin', 'TOEFL')
ON CONFLICT (student_id, exam_name) DO NOTHING;


INSERT INTO learning_records (
  id, student_id, exam_or_subject, topic_name, status,
  score_or_progress_pct, target_score, weak_areas, due_date, last_updated
)
VALUES
  ('demo-learn-1', 'demo-maya-lin', 'GRE AWA', 'Analytical Writing — Issue Essay', 'IN_PROGRESS', 3.5, 5.0, 'Counter-argument depth and pacing', CURRENT_DATE - 5, NOW()),
  ('demo-learn-2', 'demo-maya-lin', 'GRE Quant', 'Probability & Combinatorics', 'IN_PROGRESS', 158, 168, 'Conditional probability word problems', CURRENT_DATE + 7, NOW()),
  ('demo-learn-3', 'demo-maya-lin', 'TOEFL Speaking', 'Integrated Campus & Lecture Tasks', 'NOT_STARTED', 22, 28, 'Note-taking speed and fluency', CURRENT_DATE + 45, NOW()),
  ('demo-learn-4', 'demo-maya-lin', 'GRE Verbal', 'Text Completion & Sentence Equivalence', 'COMPLETED', 163, 162, 'None', CURRENT_DATE - 10, NOW()),
  ('demo-learn-5', 'demo-maya-lin', 'Application Prep', 'Statement of Purpose — Research Draft', 'COMPLETED', 100, 100, 'None', CURRENT_DATE - 2, NOW())
ON CONFLICT (id) DO NOTHING;


INSERT INTO admission_records (
  id, student_id, university_name, program_name, country,
  intake_term, deadline, application_status, notes, last_updated
)
VALUES
  ('demo-adm-1', 'demo-maya-lin', 'ETH Zurich', 'MS Computer Science', 'Switzerland', 'Fall 2027', CURRENT_DATE - 3, 'IN_PROGRESS', 'Confirm final transcript upload and referee email status.', NOW()),
  ('demo-adm-2', 'demo-maya-lin', 'Imperial College London', 'MSc Computing (AI & ML)', 'United Kingdom', 'Fall 2027', CURRENT_DATE + 12, 'IN_PROGRESS', 'Personal statement aligned with robotics & ML group.', NOW()),
  ('demo-adm-3', 'demo-maya-lin', 'Carnegie Mellon University', 'MS Machine Learning', 'United States', 'Fall 2027', CURRENT_DATE + 21, 'SHORTLISTED', 'Waiting on third recommendation letter confirmation.', NOW()),
  ('demo-adm-4', 'demo-maya-lin', 'Stanford University', 'MS Computer Science', 'United States', 'Fall 2027', CURRENT_DATE + 62, 'SHORTLISTED', 'Finalize AI Systems track faculty references.', NOW()),
  ('demo-adm-5', 'demo-maya-lin', 'University of Toronto', 'MScAC (Applied Computing)', 'Canada', 'Fall 2027', CURRENT_DATE + 75, 'SHORTLISTED', 'Prepare portfolio summary of internship projects.', NOW()),
  ('demo-adm-6', 'demo-maya-lin', 'Georgia Tech', 'MS Computer Science', 'United States', 'Fall 2027', CURRENT_DATE + 35, 'SUBMITTED', 'Application fee paid; all 3 LORs received.', NOW())
ON CONFLICT (id) DO NOTHING;


INSERT INTO admission_checklist_items (admission_id, item_key, item_value)
VALUES
  ('demo-adm-1', 'SOP', 'Done'),
  ('demo-adm-1', 'LORs', '2/3 Received'),
  ('demo-adm-1', 'Transcripts', 'Pending'),
  ('demo-adm-2', 'SOP', 'In Review'),
  ('demo-adm-2', 'LORs', '1/2 Received'),
  ('demo-adm-2', 'Transcripts', 'Done'),
  ('demo-adm-3', 'SOP', 'Drafting'),
  ('demo-adm-3', 'LORs', '2/3 Received'),
  ('demo-adm-3', 'GRE Score', 'Pending'),
  ('demo-adm-4', 'SOP', 'Not Started'),
  ('demo-adm-4', 'LORs', '0/3 Received'),
  ('demo-adm-5', 'Portfolio', 'Drafting'),
  ('demo-adm-5', 'Transcripts', 'Done'),
  ('demo-adm-6', 'SOP', 'Done'),
  ('demo-adm-6', 'LORs', '3/3 Received'),
  ('demo-adm-6', 'Transcripts', 'Done')
ON CONFLICT (admission_id, item_key) DO NOTHING;


INSERT INTO resource_records (
  id, student_id, title, url, normalized_url, category,
  target_exam_or_topic, summary, source_domain, is_saved, created_at
)
VALUES
  ('demo-res-1', 'demo-maya-lin', 'ETS Official GRE Preparation', 'https://www.ets.org/gre.html', 'https://www.ets.org/gre.html', 'TEST_PREP', 'GRE', 'Official practice tests, scoring guides, and analytical writing rubrics.', 'ets.org', TRUE, NOW()),
  ('demo-res-2', 'demo-maya-lin', 'Imperial College London — Computing PG Admissions', 'https://www.imperial.ac.uk/computing/prospective-students/pg/', 'https://www.imperial.ac.uk/computing/prospective-students/pg', 'UNIVERSITY_GUIDE', 'MSc Computing (AI & ML)', 'Entry requirements, deadlines, and tuition details.', 'imperial.ac.uk', TRUE, NOW()),
  ('demo-res-3', 'demo-maya-lin', 'CMU MS in Machine Learning', 'https://www.ml.cmu.edu/academics/primary-ms-machine-learning-masters.html', 'https://www.ml.cmu.edu/academics/primary-ms-machine-learning-masters.html', 'UNIVERSITY_GUIDE', 'MS Machine Learning', 'Curriculum overview, prerequisites, and application checklist.', 'ml.cmu.edu', TRUE, NOW()),
  ('demo-res-4', 'demo-maya-lin', 'Stanford CS Masters Admissions', 'https://www.cs.stanford.edu/admissions/masters', 'https://www.cs.stanford.edu/admissions/masters', 'UNIVERSITY_GUIDE', 'MS Computer Science', 'Statement of purpose guidelines and application deadlines.', 'cs.stanford.edu', TRUE, NOW()),
  ('demo-res-5', 'demo-maya-lin', 'ETS TOEFL iBT Prep Hub', 'https://www.ets.org/toefl.html', 'https://www.ets.org/toefl.html', 'TEST_PREP', 'TOEFL', 'Speaking rubrics and sample integrated tasks.', 'ets.org', TRUE, NOW())
ON CONFLICT DO NOTHING;


COMMIT;
