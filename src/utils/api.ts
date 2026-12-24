import type {
  ApplicationStatus,
  ChatApiResponse,
  ChatMessage,
  LearningStatus,
  MutationResponse,
  ResourceCategory,
  SessionInitResponse,
  StudentProfile,
  WorkspacePayload,
} from '../types/contracts';


async function reqJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data?.detail === 'string' ? data.detail : `HTTP ${res.status}`);
  }
  return data as T;
}


export const initSessionApi = () => reqJson<SessionInitResponse>('/api/session/init', { method: 'POST' });
export const switchStudentApi = (studentId: string) =>
  reqJson<SessionInitResponse>('/api/workspace/active-student', {
    method: 'PUT',
    body: JSON.stringify({ student_id: studentId }),
  });
export const resetWorkspaceApi = () => reqJson<SessionInitResponse>('/api/workspace/reset', { method: 'POST' });


export const updateProfileApi = (studentId: string, body: Partial<StudentProfile>) =>
  reqJson<{ workspace: WorkspacePayload }>(`/api/profiles/${encodeURIComponent(studentId)}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });


export const createLearningApi = (body: {
  student_id: string;
  exam_or_subject: string;
  topic_name: string;
  status: LearningStatus;
  score_or_progress_pct: number;
  target_score: number;
  weak_areas: string;
  due_date: string;
}) => reqJson<MutationResponse>('/api/learning', { method: 'POST', body: JSON.stringify(body) });


export const updateLearningApi = (id: string, body: Record<string, unknown>) =>
  reqJson<MutationResponse>(`/api/learning/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });


export const stepLearningScoreApi = (id: string, delta: number) =>
  reqJson<MutationResponse>(`/api/learning/${encodeURIComponent(id)}/step-score`, {
    method: 'POST',
    body: JSON.stringify({ delta }),
  });


export const deleteLearningApi = (id: string) =>
  reqJson<{ ok: boolean; workspace: WorkspacePayload }>(`/api/learning/${encodeURIComponent(id)}`, { method: 'DELETE' });


export const createAdmissionApi = (body: {
  student_id: string;
  university_name: string;
  program_name: string;
  country: string;
  intake_term: string;
  deadline: string;
  application_status: ApplicationStatus;
  notes: string;
}) => reqJson<MutationResponse>('/api/admissions', { method: 'POST', body: JSON.stringify(body) });


export const updateAdmissionApi = (id: string, body: Record<string, unknown>) =>
  reqJson<MutationResponse>(`/api/admissions/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });


export const addChecklistItemApi = (id: string, key: string, value: string) =>
  reqJson<MutationResponse>(`/api/admissions/${encodeURIComponent(id)}/checklist`, {
    method: 'POST',
    body: JSON.stringify({ key, value }),
  });


export const cycleChecklistApi = (id: string, key: string) =>
  reqJson<MutationResponse>(`/api/admissions/${encodeURIComponent(id)}/checklist/${encodeURIComponent(key)}/cycle`, {
    method: 'POST',
  });


export const deleteAdmissionApi = (id: string) =>
  reqJson<{ ok: boolean; workspace: WorkspacePayload }>(`/api/admissions/${encodeURIComponent(id)}`, { method: 'DELETE' });


export const createResourceApi = (body: {
  student_id: string;
  title: string;
  url: string;
  category: ResourceCategory;
  target_exam_or_topic: string;
  summary: string;
}) => reqJson<MutationResponse>('/api/resources', { method: 'POST', body: JSON.stringify(body) });


export const updateResourceApi = (id: string, body: Record<string, unknown>) =>
  reqJson<MutationResponse>(`/api/resources/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });


export const deleteResourceApi = (id: string) =>
  reqJson<{ ok: boolean; workspace: WorkspacePayload }>(`/api/resources/${encodeURIComponent(id)}`, { method: 'DELETE' });


export const sendChatApi = (params: {
  session_id: string;
  student_id: string;
  message: string;
  history: ChatMessage[];
}) =>
  reqJson<ChatApiResponse>('/api/chat', {
    method: 'POST',
    body: JSON.stringify({
      session_id: params.session_id,
      student_id: params.student_id,
      message: params.message,
      history: params.history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    }),
  });