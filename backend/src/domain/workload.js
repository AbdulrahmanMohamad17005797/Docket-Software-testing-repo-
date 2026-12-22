const { STATUS } = require('./constants');
const { addDays, startOfDayUTC } = require('./dates');

/*
 * v2 — per-member workload as a PURE function (pure core, impure shell like report.js).
 * Same project members + tasks + now → same numbers; the input arrays are never modified.
 */

const emptyRow = (assigneeId, name) => ({
  assigneeId,
  name,
  todo: 0,
  doing: 0,
  done: 0,
  open: 0,
  late: 0,
  dueSoon: 0,
  completedLast7Days: 0,
});

const asDate = (value) => (value instanceof Date ? value : new Date(value));

/**
 * requires: projectId is a string; members = [{ id, name }]; tasks all belong to the project;
 *           now is a Date
 * effects:  returns { projectId, members: [{ assigneeId, name, todo, doing, done, open, late, dueSoon,
 *           completedLast7Days }], totals: { open, late, done, dueSoon } }
 *           - open = todo + doing; late = not Done and due before today (UTC day)
 *           - dueSoon = not Done and due from today through the next 7 days inclusive
 *           - completedLast7Days = Done with completedAt in the last 7 days
 *           - members are ordered by open desc, then late desc, then name; members with no tasks still appear
 *             and tasks of a former member are kept under a row named after the task's assigneeName
 * modifies: nothing (pure)
 */
function buildWorkload(projectId, members, tasks, now) {
  const today = startOfDayUTC(now);
  const dueLimit = addDays(today, 7);
  const finishedSince = addDays(now, -7);
  const rows = new Map();
  for (const member of members) rows.set(member.id, emptyRow(member.id, member.name));

  for (const task of tasks) {
    let row = rows.get(task.assigneeId);
    if (!row) {
      row = emptyRow(task.assigneeId, task.assigneeName ?? 'Unknown');
      rows.set(task.assigneeId, row);
    }
    if (task.status === STATUS.TODO) {
      row.todo += 1;
      row.open += 1;
    } else if (task.status === STATUS.IN_PROGRESS) {
      row.doing += 1;
      row.open += 1;
    } else if (task.status === STATUS.DONE) {
      row.done += 1;
      const completedAt = task.completedAt ? asDate(task.completedAt) : null;
      if (completedAt && completedAt >= finishedSince) row.completedLast7Days += 1;
    }

    if (task.status !== STATUS.DONE) {
      const dueDate = asDate(task.dueDate);
      if (dueDate < today) row.late += 1;
      else if (dueDate <= dueLimit) row.dueSoon += 1;
    }
  }

  const list = [...rows.values()].sort(
    (a, b) => b.open - a.open || b.late - a.late || a.name.localeCompare(b.name),
  );
  const totals = list.reduce(
    (sum, row) => ({
      open: sum.open + row.open,
      late: sum.late + row.late,
      done: sum.done + row.done,
      dueSoon: sum.dueSoon + row.dueSoon,
    }),
    { open: 0, late: 0, done: 0, dueSoon: 0 },
  );
  return { projectId, members: list, totals };
}

module.exports = { buildWorkload };
