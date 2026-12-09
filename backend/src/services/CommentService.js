const { requireProject, assertCanAccess } = require('../domain/projectAccess');
const { ValidationError, NotFoundError } = require('../domain/errors');

/** FR3 — comments on tasks (Mahmoud). */
class CommentService {
  constructor({ commentRepository, taskRepository, projectRepository, clock }) {
    this.commentRepository = commentRepository;
    this.taskRepository = taskRepository;
    this.projectRepository = projectRepository;
    this.clock = clock;
  }

  /**
   * requires: user is the logged-in user
   * effects:  saves the comment with the author's name and the time, and returns it
   * throws:   404 unknown task · 403 not in the task's project · 400 empty text
   * modifies: comments collection
   */
  async add(user, taskId, text) {
    await this.#assertCanAccessTask(user, taskId);
    const cleanText = String(text ?? '').trim();
    if (!cleanText) throw new ValidationError('Comment cannot be empty');
    return this.commentRepository.create({
      taskId, authorId: user.id, authorName: user.name, text: cleanText, createdAt: this.clock.now(),
    });
  }

  /**
   * requires: user is the logged-in user
   * effects:  returns the task's comments, oldest first, each with author and time
   * throws:   404 unknown task · 403 not in the task's project
   * modifies: nothing
   */
  async list(user, taskId) {
    await this.#assertCanAccessTask(user, taskId);
    return this.commentRepository.findByTask(taskId);
  }

  // DRY: both public methods need the same access check.
  async #assertCanAccessTask(user, taskId) {
    const task = await this.taskRepository.findById(taskId);
    if (!task) throw new NotFoundError('Task not found');
    assertCanAccess(await requireProject(this.projectRepository, task.projectId), user);
  }
}

module.exports = { CommentService };
