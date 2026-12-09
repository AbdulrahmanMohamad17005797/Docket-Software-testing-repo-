import { expect } from '@playwright/test';

export const PASSWORD = 'password123';
export const EMAIL = { manager: 'manager@example.com', alice: 'alice@example.com', bob: 'bob@example.com' };

export const uniqueTitle = (prefix) => `${prefix} ${Date.now()}`;

/** YYYY-MM-DD, n days from today. */
export const dueInDays = (n) => {
  const d = new Date(Date.now() + n * 86400000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** Logs in through the API (fast set-up for a test) and returns the user and request headers. */
export async function apiLogin(request, who) {
  const response = await request.post('/api/auth/login', { data: { email: EMAIL[who], password: PASSWORD } });
  expect(response.ok(), `API login as ${who}`).toBeTruthy();
  const { token, user } = await response.json();
  return { user, headers: { Authorization: `Bearer ${token}` } };
}

export async function firstProject(request, session) {
  const response = await request.get('/api/projects', { headers: session.headers });
  const projects = await response.json();
  expect(projects.length, 'the seeded project exists').toBeGreaterThan(0);
  return projects[0];
}

/** Creates a task for Alice through the API and returns it. */
export async function createTaskFor(request, manager, project, overrides = {}) {
  const alice = project.members.find((m) => m.name === 'Alice Member');
  const response = await request.post('/api/tasks', {
    headers: manager.headers,
    data: { projectId: project.id, title: uniqueTitle('E2E task'), assigneeId: alice.id, dueDate: dueInDays(5), ...overrides },
  });
  expect(response.status(), 'task created through the API').toBe(201);
  return response.json();
}

/** Signs in through the login screen, like a real user. */
export async function uiLogin(page, who) {
  await page.goto('/');
  await page.getByLabel('Email').fill(EMAIL[who]);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
}

export const row = (page, title) => page.getByTestId('task-row').filter({ hasText: title });
export const openTask = (page, title) => row(page, title).locator('[data-focus="open"]').click();
export const sheet = (page) => page.getByRole('complementary', { name: 'Task details' });
export const view = (page, name) => page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name });
