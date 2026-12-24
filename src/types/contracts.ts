export type LearningStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
export type ApplicationStatus = 'SHORTLISTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'INTERVIEW' | 'ADMITTED' | 'REJECTED';
export type ResourceCategory = 'TEST_PREP' | 'SCHOLARSHIP' | 'STUDY_MATERIAL' | 'UNIVERSITY_GUIDE';
export type AgentId = 'orchestrator' | 'resource_discovery' | 'learning_tracking' | 'admission_tracking' | 'advisory';
export type DashboardTab = 'home' | 'learning' | 'admissions' | 'resources';
export type DeadlineStatus = 'overdue' | 'pending_soon' | 'pending_safe' | 'completed';


export interface StudentProfile {
  student_id: string;
  name: string;
  target_degree: string;
  target_countries: string[];
  target_intake: string;
  target_exams: string[];
}


export interface LearningRecord {
  id: string;
  student_id: string;
  exam_or_subject: string;
  topic_name: string;
  status: LearningStatus;
  score_or_progress_pct: number;
  target_score: number;
  weak_areas: string;
  weak_areas_list: string[];
  due_date: string;
  days_left: number | null;
  countdown_label: string;
  readiness_pct: number;
  gap_to_target: number;
  is_completed: boolean;
  deadline_status: DeadlineStatus;
  status_color: string;
  status_short_label: string;
  last_updated: string;
}


export interface AdmissionRecord {
  id: string;
  student_id: string;
  university_name: string;
  program_name: string;
  country: string;
  intake_term: string;
  deadline: string;
  days_left: number | null;
  countdown_label: string;
  application_status: ApplicationStatus;
  checklist_json: Record<string, string>;
  checklist_done_count: number;
  checklist_total_count: number;
  checklist_complete_keys: string[];
  notes: string;
  is_completed: boolean;
  deadline_status: DeadlineStatus;
  status_color: string;
  status_short_label: string;
  last_updated: string;
}


export interface ResourceRecord {
  id: string;
  student_id: string;
  title: string;
  url: string;
  category: ResourceCategory;
  target_exam_or_topic: string;
  summary: string;
  source_domain: string;
  is_saved: boolean;
  created_at: string;
}


export interface PieSlice {
  status: DeadlineStatus;
  label: string;
  short_label: string;
  description: string;
  color: string;
  hover_color: string;
  count: number;
  pct: number;
}


export interface DashboardDataObject {
  id: string;
  object_type: 'learning' | 'admissions';
  title: string;
  subtitle: string;
  due_date: string;
  days_left: number | null;
  countdown_label: string;
  deadline_status: DeadlineStatus;
  status_color: string;
  status_label: string;
  progress_label: string;
  is_completed: boolean;
}


export interface WorkspaceViews {
  generated_date: string;
  home: {
    total_objects: number;
    resources_count: number;
    status_counts: Record<DeadlineStatus, number>;
    pie_slices: PieSlice[];
    data_objects: DashboardDataObject[];
  };
  learning_overview: {
    total: number;
    avg_readiness_pct: number;
    status_counts: Record<DeadlineStatus, number>;
  };
  admissions_overview: {
    total: number;
    status_counts: Record<DeadlineStatus, number>;
  };
  resources_overview: {
    total: number;
    saved: number;
    test_prep: number;
    scholarship: number;
    guides_and_study: number;
    category_counts: Record<string, number>;
  };
}


export interface WorkspacePayload {
  activeStudentId: string;
  profiles: StudentProfile[];
  learning: LearningRecord[];
  admissions: AdmissionRecord[];
  resources: ResourceRecord[];
  views: WorkspaceViews;
}


export interface SessionInitResponse {
  session_id: string;
  chat_messages: ChatMessage[];
  workspace: WorkspacePayload;
}


export interface MutationResponse {
  record_id?: string;
  celebrate?: boolean;
  workspace: WorkspacePayload;
}


export interface AgentTraceStep {
  agent: AgentId;
  action: string;
  db_tables_touched: string[];
  latency_ms: number;
  summary?: string;
}


export interface CitationRef {
  label: string;
  record_type: 'StudentProfile' | 'Learning' | 'Admissions' | 'Resources' | 'Web';
  record_id?: string;
  url?: string;
  detail: string;
}


export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  agents_invoked?: AgentId[];
  traces?: AgentTraceStep[];
  citations?: CitationRef[];
  error?: string;
}


export interface ChatApiResponse {
  reply: string;
  agents_invoked: AgentId[];
  traces: AgentTraceStep[];
  citations: CitationRef[];
  refresh_tables: DashboardTab[];
  mutated_ids: string[];
  celebrate: boolean;
  workspace: WorkspacePayload;
}