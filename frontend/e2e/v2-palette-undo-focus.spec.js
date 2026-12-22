import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, row, sheet, uiLogin, uniqueTitle, view } from './helpers';

test.describe('v2 - command palette, undo toast and focus mode', () => {
  test('Ctrl+K opens the palette, filtering to a task and Enter opens it', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager), {
      title: uniqueTitle('E2E palette target'),
    });

    await uiLogin(page, 'manager');
    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(dialog).toBeVisible();
    const search = dialog.getByRole('combobox', { name: 'Search commands and tasks' });
    await expect(search).toBeFocused();

    await search.fill(task.title);
    await expect(dialog.getByRole('option')).toHaveCount(1);
    await expect(dialog.getByRole('option')).toContainText(task.title);
    await page.keyboard.press('Enter');

    await expect(dialog).toHaveCount(0);
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).getByRole('heading', { name: task.title })).toBeVisible();
  });

  test('the palette switches views; manager commands are not offered to members', async ({ page }) => {
    await uiLogin(page, 'manager');
    await page.keyboard.press('Control+k');
    const managerDialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(managerDialog.getByRole('option', { name: /Go to Workload/ })).toBeVisible();
    await expect(managerDialog.getByRole('option', { name: /Go to Report/ })).toBeVisible();
    await expect(managerDialog.getByRole('option', { name: /Share project/ })).toBeVisible();

    await managerDialog.getByRole('combobox').fill('workload');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('table', { name: 'Open work by person' })).toBeVisible();

    await page.getByRole('button', { name: 'Log out' }).click();
    await uiLogin(page, 'alice');
    await page.getByRole('button', { name: /Open command palette/ }).click();
    const memberDialog = page.getByRole('dialog', { name: 'Command palette' });
    await expect(memberDialog.getByRole('option', { name: /Go to Docket/ })).toBeVisible();
    await expect(memberDialog.getByRole('option', { name: /Go to Workload/ })).toHaveCount(0);
    await expect(memberDialog.getByRole('option', { name: /Go to Report/ })).toHaveCount(0);
    await expect(memberDialog.getByRole('option', { name: /Share project/ })).toHaveCount(0);
    await expect(memberDialog.getByRole('option', { name: /Enter focus mode/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(memberDialog).toHaveCount(0);
  });

  test('finishing a task offers Undo, which reopens it and restores the Finish control', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));
    await uiLogin(page, 'alice');

    await row(page, task.title).getByRole('button', { name: 'Start' }).click();
    await expect(row(page, task.title)).toContainText('In progress');
    await row(page, task.title).getByRole('button', { name: 'Finish' }).click();

    const toast = page.locator('.toast');
    await expect(toast).toContainText(`“${task.title}” moved to Done`);
    await expect(row(page, task.title)).toContainText('Done');
    await toast.getByRole('button', { name: 'Undo' }).click();

    await expect(toast).toHaveCount(0);
    await expect(row(page, task.title)).toContainText('In progress');
    await expect(row(page, task.title).getByRole('button', { name: 'Finish' })).toBeVisible();
  });

  test('focus mode hides the page chrome, shows the quiet strip and exits with Escape or the button', async ({ page }) => {
    await uiLogin(page, 'manager');
    const addForm = page.getByRole('form', { name: 'Add a task' });
    const search = page.getByRole('searchbox', { name: 'Search tasks' });
    await expect(addForm).toBeVisible();
    await expect(search).toBeVisible();

    await page.getByRole('button', { name: 'Enter focus mode' }).click();
    await expect(page.locator('.masthead--focus')).toBeVisible();
    await expect(page.getByText('Focus mode', { exact: true })).toBeVisible();
    await expect(page.locator('.masthead__focus-project')).toHaveText('Website Launch');
    await expect(addForm).toHaveCount(0);
    await expect(search).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(0);
    await expect(page.getByTestId('task-row').first()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('.masthead--focus')).toHaveCount(0);
    await expect(addForm).toBeVisible();

    await page.keyboard.press('f');
    await expect(page.locator('.masthead--focus')).toBeVisible();
    await page.getByRole('button', { name: 'Exit focus mode' }).click();
    await expect(addForm).toBeVisible();

    await page.getByRole('button', { name: /Open command palette/ }).click();
    await page.keyboard.type('focus mode');
    await page.keyboard.press('Enter');
    await expect(page.locator('.masthead--focus')).toBeVisible();

    // A work view keeps focus mode; a non-work view leaves it.
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog', { name: 'Command palette' }).getByRole('combobox').fill('board');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('group', { name: 'Board lanes' })).toBeVisible();
    await expect(page.locator('.masthead--focus')).toBeVisible();

    await page.keyboard.press('Control+k');
    await page.getByRole('dialog', { name: 'Command palette' }).getByRole('combobox').fill('workload');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('table', { name: 'Open work by person' })).toBeVisible();
    await expect(page.locator('.masthead--focus')).toHaveCount(0);
  });
});
