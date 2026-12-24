import { Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { FormEvent, useState } from "react";


interface LearningTabProps {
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
  topic: "",
  section: "Quant",
  score: "0",
  target_score: "100",
  due_date: "",
  status: "IN_PROGRESS",
};


export function LearningTab({
  items = [],
  overview,
  onCreate,
  onUpdate,
  onDelete,
}: LearningTabProps) {
  const safeItems = Array.isArray(items) ? items : [];
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);


  const totalTopics = overview?.total ?? safeItems.length;
  const completedCount =
    overview?.completed ??
    safeItems.filter((i) => String(i.status).toUpperCase() === "COMPLETED").length;
  const readinessPct =
    overview?.readiness_pct ??
    (totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0);


  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setIsAdding(false);
  };


  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.topic.trim()) return;
    const payload = {
      topic: form.topic.trim(),
      section: form.section.trim() || "General",
      score: Number(form.score) || 0,
      target_score: Number(form.target_score) || 100,
      due_date: form.due_date || null,
      status: form.status,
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
      topic: item.topic || item.title || "",
      section: item.section || item.category || "General",
      score: String(item.score ?? item.current_score ?? 0),
      target_score: String(item.target_score ?? 100),
      due_date: item.due_date || item.target_date || "",
      status: item.status || "IN_PROGRESS",
    });
  };


  return (
    <div className="space-y-6">
      {/* Top Overview */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Learning Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track exam preparation topics, scores, and target dates.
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
            Add Topic
          </button>
        </div>


        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Total Topics</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {totalTopics}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Completed</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {completedCount}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Readiness</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
              {readinessPct}%
            </p>
          </div>
        </div>
      </section>


      {/* Create / Edit Form */}
      {isAdding && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm sm:grid-cols-3 dark:border-indigo-900 dark:bg-slate-900"
        >
          <input
            required
            placeholder="Topic name"
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            placeholder="Section (e.g. Quant, Verbal)"
            value={form.section}
            onChange={(e) => setForm({ ...form, section: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="date"
            value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="number"
            min="0"
            placeholder="Current score"
            value={form.score}
            onChange={(e) => setForm({ ...form, score: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="number"
            min="1"
            placeholder="Target score"
            value={form.target_score}
            onChange={(e) => setForm({ ...form, target_score: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="NOT_STARTED">Not Started</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <div className="flex items-center gap-2 sm:col-span-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700"
            >
              <Check className="h-3.5 w-3.5" />
              {editingId ? "Save Changes" : "Create Topic"}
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
            No learning topics yet. Add one above or ask the assistant in chat.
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
                        {item.topic || item.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.section || "General"} · Score{" "}
                      {item.score ?? item.current_score ?? 0}/
                      {item.target_score ?? 100}
                      {item.due_date ? ` · Due ${item.due_date}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      aria-label="Edit topic"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(String(item.id))}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      aria-label="Delete topic"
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