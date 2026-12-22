import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ApiError, api, session, setUnauthorizedHandler } from './client';

const reply = (status, body = {}) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

describe('API facade', () => {
  let fetchMock;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    setUnauthorizedHandler(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  test('sends the Bearer token and the JSON body', async () => {
    session.save({ token: 'TOKEN', user: { id: '1' } });
    fetchMock.mockResolvedValue(reply(201, { id: 't1' }));

    await api.createTask({ title: 'x' });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/tasks');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer TOKEN');
    expect(JSON.parse(options.body)).toEqual({ title: 'x' });
  });

  test('US7: updateTask sends PATCH /api/tasks/:id with only the given changes', async () => {
    session.save({ token: 'TOKEN', user: { id: '1' } });
    fetchMock.mockResolvedValue(reply(200, { id: 't1', title: 'New' }));
    await expect(api.updateTask('t1', { title: 'New' })).resolves.toEqual({ id: 't1', title: 'New' });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/tasks/t1');
    expect(options.method).toBe('PATCH');
    expect(JSON.parse(options.body)).toEqual({ title: 'New' });
  });

  test('login is sent without an Authorization header', async () => {
    fetchMock.mockResolvedValue(reply(200, { token: 'T', user: {} }));
    await api.login({ email: 'a@b.c', password: 'secret' });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  test('204 No Content resolves to null (delete task)', async () => {
    fetchMock.mockResolvedValue(reply(204));
    await expect(api.deleteTask('t1')).resolves.toBeNull();
  });

  test('the server\'s error message becomes an ApiError with the status', async () => {
    fetchMock.mockResolvedValue(reply(400, { error: 'Title is required' }));
    const failure = api.createTask({}).catch((e) => e);
    await expect(failure).resolves.toBeInstanceOf(ApiError);
    await expect(failure).resolves.toMatchObject({ message: 'Title is required', status: 400 });
  });

  test('a body without an error field gets a generic message', async () => {
    fetchMock.mockResolvedValue(reply(500, {}));
    await expect(api.listProjects()).rejects.toMatchObject({ message: 'Request failed (500)', status: 500 });
  });

  test('a network failure becomes a friendly message with status 0', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(api.listProjects()).rejects.toMatchObject({ status: 0, message: expect.stringContaining('Cannot reach the server') });
  });

  test('a 401 for a logged-in user ends the session', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    session.save({ token: 'OLD', user: { id: '1' } });
    fetchMock.mockResolvedValue(reply(401, { error: 'Invalid or expired token' }));
    await expect(api.listProjects()).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test('a 401 at login (wrong password) does not end any session', async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockResolvedValue(reply(401, { error: 'Wrong email or password' }));
    await expect(api.login({})).rejects.toMatchObject({ message: 'Wrong email or password' });
    expect(handler).not.toHaveBeenCalled();
  });

  test('v2 methods call the documented endpoints', async () => {
    fetchMock.mockResolvedValue(reply(200, {}));
    await api.reopenTask('t1');
    await api.setDependencies('t1', ['t0']);
    await api.listActivity('t1');
    await api.workload('p1');
    await api.createShare('p1');
    await api.listShares('p1');
    await api.revokeShare('s1');
    await api.sharedProject('tok/en');

    const calls = fetchMock.mock.calls.map(([url, options]) => `${options.method} ${url}${options.body ? ` ${options.body}` : ''}`);
    expect(calls).toEqual([
      'POST /api/tasks/t1/reopen',
      'PUT /api/tasks/t1/dependencies {"blockedBy":["t0"]}',
      'GET /api/tasks/t1/activity',
      'GET /api/projects/p1/workload',
      'POST /api/projects/p1/shares',
      'GET /api/projects/p1/shares',
      'DELETE /api/shares/s1',
      'GET /api/share/tok%2Fen',
    ]);
  });
});
