const { ACTIVITY_TYPES } = require('./constants');

/*
 * v2 — Factory + pattern matching for the activity timeline (same shape as notificationFactory).
 * An activity entry is self-contained: it keeps the actor's name and the task's project at the time of
 * the event, so the history stays readable even after a rename, reassignment or deletion.
 */

const actorNameOf = (actor) => actor?.name ?? 'System';

const SUMMARY_BUILDERS = Object.freeze({
  [ACTIVITY_TYPES.ASSIGNED]: ({ task, actor }) => `${actorNameOf(actor)} assigned "${task.title}" to ${task.assigneeName}`,
  [ACTIVITY_TYPES.RECURRING_CREATED]: ({ task }) => `Recurring task "${task.title}" was created`,
  [ACTIVITY_TYPES.STATUS_CHANGED]: ({ task, actor, status }) => `${actorNameOf(actor)} moved "${task.title}" to ${status}`,
  [ACTIVITY_TYPES.REOPENED]: ({ task, actor }) => `${actorNameOf(actor)} reopened "${task.title}"`,
  [ACTIVITY_TYPES.DEPENDENCIES_CHANGED]: ({ task, actor }) => `${actorNameOf(actor)} updated dependencies for "${task.title}"`,
});

/**
 * Simple Factory: creates the activity object for a given type.
 *
 * requires: details.type is one of ACTIVITY_TYPES; details.task (id, projectId, title) and details.now are set;
 *           STATUS_CHANGED also needs details.status; actor is optional
 * effects:  returns a NEW activity entry ready to be saved
 * throws:   Error for an unknown type (fail fast)
 * modifies: nothing (pure)
 */
function createActivity(details) {
  const buildSummary = SUMMARY_BUILDERS[details.type];
  if (!buildSummary) throw new Error(`Unknown activity type "${details.type}"`);

  return {
    taskId: details.task.id,
    projectId: details.task.projectId,
    actorId: details.actor?.id ?? null,
    actorName: actorNameOf(details.actor),
    type: details.type,
    summary: buildSummary(details),
    createdAt: details.now,
  };
}

module.exports = { createActivity };
