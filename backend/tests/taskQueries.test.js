const request = require('supertest');
const { createScenario } = require('./helpers');

// Omar, Phase 1 — reading projects and tasks, with the access rules.
describe("Reading projects and tasks (TaskService.listProjects, listByProject)", () => {
  test('a manager sees the projects they manage; a member sees the projects they belong to', async () => {
    const s = await createScenario();
    expect((await s.services.taskService.listProjects(s.manager)).map((p) => p.name)).toEqual(['Website']);
    expect((await s.services.taskService.listProjects(s.alice)).map((p) => p.name)).toEqual(['Website']);
    expect(await s.services.taskService.listProjects(s.carol)).toEqual([]);
  });

  test('project members see the project tasks, oldest first', async () => {
    const s = await createScenario();
    await s.addTask({ title: 'First' });
    s.advance(0.01);
    await s.addTask({ title: 'Second' });
    const tasks = await s.services.taskService.listByProject(s.bob, s.project.id);
    expect(tasks.map((t) => t.title)).toEqual(['First', 'Second']);
  });

  test('someone outside the project gets 403; an unknown project gives 404', async () => {
    const s = await createScenario();
    await expect(s.services.taskService.listByProject(s.carol, s.project.id)).rejects.toMatchObject({ status: 403 });
    await expect(s.services.taskService.listByProject(s.manager, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  test('GET /api/projects and /api/projects/:id/tasks work over HTTP', async () => {
    const s = await createScenario();
    await s.addTask();
    const projects = await request(s.app).get('/api/projects').set(s.authFor(s.manager));
    expect(projects.status).toBe(200);
    expect(projects.body[0].members.map((m) => m.name)).toEqual(['Alice', 'Bob']);
    const tasks = await request(s.app).get(`/api/projects/${s.project.id}/tasks`).set(s.authFor(s.alice));
    expect(tasks.status).toBe(200);
    expect(tasks.body).toHaveLength(1);
  });
});
