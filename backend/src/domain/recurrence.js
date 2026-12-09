const { addDays } = require('./dates');
const { RECURRENCES } = require('./constants');
const { ValidationError } = require('./errors');

/*
 * STRATEGY pattern (Lecture 5, behavioral) — FR5.
 * Each repeat rule is its own class with the same method, nextDueDate(date).
 * RecurrenceService only calls that method, so it never needs to know which rule it is using.
 * A new rule (e.g. monthly) = a new class + one entry in RECURRENCE_STRATEGIES (Open/Closed).
 */

class RecurrenceStrategy {
  /**
   * requires: date is a valid Date
   * effects:  returns the due date of the next occurrence after `date`
   * modifies: nothing
   */
  nextDueDate(date) {
    throw new Error('nextDueDate() must be implemented by a recurrence strategy');
  }
}

// Named instead of a magic number (Lab 4).
const DAYS_IN_WEEK = 7;

class DailyRecurrence extends RecurrenceStrategy {
  nextDueDate(date) { return addDays(date, 1); }
}

class WeeklyRecurrence extends RecurrenceStrategy {
  nextDueDate(date) { return addDays(date, DAYS_IN_WEEK); }
}

// Strategies keep no state, so one shared object of each is enough.
const RECURRENCE_STRATEGIES = Object.freeze({
  daily: new DailyRecurrence(),
  weekly: new WeeklyRecurrence(),
});

/**
 * requires: name is one of RECURRENCE_STRATEGIES' keys
 * effects:  returns the matching strategy object
 * throws:   Error for an unknown name (fail fast)
 * modifies: nothing
 */
function getRecurrenceStrategy(name) {
  const strategy = RECURRENCE_STRATEGIES[name];
  if (!strategy) throw new Error(`No recurrence strategy for "${name}"`);
  return strategy;
}

/**
 * requires: recurrence is any value
 * effects:  returns normally if recurrence is none, daily or weekly
 * throws:   ValidationError (400) otherwise (fail fast)
 * modifies: nothing
 */
function assertValidRecurrence(recurrence) {
  if (!RECURRENCES.includes(recurrence)) throw new ValidationError('Recurrence must be none, daily or weekly');
}

/**
 * RECURSION (Lecture 3): finds the first occurrence that is not before `today`.
 * Normally one step is enough (job runs on the due date → D + 1 or D + 7).
 * If the server was off for a while, it keeps stepping forward, so the new copy
 * is never created already overdue.
 *
 * Base case:      the next due date is on or after today → return it.
 * Recursive case: otherwise, step again starting from that date.
 *
 * requires: strategy.nextDueDate always moves forward in time; dueDate and today are Dates
 * effects:  returns the first strategy step after dueDate that is >= today
 * modifies: nothing (pure)
 */
function nextDueDateOnOrAfter(strategy, dueDate, today) {
  const next = strategy.nextDueDate(dueDate);
  if (next >= today) return next;
  return nextDueDateOnOrAfter(strategy, next, today);
}

module.exports = {
  RecurrenceStrategy,
  DailyRecurrence,
  WeeklyRecurrence,
  RECURRENCE_STRATEGIES,
  getRecurrenceStrategy,
  assertValidRecurrence,
  nextDueDateOnOrAfter,
};
