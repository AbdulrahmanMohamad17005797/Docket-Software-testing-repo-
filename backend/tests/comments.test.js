const request = require('supertest');
const { createScenario } = require('./helpers');

// Mahmoud, Phase 2 — FR3 comments + NFR3.
describe('US3 / FR3 - comments on a task', () => {
  test('a posted comment is listed oldest first with author and time', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    await s.services.commentService.add(s.alice, task.id, 'First');
    s.advance(0.01);
    await s.services.commentService.add(s.manager, task.id, '  Second  ');
    const comments = await s.services.commentService.list(s.bob, task.id);
    expect(comments.map((c) => [c.authorName, c.text])).toEqual([['Alice', 'First'], ['Mona', 'Second']]);
    expect(comments[0].createdAt).toEqual(new Date('2026-11-02T09:00:00Z')); // the time it was posted
  });

  test('an empty comment is rejected (400)', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    await expect(s.services.commentService.add(s.alice, task.id, '   ')).rejects.toMatchObject({ status: 400 });
  });

  test('someone outside the project gets 403; an unknown task gives 404', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    await expect(s.services.commentService.add(s.carol, task.id, 'hi')).rejects.toMatchObject({ status: 403 });
    await expect(s.services.commentService.list(s.alice, 'nope')).rejects.toMatchObject({ status: 404 });
  });

  test('POST and GET /api/tasks/:id/comments work over HTTP', async () => {
    const s = await createScenario();
    const task = await s.addTask();
    const posted = await request(s.app).post(`/api/tasks/${task.id}/comments`)
      .set(s.authFor(s.alice)).send({ text: 'Hello' });
    expect(posted.status).toBe(201);
    const listed = await request(s.app).get(`/api/tasks/${task.id}/comments`).set(s.authFor(s.manager));
    expect(listed.body.map((c) => c.text)).toEqual(['Hello']);
  });
});

describe('NFR3 Performance - a task with 100 comments loads in under 2 s', () => {
  test('Given 100 comments, When a member opens the task, Then all load within 2 s, oldest first', async () => {
    // Given
    const s = await createScenario();
    const task = await s.addTask();
    for (let i = 1; i <= 100; i += 1) {
      await s.services.commentService.add(s.alice, task.id, `Comment ${i}`);
      s.advance(0.0001);
    }
    // When
    const started = Date.now();
    const res = await request(s.app).get(`/api/tasks/${task.id}/comments`).set(s.authFor(s.bob));
    const elapsed = Date.now() - started;
    // Then
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(100);
    expect(res.body[0].text).toBe('Comment 1');
    expect(elapsed).toBeLessThan(2000);
  });
});
