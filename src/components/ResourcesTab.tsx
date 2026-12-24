import { Check, ExternalLink, Pencil, Plus, Trash2, X } from "lucide-react";
import { FormEvent, useState } from "react";


interface ResourcesTabProps {
  items: any[];
  overview?: any;
  onCreate: (payload: Record<string, any>) => Promise<void>;
  onUpdate: (id: string, payload: Record<string, any>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}


const EMPTY_FORM = {
  title: "",
  url: "",
  category: "Exam Prep",
  notes: "",
};


export function ResourcesTab({
  items = [],
  overview,
  onCreate,
  onUpdate,
  onDelete,
}: ResourcesTabProps) {
  const safeItems = Array.isArray(items) ? items : [];
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);


  const total = overview?.total ?? safeItems.length;
  const categories =
    overview?.category_count ??
    new Set(safeItems.map((i) => i.category || "General")).size;


  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setIsAdding(false);
  };


  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const payload = {
      title: form.title.trim(),
      url: form.url.trim(),
      category: form.category.trim() || "General",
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
      title: item.title || "",
      url: item.url || "",
      category: item.category || "General",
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
              Resources Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Curated study links, official admissions pages, and references.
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
            Add Resource
          </button>
        </div>


        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Saved Resources
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {total}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/60">
            <p className="text-xs text-slate-500 dark:text-slate-400">Categories</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
              {categories}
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
            placeholder="Resource title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            placeholder="Category (e.g. Exam Prep, SOP)"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <input
            type="url"
            placeholder="https://..."
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none sm:col-span-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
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
              {editingId ? "Save Changes" : "Save Resource"}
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
            No resources saved yet. Add a link above or ask the assistant in chat.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {safeItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                        aria-label={`Open ${item.title}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {item.category || "General"}
                    {item.notes ? ` · ${item.notes}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    aria-label="Edit resource"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(String(item.id))}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                    aria-label="Delete resource"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}