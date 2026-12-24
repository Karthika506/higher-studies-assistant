import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { FormEvent, useState } from "react";


interface AdmissionsTabProps {
  items: any[];
  overview?: any;
  onCreate: (payload: Record<string, any>) => Promise<void>;
  onUpdate: (id: string, payload: Record<string, any>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}


const STATUS_COLORS: Record<string, string> = {
  overdue: "#EF4444",
  pending_soon: "#F97316",
  pending_safe: "#84CC16",
  completed: "#22C55E",
};


const EMPTY_FORM = {
  university: "",
  program: "",
  deadline: "",
  application_status: "PLANNING",
  notes: "",
};


export function AdmissionsTab({
  items = [],
  overview,
  onCreate,
  onUpdate,
  onDelete,
}: AdmissionsTabProps) {
  const safeItems = Array.isArray(items) ? items : [];
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);


  const total = overview?.total ?? safeItems.length;
  const submitted =
    overview?.submitted ??
    safeItems.filter((i) =>
      ["SUBMITTED", "ADMITTED", "REJECTED"].includes(
        String(i.application_status || "").toUpperCase(),
      ),
    ).length;
  const pending = Math.max(0, total - submitted);


  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setIsAdding(false);
  };


  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.university.trim()) return;
    const payload = {
      university: form.university.trim(),
      program: form.program.trim(),
      deadline: form.deadline || null,
      application_status: form.application_status,
      notes: form.notes.trim(),
    };
    if (editingId) {
      await onUpdate(editingId, payload);
    } else {
      await onCreate(payload);
    }
    resetForm();
  };


  const startEdit = (item: any) => {
    setEditingId(String(item.id));
    setIsAdding(true);
    setForm({
      university: item.university || item.school || "",
      program: item.program || item.degree || "",
      deadline: item.deadline || item.due_date || "",
      application_status: item.application_status || "PLANNING",
      notes: item.notes || "",
    });
  };


  return (
    <div className="space-y-6">
      {/* Top Overview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Admissions Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage target universities, program deadlines, and submission statuses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY_FORM);
              setIsAdding((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Application
          </button>
        </div>


        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Applications</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {total}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Submitted</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {submitted}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Pending</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {pending}
            </p>
          </div>
        </div>
      </section>


      {/* Create / Edit Form */}
      {isAdding && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm sm:grid-cols-2 dark:border-indigo-900 dark:bg-slate-900"
        >
          <input
            required
            placeholder="University name"
            value={form.university}
            onChange={(e) => setForm({ ...form, university: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            placeholder="Program (e.g. MS Computer Science)"
            value={form.program}
            onChange={(e) => setForm({ ...form, program: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="date"
            value={form.deadline}
            onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <select
            value={form.application_status}
            onChange={(e) =>
              setForm({ ...form, application_status: e.target.value })
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="PLANNING">Planning</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="ADMITTED">Admitted</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <input
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none sm:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <div className="flex items-center gap-2 sm:col-span-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Check className="h-3.5 w-3.5" />
              {editingId ? "Save Changes" : "Create Application"}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        </form>
      )}


      {/* Items List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {safeItems.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No applications tracked yet. Add one above or ask the assistant in chat.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {safeItems.map((item) => {
              const color =
                STATUS_COLORS[String(item.deadline_status || "").toLowerCase()] ??
                "#84CC16";
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.university || item.school}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.program || item.degree || "Graduate Program"} ·{" "}
                      {item.application_status || "PLANNING"}
                      {item.deadline || item.due_date
                        ? ` · Due ${item.deadline || item.due_date}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      aria-label="Edit application"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(String(item.id))}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      aria-label="Delete application"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}