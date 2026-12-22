const request = require('supertest');
const { createScenario } = require('./helpers');

// v2 — task dependencies: manager sets blockers, a blocked task cannot start, cycles are rejected.
describe('v2 - dependencies (blockedBy)', () => {
  test('new tasks start with an empty blockedBy list', async () => {
    const s = await createScenario();
    expect((await s.addTask()).blockedBy).toEqual([]);
    expect((await s.newTask()).blockedBy).toEqual([]);
  });

  test('the manager sets blockers and the task is saved with them', async () => {
    const s = await createScenario();
    const blocker = await s.addTask({ title: 'Design first' });
    const task = await s.addTask();
    const updated = await s.services.taskService.setDependencies(s.manager, task.id, [blocker.id]);
    expect(updated.blockedBy).toEqual([blocker.id]);
    expect((await s.repositories.taskRepository.findById(task.id)).blockedBy).toEqual([blocker.id]);
  });

  test('duplicate blocker ids are stored once, in order', async () => {
    const s = await createScenario();
    const b1 = await s.addTask({ title: 'One' });
    const b2 = await s.addTask({ title: 'Two' });
    const task = await s.addTask();
    const updated = await s.services.taskService.setDependencies(s.manager, task.id, [b1.id, b2.id, b1.id]);
    expect(updated.blockedBy).toEqual([b1.id, b2.id]);
  });

  test('setting dependencies publishes task.dependenciesChanged with the task and actor', async () => {
    const s = await createScenario();
    const blocker = await s.addTask();
    const task = await s.addTask();
    const heard = [];
    s.eventBus.subscribe('task.dependenciesChanged', ({ task: eventTask, actor }) => heard.push(`${actor.name}:${eventTask.blockedBy.join(',')}`));
    await s.services.taskService.setDependencies(s.manager, task.id, [blocker.id]);
    expect(heard).toEqual([`Mona:${blocker.id}`]);
  });

  test('only this project’s manager can change dependencies (403), unknown task 404', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    await expect(s.services.taskService.setDependencies(s.alice, task.id, [])).rejects.toMatchObject({ status: 403 });
    await expect(s.services.taskService.setDependencies(s.manager, 'nope', [])).rejects.toMatchObject({ status: 404 });
  });

  test('a blocker must be another existing task of the same project', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const { taskService } = s.services;

    await expect(taskService.setDependencies(s.manager, task.id, [task.id])).rejects.toMatchObject({ status: 400 });
    await expect(taskService.setDependencies(s.manager, task.id, ['missing'])).rejects.toMatchObject({ status: 400 });
    await expect(taskService.setDependencies(s.manager, task.id, 'not-a-list')).rejects.toMatchObject({ status: 400 });
    await expect(taskService.setDependencies(s.manager, task.id, [42])).rejects.toMatchObject({ status: 400 });
    expect((await s.repositories.taskRepository.findById(task.id)).blockedBy).toEqual([]);

    // A task in another project cannot be a blocker.
    const otherProject = await s.repositories.projectRepository.create({
      name: 'Other', managerId: s.manager.id, members: [{ id: s.alice.id, name: s.alice.name }],
    });
    const foreign = await s.addTask({ projectId: otherProject.id });
    await expect(taskService.setDependencies(s.manager, task.id, [foreign.id])).rejects.toMatchObject({ status: 400 });
  });

  test('a dependency cycle is rejected (400) and the old dependencies stay', async () => {
    const s = await createScenario();
    const a = await s.addTask({ title: 'A' });
    const b = await s.addTask({ title: 'B' });
    const c = await s.addTask({ title: 'C' });
    const { taskService } = s.services;

    await taskService.setDependencies(s.manager, b.id, [a.id]); // b waits for a
    await taskService.setDependencies(s.manager, c.id, [b.id]); // c waits for b
    await expect(taskService.setDependencies(s.manager, a.id, [c.id]))
      .rejects.toMatchObject({ status: 400 }); // a -> c -> b -> a

    expect((await s.repositories.taskRepository.findById(a.id)).blockedBy).toEqual([]);
    await expect(taskService.setDependencies(s.manager, a.id, [b.id, c.id]))
      .rejects.toMatchObject({ status: 400 });
  });

  test('a blocked task cannot start (400), the status stays To Do, and the message names the blocker', async () => {
    const s = await createScenario();
    const blocker = await s.addTask({ title: 'Prepare assets' });
    const task = await s.addTask();
    await s.services.taskService.setDependencies(s.manager, task.id, [blocker.id]);

    await expect(s.services.taskService.changeStatus(s.alice, task.id, 'In Progress'))
      .rejects.toMatchObject({ status: 400, message: expect.stringContaining('Prepare assets') });
    expect((await s.repositories.taskRepository.findById(task.id)).status).toBe('To Do');
  });

  test('once every blocker is Done the task can start', async () => {
    const s = await createScenario();
    const blocker = await s.addTask({ title: 'Prepare assets' });
    const task = await s.addTask();
    const { taskService } = s.services;
    await taskService.setDependencies(s.manager, task.id, [blocker.id]);

    await taskService.changeStatus(s.alice, blocker.id, 'In Progress');
    await taskService.changeStatus(s.alice, blocker.id, 'Done');

    const started = await taskService.changeStatus(s.alice, task.id, 'In Progress');
    expect(started.status).toBe('In Progress');
  });

  test('with several blockers, all of them must be Done', async () => {
    const s = await createScenario();
    const b1 = await s.addTask({ title: 'One' });
    const b2 = await s.addTask({ title: 'Two' });
    const task = await s.addTask();
    const { taskService } = s.services;
    await taskService.setDependencies(s.manager, task.id, [b1.id, b2.id]);
    await taskService.changeStatus(s.alice, b1.id, 'In Progress');
    await taskService.changeStatus(s.alice, b1.id, 'Done');

    await expect(taskService.changeStatus(s.alice, task.id, 'In Progress')).rejects.toMatchObject({ status: 400 });
    expect((await s.repositories.taskRepository.findById(task.id)).status).toBe('To Do');
  });

  test('a task that becomes blocked in flight cannot be finished while its blocker is open', async () => {
    const s = await createScenario();
    const blocker = await s.addTask({ title: 'Late blocker' });
    const task = await s.addTask();
    const { taskService } = s.services;
    await taskService.changeStatus(s.alice, task.id, 'In Progress');
    await taskService.setDependencies(s.manager, task.id, [blocker.id]);

    await expect(taskService.changeStatus(s.alice, task.id, 'Done')).rejects.toMatchObject({ status: 400 });
    expect((await s.repositories.taskRepository.findById(task.id)).status).toBe('In Progress');
  });

  test('deleting a blocker removes it from the tasks that waited for it', async () => {
    const s = await createScenario();
    const blocker = await s.addTask({ title: 'Soon gone' });
    const other = await s.addTask({ title: 'Stays' });
    const task = await s.addTask();
    const { taskService } = s.services;
    await taskService.setDependencies(s.manager, task.id, [blocker.id, other.id]);

    await taskService.remove(s.manager, blocker.id);
    const updated = await s.repositories.taskRepository.findById(task.id);
    expect(updated.blockedBy).toEqual([other.id]);
    // and the task can now start because its only remaining blocker (other) is... not Done! So it still blocks:
    await expect(taskService.changeStatus(s.alice, task.id, 'In Progress')).rejects.toMatchObject({ status: 400 });

    await taskService.setDependencies(s.manager, task.id, []);
    expect((await taskService.changeStatus(s.alice, task.id, 'In Progress')).status).toBe('In Progress');
  });

  test('HTTP: PUT /api/tasks/:id/dependencies (manager only) returns the updated task', async () => {
    const s = await createScenario();
    const blocker = await s.addTask();
    const task = await s.addTask();

    expect((await request(s.app).put(`/api/tasks/${task.id}/dependencies`).send({ blockedBy: [blocker.id] })).status).toBe(401);
    expect((await request(s.app).put(`/api/tasks/${task.id}/dependencies`).set(s.authFor(s.alice)).send({ blockedBy: [blocker.id] })).status).toBe(403);

    const res = await request(s.app).put(`/api/tasks/${task.id}/dependencies`)
      .set(s.authFor(s.manager)).send({ blockedBy: [blocker.id] });
    expect(res.status).toBe(200);
    expect(res.body.blockedBy).toEqual([blocker.id]);

    const list = await request(s.app).get(`/api/projects/${s.project.id}/tasks`).set(s.authFor(s.alice));
    expect(list.body.find((item) => item.id === task.id).blockedBy).toEqual([blocker.id]);
  });

  test('HTTP: starting a blocked task returns 400 with an explanation', async () => {
    const s = await createScenario();
    const blocker = await s.addTask({ title: 'API contract' });
    const task = await s.addTask();
    await s.services.taskService.setDependencies(s.manager, task.id, [blocker.id]);

    const res = await request(s.app).patch(`/api/tasks/${task.id}/status`)
      .set(s.authFor(s.alice)).send({ status: 'In Progress' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/blocked/i);
    expect(res.body.error).toContain('API contract');
  });
});
