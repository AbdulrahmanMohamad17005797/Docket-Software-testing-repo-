const request = require('supertest');
const { createScenario } = require('./helpers');

// v2 — reopening a finished task (needed by undo and by "send it back" in the UI).
async function doneTask(s, assignee = s.alice) {
  const task = await s.addTask({ assigneeId: assignee.id, assigneeName: assignee.name });
  await s.services.taskService.changeStatus(assignee, task.id, 'In Progress');
  return s.services.taskService.changeStatus(assignee, task.id, 'Done');
}

describe('v2 - reopen a Done task', () => {
  test('the assignee reopens a Done task: it goes back to In Progress and loses its completion time', async () => {
    const s = await createScenario();
    const task = await doneTask(s);
    expect(task.completedAt).not.toBeNull();

    const reopened = await s.services.taskService.reopen(s.alice, task.id);
    expect(reopened.status).toBe('In Progress');
    expect(reopened.completedAt).toBeNull();
    expect((await s.repositories.taskRepository.findById(task.id)).status).toBe('In Progress');
  });

  test('the project manager can reopen a task assigned to someone else', async () => {
    const s = await createScenario();
    const task = await doneTask(s);
    const reopened = await s.services.taskService.reopen(s.manager, task.id);
    expect(reopened.status).toBe('In Progress');
    expect(reopened.completedAt).toBeNull();
  });

  test('another member or someone outside the project gets 403', async () => {
    const s = await createScenario();
    const task = await doneTask(s);
    await expect(s.services.taskService.reopen(s.bob, task.id)).rejects.toMatchObject({ status: 403 });
    await expect(s.services.taskService.reopen(s.carol, task.id)).rejects.toMatchObject({ status: 403 });
    expect((await s.repositories.taskRepository.findById(task.id)).status).toBe('Done');
  });

  test('an unknown task gives 404', async () => {
    const s = await createScenario();
    await expect(s.services.taskService.reopen(s.alice, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  test('only a Done task can be reopened (400 otherwise)', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    await expect(s.services.taskService.reopen(s.alice, task.id)).rejects.toMatchObject({ status: 400 });

    await s.services.taskService.changeStatus(s.alice, task.id, 'In Progress');
    await expect(s.services.taskService.reopen(s.alice, task.id)).rejects.toMatchObject({ status: 400 });
    expect((await s.repositories.taskRepository.findById(task.id)).status).toBe('In Progress');
  });

  test('reopening publishes task.reopened with the task and who did it', async () => {
    const s = await createScenario();
    const task = await doneTask(s);
    const heard = [];
    s.eventBus.subscribe('task.reopened', ({ task: eventTask, actor }) => heard.push(`${actor.name}:${eventTask.id}`));
    await s.services.taskService.reopen(s.manager, task.id);
    expect(heard).toEqual([`Mona:${task.id}`]);
  });

  test('a reopened task can be completed again and gets a fresh completedAt', async () => {
    const s = await createScenario();
    const task = await doneTask(s);
    await s.services.taskService.reopen(s.alice, task.id);

    s.advance(2);
    const done = await s.services.taskService.changeStatus(s.alice, task.id, 'Done');
    expect(done.completedAt).toEqual(s.clock.now());
  });

  test('the one-way status endpoint still rejects Done -> In Progress', async () => {
    const s = await createScenario();
    const task = await doneTask(s);
    const res = await request(s.app).patch(`/api/tasks/${task.id}/status`)
      .set(s.authFor(s.alice)).send({ status: 'In Progress' });
    expect(res.status).toBe(400);
  });

  test('NFR2: POST /api/tasks/:id/reopen returns 200 with the reopened task', async () => {
    const s = await createScenario();
    const task = await doneTask(s);
    const res = await request(s.app).post(`/api/tasks/${task.id}/reopen`).set(s.authFor(s.alice));
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('In Progress');
    expect(res.body.completedAt).toBeNull();
  });

  test('HTTP: 401 anonymous, 403 not allowed, 404 unknown, 400 not Done', async () => {
    const s = await createScenario();
    const task = await doneTask(s);

    expect((await request(s.app).post(`/api/tasks/${task.id}/reopen`)).status).toBe(401);
    expect((await request(s.app).post(`/api/tasks/${task.id}/reopen`).set(s.authFor(s.bob))).status).toBe(403);
    expect((await request(s.app).post('/api/tasks/nope/reopen').set(s.authFor(s.alice))).status).toBe(404);

    const fresh = await s.addTask();
    expect((await request(s.app).post(`/api/tasks/${fresh.id}/reopen`).set(s.authFor(s.alice))).status).toBe(400);
  });
});
