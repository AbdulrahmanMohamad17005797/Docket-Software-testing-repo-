const { requireProject, assertManager } = require('../domain/projectAccess');
const { buildWorkload } = require('../domain/workload');

/**
 * v2 — per-member workload view (manager only, like the FR6 report).
 * "Impure shell, pure core": loads the project and tasks, then delegates to buildWorkload.
 */
class WorkloadService {
  constructor({ taskRepository, projectRepository, clock }) {
    this.taskRepository = taskRepository;
    this.projectRepository = projectRepository;
    this.clock = clock;
  }

  /**
   * requires: manager is the logged-in manager
   * effects:  returns the workload ledger for the project's members
   * throws:   404 unknown project · 403 not this project's manager
   * modifies: nothing
   */
  async forProject(manager, projectId) {
    const project = await requireProject(this.projectRepository, projectId);
    assertManager(project, manager);
    const tasks = await this.taskRepository.findByProject(projectId);
    return buildWorkload(projectId, project.members, tasks, this.clock.now());
  }
}

module.exports = { WorkloadService };
