import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, row, uiLogin } from './helpers';

test.describe('US2 / FR2 + NFR2 - the assignee moves a task forward', () => {
  let title;
  test.beforeEach(async ({ request }) => {
    const manager = await apiLogin(request, 'manager');
    title = (await createTaskFor(request, manager, await firstProject(request, manager))).title;
  });

  test('ONE click per step: To Do -> In progress -> Done', async ({ page }) => {
    await uiLogin(page, 'alice');
    await expect(row(page, title)).toContainText('To Do');

    await row(page, title).getByRole('button', { name: 'Start' }).click(); // a single click
    await expect(row(page, title)).toContainText('In progress');

    await row(page, title).getByRole('button', { name: 'Finish' }).click(); // a single click
    await expect(page.getByRole('button', { name: /Done/, expanded: true })).toBeVisible(); // the Done group opens so it is not lost
    await expect(row(page, title)).toContainText('Done');
    await expect(row(page, title).getByRole('button', { name: /^(Start|Finish)/ })).toHaveCount(0);
  });

  test('another member sees the task under "Everyone" but cannot move it', async ({ page }) => {
    await uiLogin(page, 'bob');
    await expect(row(page, title)).toHaveCount(0); // members start on their own work
    await page.getByRole('radio', { name: 'Everyone' }).check();
    await expect(row(page, title)).toBeVisible();
    await expect(row(page, title).getByRole('button', { name: /^(Start|Finish)/ })).toHaveCount(0);
  });

  test('the same move can be made from the task sheet', async ({ page }) => {
    await uiLogin(page, 'alice');
    await row(page, title).locator('[data-focus="open"]').click();
    await page.getByRole('button', { name: 'Start this task' }).click();
    await expect(page.getByRole('button', { name: 'Finish this task' })).toBeVisible();
    await expect(row(page, title)).toContainText('In progress');
  });
});
