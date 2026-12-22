import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, openTask, row, sheet, uiLogin, uniqueTitle } from './helpers';

test.describe('v2 - dependencies and the activity timeline', () => {
  test('a manager adds a blocker from the sheet, sees the badge, history and toast, and Undo restores it', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const project = await firstProject(request, manager);
    const bob = project.members.find((member) => member.name === 'Bob Member');
    const blocker = await createTaskFor(request, manager, project, {
      assigneeId: bob.id, title: uniqueTitle('E2E blocker'),
    });
    const dependent = await createTaskFor(request, manager, project, { title: uniqueTitle('E2E dependent') });

    await uiLogin(page, 'manager');
    await openTask(page, dependent.title);
    await sheet(page).getByRole('button', { name: 'Edit dependencies' }).click();
    await sheet(page).getByRole('checkbox', { name: new RegExp(blocker.title) }).check();
    await sheet(page).getByRole('button', { name: 'Save dependencies' }).click();

    const toast = page.locator('.toast');
    await expect(toast).toContainText(`Dependencies updated for “${dependent.title}”`);
    await expect(sheet(page)).toContainText(blocker.title); // listed under "Blocked by"
    await expect(sheet(page).getByRole('list', { name: 'Task history' })).toContainText('updated dependencies');

    await sheet(page).getByRole('button', { name: 'Close task' }).click();
    await expect(row(page, dependent.title)).toContainText('Blocked by 1');

    await toast.getByRole('button', { name: 'Undo' }).click();
    await expect(toast).toHaveCount(0);
    await expect(row(page, dependent.title)).not.toContainText('Blocked by');
  });

  test('a blocked task cannot be started: the server message is shown and the stage does not move', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const project = await firstProject(request, manager);
    const bob = project.members.find((member) => member.name === 'Bob Member');
    const blocker = await createTaskFor(request, manager, project, {
      assigneeId: bob.id, title: uniqueTitle('E2E hard blocker'),
    });
    const dependent = await createTaskFor(request, manager, project, { title: uniqueTitle('E2E held task') });
    const link = await request.put(`/api/tasks/${dependent.id}/dependencies`, {
      headers: manager.headers, data: { blockedBy: [blocker.id] },
    });
    expect(link.ok(), 'dependency saved through the API').toBeTruthy();

    await uiLogin(page, 'alice');
    await expect(row(page, dependent.title)).toContainText('Blocked by 1');
    await row(page, dependent.title).getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('alert')).toContainText('blocked by unfinished work');
    await expect(row(page, dependent.title)).toContainText('To Do');
  });

  test('a seeded task with history shows assigned, stage changes, reopen and comments in its sheet', async ({ page }) => {
    await uiLogin(page, 'alice');
    await openTask(page, 'Fix footer newsletter form');
    const history = sheet(page).getByRole('list', { name: 'Task history' });
    await expect(history).toContainText('assigned "Fix footer newsletter form"');
    await expect(history).toContainText('moved "Fix footer newsletter form" to Done');
    await expect(history).toContainText('reopened "Fix footer newsletter form"');
    await expect(sheet(page).getByRole('list', { name: 'Comments' })).toContainText('submit button still overlaps');
  });
});
