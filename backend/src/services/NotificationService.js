const { ForbiddenError, NotFoundError } = require('../domain/errors');
const { NOTIFICATION_TYPES } = require('../domain/constants');
const { createNotification } = require('../domain/notificationFactory');
const { TASK_EVENTS } = require('./TaskEventBus');

/**
 * FR4 — in-app notifications (Kirolous).
 * OBSERVER side of the Observer pattern: listens to task events and stores notifications
 * through NotificationRepository (layer rule: service → repository → database).
 */
class NotificationService {
  constructor({ notificationRepository, clock }) {
    this.notificationRepository = notificationRepository;
    this.clock = clock;
  }

  /**
   * Registers this service as an observer of the task events it cares about.
   *
   * requires: eventBus is a TaskEventBus
   * effects:  from now on: assigning a task notifies the assignee, a recurring copy notifies the assignee,
   *           and a status change notifies the manager who created the task
   * modifies: the event bus's listener list
   */
  subscribeTo(eventBus) {
    eventBus.subscribe(TASK_EVENTS.ASSIGNED, ({ task }) => this.#store({
      type: NOTIFICATION_TYPES.ASSIGNED, recipientId: task.assigneeId, task,
    }));
    eventBus.subscribe(TASK_EVENTS.RECURRING_CREATED, ({ task }) => this.#store({
      type: NOTIFICATION_TYPES.RECURRING_CREATED, recipientId: task.assigneeId, task,
    }));
    eventBus.subscribe(TASK_EVENTS.STATUS_CHANGED, ({ task, actor, status }) => this.#store({
      type: NOTIFICATION_TYPES.STATUS_CHANGED, recipientId: task.createdBy, task, actor, status,
    }));
  }

  /**
   * requires: user is the logged-in user
   * effects:  returns the user's notifications, newest first
   * modifies: nothing
   */
  listFor(user) {
    return this.notificationRepository.findByUser(user.id);
  }

  /**
   * requires: user is the logged-in user
   * effects:  returns the notification with isRead = true
   * throws:   404 if it does not exist · 403 if it belongs to someone else
   * modifies: that notification's isRead flag
   */
  async markRead(user, notificationId) {
    const notification = await this.notificationRepository.findById(notificationId);
    if (!notification) throw new NotFoundError('Notification not found');
    if (notification.userId !== user.id) throw new ForbiddenError('This notification is not yours');
    return this.notificationRepository.markRead(notificationId);
  }

  #store(details) {
    return this.notificationRepository.create(createNotification({ ...details, now: this.clock.now() }));
  }
}

module.exports = { NotificationService };
