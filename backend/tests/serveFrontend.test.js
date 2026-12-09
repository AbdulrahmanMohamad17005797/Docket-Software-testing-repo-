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

  test('the API still answers JSON: health 200, unknown API route 404 with { error }', async () => {
    const app = appWithFrontend();
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' });
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual(expect.any(String));
  });

  test('without a staticDir (development and tests) nothing extra is served', async () => {
    expect((await request(createTestSystem().app).get('/')).status).toBe(404);
  });
});
