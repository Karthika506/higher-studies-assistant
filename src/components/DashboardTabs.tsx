import { BookOpen, Bookmark, GraduationCap, Home } from "lucide-react";
import type { DashboardTabKey } from "../App";


interface DashboardTabsProps {
  activeTab: DashboardTabKey;
  onSelectTab: (tab: DashboardTabKey) => void;
  counts?: {
    learning?: number;
    admissions?: number;
    resources?: number;
  };
}


export function DashboardTabs({
  activeTab,
  onSelectTab,
  counts,
}: DashboardTabsProps) {
  const tabs: Array<{
    key: DashboardTabKey;
    label: string;
    icon: typeof Home;
    count?: number;
  }> = [
    { key: "home", label: "Home", icon: Home },
    {
      key: "learning",
      label: "Learning",
      icon: BookOpen,
      count: counts?.learning ?? 0,
    },
    {
      key: "admissions",
      label: "Admissions",
      icon: GraduationCap,
      count: counts?.admissions ?? 0,
    },
    {
      key: "resources",
      label: "Resources",
      icon: Bookmark,
      count: counts?.resources ?? 0,
    },
  ];


  return (
    <nav
      aria-label="Dashboard sections"
      className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800"
    >
      {tabs.map(({ key, label, icon: Icon, count }) => {
        const isActive = activeTab === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelectTab(key)}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              isActive
                ? "border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300"
                : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
            {typeof count === "number" && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-xs tabular-nums ${
                  isActive
                    ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}