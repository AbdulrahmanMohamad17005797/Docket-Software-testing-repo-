/**
 * The product's one rule: every task is in one of three stages, and its assignee moves it one step forward.
 * (Mirrors the backend's status rules; the API enforces them again.)
 */
export const STAGES = [
  { status: 'To Do', label: 'To Do', next: 'In Progress', verb: 'Start', slug: 'todo' },
  { status: 'In Progress', label: 'In progress', next: 'Done', verb: 'Finish', slug: 'doing' },
  { status: 'Done', label: 'Done', next: null, verb: null, slug: 'done' },
];

export const STAGE = Object.fromEntries(STAGES.map((stage) => [stage.status, stage]));

export const PRIORITIES = [
  { value: 'low', label: 'Low', level: 1 },
  { value: 'medium', label: 'Medium', level: 2 },
  { value: 'high', label: 'High', level: 3 },
];
export const PRIORITY = Object.fromEntries(PRIORITIES.map((p) => [p.value, p]));

export const RECURRENCES = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Every week' },
];
export const RECURRENCE = Object.fromEntries(RECURRENCES.map((r) => [r.value, r]));

export const NOTIFICATION_LABEL = {
  assigned: 'Assigned to you',
  statusChanged: 'Status change',
  recurringCreated: 'Recurring task',
};
