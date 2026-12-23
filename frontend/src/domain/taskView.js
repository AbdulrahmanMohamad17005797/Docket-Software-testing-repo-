import { PRIORITY, STAGE } from './stages';
import { DAY_MS, daysUntilDue, isOverdue, startOfDayUTC } from './dates';

/* All of these work on the tasks already loaded for the open project: the API has no search or filter endpoints. */

export const defaultFilters = (user) => ({
  query: '',
  scope: 'everyone', // members can narrow to 'mine'
  assigneeId: '', // managers can narrow to one person
  statuses: [],
  priorities: [],
  groupBy: 'due',
});

// Members start on their own work: the first question is "what do I do next?"
export const initialFilters = (user) => ({ ...defaultFilters(user), scope: user.role === 'manager' ? 'everyone' : 'mine' });

export function applyFilters(tasks, filters, user) {
  const query = filters.query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (filters.scope === 'mine' && task.assigneeId !== user.id) return false;
    if (filters.assigneeId && task.assigneeId !== filters.assigneeId) return false;
    if (filters.statuses.length && !filters.statuses.includes(task.status)) return false;
    if (filters.priorities.length && !filters.priorities.includes(task.priority)) return false;
    if (query && ![task.title, task.description, task.assigneeName].some((v) => (v || '').toLowerCase().includes(query))) {
      return false;
    }
    return true;
  });
}

/** How many filters differ from the starting state (this is what "Clear" resets). */
export function activeFilterCount(filters, user) {
  const start = initialFilters(user);
  return [
    filters.query.trim() !== '',
    filters.scope !== start.scope,
    filters.assigneeId !== '',
    filters.statuses.length > 0,
    filters.priorities.length > 0,
  ].filter(Boolean).length;
}

// Soonest due first, then most important, then alphabetical: a stable, explainable order.
export const byUrgency = (a, b) =>
  new Date(a.dueDate) - new Date(b.dueDate) ||
  (PRIORITY[b.priority]?.level ?? 0) - (PRIORITY[a.priority]?.level ?? 0) ||
  a.title.localeCompare(b.title);

const DUE_GROUPS = [
  ['overdue', 'Overdue'],
  ['today', 'Today'],
  ['week', 'Next 7 days'],
  ['later', 'Later'],
  ['done', 'Done'],
];

function dueBucket(task, now) {
  if (task.status === 'Done') return 'done';
  const days = daysUntilDue(task, now);
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  return days <= 7 ? 'week' : 'later';
}

/** Groups already-filtered tasks. Empty groups are left out. */
export function groupTasks(tasks, groupBy, now = new Date()) {
  const sorted = [...tasks].sort(byUrgency);

  if (groupBy === 'stage') {
    return ['To Do', 'In Progress', 'Done']
      .map((status) => ({ key: status, label: status === 'In Progress' ? 'In progress' : status, tasks: sorted.filter((t) => t.status === status) }))
      .filter((group) => group.tasks.length);
  }

  if (groupBy === 'person') {
    const names = [...new Set(sorted.map((t) => t.assigneeName))].sort((a, b) => a.localeCompare(b));
    return names.map((name) => ({ key: name, label: name, tasks: sorted.filter((t) => t.assigneeName === name) }));
  }

  return DUE_GROUPS
    .map(([key, label]) => ({ key, label, tasks: sorted.filter((t) => dueBucket(t, now) === key) }))
    .filter((group) => group.tasks.length);
}

/** Open and late counts for the page summary. */
export function summarize(tasks, now = new Date()) {
  return {
    open: tasks.filter((t) => t.status !== 'Done').length,
    late: tasks.filter((t) => isOverdue(t, now)).length,
  };
}

/** v2 — counts of finished tasks per UTC day for the last 7 days (oldest first), for the report's small bar chart. */
export function completionsByDay(tasks, now = new Date()) {
  const today = startOfDayUTC(now);
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getTime() - (6 - index) * DAY_MS);
    return { date: date.toISOString().slice(0, 10), label: weekday.format(date), count: 0 };
  });
  const byDate = new Map(days.map((day) => [day.date, day]));
  for (const task of tasks) {
    if (task.status !== 'Done' || !task.completedAt) continue;
    const key = startOfDayUTC(new Date(task.completedAt)).toISOString().slice(0, 10);
    const day = byDate.get(key);
    if (day) day.count += 1;
  }
  return days;
}

/** v2 — stage shares for the report's completion ring: [{ status, slug, count, share }] plus total. */
export function stageBreakdown(byStatus = {}) {
  const counts = Object.values(STAGE).map((stage) => ({ status: stage.status, slug: stage.slug, count: byStatus[stage.status] ?? 0 }));
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  return { total, stages: counts.map((item) => ({ ...item, share: total ? Math.round((item.count / total) * 100) : 0 })) };
}

/** v2 — the unfinished blockers of a task (same rule as the backend's hard block). */
export function blockingTasks(task, tasks) {
  const ids = task.blockedBy ?? [];
  if (!ids.length) return [];
  const byId = new Map(tasks.map((item) => [item.id, item]));
  return ids.map((id) => byId.get(id)).filter((item) => item && item.status !== 'Done');
}

/**
 * v3 — the project's condition as a sequence of one beat per task, ordered from pressure to resolution:
 * overdue, blocked, in progress, to do, done. Pure and deterministic; it never invents a metric.
 * The beat heights and hollow blocked marks are rendered by ProjectPulse.
 */
export function projectPulse(tasks, now = new Date()) {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const isBlockedNow = (task) =>
    task.status !== 'Done' && (task.blockedBy ?? []).some((id) => {
      const blocker = byId.get(id);
      return blocker && blocker.status !== 'Done';
    });

  const stats = { open: 0, late: 0, blocked: 0, done: 0 };
  const beats = tasks.map((task) => {
    const done = task.status === 'Done';
    const late = isOverdue(task, now);
    const blocked = isBlockedNow(task);
    if (done) {
      stats.done += 1;
    } else {
      stats.open += 1;
      if (late) stats.late += 1;
      if (blocked) stats.blocked += 1;
    }
    const tone = done ? 'done' : late ? 'late' : task.status === 'In Progress' ? 'doing' : 'todo';
    const rank = done ? 4 : late ? 0 : blocked ? 1 : task.status === 'In Progress' ? 2 : 3;
    const due = new Date(task.dueDate).getTime() || 0;
    return { id: task.id, tone, blocked, rank, due, title: task.title ?? '' };
  }).sort((a, b) => a.rank - b.rank || a.due - b.due || a.title.localeCompare(b.title) || String(a.id).localeCompare(String(b.id)));

  return {
    beats: beats.map(({ id, tone, blocked }) => ({ id, tone, blocked })),
    ...stats,
    total: tasks.length,
  };
}

/** v2 — can this task move forward right now? (the backend still enforces it) */
export const isBlocked = (task, tasks) => blockingTasks(task, tasks).length > 0;

/** Who is carrying what: derived from the loaded tasks, so it always agrees with the board. */
export function workloadByPerson(tasks, now = new Date()) {
  const people = new Map();
  for (const task of tasks) {
    const row = people.get(task.assigneeId) ?? { assigneeId: task.assigneeId, name: task.assigneeName, todo: 0, doing: 0, done: 0, late: 0 };
    if (task.status === 'To Do') row.todo += 1;
    else if (task.status === 'In Progress') row.doing += 1;
    else row.done += 1;
    if (isOverdue(task, now)) row.late += 1;
    people.set(task.assigneeId, row);
  }
  return [...people.values()]
    .map((row) => ({ ...row, open: row.todo + row.doing }))
    .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
}
