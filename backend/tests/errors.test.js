const request = require('supertest');
const express = require('express');
const { createApp } = require('../src/api/app');
const { asyncHandler } = require('../src/api/asyncHandler');
const { errorHandler } = require('../src/api/middleware/errorHandler');
const { ValidationError, ForbiddenError, NotFoundError } = require('../src/domain/errors');

// Hassan, Phase 1 — the app skeleton and error handling.
// The app is built with no services: health and error handling must work on their own.
const emptyApp = () => createApp({ services: {}, tokenService: null });
describe('API skeleton and error handling', () => {
  test('GET /api/health answers 200 { status: "ok" } without logging in', async () => {
    const res = await request(emptyApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('an unknown route answers 404', async () => {
    const res = await request(emptyApp()).get('/hello');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Route not found' });
  });

  test('a broken JSON body answers 400', async () => {
    const res = await request(emptyApp())
      .post('/api/auth/login').set('Content-Type', 'application/json').send('{ bad json');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid JSON body');
  });

  test.each([
    [new ValidationError('bad input'), 400],
    [new ForbiddenError(), 403],
    [new NotFoundError(), 404],
    [new Error('boom'), 500],
  ])('asyncHandler + errorHandler turn %s into status %i', async (error, status) => {
    const app = express();
    app.get('/fail', asyncHandler(async () => { throw error; }));
    app.use(errorHandler);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/fail');
    expect(res.status).toBe(status);
    console.error.mockRestore();
  });
});
