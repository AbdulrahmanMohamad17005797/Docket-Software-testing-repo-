const { addDays } = require('./domain/dates');
const { STATUS } = require('./domain/constants');

const PASSWORD = 'password123';

/**
 * Demo data for the evaluation (Zeyad) — expanded for the v2 views.
 *
 * requires: container from buildContainer; now is a Date
 * effects:  creates Mona (manager), Alice and Bob (members), the project "Website Launch" and a rich
 *           set of 16 tasks across every stage, priority and assignee, with realistic descriptions:
 *           - completed tasks spread over the last week (plus one older finish) so the report rings
 *             and completion bars have shape and "completed in the last 7 days" is non-zero;
 *           - overdue work (FR6), a weekly task due for its next copy (FR5) and blocked tasks with
 *             dependencies (hard block demo, including Publish landing page and Send launch announcement);
 *           - a reopened task so the activity timeline shows assigned, status changes and a reopen;
 *           - comments on key tasks and the notifications that TaskService/NotificationService raise.
 *           The business rules are respected: tasks are created through TaskService, moved through
 *           the one-step status flow, and dependency changes go through setDependencies.
 * modifies: users, projects, tasks, comments, notifications and activities collections
 */
async function seedDemoData({ services, repositories, passwordHasher }, now = new Date()) {
  const { userRepository, projectRepository, taskRepository } = repositories;
  const passwordHash = await passwordHasher.hash(PASSWORD);
  const createUser = (name, email, role) => userRepository.create({ name, email, passwordHash, role });

  const manager = await createUser('Mona Manager', 'manager@example.com', 'manager');
  const alice = await createUser('Alice Member', 'alice@example.com', 'member');
  const bob = await createUser('Bob Member', 'bob@example.com', 'member');

  const project = await projectRepository.create({
    name: 'Website Launch',
    managerId: manager.id,
    members: [alice, bob].map(({ id, name }) => ({ id, name })),
  });

  const days = (offset) => addDays(now, offset);

  // All tasks are created with a valid future due date (FR1 rejects past dates), then back-dated
  // through the repository to make overdue and historical items for the demo.
  const createTask = async ({ title, description, assignee, dueInDays, priority = 'medium', recurrence = 'none', createdDaysAgo = 1 }) => {
    const task = await services.taskService.create(manager, {
      projectId: project.id,
      title,
      description,
      assigneeId: assignee.id,
      dueDate: days(Math.max(dueInDays, 1)),
      priority,
      recurrence,
    });
    return taskRepository.update(task.id, {
      dueDate: days(dueInDays),
      createdAt: days(-createdDaysAgo),
    });
  };

  const start = (task, assignee) => services.taskService.changeStatus(assignee, task.id, STATUS.IN_PROGRESS);
  const finish = async (task, assignee, completedDaysAgo) => {
    await services.taskService.changeStatus(assignee, task.id, STATUS.IN_PROGRESS);
    await services.taskService.changeStatus(assignee, task.id, STATUS.DONE);
    return taskRepository.update(task.id, { completedAt: days(-completedDaysAgo) });
  };

  // ── Finished work: spread across the last week, plus one finish older than 7 days ──
  const sitemap = await createTask({
    title: 'Audit current sitemap', description: 'Map legacy pages and redirects before the rebuild.',
    assignee: alice, dueInDays: -7, priority: 'high', createdDaysAgo: 14,
  });
  await finish(sitemap, alice, 6);

  const brandVoice = await createTask({
    title: 'Write brand voice guidelines', description: 'Tone, vocabulary and a few before/after examples.',
    assignee: bob, dueInDays: -6, priority: 'medium', createdDaysAgo: 13,
  });
  await finish(brandVoice, bob, 5);

  const components = await createTask({
    title: 'Choose component library', description: 'Compare accessibility, bundle size and theming support.',
    assignee: bob, dueInDays: -5, priority: 'high', createdDaysAgo: 12,
  });
  await finish(components, bob, 4);

  const wireframes = await createTask({
    title: 'Sketch homepage wireframes', description: 'Hero, proof points and the primary call to action.',
    assignee: alice, dueInDays: -4, priority: 'high', createdDaysAgo: 11,
  });
  await finish(wireframes, alice, 3);

  const polish = await createTask({
    title: 'Polish responsive styles', description: 'Fix spacing and type scale between 360 px and 1440 px.',
    assignee: bob, dueInDays: -10, priority: 'medium', createdDaysAgo: 18,
  });
  await finish(polish, bob, 9);

  const analytics = await createTask({
    title: 'Set up analytics property', description: 'Page views, sign-up events and a launch dashboard.',
    assignee: bob, dueInDays: -3, priority: 'low', createdDaysAgo: 10,
  });
  await finish(analytics, bob, 2);

  const feedback = await createTask({
    title: 'Collect stakeholder feedback', description: 'Consolidate comments from sales, support and design.',
    assignee: alice, dueInDays: -2, priority: 'medium', createdDaysAgo: 9,
  });
  await finish(feedback, alice, 1);

  // ── Work in progress across both members ──
  const navigation = await createTask({
    title: 'Build responsive navigation', description: 'Drawer menu on small screens, keyboard-friendly on desktop.',
    assignee: bob, dueInDays: 2, priority: 'high', createdDaysAgo: 6,
  });
  await start(navigation, bob);

  const pricingCopy = await createTask({
    title: 'Write pricing page copy', description: 'Three tiers, plain-language limits and an FAQ.',
    assignee: alice, dueInDays: 3, priority: 'medium', createdDaysAgo: 5,
  });
  await start(pricingCopy, alice);

  const footer = await createTask({
    title: 'Fix footer newsletter form', description: 'Button overlaps the input below 400 px and errors are not announced.',
    assignee: alice, dueInDays: 2, priority: 'high', createdDaysAgo: 7,
  });
  await start(footer, alice);
  await services.taskService.changeStatus(alice, footer.id, STATUS.DONE);
  // Reopened once, so the timeline has a Reopened entry and the task is back in progress.
  await services.taskService.reopen(alice, footer.id);

  // ── Upcoming and overdue work ──
  const draftCopy = await createTask({
    title: 'Draft landing page copy', description: 'Short and punchy. Lead with the customer problem, not the feature list.',
    assignee: alice, dueInDays: -1, priority: 'medium', createdDaysAgo: 4,
  });

  const weekly = await createTask({
    title: 'Weekly status report', description: 'Summarise shipped work, blockers and next week’s focus.',
    assignee: alice, dueInDays: -1, priority: 'low', recurrence: 'weekly', createdDaysAgo: 7,
  });

  const ci = await createTask({
    title: 'Set up CI pipeline', description: 'Run unit tests on every push and deploy previews on pull requests.',
    assignee: bob, dueInDays: 3, priority: 'high', createdDaysAgo: 3,
  });

  const audit = await createTask({
    title: 'Run accessibility audit', description: 'Check keyboard paths, colour contrast and screen-reader labels.',
    assignee: bob, dueInDays: 4, priority: 'high', createdDaysAgo: 2,
  });

  const publish = await createTask({
    title: 'Publish landing page', description: 'Flip the switch once copy and build checks are signed off.',
    assignee: alice, dueInDays: 5, priority: 'high', createdDaysAgo: 2,
  });

  const announcement = await createTask({
    title: 'Send launch announcement', description: 'Email customers and post in the community channel.',
    assignee: bob, dueInDays: 7, priority: 'medium', createdDaysAgo: 1,
  });

  // ── Dependencies: two unblocked, then a chain to show blockers on the board and ledger ──
  await services.taskService.setDependencies(manager, audit.id, [navigation.id]);
  await services.taskService.setDependencies(manager, publish.id, [draftCopy.id, ci.id]);
  await services.taskService.setDependencies(manager, announcement.id, [publish.id, pricingCopy.id]);

  // ── Comments on the tasks people will open first ──
  await services.commentService.add(alice, draftCopy.id, 'First pass is up — still needs a stronger headline.');
  await services.commentService.add(manager, draftCopy.id, 'Lead with the customer problem, then the fix.');
  await services.commentService.add(bob, navigation.id, 'Desktop is done; testing the mobile drawer now.');
  await services.commentService.add(alice, navigation.id, 'Looks good on my phone, one nit on the focus ring.');
  await services.commentService.add(manager, footer.id, 'The submit button still overlaps on small screens.');

  return { manager, alice, bob, project, password: PASSWORD };
}

if (require.main === module) {
  const config = require('./config');
  const { Database } = require('./repositories/mongo/Database');
  const { createMongoRepositories } = require('./repositories/mongo');
  const { buildContainer } = require('./container');

  (async () => {
    const database = Database.getInstance();
    await database.connect(config.mongoUri);
    try {
      const container = buildContainer({ repositories: createMongoRepositories(), jwtSecret: config.jwtSecret });
      const result = await seedDemoData(container);
      console.log(`Seeded demo data. Log in with manager@example.com / ${result.password}`);
    } catch (error) {
      console.error(`Seeding failed (already seeded?): ${error.message}`);
    } finally {
      await database.disconnect();
    }
  })();
}

module.exports = { seedDemoData, PASSWORD };
