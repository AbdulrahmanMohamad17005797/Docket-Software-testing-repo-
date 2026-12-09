const request = require('supertest');
const { createScenario } = require('./helpers');

// Abdulrahman, Phase 2 — FR1 create and assign, delete, NFR1.
describe('US1 / FR1 - manager creates and assigns a task', () => {
  test('a valid task is saved as To Do with the chosen assignee', async () => {
    const s = await createScenario();
    const task = await s.newTask({ title: 'Plan sprint', priority: 'high' });
    expect(task).toMatchObject({
      title: 'Plan sprint', status: 'To Do', assigneeId: s.alice.id, assigneeName: 'Alice',
      priority: 'high', createdBy: s.manager.id,
    });
  });

  test('creating a task publishes the "assigned" event (for notifications)', async () => {
    const s = await createScenario();
    const heard = [];
    s.eventBus.subscribe('task.assigned', ({ task }) => heard.push(task.title));
    await s.newTask({ title: 'Heard' });
    expect(heard).toEqual(['Heard']);
  });

  test('an assignee outside the project is rejected (400)', async () => {
    const s = await createScenario();
    await expect(s.newTask({ assigneeId: s.carol.id })).rejects.toMatchObject({ status: 400 });
  });

  test('a missing title is rejected (400) and nothing is saved', async () => {
    const s = await createScenario();
    await expect(s.newTask({ title: '' })).rejects.toMatchObject({ status: 400 });
    expect(await s.repositories.taskRepository.findByProject(s.project.id)).toHaveLength(0);
  });

  test('a manager of another project gets 403; an unknown project gives 404', async () => {
    const s = await createScenario();
    const otherManager = await s.addUser('Omar', 'manager');
    const input = { projectId: s.project.id, title: 'x', assigneeId: s.alice.id, dueDate: s.inDays(1) };
    const { taskService } = s.services;
    await expect(taskService.create(otherManager, input)).rejects.toMatchObject({ status: 403 });
    await expect(taskService.create(s.manager, { ...input, projectId: 'nope' })).rejects.toMatchObject({ status: 404 });
  });

  test('the manager can delete a task', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    await s.services.taskService.remove(s.manager, task.id);
    expect(await s.repositories.taskRepository.findById(task.id)).toBeNull();
  });
});

describe('US1 over HTTP + NFR1', () => {
  test('POST /api/tasks as the manager → 201', async () => {
    const s = await createScenario();
    const res = await request(s.app).post('/api/tasks').set(s.authFor(s.manager))
      .send({ projectId: s.project.id, title: 'Via API', assigneeId: s.alice.id, dueDate: '2026-11-20' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('To Do');
  });

  test('NFR1: a member gets 403 on POST /api/tasks and DELETE /api/tasks/:id', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    expect((await request(s.app).post('/api/tasks').set(s.authFor(s.alice)).send({})).status).toBe(403);
    expect((await request(s.app).delete(`/api/tasks/${task.id}`).set(s.authFor(s.alice))).status).toBe(403);
  });

  test('DELETE /api/tasks/:id as the manager → 204', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    expect((await request(s.app).delete(`/api/tasks/${task.id}`).set(s.authFor(s.manager))).status).toBe(204);
  });
});
