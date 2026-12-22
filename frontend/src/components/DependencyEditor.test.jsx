import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import DependencyEditor from './DependencyEditor';
import { makeTask } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal()), api: { setDependencies: vi.fn() } }));

const task = makeTask({ id: 't1', blockedBy: [] });
const tasks = [
  task,
  makeTask({ id: 't2', title: 'Design first', status: 'In Progress' }),
  makeTask({ id: 't3', title: 'Copy ready', status: 'Done' }),
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('v2 - dependency editor', () => {
  test('lists every other task in the project, not the task itself', async () => {
    render(<DependencyEditor task={task} tasks={tasks} onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit dependencies' }));
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(2);
    expect(screen.getByRole('checkbox', { name: /Design first/ })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Copy ready/ })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Write docs/ })).not.toBeInTheDocument();
  });

  test('saves the chosen blockers and reports the previous list for undo', async () => {
    const updated = { ...task, blockedBy: ['t2'] };
    api.setDependencies.mockResolvedValue(updated);
    const onSaved = vi.fn();
    render(<DependencyEditor task={task} tasks={tasks} onSaved={onSaved} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit dependencies' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Design first/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save dependencies' }));
    expect(api.setDependencies).toHaveBeenCalledWith('t1', ['t2']);
    expect(onSaved).toHaveBeenCalledWith(updated, []);
    expect(screen.queryByRole('button', { name: 'Save dependencies' })).not.toBeInTheDocument();
  });

  test('a cycle rejection keeps the editor open and shows the server message', async () => {
    api.setDependencies.mockRejectedValue(new Error('Dependencies cannot form a cycle'));
    const onSaved = vi.fn();
    render(<DependencyEditor task={task} tasks={tasks} onSaved={onSaved} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit dependencies' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Design first/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save dependencies' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Dependencies cannot form a cycle');
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Save dependencies' })).toBeInTheDocument();
  });

  test('cancel discards changes and closes the editor', async () => {
    render(<DependencyEditor task={{ ...task, blockedBy: ['t3'] }} tasks={tasks} onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit dependencies' }));
    expect(screen.getByRole('checkbox', { name: /Copy ready/ })).toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: /Copy ready/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(api.setDependencies).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Edit dependencies' }));
    expect(screen.getByRole('checkbox', { name: /Copy ready/ })).toBeChecked();
  });
});
