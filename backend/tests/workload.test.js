const request = require('supertest');
const { createScenario } = require('./helpers');

// v2 — workload query for the manager (per-member open/late/done counts).
describe('v2 - workload service and route', () => {
  test('the project manager gets per-member counts for the whole project', async () => {
    const s = await createScenario();
    await s.addTask({ title: 'Alice open', dueDate: s.inDays(-1) });
    await s.addTask({ title: 'Alice doing', assigneeId: s.alice.id, assigneeName: s.alice.name, status: 'In Progress' });
    await s.addTask({ title: 'Bob done', assigneeId: s.bob.id, assigneeName: s.bob.name, status: 'Done', completedAt: s.clock.now() });

    const workload = await s.services.workloadService.forProject(s.manager, s.project.id);
    expect(workload.projectId).toBe(s.project.id);
    expect(workload.members).toHaveLength(2);
    expect(workload.members[0]).toMatchObject({ assigneeId: s.alice.id, name: 'Alice', todo: 1, doing: 1, done: 0, open: 2, late: 1 });
    expect(workload.members[1]).toMatchObject({ assigneeId: s.bob.id, name: 'Bob', todo: 0, doing: 0, done: 1, open: 0, late: 0 });
  });

  test('only the manager of the project can read it (403); unknown project 404', async () => {
    const s = await createScenario();
    await expect(s.services.workloadService.forProject(s.alice, s.project.id)).rejects.toMatchObject({ status: 403 });
    await expect(s.services.workloadService.forProject(s.manager, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  test('HTTP: GET /api/projects/:id/workload is 200 for the manager, 403 for members, 401 anonymous', async () => {
    const s = await createScenario();
    const url = `/api/projects/${s.project.id}/workload`;
    expect((await request(s.app).get(url)).status).toBe(401);
    expect((await request(s.app).get(url).set(s.authFor(s.alice))).status).toBe(403);
    const res = await request(s.app).get(url).set(s.authFor(s.manager));
    expect(res.status).toBe(200);
    expect(res.body.projectId).toBe(s.project.id);
    expect(res.body.members).toHaveLength(2);
  });
});
