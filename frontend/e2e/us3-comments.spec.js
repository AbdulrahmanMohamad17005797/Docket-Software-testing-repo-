import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, openTask, sheet, uiLogin } from './helpers';

test.describe('US3 / FR3 - members comment on a task', () => {
  let title;
  test.beforeEach(async ({ request }) => {
    const manager = await apiLogin(request, 'manager');
    title = (await createTaskFor(request, manager, await firstProject(request, manager))).title;
  });

  test('comments from two people appear oldest first with their authors', async ({ page }) => {
    await uiLogin(page, 'alice');
    await openTask(page, title);
    await sheet(page).getByLabel('Add a comment').fill('Started working on it');
    await sheet(page).getByRole('button', { name: 'Post comment' }).click();
    await expect(sheet(page).getByRole('list', { name: 'Comments' })).toContainText('Started working on it');
    await page.getByRole('button', { name: 'Log out' }).click();

    await uiLogin(page, 'manager');
    await openTask(page, title);
    await sheet(page).getByLabel('Add a comment').fill('Thanks, keep me posted');
    await sheet(page).getByRole('button', { name: 'Post comment' }).click();

    const items = sheet(page).getByRole('list', { name: 'Comments' }).getByRole('listitem');
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText('Alice Member');
    await expect(items.nth(0)).toContainText('Started working on it');
    await expect(items.nth(1)).toContainText('Mona Manager');
  });

  test('an empty comment is rejected with the server message', async ({ page }) => {
    await uiLogin(page, 'alice');
    await openTask(page, title);
    await sheet(page).getByRole('button', { name: 'Post comment' }).click();
    await expect(sheet(page).getByRole('alert')).toContainText('Comment cannot be empty');
  });
});
