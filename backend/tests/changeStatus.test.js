const request = require('supertest');
const { createScenario } = require('./helpers');

// Hassan, Phase 2 — FR2 status flow.
describe('US2 / FR2 - the assignee moves a task one step forward', () => {
  test('To Do -> In Progress -> Done succeeds', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    expect((await s.services.taskService.changeStatus(s.alice, task.id, 'In Progress')).status).toBe('In Progress');
    expect((await s.services.taskService.changeStatus(s.alice, task.id, 'Done')).status).toBe('Done');
  });

  test('skipping a step is rejected (400) and the status does not change', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    await expect(s.services.taskService.changeStatus(s.alice, task.id, 'Done')).rejects.toMatchObject({ status: 400 });
    expect((await s.repositories.taskRepository.findById(task.id)).status).toBe('To Do');
  });

  test('someone who is not the assignee gets 403; an unknown task gives 404', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const { taskService } = s.services;
    await expect(taskService.changeStatus(s.bob, task.id, 'In Progress')).rejects.toMatchObject({ status: 403 });
    await expect(taskService.changeStatus(s.alice, 'nope', 'In Progress')).rejects.toMatchObject({ status: 404 });
  });

  test('a status change publishes the "statusChanged" event with who did it', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const heard = [];
    s.eventBus.subscribe('task.statusChanged', ({ actor, status }) => heard.push(`${actor.name}:${status}`));
    await s.services.taskService.changeStatus(s.alice, task.id, 'In Progress');
    expect(heard).toEqual(['Alice:In Progress']);
  });

  test('NFR2: one PATCH request is all a status change needs', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const res = await request(s.app).patch(`/api/tasks/${task.id}/status`)
      .set(s.authFor(s.alice)).send({ status: 'In Progress' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('In Progress');
  });
});
