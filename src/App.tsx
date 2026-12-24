import { AlertTriangle, MessageSquare, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AdmissionsTab } from "./components/AdmissionsTab";
import { ChatPanel } from "./components/ChatPanel";
import { DashboardTabs } from "./components/DashboardTabs";
import { HomeTab } from "./components/HomeTab";
import { LearningTab } from "./components/LearningTab";
import { ResourcesTab } from "./components/ResourcesTab";
import { TopHeader } from "./components/TopHeader";


export type DashboardTabKey = "home" | "learning" | "admissions" | "resources";
export type ThemeMode = "light" | "dark";
export type DeadlineStatusKey =
  | "overdue"
  | "pending_soon"
  | "pending_safe"
  | "completed";


export interface StudentProfile {
  id: string;
  student_id?: string;
  name: string;
  target_degree?: string;
  target_intake?: string;
  email?: string;
}


export interface ChatCitation {
  title?: string;
  url: string;
}


export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  citations?: ChatCitation[];
  actions?: string[];
  celebrate?: boolean;
}


export interface WorkspacePayload {
  students: StudentProfile[];
  active_student?: StudentProfile;
  learning: any[];
  admissions: any[];
  resources: any[];
  views: any;
}


const THEME_STORAGE_KEY = "hsa_theme";
const LEGACY_CHAT_STORAGE_PATTERNS = [/chat/i, /message/i, /conversation/i, /history/i];


function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}


function normalizeStudent(raw: any): StudentProfile | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const id = String(raw.id ?? raw.student_id ?? "").trim();
  if (!id && !raw.name) return undefined;
  return {
    ...raw,
    id: id || String(raw.name),
    student_id: raw.student_id ?? id,
    name: String(raw.name ?? raw.full_name ?? id),
    target_degree: raw.target_degree,
    target_intake: raw.target_intake,
  };
}


function normalizeLearningItem(item: any): any {
  return {
    ...item,
    id: String(item.id ?? ""),
    topic: item.topic ?? item.topic_name ?? item.title ?? "Untitled Topic",
    section: item.section ?? item.exam_or_subject ?? item.category ?? "General",
    score: item.score ?? item.score_or_progress_pct ?? item.current_score ?? 0,
    target_score: item.target_score ?? 100,
    due_date: item.due_date ?? item.target_date ?? "",
  };
}


function normalizeAdmissionItem(item: any): any {
  return {
    ...item,
    id: String(item.id ?? ""),
    university:
      item.university ?? item.university_name ?? item.school ?? "Untitled University",
    program: item.program ?? item.program_name ?? item.degree ?? "",
    deadline: item.deadline ?? item.due_date ?? "",
  };
}


function normalizeResourceItem(item: any): any {
  return {
    ...item,
    id: String(item.id ?? ""),
    title: item.title ?? "Untitled Resource",
    url: item.url ?? "",
    category: item.category ?? "General",
    notes: item.notes ?? item.summary ?? "",
  };
}


function normalizeWorkspace(raw: any): WorkspacePayload {
  const root = raw && typeof raw === "object" ? raw : {};
  const activeCandidate = normalizeStudent(
    root.active_student ??
      root.student ??
      root.student_profile ??
      root.profile ??
      root.active_profile,
  );


  const rawStudents =
    root.students ?? root.student_profiles ?? root.profiles ?? [];
  let students = Array.isArray(rawStudents)
    ? rawStudents
        .map(normalizeStudent)
        .filter((s): s is StudentProfile => Boolean(s))
    : [];


  if (activeCandidate && !students.some((s) => s.id === activeCandidate.id)) {
    students = [activeCandidate, ...students];
  }


  const rawLearning =
    root.learning ??
    root.learning_records ??
    root.learning_topics ??
    root.records?.learning ??
    [];
  const rawAdmissions =
    root.admissions ??
    root.admission_records ??
    root.applications ??
    root.records?.admissions ??
    [];
  const rawResources =
    root.resources ?? root.resource_records ?? root.records?.resources ?? [];


  return {
    students,
    active_student: activeCandidate ?? students[0],
    learning: Array.isArray(rawLearning)
      ? rawLearning.map(normalizeLearningItem)
      : [],
    admissions: Array.isArray(rawAdmissions)
      ? rawAdmissions.map(normalizeAdmissionItem)
      : [],
    resources: Array.isArray(rawResources)
      ? rawResources.map(normalizeResourceItem)
      : [],
    views: root.views ?? {},
  };
}


function resolveStudentId(
  data?: WorkspacePayload | null,
  fallbackId?: string,
): string {
  return (
    data?.active_student?.id ||
    data?.active_student?.student_id ||
    fallbackId ||
    data?.students?.[0]?.id ||
    ""
  );
}


function readInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}


function clearLegacyChatStorage(): void {
  try {
    for (const store of [window.localStorage, window.sessionStorage]) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i += 1) {
        const key = store.key(i);
        if (!key || key === THEME_STORAGE_KEY) continue;
        if (LEGACY_CHAT_STORAGE_PATTERNS.some((pattern) => pattern.test(key))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => store.removeItem(key));
    }
  } catch {
    // Ignore storage access errors in restricted browsers.
  }
}


async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });


  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (Array.isArray(body?.detail)) {
        message = body.detail
          .map((d: { loc?: (string | number)[]; msg?: string }) =>
            `${(d.loc ?? []).join(".")}: ${d.msg ?? "invalid"}`,
          )
          .join(" | ");
      } else {
        message = body?.detail || body?.error || body?.message || message;
      }
    } catch {
      const text = await res.text().catch(() => "");
      if (text) message = text;
    }
    throw new Error(message);
  }


  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}


export function App() {
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [activeTab, setActiveTab] = useState<DashboardTabKey>("home");
  const [statusFilter, setStatusFilter] = useState<DeadlineStatusKey | "all">("all");
  const [isChatOpen, setIsChatOpen] = useState<boolean>(true);


  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [activeStudentId, setActiveStudentId] = useState<string>("");
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);


  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);


  // Ephemeral chat state: always starts empty with a fresh session ID on load, reload, switch, or reset.
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isChatSending, setIsChatSending] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);


  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors.
    }
  }, [theme]);


  const resetChatSession = useCallback(() => {
    setSessionId(createSessionId());
    setMessages([]);
    setChatError(null);
  }, []);


  const loadWorkspace = useCallback(async (studentId?: string) => {
    const query = studentId ? `?student_id=${encodeURIComponent(studentId)}` : "";
    const raw = await apiJson<any>(`/api/workspace${query}`);
    const normalized = normalizeWorkspace(raw);


    // Fallback: if /api/workspace omitted students list, fetch /api/students if available.
    if (normalized.students.length === 0) {
      try {
        const extra = await apiJson<any>("/api/students");
        const list = Array.isArray(extra)
          ? extra
          : extra?.students ?? extra?.student_profiles ?? [];
        const mapped = Array.isArray(list)
          ? list
              .map(normalizeStudent)
              .filter((s): s is StudentProfile => Boolean(s))
          : [];
        if (mapped.length > 0) {
          normalized.students = mapped;
          normalized.active_student = normalized.active_student ?? mapped[0];
        }
      } catch {
        // Ignore if backend doesn't expose /api/students.
      }
    }


    setWorkspace(normalized);
    setStudents(normalized.students);


    const resolvedStudentId = resolveStudentId(normalized, studentId);
    if (resolvedStudentId) {
      setActiveStudentId(resolvedStudentId);
    }


    return normalized;
  }, []);


  useEffect(() => {
    let cancelled = false;
    clearLegacyChatStorage();
    resetChatSession();


    async function bootstrap() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const normalized = await loadWorkspace();
        if (cancelled) return;
        setWorkspace(normalized);
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : "Unable to connect to the Python backend API.",
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }


    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [loadWorkspace, resetChatSession]);


  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);


  const handleSelectStudent = useCallback(
    async (studentId: string) => {
      if (!studentId || studentId === activeStudentId) return;
      setIsLoading(true);
      setLoadError(null);
      resetChatSession();
      setStatusFilter("all");
      try {
        await loadWorkspace(studentId);
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : "Failed to switch student profile.",
        );
      } finally {
        setIsLoading(false);
      }
    },
    [activeStudentId, loadWorkspace, resetChatSession],
  );


  const handleResetWorkspace = useCallback(async () => {
    setLoadError(null);
    resetChatSession();
    setStatusFilter("all");
    try {
      await apiJson("/api/workspace/reset", {
        method: "POST",
        body: JSON.stringify({ student_id: activeStudentId || undefined }),
      });
      await loadWorkspace(activeStudentId || undefined);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to reset workspace.",
      );
    }
  }, [activeStudentId, loadWorkspace, resetChatSession]);


  const runMutation = useCallback(
    async (url: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown) => {
      await apiJson(url, {
        method,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      await loadWorkspace(activeStudentId || undefined);
    },
    [activeStudentId, loadWorkspace],
  );


  const handleCreateLearning = useCallback(
    (payload: Record<string, any>) =>
      runMutation("/api/learning", "POST", {
        ...payload,
        student_id: activeStudentId,
        topic_name: payload.topic_name ?? payload.topic,
        exam_or_subject: payload.exam_or_subject ?? payload.section,
        score_or_progress_pct: payload.score_or_progress_pct ?? payload.score,
      }),
    [activeStudentId, runMutation],
  );
  const handleUpdateLearning = useCallback(
    (id: string, payload: Record<string, any>) =>
      runMutation(`/api/learning/${encodeURIComponent(id)}`, "PATCH", {
        ...payload,
        ...(payload.topic !== undefined ? { topic_name: payload.topic } : {}),
        ...(payload.section !== undefined
          ? { exam_or_subject: payload.section }
          : {}),
        ...(payload.score !== undefined
          ? { score_or_progress_pct: payload.score }
          : {}),
      }),
    [runMutation],
  );
  const handleDeleteLearning = useCallback(
    (id: string) => runMutation(`/api/learning/${encodeURIComponent(id)}`, "DELETE"),
    [runMutation],
  );


  const handleCreateAdmission = useCallback(
    (payload: Record<string, any>) =>
      runMutation("/api/admissions", "POST", {
        ...payload,
        student_id: activeStudentId,
        university_name: payload.university_name ?? payload.university,
        program_name: payload.program_name ?? payload.program,
      }),
    [activeStudentId, runMutation],
  );
  const handleUpdateAdmission = useCallback(
    (id: string, payload: Record<string, any>) =>
      runMutation(`/api/admissions/${encodeURIComponent(id)}`, "PATCH", {
        ...payload,
        ...(payload.university !== undefined
          ? { university_name: payload.university }
          : {}),
        ...(payload.program !== undefined
          ? { program_name: payload.program }
          : {}),
      }),
    [runMutation],
  );
  const handleDeleteAdmission = useCallback(
    (id: string) => runMutation(`/api/admissions/${encodeURIComponent(id)}`, "DELETE"),
    [runMutation],
  );


  const handleCreateResource = useCallback(
    (payload: Record<string, any>) =>
      runMutation("/api/resources", "POST", {
        ...payload,
        student_id: activeStudentId,
        summary: payload.summary ?? payload.notes,
      }),
    [activeStudentId, runMutation],
  );
  const handleUpdateResource = useCallback(
    (id: string, payload: Record<string, any>) =>
      runMutation(`/api/resources/${encodeURIComponent(id)}`, "PATCH", {
        ...payload,
        ...(payload.notes !== undefined ? { summary: payload.notes } : {}),
      }),
    [runMutation],
  );
  const handleDeleteResource = useCallback(
    (id: string) => runMutation(`/api/resources/${encodeURIComponent(id)}`, "DELETE"),
    [runMutation],
  );


  const handleSendMessage = useCallback(
    async (rawText: string) => {
      const content = rawText.trim();
      if (!content || isChatSending) return;


      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        content,
        timestamp: new Date().toISOString(),
      };


      const historyPayload = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content,
      }));


      setMessages((prev) => [...prev, userMessage]);
      setIsChatSending(true);
      setChatError(null);


      try {
        const resolvedId = resolveStudentId(workspace, activeStudentId);
        const reply = await apiJson<{
          reply?: string;
          message?: string;
          content?: string;
          citations?: ChatCitation[];
          actions?: string[];
          celebrate?: boolean;
          workspace?: any;
        }>("/api/chat", {
          method: "POST",
          body: JSON.stringify({
            session_id: sessionId,
            student_id: resolvedId,
            message: content,
            history: historyPayload,
          }),
        });


        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content:
            reply.reply ||
            reply.message ||
            reply.content ||
            "Updated your workspace.",
          timestamp: new Date().toISOString(),
          citations: reply.citations,
          actions: reply.actions,
          celebrate: reply.celebrate,
        };


        setMessages((prev) => [...prev, assistantMessage]);


        if (reply.workspace) {
          const normalized = normalizeWorkspace(reply.workspace);
          setWorkspace(normalized);
          setStudents(normalized.students);
          const nextStudentId = resolveStudentId(normalized, activeStudentId);
          if (nextStudentId) {
            setActiveStudentId(nextStudentId);
          }
        } else {
          await loadWorkspace(resolvedId || undefined);
        }
      } catch (err) {
        setChatError(
          err instanceof Error
            ? err.message
            : "Unable to reach the assistant backend.",
        );
      } finally {
        setIsChatSending(false);
      }
    },
    [activeStudentId, isChatSending, loadWorkspace, messages, sessionId, workspace],
  );


  const learningItems = workspace?.learning ?? [];
  const admissionItems = workspace?.admissions ?? [];
  const resourceItems = workspace?.resources ?? [];
  const views = workspace?.views ?? {};


  if (isLoading && !workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-200">
        <div className="flex items-center gap-3 text-sm font-medium">
          <RefreshCw className="h-4 w-4 animate-spin text-indigo-500" />
          Loading workspace…
        </div>
      </div>
    );
  }


  if (loadError && !workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <h1 className="text-base font-semibold">Backend unavailable</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              setLoadError(null);
              void loadWorkspace(activeStudentId || undefined)
                .catch((err) =>
                  setLoadError(
                    err instanceof Error
                      ? err.message
                      : "Unable to connect to the Python backend API.",
                  ),
                )
                .finally(() => setIsLoading(false));
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }


  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopHeader
        students={students}
        activeStudentId={activeStudentId}
        onSelectStudent={handleSelectStudent}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onReset={handleResetWorkspace}
        isChatOpen={isChatOpen}
        onToggleChat={() => setIsChatOpen((open) => !open)}
      />


      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <main className="flex-1 min-w-0 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <DashboardTabs
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              counts={{
                learning: learningItems.length,
                admissions: admissionItems.length,
                resources: resourceItems.length,
              }}
            />


            {activeTab === "home" && (
              <HomeTab
                views={views}
                learning={learningItems}
                admissions={admissionItems}
                resources={resourceItems}
                statusFilter={statusFilter}
                onSelectStatusFilter={setStatusFilter}
                onNavigateTab={setActiveTab}
                onUpdateLearning={handleUpdateLearning}
                onDeleteLearning={handleDeleteLearning}
                onUpdateAdmission={handleUpdateAdmission}
                onDeleteAdmission={handleDeleteAdmission}
              />
            )}


            {activeTab === "learning" && (
              <LearningTab
                items={learningItems}
                overview={views?.learning_overview}
                onCreate={handleCreateLearning}
                onUpdate={handleUpdateLearning}
                onDelete={handleDeleteLearning}
              />
            )}


            {activeTab === "admissions" && (
              <AdmissionsTab
                items={admissionItems}
                overview={views?.admissions_overview}
                onCreate={handleCreateAdmission}
                onUpdate={handleUpdateAdmission}
                onDelete={handleDeleteAdmission}
              />
            )}


            {activeTab === "resources" && (
              <ResourcesTab
                items={resourceItems}
                overview={views?.resources_overview}
                onCreate={handleCreateResource}
                onUpdate={handleUpdateResource}
                onDelete={handleDeleteResource}
              />
            )}
          </div>
        </main>


        {!isChatOpen && (
          <button
            type="button"
            onClick={() => setIsChatOpen(true)}
            aria-label="Open chat sidebar"
            className="fixed right-0 top-1/2 -translate-y-1/2 z-30 flex items-center gap-1.5 rounded-l-xl border border-r-0 border-slate-200 bg-white px-2.5 py-3 text-xs font-medium text-slate-700 shadow-md hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <MessageSquare className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden sm:inline">Chat</span>
          </button>
        )}


        <aside
          aria-label="Assistant chat sidebar"
          className={`shrink-0 border-l border-slate-200 bg-white transition-all duration-200 dark:border-slate-800 dark:bg-slate-900 ${
            isChatOpen
              ? "w-full sm:w-[380px] lg:w-[420px] flex flex-col"
              : "w-0 overflow-hidden border-l-0"
          }`}
        >
          {isChatOpen && (
            <ChatPanel
              messages={messages}
              isLoading={isChatSending}
              error={chatError}
              onSendMessage={handleSendMessage}
              onClearChat={resetChatSession}
              onClose={() => setIsChatOpen(false)}
            />
          )}
        </aside>
      </div>
    </div>
  );
}


export default App;