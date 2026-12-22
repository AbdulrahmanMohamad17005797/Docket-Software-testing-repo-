const { createMemoryRepositories } = require('./support/memoryRepositories');
const { buildContainer } = require('../src/container');
const { seedDemoData, PASSWORD } = require('../src/seed');
const { wouldCreateCycle, blockingTasks } = require('../src/domain/dependencies');

const NOW = new Date('2026-11-02T09:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

async function seeded() {
  const repositories = createMemoryRepositories();
  const passwordHasher = {
    hash: async (plain) => `hashed:${plain}`,
    compare: async (plain, hash) => hash === `hashed:${plain}`,
  };
  const container = buildContainer({
    repositories,
    jwtSecret: 'test-secret',
    clock: { now: () => new Date(NOW) },
    passwordHasher,
  });
  const result = await seedDemoData(container, NOW);
  const tasks = await repositories.taskRepository.findByProject(result.project.id);
  return { ...container, result, tasks };
}

const byTitle = (tasks, title) => tasks.find((task) => task.title === title);

describe('v2 demo seed data', () => {
  test('keeps the demo accounts and the Website Launch project', async () => {
    const { result, repositories } = await seeded();
    expect(result.password).toBe(PASSWORD);
    const manager = await repositories.userRepository.findByEmail('manager@example.com');
    const alice = await repositories.userRepository.findByEmail('alice@example.com');
    const bob = await repositories.userRepository.findByEmail('bob@example.com');
    expect(manager).toMatchObject({ name: 'Mona Manager', role: 'manager' });
    expect(alice).toMatchObject({ name: 'Alice Member', role: 'member' });
    expect(bob).toMatchObject({ name: 'Bob Member', role: 'member' });
    expect(manager.passwordHash).toBe(`hashed:${PASSWORD}`);
    expect(result.project.name).toBe('Website Launch');
    expect(result.project.members.map((m) => m.name)).toEqual(['Alice Member', 'Bob Member']);
  });

  test('seeds a realistic spread of stages, priorities, assignments and due dates', async () => {
    const { tasks, result } = await seeded();
    expect(tasks.length).toBeGreaterThanOrEqual(12);
    expect(new Set(tasks.map((t) => t.status))).toEqual(new Set(['To Do', 'In Progress', 'Done']));
    expect(new Set(tasks.map((t) => t.priority))).toEqual(new Set(['low', 'medium', 'high']));
    expect(tasks.some((t) => t.assigneeId === result.alice.id)).toBe(true);
    expect(tasks.some((t) => t.assigneeId === result.bob.id)).toBe(true);
    expect(tasks.every((t) => t.description.length > 0)).toBe(true);
    expect(tasks.map((t) => t.title)).toEqual(expect.arrayContaining([
      'Draft landing page copy', 'Weekly status report', 'Set up CI pipeline',
    ]));

    // Overdue work for the report and due-soon work for the workload ledger.
    const open = tasks.filter((t) => t.status !== 'Done');
    expect(open.filter((t) => t.dueDate < NOW).length).toBeGreaterThanOrEqual(1);
    expect(open.filter((t) => t.dueDate >= NOW && t.dueDate <= new Date(NOW.getTime() + 7 * DAY_MS)).length)
      .toBeGreaterThanOrEqual(2);
  });

  test('completed tasks carry completedAt across the last week plus at least one older finish', async () => {
    const { tasks } = await seeded();
    const done = tasks.filter((t) => t.status === 'Done');
    const open = tasks.filter((t) => t.status !== 'Done');
    expect(done.length).toBeGreaterThanOrEqual(5);
    const time = (value) => new Date(value).getTime();
    expect(done.every((t) => t.completedAt && time(t.completedAt) < NOW.getTime())).toBe(true);
    expect(open.every((t) => t.completedAt === null)).toBe(true);
    const recent = done.filter((t) => time(t.completedAt) >= NOW.getTime() - 7 * DAY_MS);
    const older = done.filter((t) => time(t.completedAt) < NOW.getTime() - 7 * DAY_MS);
    expect(recent.length).toBeGreaterThanOrEqual(4);
    expect(older.length).toBeGreaterThanOrEqual(1);
    // Completions land on more than one day, so the chart has bars rather than one tower.
    expect(new Set(recent.map((t) => t.completedAt.toISOString().slice(0, 10))).size).toBeGreaterThanOrEqual(3);
  });

  test('keeps the weekly task due for its next copy (FR5)', async () => {
    const { tasks } = await seeded();
    const weekly = byTitle(tasks, 'Weekly status report');
    expect(weekly.recurrence).toBe('weekly');
    expect(weekly.nextCopyCreated).toBe(false);
    expect(weekly.dueDate < NOW).toBe(true);
  });

  test('wires dependencies between open tasks without cycles', async () => {
    const { tasks, services, result } = await seeded();
    const blocked = tasks.filter((t) => t.blockedBy.length > 0);
    expect(blocked.length).toBeGreaterThanOrEqual(2);
    const ids = new Set(tasks.map((t) => t.id));
    for (const task of blocked) {
      expect(task.blockedBy).not.toContain(task.id);
      for (const blockerId of task.blockedBy) expect(ids.has(blockerId)).toBe(true);
      expect(wouldCreateCycle(tasks, task.id, task.blockedBy)).toBe(false);
    }
    const publish = byTitle(tasks, 'Publish landing page');
    expect(publish.blockedBy).toEqual(expect.arrayContaining([
      byTitle(tasks, 'Draft landing page copy').id,
      byTitle(tasks, 'Set up CI pipeline').id,
    ]));
    const openBlocked = blocked.filter((t) => t.status !== 'Done' && blockingTasks(t, tasks).length > 0);
    expect(openBlocked.length).toBeGreaterThanOrEqual(2);
    // A blocked task really cannot start: the service rejects the move.
    const target = openBlocked[0];
    const assignee = target.assigneeId === result.alice.id ? result.alice : result.bob;
    await expect(services.taskService.changeStatus(assignee, target.id, 'In Progress')).rejects.toThrow(/blocked by unfinished work/);
  });

  test('records activity, comments and notifications so the timeline and inbox are alive on arrival', async () => {
    const { tasks, services, result } = await seeded();
    const draft = byTitle(tasks, 'Draft landing page copy');
    const publish = byTitle(tasks, 'Publish landing page');
    const reopened = byTitle(tasks, 'Fix footer newsletter form');

    const publishActivity = await services.activityService.listForTask(result.manager, publish.id);
    expect(publishActivity.map((a) => a.type)).toEqual(expect.arrayContaining([
      'assigned', 'dependenciesChanged',
    ]));
    expect(publishActivity.every((a) => a.summary.includes(publish.title) || a.summary.includes('dependencies'))).toBe(true);

    const reopenedActivity = await services.activityService.listForTask(result.manager, reopened.id);
    expect(reopenedActivity.map((a) => a.type)).toEqual(expect.arrayContaining([
      'assigned', 'statusChanged', 'reopened',
    ]));
    expect(reopenedActivity.at(-1).type).toBe('reopened');

    const comments = await services.commentService.list(result.manager, draft.id);
    expect(comments.length).toBeGreaterThanOrEqual(2);
    expect(comments.map((c) => c.authorName)).toEqual(expect.arrayContaining(['Alice Member', 'Mona Manager']));

    const aliceInbox = await services.notificationService.listFor(result.alice);
    expect(aliceInbox.some((n) => n.type === 'assigned')).toBe(true);
    const managerInbox = await services.notificationService.listFor(result.manager);
    expect(managerInbox.some((n) => n.type === 'statusChanged')).toBe(true);
  });

  test('produces meaningful workload and report data', async () => {
    const { services, result } = await seeded();
    const workload = await services.workloadService.forProject(result.manager, result.project.id);
    expect(workload.members).toHaveLength(2);
    for (const row of workload.members) {
      expect(row.open).toBeGreaterThan(0);
      expect(row.done).toBeGreaterThan(0);
    }
    expect(workload.members.reduce((sum, row) => sum + row.completedLast7Days, 0)).toBeGreaterThanOrEqual(4);

    const report = await services.reportService.forProject(result.manager, result.project.id);
    expect(report.overdue.length).toBeGreaterThanOrEqual(1);
    expect(report.byStatus['Done']).toBeGreaterThanOrEqual(5);
  });
});
