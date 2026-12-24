import type { AgentId } from '../types/contracts';

export interface AgentMeta {
  id: AgentId;
  label: string;
  shortLabel: string;
  hex: string;
  badgeClasses: string;
  ringClass: string;
  description: string;
}

export const AGENT_META: Record<AgentId, AgentMeta> = {
  orchestrator: {
    id: 'orchestrator',
    label: 'Orchestrator',
    shortLabel: 'Orchestrator',
    hex: '#6366F1',
    badgeClasses:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/80',
    ringClass: 'ring-indigo-500/40',
    description: 'Classifies student intent and coordinates multi-agent execution order.',
  },
  resource_discovery: {
    id: 'resource_discovery',
    label: 'Resource Discovery',
    shortLabel: 'Resources',
    hex: '#0EA5E9',
    badgeClasses:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/80',
    ringClass: 'ring-sky-500/40',
    description: 'Discovers verified prep materials and scholarships via Google Search Grounding.',
  },
  learning_tracking: {
    id: 'learning_tracking',
    label: 'Learning Tracking',
    shortLabel: 'Learning',
    hex: '#10B981',
    badgeClasses:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80',
    ringClass: 'ring-emerald-500/40',
    description: 'Logs mock scores, weak areas, topic completions, and study plans.',
  },
  admission_tracking: {
    id: 'admission_tracking',
    label: 'Admission Tracking',
    shortLabel: 'Admissions',
    hex: '#F59E0B',
    badgeClasses:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80',
    ringClass: 'ring-amber-500/40',
    description: 'Manages target universities, deadlines, statuses, and application checklists.',
  },
  advisory: {
    id: 'advisory',
    label: 'Advisory Agent',
    shortLabel: 'Advisory',
    hex: '#8B5CF6',
    badgeClasses:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/80',
    ringClass: 'ring-violet-500/40',
    description: 'Read-only strategic advisor grounded in your exact profile, scores, and deadlines.',
  },
};
