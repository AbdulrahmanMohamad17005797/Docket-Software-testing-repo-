const { NOTIFICATION_TYPES } = require('./constants');

/*
 * FACTORY pattern (Lab 5, creational) + PATTERN MATCHING (Lecture 4, Lab 4) — FR4.
 *
 * Every notification is built here, in one place, instead of each service building its own
 * object and wording (DRY). The factory picks the builder that matches the notification type;
 * each builder destructures exactly the fields it needs.
 */

// Pattern matching with an object lookup + destructuring instead of an if / else-if chain.
const MESSAGE_BUILDERS = Object.freeze({
  [NOTIFICATION_TYPES.ASSIGNED]: ({ task }) => `You were assigned "${task.title}"`,
  [NOTIFICATION_TYPES.RECURRING_CREATED]: ({ task }) => `Recurring task "${task.title}" was created`,
  [NOTIFICATION_TYPES.STATUS_CHANGED]: ({ task, actor, status }) => `${actor.name} moved "${task.title}" to ${status}`,
});

/**
 * Simple Factory: creates the notification object for a given type.
 *
 * requires: details.type is one of NOTIFICATION_TYPES; details.recipientId, details.task (id, title)
 *           and details.now are set; STATUS_CHANGED also needs details.actor and details.status
 * effects:  returns a NEW unread notification object ready to be saved
 * throws:   Error for an unknown type (fail fast)
 * modifies: nothing (pure)
 */
function createNotification(details) {
  const buildMessage = MESSAGE_BUILDERS[details.type];
  if (!buildMessage) throw new Error(`Unknown notification type "${details.type}"`);

  return {
    userId: details.recipientId,
    taskId: details.task.id,
    type: details.type,
    message: buildMessage(details),
    isRead: false,
    createdAt: details.now,
  };
}

module.exports = { createNotification };
