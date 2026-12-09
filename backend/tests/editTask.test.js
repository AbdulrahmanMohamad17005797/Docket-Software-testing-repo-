const request = require('supertest');
const { createScenario } = require('./helpers');

const unreadFor = async (s, user) =>
  (await s.services.notificationService.listFor(user)).filter((n) => !n.isRead);

// US7 / FR7 — As a manager, I want to edit a task's details or reassign it so that the plan stays correct.
describe('US7 / FR7 - the manager edits a task', () => {
  test('AC1: the changed fields are saved and the others stay the same', async () => {
    const s = await createScenario();
    const task = await s.newTask({ title: 'Old', description: 'keep me', priority: 'low' });
    const updated = await s.services.taskService.update(s.manager, task.id, { title: 'New', priority: 'high' });
    expect(updated).toMatchObject({
      id: task.id, title: 'New', priority: 'high', description: 'keep me', status: 'To Do', assigneeId: s.alice.id,
    });
    expect(await s.repositories.taskRepository.findById(task.id)).toMatchObject({ title: 'New', priority: 'high' });
  });

  test('AC2: an invalid change is rejected (400) and nothing is changed (side-effect check)', async () => {
    const s = await createScenario();
    const task = await s.newTask({ title: 'Stay' });
    await expect(s.services.taskService.update(s.manager, task.id, { title: '', priority: 'high' }))
      .rejects.toMatchObject({ status: 400 });
    expect(await s.repositories.taskRepository.findById(task.id)).toMatchObject({ title: 'Stay', priority: 'medium' });
  });

  test('AC3: reassigning gives exactly one notification, to the new assignee only', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    const aliceBefore = (await unreadFor(s, s.alice)).length;
    const updated = await s.services.taskService.update(s.manager, task.id, { assigneeId: s.bob.id });
    expect(updated).toMatchObject({ assigneeId: s.bob.id, assigneeName: 'Bob' });
    const bobs = await unreadFor(s, s.bob);
    expect(bobs).toHaveLength(1);
    expect(bobs[0]).toMatchObject({ taskId: task.id, type: 'assigned' });
    expect(await unreadFor(s, s.alice)).toHaveLength(aliceBefore);
  });

  test('AC3: an edit without a new assignee sends no notification', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    const before = (await unreadFor(s, s.alice)).length;
    await s.services.taskService.update(s.manager, task.id, { title: 'Renamed' });
    await s.services.taskService.update(s.manager, task.id, { assigneeId: s.alice.id }); // same person
    expect(await unreadFor(s, s.alice)).toHaveLength(before);
  });

  test('AC4: an assignee outside the project is rejected (400)', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    await expect(s.services.taskService.update(s.manager, task.id, { assigneeId: s.carol.id }))
      .rejects.toMatchObject({ status: 400, message: 'Assignee must be a member of the project' });
  });

  test('AC5: a member gets 403, a manager of another project gets 403, an unknown task gives 404', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    const other = await s.addUser('Omar', 'manager');
    const { taskService } = s.services;
    await expect(taskService.update(s.alice, task.id, { title: 'x' })).rejects.toMatchObject({ status: 403 });
    await expect(taskService.update(other, task.id, { title: 'x' })).rejects.toMatchObject({ status: 403 });
    await expect(taskService.update(s.manager, 'nope', { title: 'x' })).rejects.toMatchObject({ status: 404 });
  });

  test('AC6: a finished (Done) task cannot be edited (400)', async () => {
    const s = await createScenario();
    const task = await s.addTask({ status: 'Done' });
    await expect(s.services.taskService.update(s.manager, task.id, { title: 'x' }))
      .rejects.toMatchObject({ status: 400, message: 'A finished task cannot be edited' });
  });
});

describe('US7 over HTTP + NFR1', () => {
  test('PATCH /api/tasks/:id as the manager → 200 with the updated task', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    const res = await request(s.app).patch(`/api/tasks/${task.id}`).set(s.authFor(s.manager))
      .send({ title: 'Via API', assigneeId: s.bob.id });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Via API', assigneeName: 'Bob' });
  });

  test('NFR1: a member gets 403 from the role check, and the task is unchanged', async () => {
    const s = await createScenario();
    const task = await s.newTask({ title: 'Mine' });
    const res = await request(s.app).patch(`/api/tasks/${task.id}`).set(s.authFor(s.alice)).send({ title: 'Hacked' });
    expect(res.status).toBe(403);
    expect((await s.repositories.taskRepository.findById(task.id)).title).toBe('Mine');
  });

  test('a bad change answers 400 with { error } in the usual format', async () => {
    const s = await createScenario();
    const task = await s.newTask();
    const res = await request(s.app).patch(`/api/tasks/${task.id}`).set(s.authFor(s.manager)).send({ dueDate: '2000-01-01' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Due date cannot be in the past' });
  });
});
