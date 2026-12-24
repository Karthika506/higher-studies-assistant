import type {
  AdmissionRecord,
  ApplicationStatus,
  DashboardDataObject,
  DeadlineStatus,
  LearningRecord,
  ResourceCategory,
  ResourceRecord,
} from '../types/contracts';

export function computeTopicReadinessPct(
  record: Pick<LearningRecord, 'score_or_progress_pct' | 'target_score' | 'status'>
): number {
  if (record.status === 'COMPLETED' && record.target_score <= 0) {
    return 100;
  }
  if (record.target_score <= 0) {
    return Math.max(0, Math.min(100, Math.round(record.score_or_progress_pct)));
  }
  const pct = Math.round((record.score_or_progress_pct / record.target_score) * 100);
  return Math.max(0, Math.min(100, pct));
}

export function computeAvgPrepReadiness(records: LearningRecord[]): number {
  if (records.length === 0) return 0;
  const total = records.reduce((acc, rec) => acc + computeTopicReadinessPct(rec), 0);
  return Math.round(total / records.length);
}

export function getDaysUntilDeadline(
  deadlineIso: string,
  referenceDate: Date = new Date()
): number {
  if (!deadlineIso) return 999;
  const parts = deadlineIso.split('-').map((p) => Number(p));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return 999;
  }
  const [year, month, day] = parts;
  const targetUtc = Date.UTC(year, month - 1, day);
  const todayUtc = Date.UTC(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export type DeadlineUrgency = 'critical' | 'warning' | 'normal' | 'done';

export function getDeadlineUrgency(daysLeft: number, status: ApplicationStatus): DeadlineUrgency {
  if (status === 'SUBMITTED' || status === 'ADMITTED' || status === 'REJECTED') {
    return 'done';
  }
  if (daysLeft <= 30) {
    return 'critical';
  }
  if (daysLeft <= 60) {
    return 'warning';
  }
  return 'normal';
}

export interface DeadlineStatusMeta {
  status: DeadlineStatus;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  hoverColor: string;
  badgeClasses: string;
  dotStyle: string;
}

export const DEADLINE_STATUS_META: Record<DeadlineStatus, DeadlineStatusMeta> = {
  overdue: {
    status: 'overdue',
    label: 'Overdue / Missed',
    shortLabel: 'Overdue',
    description: 'Past deadline and still pending',
    color: '#EF4444',
    hoverColor: '#DC2626',
    badgeClasses:
      'bg-[#EF4444]/12 text-[#B91C1C] border-[#EF4444]/35 dark:bg-[#EF4444]/20 dark:text-[#FCA5A5] dark:border-[#EF4444]/40',
    dotStyle: 'bg-[#EF4444]',
  },
  pending_soon: {
    status: 'pending_soon',
    label: 'Pending (Nearing Deadline)',
    shortLabel: 'Due Soon',
    description: '0 to 30 days remaining',
    color: '#F97316',
    hoverColor: '#EA580C',
    badgeClasses:
      'bg-[#F97316]/12 text-[#C2410C] border-[#F97316]/35 dark:bg-[#F97316]/20 dark:text-[#FDBA74] dark:border-[#F97316]/40',
    dotStyle: 'bg-[#F97316]',
  },
  pending_safe: {
    status: 'pending_safe',
    label: 'Pending (Plenty of Time)',
    shortLabel: 'On Track',
    description: 'More than 30 days remaining',
    color: '#84CC16',
    hoverColor: '#65A30D',
    badgeClasses:
      'bg-[#84CC16]/15 text-[#3F6212] border-[#84CC16]/40 dark:bg-[#84CC16]/20 dark:text-[#BEF264] dark:border-[#84CC16]/40',
    dotStyle: 'bg-[#84CC16]',
  },
  completed: {
    status: 'completed',
    label: 'Completed',
    shortLabel: 'Completed',
    description: 'Finished or submitted',
    color: '#22C55E',
    hoverColor: '#16A34A',
    badgeClasses:
      'bg-[#22C55E]/12 text-[#15803D] border-[#22C55E]/35 dark:bg-[#22C55E]/20 dark:text-[#86EFAC] dark:border-[#22C55E]/40',
    dotStyle: 'bg-[#22C55E]',
  },
};

export function getDeadlineStatusMeta(status: DeadlineStatus): DeadlineStatusMeta {
  return DEADLINE_STATUS_META[status];
}

export function classifyDeadlineStatus(
  deadlineIso: string | undefined,
  isCompleted: boolean,
  referenceDate: Date = new Date()
): DeadlineStatus {
  if (isCompleted) {
    return 'completed';
  }
  if (!deadlineIso || !deadlineIso.trim()) {
    return 'pending_safe';
  }
  const daysLeft = getDaysUntilDeadline(deadlineIso, referenceDate);
  if (daysLeft === 999) {
    return 'pending_safe';
  }
  if (daysLeft < 0) {
    return 'overdue';
  }
  if (daysLeft <= 30) {
    return 'pending_soon';
  }
  return 'pending_safe';
}

export function isLearningCompleted(
  record: Pick<LearningRecord, 'status' | 'score_or_progress_pct' | 'target_score'>
): boolean {
  return (
    record.status === 'COMPLETED' ||
    (record.target_score > 0 && record.score_or_progress_pct >= record.target_score)
  );
}

export function isAdmissionCompleted(
  record: Pick<AdmissionRecord, 'application_status'>
): boolean {
  return (
    record.application_status === 'SUBMITTED' ||
    record.application_status === 'ADMITTED' ||
    record.application_status === 'REJECTED'
  );
}

export function buildDashboardDataObjects(
  learning: LearningRecord[],
  admissions: AdmissionRecord[],
  referenceDate: Date = new Date()
): DashboardDataObject[] {
  const statusRank: Record<DeadlineStatus, number> = {
    overdue: 0,
    pending_soon: 1,
    pending_safe: 2,
    completed: 3,
  };

  const learningObjs: DashboardDataObject[] = learning.map((rec) => {
    const dueDate = rec.due_date?.trim() || '';
    const completed = isLearningCompleted(rec);
    const daysLeft = dueDate ? getDaysUntilDeadline(dueDate, referenceDate) : null;
    const deadlineStatus = classifyDeadlineStatus(dueDate, completed, referenceDate);
    const pct = computeTopicReadinessPct(rec);

    return {
      id: rec.id,
      objectType: 'learning',
      title: `${rec.exam_or_subject}: ${rec.topic_name}`,
      subtitle: rec.weak_areas && rec.weak_areas !== 'None' ? `Focus: ${rec.weak_areas}` : 'All areas steady',
      dueDate,
      daysLeft: daysLeft === 999 ? null : daysLeft,
      statusLabel: rec.status.replace('_', ' '),
      deadlineStatus,
      progressLabel: `${rec.score_or_progress_pct}/${rec.target_score} (${pct}%)`,
      learningRecord: rec,
    };
  });

  const admissionObjs: DashboardDataObject[] = admissions.map((rec) => {
    const dueDate = rec.deadline?.trim() || '';
    const completed = isAdmissionCompleted(rec);
    const daysLeft = dueDate ? getDaysUntilDeadline(dueDate, referenceDate) : null;
    const deadlineStatus = classifyDeadlineStatus(dueDate, completed, referenceDate);
    const entries = Object.values(rec.checklist_json ?? {});
    const doneCount = entries.filter((v) => isChecklistItemComplete(v)).length;

    return {
      id: rec.id,
      objectType: 'admissions',
      title: rec.university_name,
      subtitle: `${rec.program_name} · ${rec.country}`,
      dueDate,
      daysLeft: daysLeft === 999 ? null : daysLeft,
      statusLabel: rec.application_status.replace('_', ' '),
      deadlineStatus,
      progressLabel: `${doneCount}/${entries.length} docs`,
      admissionRecord: rec,
    };
  });

  return [...admissionObjs, ...learningObjs].sort((a, b) => {
    const rankDiff = statusRank[a.deadlineStatus] - statusRank[b.deadlineStatus];
    if (rankDiff !== 0) return rankDiff;
    const daysA = a.daysLeft ?? 9999;
    const daysB = b.daysLeft ?? 9999;
    return daysA - daysB;
  });
}

export function summarizeDeadlineCounts(
  items: Array<{ deadlineStatus: DeadlineStatus }>
): Record<DeadlineStatus, number> {
  const counts: Record<DeadlineStatus, number> = {
    overdue: 0,
    pending_soon: 0,
    pending_safe: 0,
    completed: 0,
  };
  for (const item of items) {
    counts[item.deadlineStatus] += 1;
  }
  return counts;
}

export function sortAdmissionsByDeadline(records: AdmissionRecord[]): AdmissionRecord[] {
  return [...records].sort((a, b) => a.deadline.localeCompare(b.deadline));
}

export function getNextClosestAdmission(
  records: AdmissionRecord[],
  referenceDate: Date = new Date()
): { record: AdmissionRecord; daysLeft: number } | null {
  const active = sortAdmissionsByDeadline(records).filter(
    (r) =>
      r.application_status !== 'SUBMITTED' &&
      r.application_status !== 'ADMITTED' &&
      r.application_status !== 'REJECTED'
  );
  if (active.length === 0) {
    const sorted = sortAdmissionsByDeadline(records);
    if (sorted.length === 0) return null;
    return {
      record: sorted[0],
      daysLeft: getDaysUntilDeadline(sorted[0].deadline, referenceDate),
    };
  }
  const upcoming =
    active.find((r) => getDaysUntilDeadline(r.deadline, referenceDate) >= 0) ?? active[0];
  return {
    record: upcoming,
    daysLeft: getDaysUntilDeadline(upcoming.deadline, referenceDate),
  };
}

export function isChecklistItemComplete(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (
    normalized === 'ready' ||
    normalized === 'finalized' ||
    normalized === 'submitted' ||
    normalized === 'done' ||
    normalized === 'completed' ||
    normalized === 'complete' ||
    normalized === 'waived'
  ) {
    return true;
  }
  const ratioMatch = normalized.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (ratioMatch) {
    const done = Number(ratioMatch[1]);
    const total = Number(ratioMatch[2]);
    return total > 0 && done >= total;
  }
  return false;
}

export function areAllChecklistItemsComplete(checklist: Record<string, string>): boolean {
  const values = Object.values(checklist);
  if (values.length === 0) return false;
  return values.every((val) => isChecklistItemComplete(val));
}

export function mergeChecklist(
  existing: Record<string, string>,
  updates: Record<string, string>
): Record<string, string> {
  const next: Record<string, string> = { ...existing };
  for (const [key, value] of Object.entries(updates)) {
    const cleanKey = key.trim();
    const cleanVal = String(value).trim();
    if (!cleanKey || !cleanVal) continue;
    const existingMatchKey = Object.keys(next).find(
      (k) => k.toLowerCase() === cleanKey.toLowerCase()
    );
    next[existingMatchKey ?? cleanKey] = cleanVal;
  }
  return next;
}

export function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return 'web';
  }
}

export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url.trim());
    parsed.hash = '';
    const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

export function deduplicateResources(
  existing: ResourceRecord[],
  incoming: Array<{
    student_id: string;
    title: string;
    url: string;
    category: ResourceCategory;
    target_exam_or_topic: string;
    summary: string;
    source_domain?: string;
    is_saved?: boolean;
  }>,
  nowIso: string = new Date().toISOString()
): { added: ResourceRecord[]; skippedDuplicates: number } {
  const seen = new Set(existing.map((r) => `${r.student_id}::${normalizeUrl(r.url)}`));
  const added: ResourceRecord[] = [];
  let skippedDuplicates = 0;

  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    const normKey = `${item.student_id}::${normalizeUrl(item.url)}`;
    if (!item.url.startsWith('http://') && !item.url.startsWith('https://')) {
      continue;
    }
    if (seen.has(normKey)) {
      skippedDuplicates += 1;
      continue;
    }
    seen.add(normKey);
    added.push({
      id: `res_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      student_id: item.student_id,
      title: item.title.trim() || extractDomain(item.url),
      url: item.url.trim(),
      category: item.category,
      target_exam_or_topic: item.target_exam_or_topic.trim() || 'General',
      summary: item.summary.trim(),
      source_domain: item.source_domain?.trim() || extractDomain(item.url),
      is_saved: item.is_saved ?? true,
      created_at: nowIso,
    });
  }

  return { added, skippedDuplicates };
}

export function shouldTriggerLearningConfetti(
  prev: LearningRecord | undefined,
  next: LearningRecord
): boolean {
  const newlyCompleted = next.status === 'COMPLETED' && (!prev || prev.status !== 'COMPLETED');
  const metTargetNow =
    next.target_score > 0 &&
    next.score_or_progress_pct >= next.target_score &&
    (!prev || prev.score_or_progress_pct < prev.target_score);
  return newlyCompleted || metTargetNow;
}

export function shouldTriggerAdmissionConfetti(
  prev: AdmissionRecord | undefined,
  next: AdmissionRecord
): boolean {
  const celebratoryStatus =
    next.application_status === 'SUBMITTED' || next.application_status === 'ADMITTED';
  const statusJustReached =
    celebratoryStatus && (!prev || prev.application_status !== next.application_status);
  const allChecklistDoneNow =
    areAllChecklistItemsComplete(next.checklist_json) &&
    (!prev || !areAllChecklistItemsComplete(prev.checklist_json));
  return statusJustReached || allChecklistDoneNow;
}

export function parseWeakAreas(weakAreas: string): string[] {
  if (!weakAreas || weakAreas.trim().toLowerCase() === 'none') {
    return [];
  }
  return weakAreas
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.toLowerCase() !== 'none');
}
