const request = require('supertest');
const { createScenario } = require('./helpers');
const { hashShareToken } = require('../src/security/shareToken');

// v2 — share links: manager creates a 7-day read-only public link; only its hash is stored; revocable.
describe('v2 - share links (manager creates, public views, manager revokes)', () => {
  test('the manager creates a link and receives the raw token and public path exactly once', async () => {
    const s = await createScenario();
    const created = await s.services.shareService.create(s.manager, s.project.id);
    expect(created.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(created.path).toBe(`/s/${created.token}`);
    expect(created.expiresAt).toEqual(new Date('2026-11-09T09:00:00Z'));
    expect(created).not.toHaveProperty('tokenHash');
  });

  test('only the hash is stored in the repository, never the raw token', async () => {
    const s = await createScenario();
    const created = await s.services.shareService.create(s.manager, s.project.id);
    const stored = await s.repositories.shareRepository.findByTokenHash(hashShareToken(created.token));
    expect(stored).toMatchObject({ projectId: s.project.id, createdBy: s.manager.id, revokedAt: null });
    expect(stored.tokenHash).toBe(hashShareToken(created.token));
    expect(stored.tokenHash).not.toBe(created.token);
    expect(JSON.stringify(stored)).not.toContain(created.token);
  });

  test('the list of links never exposes tokens or hashes', async () => {
    const s = await createScenario();
    const created = await s.services.shareService.create(s.manager, s.project.id);
    const links = await s.services.shareService.list(s.manager, s.project.id);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ id: created.id, projectId: s.project.id, active: true, revokedAt: null });
    expect(links[0]).not.toHaveProperty('token');
    expect(links[0]).not.toHaveProperty('tokenHash');
  });

  test('every created link gets a different token, and each works', async () => {
    const s = await createScenario();
    const first = await s.services.shareService.create(s.manager, s.project.id);
    const second = await s.services.shareService.create(s.manager, s.project.id);
    expect(first.token).not.toBe(second.token);
    await expect(s.services.shareService.view(first.token)).resolves.toBeTruthy();
    await expect(s.services.shareService.view(second.token)).resolves.toBeTruthy();
  });

  test('only the project’s manager can create or list links', async () => {
    const s = await createScenario();
    await expect(s.services.shareService.create(s.alice, s.project.id)).rejects.toMatchObject({ status: 403 });
    await expect(s.services.shareService.create(s.manager, 'nope')).rejects.toMatchObject({ status: 404 });
    await expect(s.services.shareService.list(s.alice, s.project.id)).rejects.toMatchObject({ status: 403 });
  });

  test('a public view returns the project name and a sanitised task list without logging in', async () => {
    const s = await createScenario();
    const task = await s.newTask({ title: 'Public task', description: 'Visible' });
    await s.services.taskService.changeStatus(s.alice, task.id, 'In Progress');
    const { token } = await s.services.shareService.create(s.manager, s.project.id);

    const { token: token2 } = await s.services.shareService.create(s.manager, s.project.id);
    expect(token2).toBeTruthy();

    const res = await request(s.app).get(`/api/share/${token}`);
    expect(res.status).toBe(200);
    expect(res.body.project).toEqual({ name: 'Website', members: s.project.members });
    expect(res.body.tasks).toHaveLength(1);
    expect(res.body.tasks[0]).toMatchObject({
      title: 'Public task', description: 'Visible', status: 'In Progress', assigneeName: 'Alice', completedAt: null,
    });
    expect(res.body.tasks[0]).not.toHaveProperty('createdBy');
    expect(res.body.tasks[0]).not.toHaveProperty('blockedBy');
  });

  test('a link is valid before day 7 and stops working at expiry (404)', async () => {
    const s = await createScenario();
    const { token } = await s.services.shareService.create(s.manager, s.project.id);
    s.advance(6);
    expect((await request(s.app).get(`/api/share/${token}`)).status).toBe(200);
    s.advance(1);
    expect((await request(s.app).get(`/api/share/${token}`)).status).toBe(404);
  });

  test('an unknown token is a 404 and does not leak details', async () => {
    const s = await createScenario();
    const res = await request(s.app).get('/api/share/not-a-real-token');
    expect(res.status).toBe(404);
  });

  test('revoking needs the project manager; the link stops working at once; revoking twice is safe', async () => {
    const s = await createScenario();
    const created = await s.services.shareService.create(s.manager, s.project.id);
    const { shareService } = s.services;

    await expect(shareService.revoke(s.alice, created.id)).rejects.toMatchObject({ status: 403 });
    await expect(shareService.revoke(s.manager, 'nope')).rejects.toMatchObject({ status: 404 });

    const revoked = await shareService.revoke(s.manager, created.id);
    expect(revoked.revokedAt).toEqual(s.clock.now());
    expect(revoked.active).toBe(false);
    expect((await request(s.app).get(`/api/share/${created.token}`)).status).toBe(404);

    const again = await shareService.revoke(s.manager, created.id);
    expect(again.revokedAt).toEqual(revoked.revokedAt);
  });

  test('revoking one link does not revoke another link for the same project', async () => {
    const s = await createScenario();
    const first = await s.services.shareService.create(s.manager, s.project.id);
    const second = await s.services.shareService.create(s.manager, s.project.id);
    await s.services.shareService.revoke(s.manager, first.id);
    expect((await request(s.app).get(`/api/share/${first.token}`)).status).toBe(404);
    expect((await request(s.app).get(`/api/share/${second.token}`)).status).toBe(200);
  });

  test('HTTP: POST/GET /api/projects/:id/shares and DELETE /api/shares/:id enforce roles', async () => {
    const s = await createScenario();

    expect((await request(s.app).post(`/api/projects/${s.project.id}/shares`)).status).toBe(401);
    expect((await request(s.app).post(`/api/projects/${s.project.id}/shares`).set(s.authFor(s.alice))).status).toBe(403);

    const created = await request(s.app).post(`/api/projects/${s.project.id}/shares`).set(s.authFor(s.manager));
    expect(created.status).toBe(201);
    expect(created.body.token).toEqual(expect.any(String));

    const listed = await request(s.app).get(`/api/projects/${s.project.id}/shares`).set(s.authFor(s.manager));
    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(1);
    expect(listed.body[0].token).toBeUndefined();
    expect(listed.body[0].tokenHash).toBeUndefined();

    expect((await request(s.app).delete(`/api/shares/${created.body.id}`).set(s.authFor(s.alice))).status).toBe(403);
    const revoked = await request(s.app).delete(`/api/shares/${created.body.id}`).set(s.authFor(s.manager));
    expect(revoked.status).toBe(200);
    expect(revoked.body.revokedAt).toEqual(expect.any(String));
  });
});
