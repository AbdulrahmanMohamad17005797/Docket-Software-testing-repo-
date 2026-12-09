const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createTestSystem } = require('./helpers');
const { createApp } = require('../src/api/app');

// Deployment (bonus): in production one server answers both the API and the built React app.
describe('serving the built front end (single-service deployment)', () => {
  let dir;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docket-dist-'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>Docket</title>');
    fs.writeFileSync(path.join(dir, 'app.js'), 'console.log(1)');
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  const appWithFrontend = () => createApp({ ...createTestSystem(), staticDir: dir });

  test('GET / returns the React app', async () => {
    const res = await request(appWithFrontend()).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Docket</title>');
  });

  test('static files are served as they are', async () => {
    const res = await request(appWithFrontend()).get('/app.js');
    expect(res.status).toBe(200);
    expect(res.text).toBe('console.log(1)');
  });

  test('an unknown page (e.g. a reload on a deep link) falls back to the React app', async () => {
    const res = await request(appWithFrontend()).get('/some/page');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Docket</title>');
  });

  test('the API never falls back to the web page: health is JSON, an unknown API route is a JSON error', async () => {
    const app = appWithFrontend();
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' });
    const res = await request(app).get('/api/nope'); // behind the login check, so 401 without a token
    expect(res.status).toBe(401);
    expect(res.type).toBe('application/json');
    expect(res.body.error).toEqual(expect.any(String));
    expect(res.text).not.toContain('<title>Docket</title>');
  });

  test('without a staticDir (development and tests) nothing extra is served', async () => {
    expect((await request(createTestSystem().app).get('/')).status).toBe(404);
  });
});
