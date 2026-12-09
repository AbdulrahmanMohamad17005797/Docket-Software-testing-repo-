import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, openTask, sheet, uiLogin, view } from './helpers';

test.describe('NFR1 - only managers can create, assign or delete tasks', () => {
  test('a member sees none of the manager controls', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));

    await uiLogin(page, 'alice');
    await expect(page.getByRole('form', { name: 'Add a task' })).toHaveCount(0);
    await expect(view(page, 'Report')).toHaveCount(0);
    await openTask(page, task.title);
    await expect(sheet(page).getByRole('combobox', { name: 'Repeat' })).toHaveCount(0);
    await expect(sheet(page).getByRole('button', { name: 'Delete task' })).toHaveCount(0);
  });

  test('the API itself answers 403 / 401 (not just a hidden button)', async ({ request }) => {
    const manager = await apiLogin(request, 'manager');
    const alice = await apiLogin(request, 'alice');
    const project = await firstProject(request, manager);
    const task = await createTaskFor(request, manager, project);

    const create = await request.post('/api/tasks', {
      headers: alice.headers, data: { projectId: project.id, title: 'sneaky', assigneeId: alice.user.id, dueDate: '2099-01-01' },
    });
    expect(create.status()).toBe(403);
    expect((await request.delete(`/api/tasks/${task.id}`, { headers: alice.headers })).status()).toBe(403);
    expect((await request.get(`/api/projects/${project.id}/report`, { headers: alice.headers })).status()).toBe(403);
    expect((await request.get('/api/projects')).status()).toBe(401);

    const stillThere = await request.get(`/api/projects/${project.id}/tasks`, { headers: manager.headers });
    expect((await stillThere.json()).map((t) => t.id)).toContain(task.id);
  });
});
