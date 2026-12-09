const request = require('supertest');
const { createScenario } = require('./helpers');

// Zeyad, Phase 2 — FR5 recurring tasks.
describe('US5 / FR5 - recurring tasks', () => {
  test('a weekly task due on day D produces one copy due D+7, in To Do, same assignee', async () => {
    const s = await createScenario();
    const original = await s.addTask({ recurrence: 'weekly', status: 'Done', dueDate: s.inDays(1) });
    s.advance(1); // the due date arrives
    const [copy] = await s.services.recurrenceService.createDueCopies();
    expect(copy).toMatchObject({
      title: original.title, status: 'To Do', assigneeId: s.alice.id, recurrence: 'weekly',
    });
    expect(copy.dueDate).toEqual(new Date(original.dueDate.getTime() + 7 * 24 * 60 * 60 * 1000));
  });

  test('a daily task produces a copy due the next day', async () => {
    const s = await createScenario();
    const original = await s.addTask({ recurrence: 'daily', dueDate: s.clock.now() });
    const [copy] = await s.services.recurrenceService.createDueCopies();
    expect(copy.dueDate).toEqual(new Date(original.dueDate.getTime() + 24 * 60 * 60 * 1000));
  });

  test('running the job twice on the same day creates no duplicate', async () => {
    const s = await createScenario();
    await s.addTask({ recurrence: 'weekly', dueDate: s.clock.now() });
    expect(await s.services.recurrenceService.createDueCopies()).toHaveLength(1);
    expect(await s.services.recurrenceService.createDueCopies()).toHaveLength(0);
  });

  test('nothing happens before the due date or for tasks that do not repeat', async () => {
    const s = await createScenario();
    await s.addTask({ recurrence: 'weekly', dueDate: s.inDays(2) });
    await s.addTask({ recurrence: 'none', dueDate: s.clock.now() });
    expect(await s.services.recurrenceService.createDueCopies()).toHaveLength(0);
  });

  test('each copy publishes the "recurringCreated" event', async () => {
    const s = await createScenario();
    await s.addTask({ title: 'Weekly report', recurrence: 'weekly', dueDate: s.clock.now() });
    const heard = [];
    s.eventBus.subscribe('task.recurringCreated', ({ task }) => heard.push(task.title));
    await s.services.recurrenceService.createDueCopies();
    expect(heard).toEqual(['Weekly report']);
  });
});

describe('US5 / FR5 - the manager makes a task repeat', () => {
  test('setRecurrence saves the rule; an unknown rule is 400', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const { taskService } = s.services;
    expect((await taskService.setRecurrence(s.manager, task.id, 'weekly')).recurrence).toBe('weekly');
    await expect(taskService.setRecurrence(s.manager, task.id, 'monthly')).rejects.toMatchObject({ status: 400 });
  });

  test('regression: changing the rule after a copy was made never creates a second copy', async () => {
    const s = await createScenario();
    const original = await s.addTask({ recurrence: 'weekly', dueDate: s.clock.now() });
    expect(await s.services.recurrenceService.createDueCopies()).toHaveLength(1);
    await s.services.taskService.setRecurrence(s.manager, original.id, 'daily');
    expect(await s.services.recurrenceService.createDueCopies()).toHaveLength(0);
  });

  test('PATCH /api/tasks/:id/recurrence: manager 200, member 403 (NFR1)', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const url = `/api/tasks/${task.id}/recurrence`;
    expect((await request(s.app).patch(url).set(s.authFor(s.manager)).send({ recurrence: 'daily' })).status).toBe(200);
    expect((await request(s.app).patch(url).set(s.authFor(s.alice)).send({ recurrence: 'daily' })).status).toBe(403);
  });
});
