import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, dueInDays, firstProject, openTask, row, sheet, uiLogin } from './helpers';

test.describe('US5 / FR5 - the manager sets a task to repeat', () => {
  test('the repeat setting is saved and survives a reload', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager), {
      recurrence: 'weekly', dueDate: dueInDays(20), // far in the future: the recurrence job will not touch it
    });

    await uiLogin(page, 'manager');
    await openTask(page, task.title);
    await expect(sheet(page).getByRole('combobox', { name: 'Repeat' })).toHaveValue('weekly');
    await sheet(page).getByRole('combobox', { name: 'Repeat' }).selectOption('daily');
    await expect(row(page, task.title)).toContainText('Repeats daily');

    await page.reload();
    await openTask(page, task.title);
    await expect(sheet(page).getByRole('combobox', { name: 'Repeat' })).toHaveValue('daily');
  });
});
