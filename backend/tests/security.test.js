const request = require('supertest');
const { createTestSystem, PASSWORD } = require('./helpers');
const { requireRole, requireManager } = require('../src/api/middleware/requireRole');

// Abdulrahman, Phase 1 — login, tokens and the role check.
describe('Login (AuthService)', () => {
  test('correct email and password → token and user, never the password hash', async () => {
    const s = createTestSystem();
    await s.addUser('Mona', 'manager');
    const result = await s.services.authService.login({ email: 'mona@test.com', password: PASSWORD });
    expect(result.token).toEqual(expect.any(String));
    expect(result.user).toEqual({ id: expect.any(String), name: 'Mona', email: 'mona@test.com', role: 'manager' });
    expect(result.user.passwordHash).toBeUndefined();
  });

  test('wrong password and unknown email give the same 401 message', async () => {
    const s = createTestSystem();
    await s.addUser('Mona', 'manager');
    const wrong = request(s.app).post('/api/auth/login').send({ email: 'mona@test.com', password: 'nope' });
    const unknown = request(s.app).post('/api/auth/login').send({ email: 'who@test.com', password: PASSWORD });
    for (const res of [await wrong, await unknown]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Wrong email or password');
    }
  });
});

describe('Token check (authenticate)', () => {
  test('a private route without a token answers 401', async () => {
    const res = await request(createTestSystem().app).get('/api/projects');
    expect(res.status).toBe(401);
  });

  test('a fake token answers 401', async () => {
    const res = await request(createTestSystem().app).get('/api/projects')
      .set('Authorization', 'Bearer fake.token.here');
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid or expired token');
  });

  test('the token carries id, role and name', async () => {
    const s = createTestSystem();
    const mona = await s.addUser('Mona', 'manager');
    expect(s.tokenService.verify(s.tokenService.sign(mona))).toEqual(mona);
  });
});

describe('NFR1 role check — currying and partial application', () => {
  const run = (middleware, role) => {
    const next = jest.fn();
    middleware({ user: { role } }, {}, next);
    return next.mock.calls[0][0]; // undefined = allowed, an error = blocked
  };

  test('requireRole(role) returns a middleware that lets that role through', () => {
    expect(run(requireRole('member'), 'member')).toBeUndefined();
  });

  test('requireManager (partially applied) blocks a member with 403 and lets a manager through', () => {
    expect(run(requireManager, 'member').status).toBe(403);
    expect(run(requireManager, 'manager')).toBeUndefined();
  });
});
