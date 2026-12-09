import { expect, test } from '@playwright/test';
import { dueInDays, row, uiLogin, uniqueTitle } from './helpers';

test.describe('US1 / FR1 - the manager creates and assigns a task', () => {
  test.beforeEach(async ({ page }) => {
    await uiLogin(page, 'manager');
  });

  test('a valid task appears on the docket with its assignee and priority', async ({ page }) => {
    const title = uniqueTitle('E2E create');
    await page.getByLabel('Task title').fill(title);
    await page.getByLabel('Assign to').selectOption({ label: 'Alice Member' });
    await page.getByLabel('Due', { exact: true }).fill(dueInDays(5));
    await page.getByRole('radio', { name: 'High' }).check();
    await page.getByRole('button', { name: 'Add task' }).click();

    await expect(row(page, title)).toContainText('Alice Member');
    await expect(row(page, title)).toContainText('High');
    await expect(page.getByRole('status').filter({ hasText: 'Added' }).first()).toContainText(title);
    await expect(page.getByLabel('Task title')).toHaveValue(''); // ready for the next one
  });

  test('an empty title is rejected next to the title field, which is marked and focused', async ({ page }) => {
    await page.getByLabel('Assign to').selectOption({ label: 'Alice Member' });
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByRole('alert')).toContainText('Title is required');
    await expect(page.getByLabel('Task title')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Task title')).toBeFocused();
  });

  test('a past due date is rejected', async ({ page }) => {
    await page.getByLabel('Task title').fill(uniqueTitle('E2E past'));
    await page.getByLabel('Assign to').selectOption({ label: 'Alice Member' });
    await page.getByLabel('Due', { exact: true }).fill('2020-01-01');
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByRole('alert')).toContainText('Due date cannot be in the past');
    await expect(page.getByLabel('Due', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  });

  test('an assignee is required', async ({ page }) => {
    await page.getByLabel('Task title').fill(uniqueTitle('E2E nobody'));
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(page.getByRole('alert')).toContainText('member of the project');
    await expect(page.getByLabel('Assign to')).toHaveAttribute('aria-invalid', 'true');
  });

  test('a task can be added with a description and a repeat setting', async ({ page }) => {
    const title = uniqueTitle('E2E repeating');
    await page.getByRole('button', { name: 'Description and repeat' }).click();
    await page.getByLabel('Task title').fill(title);
    await page.getByLabel('Assign to').selectOption({ label: 'Alice Member' });
    await page.getByLabel('Due', { exact: true }).fill(dueInDays(25));
    await page.getByLabel('Description').fill('Created by the E2E suite');
    await page.getByLabel('Repeat').selectOption('weekly');
    await page.getByRole('button', { name: 'Add task' }).click();
    await expect(row(page, title)).toContainText('Repeats weekly');
  });
});
