/*
 * Fixed values used across the whole system, written once (DRY).
 * Object.freeze makes them IMMUTABLE (Lecture 3): no code can change them while the app runs.
 */

const ROLES = Object.freeze({ MANAGER: 'manager', MEMBER: 'member' });

const STATUS = Object.freeze({ TODO: 'To Do', IN_PROGRESS: 'In Progress', DONE: 'Done' });

const PRIORITIES = Object.freeze(['low', 'medium', 'high']);
const DEFAULT_PRIORITY = 'medium';

const RECURRENCES = Object.freeze(['none', 'daily', 'weekly']);
const NO_RECURRENCE = 'none';

const NOTIFICATION_TYPES = Object.freeze({
  ASSIGNED: 'assigned',
  RECURRING_CREATED: 'recurringCreated',
  STATUS_CHANGED: 'statusChanged',
});

const ACTIVITY_TYPES = Object.freeze({
  ASSIGNED: 'assigned',
  RECURRING_CREATED: 'recurringCreated',
  STATUS_CHANGED: 'statusChanged',
  REOPENED: 'reopened',
  DEPENDENCIES_CHANGED: 'dependenciesChanged',
});

module.exports = {
  ROLES, STATUS, PRIORITIES, DEFAULT_PRIORITY, RECURRENCES, NO_RECURRENCE, NOTIFICATION_TYPES, ACTIVITY_TYPES,
};
