import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, sheet, uiLogin, view } from './helpers';

test.describe('US4 / FR4 - notifications', () => {
  test('the assignee is notified, and opening the item marks it read and opens the task', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));

    await uiLogin(page, 'alice');
    await expect(view(page, /Inbox.*unread/)).toBeVisible(); // the unread count is on the tab
    await view(page, /Inbox/).click();

    const note = page.getByTestId('note').filter({ hasText: `You were assigned "${task.title}"` });
    await expect(note).toContainText('New');
    await note.getByRole('button', { name: 'Open task' }).click();

    await expect(sheet(page)).toContainText(task.title);
    await expect(note).not.toContainText('New');
  });

  test('the manager is notified when the assignee changes the stage', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const alice = await apiLogin(request, 'alice');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));
    const move = await request.patch(`/api/tasks/${task.id}/status`, { headers: alice.headers, data: { status: 'In Progress' } });
    expect(move.ok()).toBeTruthy();

    await uiLogin(page, 'manager');
    await view(page, /Inbox/).click();
    await expect(page.getByTestId('note').filter({ hasText: `Alice Member moved "${task.title}" to In Progress` })).toBeVisible();
  });
});
