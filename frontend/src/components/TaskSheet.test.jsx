import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import TaskSheet from './TaskSheet';
import { alice, bob, makeProject, makeTask, manager } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  api: { listComments: vi.fn(), addComment: vi.fn(), setRecurrence: vi.fn(), deleteTask: vi.fn(), updateTask: vi.fn() },
}));

const comments = [
  { id: 'c1', authorName: 'Alice Member', text: 'Started', createdAt: '2026-11-05T10:00:00.000Z' },
  { id: 'c2', authorName: 'Mona Manager', text: 'Thanks', createdAt: '2026-11-05T11:00:00.000Z' },
];

const setup = (user, task = makeTask()) => {
  const handlers = { onClose: vi.fn(), onAdvance: vi.fn(), onChanged: vi.fn(), onDeleted: vi.fn(), onAnnounce: vi.fn() };
  render(<TaskSheet task={task} project={makeProject()} user={user} isManager={user.role === 'manager'} busy={false} {...handlers} />);
  return handlers;
};

beforeEach(() => {
  vi.clearAllMocks();
  api.listComments.mockResolvedValue(comments);
});

describe('US3 / FR3 - comments', () => {
  test('lists comments oldest first, each with its author and time', async () => {
    setup(alice);
    const list = await screen.findByRole('list', { name: 'Comments' });
    const items = within(list).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Alice Member');
    expect(items[0]).toHaveTextContent('Started');
    expect(items[1]).toHaveTextContent('Mona Manager');
    expect(screen.getByRole('heading', { name: 'Comments (2)' })).toBeInTheDocument();
  });

  test('posts a comment and reloads the list', async () => {
    api.addComment.mockResolvedValue({});
    setup(alice);
    await screen.findByText('Started');
    await userEvent.type(screen.getByLabelText('Add a comment'), 'On it');
    await userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(api.addComment).toHaveBeenCalledWith('t1', 'On it');
    expect(api.listComments).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText('Add a comment')).toHaveValue('');
  });

  test('a rejected comment is explained and linked to the field', async () => {
    api.addComment.mockRejectedValue(new Error('Comment cannot be empty'));
    setup(alice);
    await screen.findByText('Started');
    await userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Comment cannot be empty');
    expect(screen.getByLabelText('Add a comment')).toHaveAttribute('aria-invalid', 'true');
  });

  test('no comments yet invites the first one', async () => {
    api.listComments.mockResolvedValue([]);
    setup(alice);
    expect(await screen.findByText(/No comments yet/)).toBeInTheDocument();
  });

  test('a failed load can be retried', async () => {
    api.listComments.mockRejectedValueOnce(new Error('Cannot reach the server.')).mockResolvedValue(comments);
    setup(alice);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Started')).toBeInTheDocument();
  });
});

describe('US2 / FR2 - the stage control', () => {
  test('the assignee gets a primary action that says what happens', async () => {
    const { onAdvance } = setup(alice);
    await screen.findByText('Started');
    await userEvent.click(screen.getByRole('button', { name: 'Start this task' }));
    expect(onAdvance).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }));
    expect(screen.getByText('Moves it to In progress. Only you can do this.')).toBeInTheDocument();
  });

  test('everyone else is told who can move it, instead of seeing a dead button', async () => {
    setup(bob);
    await screen.findByText('Started');
    expect(screen.queryByRole('button', { name: /this task/ })).not.toBeInTheDocument();
    expect(screen.getByText('Only Alice Member can move this task.')).toBeInTheDocument();
  });

  test('a finished task says so', async () => {
    setup(alice, makeTask({ status: 'Done' }));
    expect(await screen.findByText('This task is finished.')).toBeInTheDocument();
  });
});

describe('NFR1 in the UI - manager-only controls', () => {
  test('a member sees the repeat setting as text, and no delete', async () => {
    setup(alice, makeTask({ recurrence: 'weekly' }));
    await screen.findByText('Started');
    expect(screen.queryByRole('combobox', { name: 'Repeat' })).not.toBeInTheDocument();
    expect(screen.getByText('Every week')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete task' })).not.toBeInTheDocument();
  });

  test('US5 / FR5: the manager can change the repeat setting', async () => {
    api.setRecurrence.mockResolvedValue({});
    const { onChanged, onAnnounce } = setup(manager);
    await screen.findByText('Started');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Repeat' }), 'weekly');
    expect(api.setRecurrence).toHaveBeenCalledWith('t1', 'weekly');
    expect(onChanged).toHaveBeenCalled();
    expect(onAnnounce).toHaveBeenCalledWith('Repeat set to “Every week”');
  });

  test('a failed repeat change is explained and the old value comes back', async () => {
    api.setRecurrence.mockRejectedValue(new Error('Only the project manager can do this'));
    setup(manager);
    await screen.findByText('Started');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Repeat' }), 'daily');
    expect(await screen.findByRole('alert')).toHaveTextContent('Only the project manager');
    expect(screen.getByRole('combobox', { name: 'Repeat' })).toHaveValue('none');
  });
});

describe('deleting a task asks first', () => {
  test('confirming deletes it', async () => {
    api.deleteTask.mockResolvedValue(null);
    const { onDeleted } = setup(manager);
    await screen.findByText('Started');
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }));

    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveAccessibleName('Delete this task?');
    expect(dialog).toHaveTextContent('This cannot be undone');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete task' }));

    expect(api.deleteTask).toHaveBeenCalledWith('t1');
    expect(onDeleted).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }));
  });

  test('cancelling deletes nothing', async () => {
    setup(manager);
    await screen.findByText('Started');
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    expect(api.deleteTask).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  test('a failed delete stays in the dialog and says why', async () => {
    api.deleteTask.mockRejectedValue(new Error('Task not found'));
    const { onDeleted } = setup(manager);
    await screen.findByText('Started');
    await userEvent.click(screen.getByRole('button', { name: 'Delete task' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete task' }));
    expect(await within(screen.getByRole('alertdialog')).findByRole('alert')).toHaveTextContent('Task not found');
    expect(onDeleted).not.toHaveBeenCalled();
  });
});

describe('closing', () => {
  test('the close button asks the page to close the sheet', async () => {
    const { onClose } = setup(alice);
    await screen.findByText('Started');
    await userEvent.click(screen.getByRole('button', { name: 'Close task' }));
    expect(onClose).toHaveBeenCalled();
  });

  test('the title receives focus when a task opens', async () => {
    setup(alice);
    expect(screen.getByRole('heading', { name: 'Write docs' })).toHaveFocus();
    await screen.findByText('Started');
  });
});

describe('US7 / FR7 - editing from the task panel', () => {
  test('a manager opens the edit form, saves, and the list is refreshed and announced', async () => {
    api.updateTask.mockResolvedValue(makeTask({ title: 'Renamed' }));
    const { onChanged, onAnnounce } = setup(manager);
    await screen.findByText('Started');
    await userEvent.click(screen.getByRole('button', { name: 'Edit details' }));
    await userEvent.clear(screen.getByLabelText('Title'));
    await userEvent.type(screen.getByLabelText('Title'), 'Renamed');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(api.updateTask).toHaveBeenCalledWith('t1', { title: 'Renamed' });
    expect(onChanged).toHaveBeenCalled();
    expect(onAnnounce).toHaveBeenCalledWith('Saved changes to “Renamed”');
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  test('NFR1: a member never sees the edit control', async () => {
    setup(alice);
    await screen.findByText('Started');
    expect(screen.queryByRole('button', { name: 'Edit details' })).not.toBeInTheDocument();
  });

  test('AC6: a finished task cannot be edited, and the panel says so', async () => {
    setup(manager, makeTask({ status: 'Done' }));
    await screen.findByText('Started');
    expect(screen.queryByRole('button', { name: 'Edit details' })).not.toBeInTheDocument();
    expect(screen.getByText('Finished tasks cannot be edited.')).toBeInTheDocument();
  });
});
