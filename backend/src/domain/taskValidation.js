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

module.exports = { normalizeTaskInput, validateNewTask };
