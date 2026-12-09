const request = require('supertest');
const { createScenario } = require('./helpers');

// Abdulrahman — deleting a task (NFR1: manager-only). Complements createTask.test.js with the error paths
// and with side-effect checks: a rejected delete must leave the task in place.
describe('NFR1 + delete — DELETE /api/tasks/:id', () => {
  const del = (s, taskId, user) => {
    const call = request(s.app).delete(`/api/tasks/${taskId}`);
    return user ? call.set(s.authFor(user)) : call;
  };

  test('204, and the task disappears from the project board', async () => {
    const s = await createScenario();
    const task = await s.addTask();

    expect((await del(s, task.id, s.manager)).status).toBe(204);

    const board = await request(s.app).get(`/api/projects/${s.project.id}/tasks`).set(s.authFor(s.manager));
    expect(board.body.map((t) => t.id)).not.toContain(task.id);
  });

  test('deleting the same task twice → 404 the second time', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    await del(s, task.id, s.manager);
    expect((await del(s, task.id, s.manager)).status).toBe(404);
  });

  test('an unknown task id → 404', async () => {
    const s = await createScenario();
    expect((await del(s, 'does-not-exist', s.manager)).status).toBe(404);
  });

  test('no token → 401', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    expect((await del(s, task.id)).status).toBe(401);
    expect(await s.repositories.taskRepository.findById(task.id)).not.toBeNull();
  });

  test('a member → 403 and the task is still there', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    expect((await del(s, task.id, s.alice)).status).toBe(403);
    expect(await s.repositories.taskRepository.findById(task.id)).not.toBeNull();
  });

  test('a manager of ANOTHER project → 403 and the task is still there', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const otherManager = await s.addUser('Omar', 'manager');
    expect((await del(s, task.id, otherManager)).status).toBe(403);
    expect(await s.repositories.taskRepository.findById(task.id)).not.toBeNull();
  });
});
