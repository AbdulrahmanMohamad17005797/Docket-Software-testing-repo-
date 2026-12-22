const { STATUS } = require('../domain/constants');
const { startOfDayUTC } = require('../domain/dates');
const { getRecurrenceStrategy, nextDueDateOnOrAfter } = require('../domain/recurrence');
const { TASK_EVENTS } = require('./TaskEventBus');

/**
 * FR5 — recurring tasks (Zeyad).
 *
 * createDueCopies is written IMPERATIVELY on purpose (Lecture 2, Lab 2 "choose the right style"):
 * each due task needs an ordered list of side effects — save the copy, flag the original,
 * then announce it — so an explicit step-by-step loop is the clearest way to write it.
 * WHICH date the copy gets is decided by a Strategy object (daily / weekly).
 */
class RecurrenceService {
  constructor({ taskRepository, eventBus, clock }) {
    this.taskRepository = taskRepository;
    this.eventBus = eventBus;
    this.clock = clock;
  }

  /**
   * Called by RecurrenceScheduler.
   *
   * requires: nothing
   * effects:  for every repeating task whose due date has arrived and whose next copy does not exist yet:
   *           creates one copy (To Do, same assignee, due on the next occurrence that is not in the past),
   *           flags the original so it is never copied twice, and publishes RECURRING_CREATED.
   *           Returns the new copies. Running it twice on the same day creates nothing new.
   * modifies: tasks collection (+ notifications, through the observer)
   */
  async createDueCopies() {
    const now = this.clock.now();
    const today = startOfDayUTC(now);
    const dueTasks = await this.taskRepository.findDueRecurring(now);
    const copies = [];

    for (const task of dueTasks) {
      const strategy = getRecurrenceStrategy(task.recurrence);
      const copy = await this.taskRepository.create({
        title: task.title,
        description: task.description,
        projectId: task.projectId,
        assigneeId: task.assigneeId,
        assigneeName: task.assigneeName,
        createdBy: task.createdBy,
        status: STATUS.TODO,
        completedAt: null,
        blockedBy: [],
        priority: task.priority,
        dueDate: nextDueDateOnOrAfter(strategy, task.dueDate, today),
        recurrence: task.recurrence,
        nextCopyCreated: false,
        createdAt: now,
      });
      await this.taskRepository.update(task.id, { nextCopyCreated: true });
      await this.eventBus.publish(TASK_EVENTS.RECURRING_CREATED, { task: copy });
      copies.push(copy);
    }
    return copies;
  }
}

module.exports = { RecurrenceService };
