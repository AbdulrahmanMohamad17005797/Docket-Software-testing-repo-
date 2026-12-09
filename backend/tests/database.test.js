const { Database } = require('../src/repositories/mongo/Database');
const { createMemoryRepositories } = require('./support/memoryRepositories');

// Mahmoud, Phase 1 — Singleton and the repository methods every service relies on.
describe('Singleton pattern — Database', () => {
  test('getInstance always returns the same object', () => {
    expect(Database.getInstance()).toBe(Database.getInstance());
  });

  test('new Database() is not allowed', () => {
    expect(() => new Database()).toThrow('Use Database.getInstance()');
  });

  test('disconnect without a connection does nothing', async () => {
    await expect(Database.getInstance().disconnect()).resolves.toBeUndefined();
  });
});

describe('Repository pattern — the methods services use', () => {
  test('create gives an id; findById returns a copy', async () => {
    const { taskRepository } = createMemoryRepositories();
    const task = await taskRepository.create({ title: 'A', projectId: 'p1' });
    expect(task.id).toEqual(expect.any(String));
    expect(await taskRepository.findById(task.id)).toEqual(task);
  });

  test('update changes only the given fields; delete removes the task', async () => {
    const { taskRepository } = createMemoryRepositories();
    const task = await taskRepository.create({ title: 'A', status: 'To Do' });
    expect(await taskRepository.update(task.id, { status: 'Done' })).toEqual({ ...task, status: 'Done' });
    await taskRepository.delete(task.id);
    expect(await taskRepository.findById(task.id)).toBeNull();
  });

  test('comments come back oldest first; notifications newest first', async () => {
    const { commentRepository, notificationRepository } = createMemoryRepositories();
    await commentRepository.create({ taskId: 't', text: 'second', createdAt: new Date('2026-01-02') });
    await commentRepository.create({ taskId: 't', text: 'first', createdAt: new Date('2026-01-01') });
    expect((await commentRepository.findByTask('t')).map((c) => c.text)).toEqual(['first', 'second']);

    await notificationRepository.create({ userId: 'u', message: 'old', createdAt: new Date('2026-01-01') });
    await notificationRepository.create({ userId: 'u', message: 'new', createdAt: new Date('2026-01-02') });
    expect((await notificationRepository.findByUser('u')).map((n) => n.message)).toEqual(['new', 'old']);
  });

  test('findDueRecurring returns only repeating tasks that are due and not copied yet', async () => {
    const { taskRepository } = createMemoryRepositories();
    const now = new Date('2026-11-05');
    const add = (title, recurrence, nextCopyCreated, day) =>
      taskRepository.create({ title, recurrence, nextCopyCreated, dueDate: new Date(`2026-11-${day}`) });
    await add('due', 'weekly', false, '04');
    await add('future', 'weekly', false, '09');
    await add('copied', 'weekly', true, '04');
    await add('once', 'none', false, '04');
    expect((await taskRepository.findDueRecurring(now)).map((t) => t.title)).toEqual(['due']);
  });
});
