const request = require('supertest');
const { createScenario } = require('./helpers');

// v2 — activity timeline: an observer turns task events into a per-task history.
describe('v2 - activity timeline (observer on task events)', () => {
  test('creating a task records an "assigned" entry for the project history', async () => {
    const s = await createScenario();
    const task = await s.newTask({ title: 'Write docs' });
    const entries = await s.services.activityService.listForTask(s.alice, task.id);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      taskId: task.id,
      projectId: s.project.id,
      actorId: s.manager.id,
      actorName: 'Mona',
      type: 'assigned',
      summary: 'Mona assigned "Write docs" to Alice',
      createdAt: s.clock.now(),
    });
  });

  test('status changes, reopen and dependency changes all append entries, oldest first', async () => {
    const s = await createScenario();
    const blocker = await s.newTask({ title: 'Prepare' });
    const task = await s.newTask({ title: 'Write docs' });
    const { taskService, activityService } = s.services;

    s.advance(1);
    await taskService.changeStatus(s.alice, task.id, 'In Progress');
    s.advance(1);
    await taskService.changeStatus(s.alice, task.id, 'Done');
    s.advance(1);
    await taskService.reopen(s.manager, task.id);
    s.advance(1);
    await taskService.setDependencies(s.manager, task.id, [blocker.id]);

    const entries = await activityService.listForTask(s.bob, task.id);
    expect(entries.map((entry) => entry.type)).toEqual(['assigned', 'statusChanged', 'statusChanged', 'reopened', 'dependenciesChanged']);
    expect(entries.map((entry) => entry.summary)).toEqual([
      'Mona assigned "Write docs" to Alice',
      'Alice moved "Write docs" to In Progress',
      'Alice moved "Write docs" to Done',
      'Mona reopened "Write docs"',
      'Mona updated dependencies for "Write docs"',
    ]);
    expect(entries.map((entry) => entry.createdAt.getTime())).toEqual([...entries.map((e) => e.createdAt.getTime())].sort((a, b) => a - b));
    expect(new Set(entries.map((entry) => entry.createdAt.getTime())).size).toBe(5);
  });

  test('reassigning a task records who assigned it to the new assignee', async () => {
    const s = await createScenario();
    const task = await s.newTask({ title: 'Write docs' });
    await s.services.taskService.update(s.manager, task.id, { assigneeId: s.bob.id });
    const entries = await s.services.activityService.listForTask(s.manager, task.id);
    expect(entries.at(-1)).toMatchObject({ type: 'assigned', summary: 'Mona assigned "Write docs" to Bob' });
  });

  test('a recurring copy gets a system "recurringCreated" entry', async () => {
    const s = await createScenario();
    await s.addTask({ title: 'Weekly report', recurrence: 'weekly', dueDate: s.inDays(-1), assigneeId: s.alice.id });
    const [copy] = await s.services.recurrenceService.createDueCopies();
    const entries = await s.services.activityService.listForTask(s.alice, copy.id);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ type: 'recurringCreated', actorName: 'System' });
  });

  test('one task’s history never mixes in events from another task', async () => {
    const s = await createScenario();
    const first = await s.newTask({ title: 'First' });
    const second = await s.newTask({ title: 'Second' });
    await s.services.taskService.changeStatus(s.alice, first.id, 'In Progress');
    expect((await s.services.activityService.listForTask(s.alice, second.id)).map((item) => item.taskId)).toEqual([second.id]);
  });

  test('only project members can read a task’s history: outsider 403, unknown task 404', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    await expect(s.services.activityService.listForTask(s.carol, task.id)).rejects.toMatchObject({ status: 403 });
    await expect(s.services.activityService.listForTask(s.alice, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  test('HTTP: GET /api/tasks/:id/activity returns the timeline; 401/403/404 are enforced', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    await s.services.taskService.changeStatus(s.alice, task.id, 'In Progress');

    expect((await request(s.app).get(`/api/tasks/${task.id}/activity`)).status).toBe(401);
    expect((await request(s.app).get(`/api/tasks/${task.id}/activity`).set(s.authFor(s.carol))).status).toBe(403);
    expect((await request(s.app).get('/api/tasks/nope/activity').set(s.authFor(s.alice))).status).toBe(404);

    const res = await request(s.app).get(`/api/tasks/${task.id}/activity`).set(s.authFor(s.alice));
    expect(res.status).toBe(200);
    expect(res.body.map((entry) => entry.type)).toEqual(['assigned', 'statusChanged']);
    expect(res.body[1].summary).toBe('Alice moved "Write docs" to In Progress');
  });
});
