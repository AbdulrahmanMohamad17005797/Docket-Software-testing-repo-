const { createMemoryRepositories } = require('./support/memoryRepositories');
const { buildContainer } = require('../src/container');
const { createApp } = require('../src/api/app');

const DAY_MS = 24 * 60 * 60 * 1000;
const PASSWORD = 'secret12';

/**
 * A fresh system for one test: in-memory repositories, a clock we control, and a fast fake password hasher.
 * requires: startTime is an ISO date string
 * effects:  returns the container plus helpers: app (for HTTP tests), addUser, authFor, advance, inDays
 * modifies: nothing outside the new objects
 */
function createTestSystem(startTime = '2026-11-02T09:00:00Z') {
  let current = new Date(startTime);
  const clock = { now: () => new Date(current) };
  const passwordHasher = {
    hash: async (plain) => `hashed:${plain}`,
    compare: async (plain, hash) => hash === `hashed:${plain}`,
  };
  const repositories = createMemoryRepositories();
  const container = buildContainer({ repositories, jwtSecret: 'test-secret', clock, passwordHasher });

  const addUser = async (name, role) => {
    const user = await repositories.userRepository.create({
      name, email: `${name.toLowerCase()}@test.com`, passwordHash: await passwordHasher.hash(PASSWORD), role,
    });
    return { id: user.id, name: user.name, role: user.role }; // the same shape the login token carries
  };

  return {
    ...container,
    clock,
    app: createApp(container),
    addUser,
    // HTTP header for a logged-in user, so API tests do not have to call /login every time.
    authFor: (user) => ({ Authorization: `Bearer ${container.tokenService.sign(user)}` }),
    advance: (days) => { current = new Date(current.getTime() + days * DAY_MS); },
    inDays: (days) => new Date(current.getTime() + days * DAY_MS),
  };
}

/**
 * The standard test world: manager Mona, members Alice and Bob in project "Website", and Carol outside it.
 * addTask() saves a task straight into the repository (no rules), so each feature can be tested on its own.
 * newTask() goes through TaskService.create (FR1), for tests that need the full flow.
 */
async function createScenario() {
  const system = createTestSystem();
  const manager = await system.addUser('Mona', 'manager');
  const alice = await system.addUser('Alice', 'member');
  const bob = await system.addUser('Bob', 'member');
  const carol = await system.addUser('Carol', 'member');
  const project = await system.repositories.projectRepository.create({
    name: 'Website',
    managerId: manager.id,
    members: [alice, bob].map(({ id, name }) => ({ id, name })),
  });

  const addTask = (overrides = {}) => system.repositories.taskRepository.create({
    title: 'Write docs',
    description: '',
    projectId: project.id,
    assigneeId: alice.id,
    assigneeName: alice.name,
    createdBy: manager.id,
    status: 'To Do',
    priority: 'medium',
    dueDate: system.inDays(3),
    recurrence: 'none',
    nextCopyCreated: false,
    createdAt: system.clock.now(),
    ...overrides,
  });

  const newTask = (overrides = {}) => system.services.taskService.create(manager, {
    projectId: project.id, title: 'Write docs', assigneeId: alice.id, dueDate: system.inDays(3), ...overrides,
  });

  return { ...system, manager, alice, bob, carol, project, addTask, newTask };
}

module.exports = { createTestSystem, createScenario, DAY_MS, PASSWORD };
