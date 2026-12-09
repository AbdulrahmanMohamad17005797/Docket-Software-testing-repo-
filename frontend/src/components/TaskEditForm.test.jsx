import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import TaskEditForm from './TaskEditForm';
import { bob, daysFromNow, makeProject, makeTask } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal()), api: { updateTask: vi.fn() } }));

const task = makeTask({ title: 'Write docs', description: 'Old notes', priority: 'medium', dueDate: daysFromNow(3) });
const setup = (overrides = {}) => {
  const handlers = { onSaved: vi.fn(), onCancel: vi.fn() };
  render(<TaskEditForm task={{ ...task, ...overrides }} project={makeProject()} {...handlers} />);
  return handlers;
};

beforeEach(() => vi.clearAllMocks());

describe('US7 / FR7 - the edit form', () => {
  test('starts with the task\'s current values', () => {
    setup();
    expect(screen.getByLabelText('Title')).toHaveValue('Write docs');
    expect(screen.getByLabelText('Description')).toHaveValue('Old notes');
    expect(screen.getByLabelText('Assignee')).toHaveValue(task.assigneeId);
    expect(screen.getByLabelText('Due date')).toHaveValue(task.dueDate.slice(0, 10));
    expect(screen.getByRole('radio', { name: 'Medium' })).toBeChecked();
  });

  test('sends ONLY the changed fields, then reports the saved task', async () => {
    const saved = { ...task, title: 'Write the docs', assigneeId: bob.id, assigneeName: bob.name };
    api.updateTask.mockResolvedValue(saved);
    const { onSaved } = setup();
    await userEvent.clear(screen.getByLabelText('Title'));
    await userEvent.type(screen.getByLabelText('Title'), 'Write the docs');
    await userEvent.selectOptions(screen.getByLabelText('Assignee'), bob.id);
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(api.updateTask).toHaveBeenCalledWith('t1', { title: 'Write the docs', assigneeId: bob.id });
    expect(onSaved).toHaveBeenCalledWith(saved);
  });

  test('an overdue task can be renamed without touching its (past) due date', async () => {
    api.updateTask.mockResolvedValue({ ...task, title: 'Late but renamed' });
    setup({ dueDate: daysFromNow(-2) });
    await userEvent.clear(screen.getByLabelText('Title'));
    await userEvent.type(screen.getByLabelText('Title'), 'Late but renamed');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(api.updateTask).toHaveBeenCalledWith('t1', { title: 'Late but renamed' });
  });

  test('saving with nothing changed makes no request and just closes', async () => {
    const { onCancel } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(api.updateTask).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });

  test('the server\'s message appears next to the field it is about, which is marked and focused', async () => {
    api.updateTask.mockRejectedValue(new Error('Title is required'));
    const { onSaved } = setup();
    await userEvent.clear(screen.getByLabelText('Title'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Title is required');
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Title')).toHaveFocus();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test('Cancel closes without saving', async () => {
    const { onCancel } = setup();
    await userEvent.type(screen.getByLabelText('Title'), ' changed');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    expect(api.updateTask).not.toHaveBeenCalled();
  });
});
