import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, openTask, row, sheet, uiLogin } from './helpers';

test.describe('NFR1 + delete - the manager deletes a task', () => {
  test('cancelling keeps the task; confirming removes it from the screen and the server', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const project = await firstProject(request, manager);
    const task = await createTaskFor(request, manager, project);

    await uiLogin(page, 'manager');
    await openTask(page, task.title);

    await sheet(page).getByRole('button', { name: 'Delete task' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('This cannot be undone');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row(page, task.title)).toBeVisible();

    await sheet(page).getByRole('button', { name: 'Delete task' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete task' }).click();

    await expect(row(page, task.title)).toHaveCount(0);
    const tasks = await (await request.get(`/api/projects/${project.id}/tasks`, { headers: manager.headers })).json();
    expect(tasks.map((t) => t.id)).not.toContain(task.id);
  });
});
