import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, openTask, row, sheet, uiLogin } from './helpers';

test.describe('keyboard use', () => {
  test('the first Tab stop is a skip link that jumps past the navigation', async ({ page }) => {
    await uiLogin(page, 'alice');
    await page.reload();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
  });

  test('"/" focuses search and "n" focuses the new task title (managers)', async ({ page }) => {
    await uiLogin(page, 'manager');
    await expect(page.getByTestId('task-row').first()).toBeVisible(); // the filter bar exists once the page has loaded
    await page.keyboard.press('/');
    await expect(page.getByRole('searchbox', { name: 'Search tasks' })).toBeFocused();
    await page.keyboard.press('Escape'); // leaves the field
    await page.keyboard.press('n');
    await expect(page.getByLabel('Task title')).toBeFocused();
  });

  test('Escape closes the task sheet and focus returns to the task that opened it', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));
    await uiLogin(page, 'alice');

    const opener = row(page, task.title).locator('[data-focus="open"]');
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByRole('heading', { name: task.title })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('a task can be started with the keyboard alone, and focus stays on the task afterwards', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));
    await uiLogin(page, 'alice');

    const start = row(page, task.title).getByRole('button', { name: 'Start' });
    await start.focus();
    await page.keyboard.press('Enter');
    await expect(row(page, task.title)).toContainText('In progress');
    await expect(row(page, task.title).getByRole('button', { name: 'Finish' })).toBeFocused();
  });
});
