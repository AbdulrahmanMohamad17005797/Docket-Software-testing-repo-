const { ACTIVITY_TYPES } = require('../domain/constants');
const { NotFoundError } = require('../domain/errors');
const { requireProject, assertCanAccess } = require('../domain/projectAccess');
const { createActivity } = require('../domain/activityFactory');
const { TASK_EVENTS } = require('./TaskEventBus');

/**
 * v2 — activity timeline.
 * OBSERVER side of the Observer pattern (like NotificationService): listens to task events and stores
 * a readable history entry for each one. TaskService and the other subjects do not know this exists.
 */
class ActivityService {
  constructor({ activityRepository, taskRepository, projectRepository, clock }) {
    this.activityRepository = activityRepository;
    this.taskRepository = taskRepository;
    this.projectRepository = projectRepository;
    this.clock = clock;
  }

  /**
   * Registers this service as an observer of every task event that should appear in the timeline.
   *
   * requires: eventBus is a TaskEventBus
   * effects:  from now on each published task event stores one activity entry
   * modifies: the event bus's listener list
   */
  subscribeTo(eventBus) {
    eventBus.subscribe(TASK_EVENTS.ASSIGNED, ({ task, actor }) => this.#record({
      type: ACTIVITY_TYPES.ASSIGNED, task, actor,
    }));
    eventBus.subscribe(TASK_EVENTS.RECURRING_CREATED, ({ task }) => this.#record({
      type: ACTIVITY_TYPES.RECURRING_CREATED, task,
    }));
    eventBus.subscribe(TASK_EVENTS.STATUS_CHANGED, ({ task, actor, status }) => this.#record({
      type: ACTIVITY_TYPES.STATUS_CHANGED, task, actor, status,
    }));
    eventBus.subscribe(TASK_EVENTS.REOPENED, ({ task, actor }) => this.#record({
      type: ACTIVITY_TYPES.REOPENED, task, actor,
    }));
    eventBus.subscribe(TASK_EVENTS.DEPENDENCIES_CHANGED, ({ task, actor }) => this.#record({
      type: ACTIVITY_TYPES.DEPENDENCIES_CHANGED, task, actor,
    }));
  }

  /**
   * requires: user is the logged-in user
   * effects:  returns the task's activity, oldest first
   * throws:   404 unknown task · 403 not in the task's project
   * modifies: nothing
   */
  async listForTask(user, taskId) {
    const task = await this.taskRepository.findById(taskId);
    if (!task) throw new NotFoundError('Task not found');
    assertCanAccess(await requireProject(this.projectRepository, task.projectId), user);
    return this.activityRepository.findByTask(taskId);
  }

  #record(details) {
    return this.activityRepository.create(createActivity({ ...details, now: this.clock.now() }));
  }
}

module.exports = { ActivityService };
