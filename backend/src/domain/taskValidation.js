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

/*
 * The rules shared by creating (FR1) and editing (FR7) a task, written once (DRY).
 * Each rule checks one cleaned value and fails fast with a 400.
 */
const assertTitle = (title) => { if (!title) throw new ValidationError('Title is required'); };
const assertDueDate = (dueDate, now) => {
  if (!dueDate) throw new ValidationError('A valid due date is required');
  if (dueDate < startOfDayUTC(now)) throw new ValidationError('Due date cannot be in the past');
};
const assertPriority = (priority) => {
  if (!PRIORITIES.includes(priority)) throw new ValidationError('Priority must be low, medium or high');
};
const assertAssignee = (assigneeId) => { if (!assigneeId) throw new ValidationError('Assignee is required'); };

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

  assertTitle(task.title);
  assertDueDate(task.dueDate, now);
  assertPriority(task.priority);
  if (!RECURRENCES.includes(task.recurrence)) throw new ValidationError('Recurrence must be none, daily or weekly');

  return task;
}

/*
 * FR7: each editable field = how to clean it + which rule it must pass.
 * A table instead of five if-blocks (declarative); adding an editable field is one new line.
 */
const EDITABLE_FIELDS = Object.freeze({
  title: { clean: (value) => String(value ?? '').trim(), check: assertTitle },
  description: { clean: (value) => String(value ?? '').trim(), check: () => {} },
  dueDate: { clean: parseDate, check: assertDueDate },
  priority: { clean: (value) => value, check: assertPriority },
  assigneeId: { clean: (value) => String(value ?? ''), check: assertAssignee },
});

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
  const sentFields = Object.keys(EDITABLE_FIELDS).filter((field) => field in input);
  if (sentFields.length === 0) throw new ValidationError('Nothing to change');

  return Object.fromEntries(sentFields.map((field) => {
    const { clean, check } = EDITABLE_FIELDS[field];
    const value = clean(input[field]);
    check(value, now);
    return [field, value];
  }));
}

module.exports = { normalizeTaskInput, validateNewTask, validateTaskChanges };
