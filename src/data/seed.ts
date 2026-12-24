import type { WorkspaceDBState } from '../types/contracts';

function offsetIsoDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createSeedWorkspace(): WorkspaceDBState {
  const now = new Date().toISOString();

  return {
    activeStudentId: 'demo_student_1',
    profiles: [
      {
        student_id: 'demo_student_1',
        name: 'Alex Chen',
        target_degree: 'MS Computer Science',
        target_countries: ['USA', 'Germany'],
        target_intake: 'Fall 2027',
        target_exams: ['GRE', 'TOEFL'],
      },
      {
        student_id: 'demo_student_2',
        name: 'Maya Patel',
        target_degree: 'MBA (Tech & Strategy)',
        target_countries: ['USA', 'UK'],
        target_intake: 'Fall 2027',
        target_exams: ['GMAT Focus', 'IELTS'],
      },
    ],
    learning: [
      {
        id: 'learn_gre_quant',
        student_id: 'demo_student_1',
        exam_or_subject: 'GRE',
        topic_name: 'Quantitative Reasoning',
        status: 'IN_PROGRESS',
        score_or_progress_pct: 156,
        target_score: 165,
        weak_areas: 'Probability, Combinatorics',
        due_date: offsetIsoDate(14),
        last_updated: now,
      },
      {
        id: 'learn_gre_verbal',
        student_id: 'demo_student_1',
        exam_or_subject: 'GRE',
        topic_name: 'Verbal Reasoning',
        status: 'IN_PROGRESS',
        score_or_progress_pct: 152,
        target_score: 158,
        weak_areas: 'Text Completion',
        due_date: offsetIsoDate(55),
        last_updated: now,
      },
      {
        id: 'learn_toefl_mock',
        student_id: 'demo_student_1',
        exam_or_subject: 'TOEFL',
        topic_name: 'Full Mock',
        status: 'COMPLETED',
        score_or_progress_pct: 106,
        target_score: 100,
        weak_areas: 'None',
        due_date: offsetIsoDate(-10),
        last_updated: now,
      },
      {
        id: 'learn_gmat_quant',
        student_id: 'demo_student_2',
        exam_or_subject: 'GMAT Focus',
        topic_name: 'Data Insights',
        status: 'IN_PROGRESS',
        score_or_progress_pct: 78,
        target_score: 85,
        weak_areas: 'Multi-Source Reasoning, Two-Part Analysis',
        due_date: offsetIsoDate(18),
        last_updated: now,
      },
    ],
    admissions: [
      {
        id: 'adm_gatech',
        student_id: 'demo_student_1',
        university_name: 'Georgia Tech',
        program_name: 'MS CS',
        country: 'USA',
        intake_term: 'Fall 2027',
        deadline: offsetIsoDate(-7),
        application_status: 'IN_PROGRESS',
        checklist_json: {
          SOP: 'Draft',
          LORs: '2/3',
          Transcript: 'Ready',
        },
        notes: 'Target GRE Q: 165, V: 155, TOEFL: 100',
        last_updated: now,
      },
      {
        id: 'adm_tum',
        student_id: 'demo_student_1',
        university_name: 'TU Munich',
        program_name: 'MSc Informatics',
        country: 'Germany',
        intake_term: 'Fall 2027',
        deadline: offsetIsoDate(20),
        application_status: 'SHORTLISTED',
        checklist_json: {
          SOP: 'Not Started',
          LORs: '0/2',
          Transcript: 'Ready',
        },
        notes: 'Target GRE Q: 162, TOEFL: 100',
        last_updated: now,
      },
      {
        id: 'adm_asu',
        student_id: 'demo_student_1',
        university_name: 'Arizona State University',
        program_name: 'MS CS',
        country: 'USA',
        intake_term: 'Fall 2027',
        deadline: offsetIsoDate(45),
        application_status: 'SHORTLISTED',
        checklist_json: {
          SOP: 'Not Started',
          LORs: '0/3',
          Transcript: 'Pending',
        },
        notes: 'Target GRE Q: 155, TOEFL: 90',
        last_updated: now,
      },
      {
        id: 'adm_lbs',
        student_id: 'demo_student_2',
        university_name: 'London Business School',
        program_name: 'MBA',
        country: 'UK',
        intake_term: 'Fall 2027',
        deadline: offsetIsoDate(24),
        application_status: 'IN_PROGRESS',
        checklist_json: {
          Essays: 'Draft',
          LORs: '1/2',
          CV: 'Finalized',
        },
        notes: 'Target GMAT Focus: 685+, Round 2 intake',
        last_updated: now,
      },
    ],
    resources: [
      {
        id: 'res_ets_quant',
        student_id: 'demo_student_1',
        title: 'Official ETS GRE Quant Overview',
        url: 'https://www.ets.org/gre/test-takers/general-test/prepare/content/quantitative-reasoning.html',
        category: 'TEST_PREP',
        target_exam_or_topic: 'GRE Quantitative Reasoning',
        summary:
          'Official ETS guide covering problem-solving formats, quantitative comparison strategies, and math review topics.',
        source_domain: 'ets.org',
        is_saved: true,
        created_at: now,
      },
      {
        id: 'res_daad_portal',
        student_id: 'demo_student_1',
        title: 'DAAD Scholarship Portal',
        url: 'https://www.daad.de/en/studying-in-germany/scholarships/',
        category: 'SCHOLARSHIP',
        target_exam_or_topic: 'Germany MS Scholarships',
        summary:
          'Official German Academic Exchange Service funding database for international master’s and doctoral candidates.',
        source_domain: 'daad.de',
        is_saved: true,
        created_at: now,
      },
    ],
  };
}
