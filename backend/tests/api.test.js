const request = require('supertest');
const { createScenario, PASSWORD } = require('./helpers');

// Hassan, Phase 3 — the whole happy path through the real HTTP API, all features working together.
const login = async (app, email) => {
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  return { Authorization: `Bearer ${res.body.token}` };
};

describe('US1–US6 - happy path through the HTTP API', () => {
  test('assign → notify → move → comment → notify manager → repeat → report', async () => {
    const s = await createScenario();
    const mona = await login(s.app, 'mona@test.com');
    const alice = await login(s.app, 'alice@test.com');

    // FR1: the manager creates and assigns a task
    const created = await request(s.app).post('/api/tasks').set(mona).send({
      projectId: s.project.id, title: 'Launch page', assigneeId: s.alice.id, dueDate: '2026-11-10',
    });
    expect(created.status).toBe(201);
    const taskId = created.body.id;

    // FR4: Alice has exactly one unread notification
    const aliceInbox = await request(s.app).get('/api/notifications').set(alice);
    expect(aliceInbox.body).toHaveLength(1);
    expect(aliceInbox.body[0]).toMatchObject({ message: 'You were assigned "Launch page"', isRead: false });

    // FR2: Alice moves the task with one request
    const moved = await request(s.app).patch(`/api/tasks/${taskId}/status`).set(alice).send({ status: 'In Progress' });
    expect(moved.body.status).toBe('In Progress');

    // FR3: Alice comments
    await request(s.app).post(`/api/tasks/${taskId}/comments`).set(alice).send({ text: 'Started' }).expect(201);
    const comments = await request(s.app).get(`/api/tasks/${taskId}/comments`).set(mona);
    expect(comments.body.map((c) => c.authorName)).toEqual(['Alice']);

    // FR4: the manager was told about the status change
    const monaInbox = await request(s.app).get('/api/notifications').set(mona);
    expect(monaInbox.body[0].message).toBe('Alice moved "Launch page" to In Progress');

    // FR5: the manager makes it weekly; on its due date the job copies it and Alice is told
    await request(s.app).patch(`/api/tasks/${taskId}/recurrence`).set(mona).send({ recurrence: 'weekly' }).expect(200);
    s.advance(9); // 11 Nov: one day after the due date
    const [copy] = await s.services.recurrenceService.createDueCopies();
    expect(copy).toMatchObject({ title: 'Launch page', status: 'To Do' });
    const aliceInboxLater = await request(s.app).get('/api/notifications').set(alice);
    expect(aliceInboxLater.body[0].message).toBe('Recurring task "Launch page" was created');

    // FR6: the report counts both tasks; the original (past due, not Done) is overdue
    const report = await request(s.app).get(`/api/projects/${s.project.id}/report`).set(mona);
    expect(report.body.total).toBe(2);
    expect(report.body.byStatus).toEqual({ 'To Do': 1, 'In Progress': 1, Done: 0 });
    expect(report.body.overdue.map((t) => t.id)).toEqual([taskId]);
  });
});
