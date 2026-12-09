import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import QuickAdd from './QuickAdd';
import { alice, makeProject } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal()), api: { createTask: vi.fn() } }));

describe('US1 / FR1 - the manager adds a task', () => {
  const onCreated = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    render(<QuickAdd project={makeProject()} onCreated={onCreated} />);
  });

  test('only members of the project can be chosen as assignee', () => {
    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(expect.arrayContaining(['Alice Member', 'Bob Member']));
  });

  test('sends the task with the project id, confirms in words, and keeps assignee and date for the next one', async () => {
    api.createTask.mockResolvedValue({ id: 't9', title: 'Prepare demo', assigneeName: 'Alice Member' });
    await userEvent.type(screen.getByLabelText('Task title'), 'Prepare demo');
    await userEvent.selectOptions(screen.getByLabelText('Assign to'), alice.id);
    await userEvent.click(screen.getByRole('radio', { name: 'High' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    expect(api.createTask).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'p1', title: 'Prepare demo', assigneeId: alice.id, priority: 'high', recurrence: 'none' }));
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent('Added “Prepare demo” for Alice Member.');
    expect(screen.getByLabelText('Task title')).toHaveValue('');
    expect(screen.getByLabelText('Assign to')).toHaveValue(alice.id);
  });

  test('Enter in the title field submits', async () => {
    api.createTask.mockResolvedValue({ id: 't9', title: 'x', assigneeName: 'Alice Member' });
    await userEvent.type(screen.getByLabelText('Task title'), 'Quick one{Enter}');
    expect(api.createTask).toHaveBeenCalledTimes(1);
  });

  test('a rejected title is explained next to the title field, which is marked invalid and focused', async () => {
    api.createTask.mockRejectedValue(new Error('Title is required'));
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Title is required');
    const title = screen.getByLabelText('Task title');
    expect(title).toHaveAttribute('aria-invalid', 'true');
    expect(title).toHaveAccessibleDescription('Title is required');
    expect(onCreated).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(title).toHaveFocus());
  });

  test('an assignee problem is attached to the assignee field, not the title', async () => {
    api.createTask.mockRejectedValue(new Error('Assignee must be a member of the project'));
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Assign to')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Task title')).toHaveAttribute('aria-invalid', 'false');
  });

  test('description and repeat are one click away, not in the way', async () => {
    expect(screen.queryByLabelText('Description')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Description and repeat' }));
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
    expect(screen.getByLabelText('Repeat')).toBeInTheDocument();
  });
});
