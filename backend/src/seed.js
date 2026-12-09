const { addDays } = require('./domain/dates');

const PASSWORD = 'password123';

/**
 * Demo data for the evaluation (Zeyad).
 *
 * requires: container from buildContainer; now is a Date
 * effects:  creates Mona (manager), Alice and Bob (members), the project "Website Launch" and 3 tasks.
 *           "Draft landing page copy" is made overdue (FR6) and "Weekly status report" is made due
 *           for its next copy (FR5), so both features can be shown straight away.
 * modifies: users, projects, tasks and notifications collections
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

  const createTask = (title, assignee, days, extra = {}) => services.taskService.create(manager, {
    projectId: project.id, title, assigneeId: assignee.id, dueDate: addDays(now, days), ...extra,
  });

  const late = await createTask('Draft landing page copy', alice, 1, { description: 'Short and punchy.' });
  const recurring = await createTask('Weekly status report', alice, 1, { recurrence: 'weekly' });
  await createTask('Set up CI pipeline', bob, 3, { priority: 'high' });

  // Move two due dates into the past: one task becomes overdue (FR6), one is due for its next copy (FR5).
  await taskRepository.update(late.id, { dueDate: addDays(now, -1) });
  await taskRepository.update(recurring.id, { dueDate: addDays(now, -1) });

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
