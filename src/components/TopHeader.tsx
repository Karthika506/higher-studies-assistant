import {
  GraduationCap,
  MessageSquare,
  Moon,
  RotateCcw,
  Sun,
  User,
} from "lucide-react";
import type { StudentProfile, ThemeMode } from "../App";


interface TopHeaderProps {
  students: StudentProfile[];
  activeStudentId: string;
  onSelectStudent: (studentId: string) => void | Promise<void>;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onReset: () => void | Promise<void>;
  isChatOpen: boolean;
  onToggleChat: () => void;
}


export function TopHeader({
  students,
  activeStudentId,
  onSelectStudent,
  theme,
  onToggleTheme,
  onReset,
  isChatOpen,
  onToggleChat,
}: TopHeaderProps) {
  const safeStudents = Array.isArray(students) ? students : [];
  const activeStudent =
    safeStudents.find((s) => s.id === activeStudentId) ?? safeStudents[0];


  const subtitle = [
    activeStudent?.target_degree,
    activeStudent?.target_intake,
  ]
    .filter(Boolean)
    .join(" · ");


  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex h-16 max-w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand + active student context */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
              Higher Studies Assistant
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {activeStudent?.name
                ? `${activeStudent.name}${subtitle ? ` — ${subtitle}` : ""}`
                : "Admissions & study workspace"}
            </p>
          </div>
        </div>


        {/* Actions */}
        <div className="flex shrink-0 items-center gap-2">
          {safeStudents.length > 0 && (
            <label className="relative flex items-center">
              <User className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Select student profile"
                value={activeStudent?.id ?? ""}
                onChange={(e) => void onSelectStudent(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {safeStudents.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name || student.id}
                  </option>
                ))}
              </select>
            </label>
          )}


          <button
            type="button"
            onClick={() => void onReset()}
            title="Reset workspace data"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>


          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>


          <button
            type="button"
            onClick={onToggleChat}
            aria-label={isChatOpen ? "Close chat sidebar" : "Open chat sidebar"}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors ${
              isChatOpen
                ? "bg-indigo-600 text-white hover:bg-indigo-700"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isChatOpen ? "Hide Chat" : "Chat"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}