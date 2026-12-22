const { ROLES, STATUS } = require('../domain/constants');
const { requireProject, findMember, assertCanAccess, assertManager } = require('../domain/projectAccess');
const { ValidationError, ForbiddenError, NotFoundError } = require('../domain/errors');
const { validateNewTask, validateTaskChanges } = require('../domain/taskValidation');
const { isValidTransition, isCompleted } = require('../domain/statusRules');
const { assertValidRecurrence } = require('../domain/recurrence');
const { wouldCreateCycle, blockingTasks } = require('../domain/dependencies');
const { TASK_EVENTS } = require('./TaskEventBus');

/**
 * Everything that happens to a task.
 * Subject side of the Observer pattern: it publishes task events and does not know who listens.
 * Owners: Omar (reading, Phase 1) · Abdulrahman (FR1) · Hassan (FR2) · Zeyad (FR5).
 */
class TaskService {
  constructor({ taskRepository, projectRepository, eventBus, clock }) {
    this.taskRepository = taskRepository;
    this.projectRepository = projectRepository;
    this.eventBus = eventBus;
    this.clock = clock;
  }

  // ───────────── Omar, Phase 1: reading projects and tasks ─────────────

  /**
   * requires: user is the logged-in user
   * effects:  returns the projects the user manages (manager) or belongs to (member)
   * modifies: nothing
   */
  listProjects(user) {
    return user.role === ROLES.MANAGER
      ? this.projectRepository.findByManager(user.id)
      : this.projectRepository.findByMember(user.id);
  }

  /**
   * requires: user is the logged-in user
   * effects:  returns the project's tasks, oldest first
   * throws:   NotFoundError (404) unknown project · ForbiddenError (403) not in the project
   * modifies: nothing
   */
  async listByProject(user, projectId) {
    assertCanAccess(await requireProject(this.projectRepository, projectId), user);
    return this.taskRepository.findByProject(projectId);
  }

  // ───────────── Abdulrahman, Phase 2: FR1 create and assign, delete ─────────────

  /**
   * FR1 — the manager creates a task and assigns it to a project member.
   *
   * requires: manager is the logged-in manager; input = { projectId, title, dueDate, assigneeId,
   *           description?, priority?, recurrence? }
   * effects:  saves a new task with status "To Do", publishes TASK_EVENTS.ASSIGNED, returns the task
   * throws:   404 unknown project · 403 not this project's manager ·
   *           400 missing title, bad/past due date, bad priority/recurrence, assignee not in the project
   * modifies: tasks collection (+ notifications, through the observer)
   */
  async create(manager, input) {
    const project = await requireProject(this.projectRepository, input.projectId);
    assertManager(project, manager);
    const fields = validateNewTask(input, this.clock.now());
    const assignee = this.#requireAssignee(project, input.assigneeId);

    const task = await this.taskRepository.create({
      title: fields.title,
      description: fields.description,
      projectId: project.id,
      assigneeId: assignee.id,
      assigneeName: assignee.name,
      createdBy: manager.id,
      status: STATUS.TODO,
      completedAt: null,
      blockedBy: [],
      priority: fields.priority,
      dueDate: fields.dueDate,
      recurrence: fields.recurrence,
      nextCopyCreated: false,
      createdAt: this.clock.now(),
    });

    await this.eventBus.publish(TASK_EVENTS.ASSIGNED, { task, actor: manager });
    return task;
  }

  /**
   * NFR1 lists deleting a task as a manager-only action.
   *
   * requires: manager is the logged-in manager
   * effects:  the task no longer exists
   * throws:   404 unknown task · 403 not this project's manager
   * modifies: tasks collection
   */
  async remove(manager, taskId) {
    const task = await this.#requireManagedTask(manager, taskId);
    await this.taskRepository.delete(task.id);

    // Keep dependents consistent: the deleted task can no longer block anything.
    const dependents = (await this.taskRepository.findByProject(task.projectId))
      .filter((other) => (other.blockedBy ?? []).includes(task.id));
    for (const dependent of dependents) {
      await this.taskRepository.update(dependent.id, {
        blockedBy: dependent.blockedBy.filter((id) => id !== task.id),
      });
    }
  }

  // ───────────── Milestone 3: FR7 edit and reassign ─────────────

  /**
   * FR7 — the manager edits a task's details or reassigns it.
   *
   * requires: manager is the logged-in manager; input has any of { title, description, dueDate, priority, assigneeId }
   * effects:  saves only the sent fields and returns the updated task; if the assignee changed,
   *           publishes TASK_EVENTS.ASSIGNED so the new assignee is notified (one notification)
   * throws:   404 unknown task · 403 not this project's manager ·
   *           400 Done task, invalid field, nothing to change, assignee not in the project
   * modifies: the task (+ notifications, through the observer)
   */
  async update(manager, taskId, input) {
    const task = await this.#requireTask(taskId);
    const project = await requireProject(this.projectRepository, task.projectId);
    assertManager(project, manager);
    if (task.status === STATUS.DONE) throw new ValidationError('A finished task cannot be edited');

    const changes = validateTaskChanges(input, this.clock.now());
    if (changes.assigneeId) {
      changes.assigneeName = this.#requireAssignee(project, changes.assigneeId).name;
    }

    const updated = await this.taskRepository.update(task.id, changes);
    if (updated.assigneeId !== task.assigneeId) {
      await this.eventBus.publish(TASK_EVENTS.ASSIGNED, { task: updated, actor: manager });
    }
    return updated;
  }

  // ───────────── Hassan, Phase 2: FR2 status flow ─────────────

  /**
   * FR2 — the assignee moves a task one step forward.
   *
   * requires: user is the logged-in user
   * effects:  saves the new status, publishes TASK_EVENTS.STATUS_CHANGED, returns the updated task
   * throws:   404 unknown task · 403 not the assignee · 400 not the next step (e.g. To Do → Done)
   * modifies: the task's status (+ notifications, through the observer)
   */
  async changeStatus(user, taskId, newStatus) {
    const task = await this.#requireTask(taskId);
    if (task.assigneeId !== user.id) throw new ForbiddenError('Only the assignee can change the status');
    if (!isValidTransition(task.status, newStatus)) {
      throw new ValidationError(`A task cannot move from "${task.status}" to "${newStatus}"`);
    }

    // v2 — hard block: a task cannot start (or finish) while any blocker is not Done.
    const projectTasks = await this.taskRepository.findByProject(task.projectId);
    const openBlockers = blockingTasks(task, projectTasks);
    if (openBlockers.length) {
      throw new ValidationError(`This task is blocked by unfinished work: ${openBlockers.map((item) => item.title).join(', ')}`);
    }

    const updated = await this.taskRepository.update(task.id, {
      status: newStatus,
      completedAt: isCompleted(newStatus) ? this.clock.now() : null,
    });
    await this.eventBus.publish(TASK_EVENTS.STATUS_CHANGED, { task: updated, actor: user, status: newStatus });
    return updated;
  }

  /**
   * v2 — reopen a finished task (the assignee or the project's manager).
   * The one-way status endpoint stays one-way; this is the only way back from Done.
   *
   * requires: user is the logged-in user
   * effects:  moves a Done task back to In Progress, clears completedAt,
   *           publishes TASK_EVENTS.REOPENED, returns the updated task
   * throws:   404 unknown task · 403 not the assignee and not the project's manager ·
   *           400 the task is not Done
   * modifies: the task's status and completedAt
   */
  async reopen(user, taskId) {
    const task = await this.#requireTask(taskId);
    if (task.assigneeId !== user.id) {
      assertManager(await requireProject(this.projectRepository, task.projectId), user);
    }
    if (!isCompleted(task.status)) throw new ValidationError('Only a finished task can be reopened');

    const updated = await this.taskRepository.update(task.id, {
      status: STATUS.IN_PROGRESS,
      completedAt: null,
    });
    await this.eventBus.publish(TASK_EVENTS.REOPENED, { task: updated, actor: user });
    return updated;
  }

  // ───────────── v2: task dependencies ─────────────

  /**
   * v2 — the manager sets which tasks must finish before this one can start.
   *
   * requires: manager is the logged-in manager; blockedBy is an array of task ids in the same project
   * effects:  saves the cleaned list (duplicates removed), publishes TASK_EVENTS.DEPENDENCIES_CHANGED,
   *           returns the updated task
   * throws:   404 unknown task · 403 not this project's manager ·
   *           400 not a list of ids, the task itself, a task outside the project, or a cycle
   * modifies: the task's blockedBy
   */
  async setDependencies(manager, taskId, blockedBy) {
    const task = await this.#requireManagedTask(manager, taskId);
    if (!Array.isArray(blockedBy) || blockedBy.some((id) => typeof id !== 'string' || id.length === 0)) {
      throw new ValidationError('blockedBy must be a list of task ids');
    }
    const unique = [...new Set(blockedBy)];
    if (unique.includes(task.id)) throw new ValidationError('A task cannot depend on itself');

    const projectTasks = await this.taskRepository.findByProject(task.projectId);
    for (const id of unique) {
      if (!projectTasks.some((item) => item.id === id)) {
        throw new ValidationError('Every blocker must be another task in this project');
      }
    }
    if (wouldCreateCycle(projectTasks, task.id, unique)) {
      throw new ValidationError('Dependencies cannot form a cycle');
    }

    const updated = await this.taskRepository.update(task.id, { blockedBy: unique });
    await this.eventBus.publish(TASK_EVENTS.DEPENDENCIES_CHANGED, { task: updated, actor: manager });
    return updated;
  }

  // ───────────── Zeyad, Phase 2: FR5 make a task repeat ─────────────

  /**
   * FR5 — the manager sets a task to repeat daily or weekly (or stops it with "none").
   * The "next copy already created" flag is NOT reset, so changing the rule never makes a duplicate copy.
   *
   * requires: manager is the logged-in manager
   * effects:  saves the new recurrence and returns the updated task
   * throws:   404 unknown task · 403 not this project's manager · 400 unknown recurrence
   * modifies: the task's recurrence field
   */
  async setRecurrence(manager, taskId, recurrence) {
    const task = await this.#requireManagedTask(manager, taskId);
    assertValidRecurrence(recurrence);
    return this.taskRepository.update(task.id, { recurrence });
  }

  // ───────────── Omar, Phase 1: private helpers used by the methods above (DRY) ─────────────

  async #requireTask(taskId) {
    const task = await this.taskRepository.findById(taskId);
    if (!task) throw new NotFoundError('Task not found');
    return task;
  }

  #requireAssignee(project, assigneeId) {
    const assignee = findMember(project, assigneeId);
    if (!assignee) throw new ValidationError('Assignee must be a member of the project');
    return assignee;
  }

  async #requireManagedTask(manager, taskId) {
    const task = await this.#requireTask(taskId);
    assertManager(await requireProject(this.projectRepository, task.projectId), manager);
    return task;
  }
}

module.exports = { TaskService };
