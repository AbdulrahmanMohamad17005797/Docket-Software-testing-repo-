const { AuthService } = require('./services/AuthService');
const { TaskService } = require('./services/TaskService');
const { CommentService } = require('./services/CommentService');
const { NotificationService } = require('./services/NotificationService');
const { RecurrenceService } = require('./services/RecurrenceService');
const { ReportService } = require('./services/ReportService');
const { ActivityService } = require('./services/ActivityService');
const { ShareService } = require('./services/ShareService');
const { WorkloadService } = require('./services/WorkloadService');
const { TaskEventBus } = require('./services/TaskEventBus');
const { createPasswordHasher } = require('./security/passwordHasher');
const { createTokenService } = require('./security/tokenService');

const systemClock = { now: () => new Date() };

/**
 * Composition root: the ONLY place where the concrete objects are created and connected.
 * Repositories, clock, hasher and token service are passed IN to the services (Dependency Inversion),
 * so no service depends on MongoDB, bcrypt or the real time directly.
 * The tests call this same function with in-memory repositories and a fake clock.
 *
 * requires: options.repositories has the five repositories; options.jwtSecret is a non-empty string
 * effects:  returns { services, tokenService, repositories, passwordHasher, eventBus }, observers subscribed
 * modifies: nothing outside the new objects
 */
function buildContainer(options) {
  const { repositories, jwtSecret, clock = systemClock, passwordHasher = createPasswordHasher() } = options;
  const {
    userRepository, projectRepository, taskRepository, commentRepository, notificationRepository, activityRepository,
    shareRepository,
  } = repositories;

  const tokenService = createTokenService({ secret: jwtSecret });
  const eventBus = new TaskEventBus();

  const services = {
    authService: new AuthService({ userRepository, passwordHasher, tokenService }),
    taskService: new TaskService({ taskRepository, projectRepository, eventBus, clock }),
    commentService: new CommentService({ commentRepository, taskRepository, projectRepository, clock }),
    notificationService: new NotificationService({ notificationRepository, clock }),
    recurrenceService: new RecurrenceService({ taskRepository, eventBus, clock }),
    reportService: new ReportService({ taskRepository, projectRepository, clock }),
    workloadService: new WorkloadService({ taskRepository, projectRepository, clock }),
    activityService: new ActivityService({ activityRepository, taskRepository, projectRepository, clock }),
    shareService: new ShareService({ shareRepository, projectRepository, taskRepository, clock }),
  };

  // Observers: notifications and the activity timeline react to task events.
  services.notificationService.subscribeTo(eventBus);
  services.activityService.subscribeTo(eventBus);

  return { services, tokenService, repositories, passwordHasher, eventBus };
}

module.exports = { buildContainer, systemClock };
