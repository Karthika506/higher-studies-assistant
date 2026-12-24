import {
  AlertCircle,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock,
  GraduationCap,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { DashboardTabKey, DeadlineStatusKey } from "../App";


interface HomeTabProps {
  views: any;
  learning: any[];
  admissions: any[];
  resources: any[];
  statusFilter: DeadlineStatusKey | "all";
  onSelectStatusFilter: (status: DeadlineStatusKey | "all") => void;
  onNavigateTab: (tab: DashboardTabKey) => void;
  onUpdateLearning: (id: string, payload: Record<string, any>) => Promise<void>;
  onDeleteLearning: (id: string) => Promise<void>;
  onUpdateAdmission: (id: string, payload: Record<string, any>) => Promise<void>;
  onDeleteAdmission: (id: string) => Promise<void>;
}


const STATUS_META: Record<
  DeadlineStatusKey,
  { label: string; color: string; shortLabel: string }
> = {
  overdue: {
    label: "Overdue / Missed",
    shortLabel: "Overdue",
    color: "#EF4444",
  },
  pending_soon: {
    label: "Pending (Nearing Deadline)",
    shortLabel: "Due Soon",
    color: "#F97316",
  },
  pending_safe: {
    label: "Pending (Plenty of Time)",
    shortLabel: "On Track",
    color: "#84CC16",
  },
  completed: {
    label: "Completed",
    shortLabel: "Completed",
    color: "#22C55E",
  },
};


const STATUS_ORDER: DeadlineStatusKey[] = [
  "overdue",
  "pending_soon",
  "pending_safe",
  "completed",
];


function normalizeStatus(raw: unknown): DeadlineStatusKey {
  const value = String(raw ?? "").toLowerCase();
  if (value === "overdue" || value === "missed") return "overdue";
  if (value === "completed" || value === "done") return "completed";
  if (
    value === "pending_soon" ||
    value === "due_soon" ||
    value === "nearing" ||
    value === "at_risk"
  ) {
    return "pending_soon";
  }
  return "pending_safe";
}


function getSliceArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const delta = endAngle - startAngle;
  if (delta >= 359.99) {
    return [
      `M ${cx} ${cy - r}`,
      `A ${r} ${r} 0 1 1 ${cx} ${cy + r}`,
      `A ${r} ${r} 0 1 1 ${cx} ${cy - r}`,
      "Z",
    ].join(" ");
  }
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startAngle));
  const y1 = cy + r * Math.sin(rad(startAngle));
  const x2 = cx + r * Math.cos(rad(endAngle));
  const y2 = cy + r * Math.sin(rad(endAngle));
  const largeArc = delta > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}


export function HomeTab({
  views,
  learning = [],
  admissions = [],
  resources = [],
  statusFilter,
  onSelectStatusFilter,
  onNavigateTab,
  onUpdateLearning,
  onDeleteLearning,
  onUpdateAdmission,
  onDeleteAdmission,
}: HomeTabProps) {
  const [hoveredStatus, setHoveredStatus] = useState<DeadlineStatusKey | null>(
    null,
  );


  // Use backend-computed rows when available; fall back cleanly to raw records.
  const rows = useMemo(() => {
    const learningRows = (Array.isArray(learning) ? learning : []).map((item) => ({
      kind: "learning" as const,
      id: String(item.id),
      title: item.topic || item.title || item.name || "Untitled Topic",
      subtitle: item.section || item.category || "Learning",
      dueDate: item.due_date || item.target_date || item.deadline || "—",
      daysLeft: typeof item.days_left === "number" ? item.days_left : null,
      statusKey: normalizeStatus(item.deadline_status || item.status_key),
      raw: item,
    }));


    const admissionRows = (Array.isArray(admissions) ? admissions : []).map(
      (item) => ({
        kind: "admission" as const,
        id: String(item.id),
        title: item.university || item.school || item.name || "Untitled Program",
        subtitle: item.program || item.degree || item.application_status || "Admission",
        dueDate: item.deadline || item.due_date || "—",
        daysLeft: typeof item.days_left === "number" ? item.days_left : null,
        statusKey: normalizeStatus(item.deadline_status || item.status_key),
        raw: item,
      }),
    );


    return [...learningRows, ...admissionRows];
  }, [learning, admissions]);


  // Read pie slices directly from backend views when provided.
  const countsByStatus = useMemo(() => {
    const base: Record<DeadlineStatusKey, number> = {
      overdue: 0,
      pending_soon: 0,
      pending_safe: 0,
      completed: 0,
    };


    const backendSlices =
      views?.pie_chart ?? views?.deadline_summary ?? views?.status_counts;


    if (Array.isArray(backendSlices) && backendSlices.length > 0) {
      for (const slice of backendSlices) {
        const key = normalizeStatus(slice.key || slice.status || slice.id);
        base[key] = Number(slice.count ?? slice.value ?? 0);
      }
      return base;
    }


    if (
      backendSlices &&
      typeof backendSlices === "object" &&
      !Array.isArray(backendSlices)
    ) {
      for (const key of STATUS_ORDER) {
        if (key in backendSlices) {
          base[key] = Number(backendSlices[key] ?? 0);
        }
      }
      const sum = STATUS_ORDER.reduce((acc, k) => acc + base[k], 0);
      if (sum > 0) return base;
    }


    for (const row of rows) {
      base[row.statusKey] += 1;
    }
    return base;
  }, [rows, views]);


  const totalItems = STATUS_ORDER.reduce(
    (sum, key) => sum + countsByStatus[key],
    0,
  );


  const slices = useMemo(() => {
    if (totalItems === 0) return [];
    let angle = 0;
    return STATUS_ORDER.filter((key) => countsByStatus[key] > 0).map((key) => {
      const value = countsByStatus[key];
      const sweep = (value / totalItems) * 360;
      const slice = {
        key,
        ...STATUS_META[key],
        value,
        pct: Math.round((value / totalItems) * 100),
        startAngle: angle,
        endAngle: angle + sweep,
      };
      angle += sweep;
      return slice;
    });
  }, [countsByStatus, totalItems]);


  const filteredRows =
    statusFilter === "all"
      ? rows
      : rows.filter((row) => row.statusKey === statusFilter);


  const activeLegendKey = hoveredStatus ?? (statusFilter === "all" ? null : statusFilter);


  const handleToggleComplete = async (row: (typeof rows)[number]) => {
    const isCompleted = row.statusKey === "completed";
    if (row.kind === "learning") {
      await onUpdateLearning(row.id, {
        status: isCompleted ? "IN_PROGRESS" : "COMPLETED",
      });
    } else {
      await onUpdateAdmission(row.id, {
        application_status: isCompleted ? "IN_PROGRESS" : "SUBMITTED",
      });
    }
  };


  const handleDeleteRow = async (row: (typeof rows)[number]) => {
    if (row.kind === "learning") {
      await onDeleteLearning(row.id);
    } else {
      await onDeleteAdmission(row.id);
    }
  };


  return (
    <div className="space-y-6">
      {/* Quick section summary cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigateTab("learning")}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Learning Topics
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {Array.isArray(learning) ? learning.length : 0}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
            <BookOpen className="h-5 w-5" />
          </div>
        </button>


        <button
          type="button"
          onClick={() => onNavigateTab("admissions")}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Admissions Applications
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {Array.isArray(admissions) ? admissions.length : 0}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400">
            <GraduationCap className="h-5 w-5" />
          </div>
        </button>


        <button
          type="button"
          onClick={() => onNavigateTab("resources")}
          className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Saved Resources
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {Array.isArray(resources) ? resources.length : 0}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/70 dark:text-violet-400">
            <Bookmark className="h-5 w-5" />
          </div>
        </button>
      </section>


      {/* Interactive Pie Chart */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Deadlines & Progress Overview
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hover a slice for details or click to filter the table below.
            </p>
          </div>
          {statusFilter !== "all" && (
            <button
              type="button"
              onClick={() => onSelectStatusFilter("all")}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Clear filter
            </button>
          )}
        </div>


        <div className="mt-6 grid grid-cols-1 items-center gap-6 md:grid-cols-[260px_1fr]">
          <div className="relative mx-auto flex h-56 w-56 items-center justify-center">
            {totalItems === 0 ? (
              <div className="flex h-48 w-48 items-center justify-center rounded-full border-2 border-dashed border-slate-200 text-xs text-slate-400 dark:border-slate-700">
                No deadlines yet
              </div>
            ) : (
              <svg
                viewBox="0 0 200 200"
                className="h-56 w-56"
                role="img"
                aria-label="Deadline status distribution pie chart"
              >
                {slices.map((slice) => {
                  const isHighlighted =
                    activeLegendKey === null || activeLegendKey === slice.key;
                  const isSelected = statusFilter === slice.key;
                  return (
                    <path
                      key={slice.key}
                      d={getSliceArc(
                        100,
                        100,
                        isSelected ? 92 : 86,
                        slice.startAngle,
                        slice.endAngle,
                      )}
                      fill={slice.color}
                      fillOpacity={isHighlighted ? 1 : 0.35}
                      stroke="currentColor"
                      strokeWidth={2}
                      className="cursor-pointer text-white transition-all duration-150 dark:text-slate-900"
                      onMouseEnter={() => setHoveredStatus(slice.key)}
                      onMouseLeave={() => setHoveredStatus(null)}
                      onClick={() =>
                        onSelectStatusFilter(
                          statusFilter === slice.key ? "all" : slice.key,
                        )
                      }
                    />
                  );
                })}
                {/* Inner donut cutout */}
                <circle
                  cx={100}
                  cy={100}
                  r={46}
                  className="fill-white dark:fill-slate-900"
                />
              </svg>
            )}


            {totalItems > 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {activeLegendKey ? countsByStatus[activeLegendKey] : totalItems}
                </span>
                <span className="max-w-[90px] truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {activeLegendKey
                    ? STATUS_META[activeLegendKey].shortLabel
                    : "Total items"}
                </span>
              </div>
            )}
          </div>


          {/* Interactive Legend */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {STATUS_ORDER.map((key) => {
              const meta = STATUS_META[key];
              const count = countsByStatus[key];
              const pct = totalItems > 0 ? Math.round((count / totalItems) * 100) : 0;
              const isSelected = statusFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onMouseEnter={() => setHoveredStatus(key)}
                  onMouseLeave={() => setHoveredStatus(null)}
                  onClick={() =>
                    onSelectStatusFilter(statusFilter === key ? "all" : key)
                  }
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-indigo-500 bg-indigo-50/50 dark:border-indigo-400 dark:bg-indigo-950/30"
                      : "border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.color }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {meta.label}
                      </p>
                      <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {pct}% of tracked items
                      </p>
                    </div>
                  </div>
                  <span className="ml-2 text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>


      {/* Data Objects & Deadlines Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Data Objects & Deadlines
          </h2>
          <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {filteredRows.length} shown
          </span>
        </div>


        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-6 py-3">Item</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No items match the current filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const meta = STATUS_META[row.statusKey];
                  const Icon =
                    row.statusKey === "completed"
                      ? CheckCircle2
                      : row.statusKey === "overdue"
                        ? AlertCircle
                        : Clock;
                  return (
                    <tr
                      key={`${row.kind}-${row.id}`}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3.5">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {row.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {row.subtitle}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium capitalize text-slate-600 dark:text-slate-300">
                        {row.kind}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        <div>{row.dueDate}</div>
                        {row.daysLeft !== null && (
                          <div className="text-[11px] text-slate-400">
                            {row.daysLeft < 0
                              ? `${Math.abs(row.daysLeft)}d overdue`
                              : `${row.daysLeft}d left`}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-white"
                          style={{ backgroundColor: meta.color }}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {meta.shortLabel}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleToggleComplete(row)}
                            title={
                              row.statusKey === "completed"
                                ? "Mark pending"
                                : "Mark completed"
                            }
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteRow(row)}
                            title="Delete item"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}