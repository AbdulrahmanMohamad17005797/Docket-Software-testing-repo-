const request = require('supertest');
const { createScenario } = require('./helpers');

// Omar, Phase 2 — FR6 report service and route.
describe('US6 / FR6 - project report', () => {
  test('counts per status add up to the total and overdue tasks are listed', async () => {
    const s = await createScenario();
    await s.addTask({ title: 'Late', dueDate: s.inDays(-2) });
    await s.addTask({ title: 'Doing', status: 'In Progress' });
    await s.addTask({ title: 'Finished', status: 'Done', dueDate: s.inDays(-5) });
    const report = await s.services.reportService.forProject(s.manager, s.project.id);
    expect(report.total).toBe(3);
    expect(report.byStatus).toEqual({ 'To Do': 1, 'In Progress': 1, Done: 1 });
    expect(report.overdue.map((t) => t.title)).toEqual(['Late']);
  });

  test('only the manager of the project can see it (403); unknown project 404', async () => {
    const s = await createScenario();
    await expect(s.services.reportService.forProject(s.alice, s.project.id)).rejects.toMatchObject({ status: 403 });
    await expect(s.services.reportService.forProject(s.manager, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  test('GET /api/projects/:id/report: manager 200, member 403 (NFR1)', async () => {
    const s = await createScenario();
    const url = `/api/projects/${s.project.id}/report`;
    expect((await request(s.app).get(url).set(s.authFor(s.manager))).status).toBe(200);
    expect((await request(s.app).get(url).set(s.authFor(s.alice))).status).toBe(403);
  });
});
