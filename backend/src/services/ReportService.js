const { requireProject, assertManager } = require('../domain/projectAccess');
const { buildReport } = require('../domain/report');

/**
 * FR6 — project progress report (Omar).
 * "Impure shell, pure core": this class does the side effects (load data, check access);
 * the report itself is calculated by the pure function buildReport (domain/report.js).
 */
class ReportService {
  constructor({ taskRepository, projectRepository, clock }) {
    this.taskRepository = taskRepository;
    this.projectRepository = projectRepository;
    this.clock = clock;
  }

  /**
   * requires: manager is the logged-in manager
   * effects:  returns { projectId, total, byStatus, overdue } for the project;
   *           byStatus counts add up to total; overdue = not Done and due before today
   * throws:   404 unknown project · 403 not this project's manager
   * modifies: nothing
   */
  async forProject(manager, projectId) {
    assertManager(await requireProject(this.projectRepository, projectId), manager);
    const tasks = await this.taskRepository.findByProject(projectId);
    return buildReport(projectId, tasks, this.clock.now());
  }
}

module.exports = { ReportService };
