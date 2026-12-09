const { STATUS } = require('./constants');
const { startOfDayUTC } = require('./dates');

/*
 * FR6 report as PURE functions (Lecture 3): same tasks + same date → same report.
 * No database, no clock, no side effects. ReportService does the impure part
 * (loading data, checking access) and then calls buildReport ("pure core, impure shell").
 */

/**
 * CURRIED predicate (Lab 4): hasStatus('Done')(task).
 * requires: task has a status
 * effects:  returns true when task.status equals `status`
 * modifies: nothing (pure)
 */
const hasStatus = (status) => (task) => task.status === status;

/**
 * FR6 overdue rule, CURRIED (Lab 4): isOverdueAt(now)(task).
 * Fixing `now` once gives a predicate that can be passed straight to Array.filter.
 *
 * requires: now is a Date; task has status and dueDate (Date)
 * effects:  true when the task is not Done and its due DAY is before today.
 *           A task due today is NOT overdue (it still has the rest of the day).
 * modifies: nothing (pure)
 */
const isOverdueAt = (now) => {
  const today = startOfDayUTC(now);
  return (task) => task.status !== STATUS.DONE && task.dueDate < today;
};

/**
 * requires: tasks is an array of task objects
 * effects:  returns a NEW object { 'To Do': n, 'In Progress': n, Done: n }
 * modifies: nothing — the tasks array is not changed (immutability)
 */
const countByStatus = (tasks) =>
  Object.values(STATUS).reduce(
    (counts, status) => ({ ...counts, [status]: tasks.filter(hasStatus(status)).length }),
    {},
  );

const byDueDate = (a, b) => a.dueDate - b.dueDate;

/**
 * requires: tasks is an array of tasks with dueDate (Date); now is a Date
 * effects:  returns a NEW array of the overdue tasks, oldest due date first
 * modifies: nothing — filter() already returns a new array, so sort() never touches the input
 */
const listOverdue = (tasks, now) => tasks.filter(isOverdueAt(now)).sort(byDueDate);

/**
 * requires: tasks all belong to the project with id projectId; now is a Date
 * effects:  returns { projectId, total, byStatus, overdue }, where the byStatus counts add up to total
 * modifies: nothing (pure)
 */
const buildReport = (projectId, tasks, now) => ({
  projectId,
  total: tasks.length,
  byStatus: countByStatus(tasks),
  overdue: listOverdue(tasks, now),
});

module.exports = { hasStatus, isOverdueAt, countByStatus, listOverdue, buildReport };
