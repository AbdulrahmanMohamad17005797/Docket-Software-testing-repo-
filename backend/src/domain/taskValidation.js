const { PRIORITIES, DEFAULT_PRIORITY, RECURRENCES, NO_RECURRENCE } = require('./constants');
const { parseDate, startOfDayUTC } = require('./dates');
const { ValidationError } = require('./errors');
const { pipe } = require('./functional');

/*
 * FR1 input checks.
 * - The raw request body is cleaned by a PIPELINE of small pure functions (Lecture 3, composition).
 * - The checks use GUARD CLAUSES / FAIL FAST (Lab 2): each bad case stops at once,
 *   so there is no deep if / else nesting.
 */

const trimText = (input) => ({
  ...input,
  title: String(input.title ?? '').trim(),
  description: String(input.description ?? '').trim(),
});

const applyDefaults = (input) => ({
  ...input,
  priority: input.priority || DEFAULT_PRIORITY,
  recurrence: input.recurrence || NO_RECURRENCE,
});

const parseDueDate = (input) => ({ ...input, dueDate: parseDate(input.dueDate) });

/**
 * requires: nothing
 * effects:  returns a NEW, cleaned copy of the raw task input
 * modifies: nothing (pure; the caller's object is left as it was)
 */
const normalizeTaskInput = pipe(trimText, applyDefaults, parseDueDate);

/**
 * FR1 acceptance criteria: a missing title, a past due date, or an unknown priority/recurrence is rejected (400).
 *
 * requires: input is the raw request body; now is a Date
 * effects:  returns the cleaned input { title, description, priority, recurrence, dueDate, ... } if every rule passes
 * throws:   ValidationError (400) for the first rule that fails
 * modifies: nothing
 */
function validateNewTask(input, now) {
  const task = normalizeTaskInput(input);

  if (!task.title) throw new ValidationError('Title is required');
  if (!task.dueDate) throw new ValidationError('A valid due date is required');
  if (task.dueDate < startOfDayUTC(now)) throw new ValidationError('Due date cannot be in the past');
  if (!PRIORITIES.includes(task.priority)) throw new ValidationError('Priority must be low, medium or high');
  if (!RECURRENCES.includes(task.recurrence)) throw new ValidationError('Recurrence must be none, daily or weekly');

  return task;
}

/**
 * FR7 — checks the changes a manager sends when editing a task.
 * Only the fields that are sent are checked and returned; status, recurrence and project cannot change here.
 *
 * requires: input is the raw request body; now is a Date
 * effects:  returns a NEW object with only the cleaned editable fields that were sent
 * throws:   ValidationError (400) for the first rule that fails, or when nothing editable was sent
 * modifies: nothing
 */
function validateTaskChanges(input, now) {
  const changes = {};

  if ('title' in input) {
    changes.title = String(input.title ?? '').trim();
    if (!changes.title) throw new ValidationError('Title is required');
  }
  if ('description' in input) {
    changes.description = String(input.description ?? '').trim();
  }
  if ('dueDate' in input) {
    changes.dueDate = parseDate(input.dueDate);
    if (!changes.dueDate) throw new ValidationError('A valid due date is required');
    if (changes.dueDate < startOfDayUTC(now)) throw new ValidationError('Due date cannot be in the past');
  }
  if ('priority' in input) {
    changes.priority = input.priority;
    if (!PRIORITIES.includes(changes.priority)) throw new ValidationError('Priority must be low, medium or high');
  }
  if ('assigneeId' in input) {
    changes.assigneeId = String(input.assigneeId ?? '');
    if (!changes.assigneeId) throw new ValidationError('Assignee is required');
  }

  if (Object.keys(changes).length === 0) throw new ValidationError('Nothing to change');
  return changes;
}

module.exports = { normalizeTaskInput, validateNewTask, validateTaskChanges };
