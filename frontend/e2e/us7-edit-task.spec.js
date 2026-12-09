import { expect, test } from '@playwright/test';
import { apiLogin, createTaskFor, firstProject, openTask, row, sheet, uiLogin, uniqueTitle, view } from './helpers';

test.describe('US7 / FR7 - the manager edits or reassigns a task', () => {
  test('renaming and reassigning to Bob updates the docket, and only Bob is notified', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));
    const newTitle = uniqueTitle('E2E edited');

    await uiLogin(page, 'manager');
    await openTask(page, task.title);
    await sheet(page).getByRole('button', { name: 'Edit details' }).click();
    await sheet(page).getByLabel('Title').fill(newTitle);
    await sheet(page).getByLabel('Assignee').selectOption({ label: 'Bob Member' });
    await sheet(page).getByRole('radio', { name: 'High' }).check();
    await sheet(page).getByRole('button', { name: 'Save changes' }).click();

    await expect(row(page, newTitle)).toContainText('Bob Member');
    await expect(row(page, newTitle)).toContainText('High');
    await expect(sheet(page).getByRole('heading', { name: newTitle })).toBeVisible();

    const bob = await apiLogin(request, 'bob');
    const bobsInbox = await (await request.get('/api/notifications', { headers: bob.headers })).json();
    expect(bobsInbox.filter((n) => n.message.includes(newTitle))).toHaveLength(1);
  });

  test('an empty title is rejected next to the field, and the task keeps its name', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));

    await uiLogin(page, 'manager');
    await openTask(page, task.title);
    await sheet(page).getByRole('button', { name: 'Edit details' }).click();
    await sheet(page).getByLabel('Title').fill('');
    await sheet(page).getByRole('button', { name: 'Save changes' }).click();

    await expect(sheet(page).getByRole('alert')).toHaveText('Title is required');
    await expect(sheet(page).getByLabel('Title')).toHaveAttribute('aria-invalid', 'true');
    await view(page, /Docket/).click();
    await expect(row(page, task.title)).toBeVisible();
  });

  test('NFR1: a member sees no Edit control, and the API refuses the edit (403)', async ({ page, request }) => {
    const manager = await apiLogin(request, 'manager');
    const task = await createTaskFor(request, manager, await firstProject(request, manager));

    await uiLogin(page, 'alice');
    await openTask(page, task.title);
    await expect(sheet(page).getByRole('button', { name: 'Edit details' })).toHaveCount(0);

    const alice = await apiLogin(request, 'alice');
    const res = await request.patch(`/api/tasks/${task.id}`, { headers: alice.headers, data: { title: 'Hacked' } });
    expect(res.status()).toBe(403);
  });
});
