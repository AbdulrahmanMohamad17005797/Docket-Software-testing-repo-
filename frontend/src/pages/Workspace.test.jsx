import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import { AuthContext } from '../context/AuthContext';
import Workspace from './Workspace';
import { alice, bob, daysFromNow, makeNotification, makeProject, makeTask, manager } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  api: {
    listProjects: vi.fn(), listTasks: vi.fn(), changeStatus: vi.fn(), createTask: vi.fn(), listNotifications: vi.fn(),
    markNotificationRead: vi.fn(), report: vi.fn(), listComments: vi.fn(), addComment: vi.fn(), setRecurrence: vi.fn(), deleteTask: vi.fn(),
    listActivity: vi.fn(), setDependencies: vi.fn(), reopenTask: vi.fn(), workload: vi.fn(), updateTask: vi.fn(),
    createShare: vi.fn(), listShares: vi.fn(), revokeShare: vi.fn(),
  },
}));

const aliceTask = makeTask({ id: 't1', title: 'Alice task', dueDate: daysFromNow(-1) });
const bobTask = makeTask({ id: 't2', title: 'Bob task', assigneeId: bob.id, assigneeName: bob.name, dueDate: daysFromNow(2) });

const renderAs = (user) =>
  render(<AuthContext.Provider value={{ user, logout: vi.fn() }}><Workspace /></AuthContext.Provider>);

beforeEach(() => {
  vi.clearAllMocks();
  api.listProjects.mockResolvedValue([makeProject()]);
  api.listTasks.mockResolvedValue([aliceTask, bobTask]);
  api.listNotifications.mockResolvedValue([]);
  api.listComments.mockResolvedValue([]);
  api.listActivity.mockResolvedValue([]);
  api.listShares.mockResolvedValue([]);
  api.workload.mockResolvedValue({ projectId: 'p1', members: [], totals: { open: 0, late: 0, done: 0, dueSoon: 0 } });
});

describe('NFR1 in the UI - what each role sees', () => {
  test('the manager has quick add, filters by person, and the Report tab', async () => {
    renderAs(manager);
    expect(await screen.findByRole('form', { name: 'Add a task' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Report' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Person' })).toBeInTheDocument();
    expect(await screen.findByText('Bob task')).toBeInTheDocument(); // a manager starts on everyone
  });

  test('a member has none of that, and starts on their own work', async () => {
    renderAs(alice);
    expect(await screen.findByText('Alice task')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Add a task' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Report' })).not.toBeInTheDocument();
    expect(screen.queryByText('Bob task')).not.toBeInTheDocument();
  });

  test('a member can widen to Everyone and sees the team\'s tasks, without any Start button on them', async () => {
    renderAs(alice);
    await screen.findByText('Alice task');
    await userEvent.click(screen.getByRole('radio', { name: 'Everyone' }));
    const row = screen.getByText('Bob task').closest('li');
    expect(within(row).queryByRole('button', { name: /^Start/ })).not.toBeInTheDocument();
  });
});

describe('US2 - moving a task from the docket', () => {
  test('Start calls the API once, reloads the list and announces the result', async () => {
    api.changeStatus.mockResolvedValue({});
    api.listTasks.mockResolvedValueOnce([aliceTask]).mockResolvedValue([{ ...aliceTask, status: 'In Progress' }]);
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: 'Start “Alice task”' }));

    expect(api.changeStatus).toHaveBeenCalledTimes(1);
    expect(api.changeStatus).toHaveBeenCalledWith('t1', 'In Progress');
    expect(await screen.findByRole('button', { name: 'Finish “Alice task”' })).toBeInTheDocument();
    expect(screen.getAllByRole('status').some((el) => el.textContent.includes('“Alice task” moved to In progress'))).toBe(true);
  });

  test('finishing a task opens the Done group so it is not simply lost', async () => {
    api.changeStatus.mockResolvedValue({});
    const doing = { ...aliceTask, status: 'In Progress' };
    const other = makeTask({ id: 't9', title: 'Another task', dueDate: daysFromNow(3) });
    api.listTasks.mockResolvedValueOnce([doing, other]).mockResolvedValue([{ ...doing, status: 'Done' }, other]);
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish “Alice task”' }));
    expect(await screen.findByRole('button', { name: /Done/, expanded: true })).toBeInTheDocument();
    expect(screen.getByText('Alice task')).toBeInTheDocument();
  });

  test('a refused move shows the server message and keeps the task where it was', async () => {
    api.changeStatus.mockRejectedValue(new Error('Only the assignee can change the status'));
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: 'Start “Alice task”' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only the assignee');
    expect(screen.getByRole('button', { name: 'Start “Alice task”' })).toBeInTheDocument();
  });
});

describe('keeping context while working', () => {
  test('opening a task shows its sheet beside the list; Escape closes it and returns focus to the task', async () => {
    renderAs(alice);
    const opener = (await screen.findByText('Alice task')).closest('button');
    opener.focus();
    await userEvent.click(opener);
    expect(await screen.findByRole('complementary', { name: 'Task details' })).toBeInTheDocument();
    expect(screen.getByText('Alice task', { selector: 'h2' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Task details' })).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  test('switching view and back keeps the filters the user set', async () => {
    renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'bob');
    await userEvent.click(screen.getByRole('button', { name: 'Board' }));
    await userEvent.click(screen.getByRole('button', { name: 'Docket' }));
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toHaveValue('bob');
  });

  test('search narrows the list, says how many match, and Clear filters brings everything back', async () => {
    renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'alice');
    expect(screen.queryByText('Bob task')).not.toBeInTheDocument();
    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1 of 2 tasks');

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText('Bob task')).toBeInTheDocument();
  });

  test('the page summary counts open and late tasks', async () => {
    renderAs(manager);
    await screen.findByText('Bob task');
    const summary = document.querySelector('.summary');
    expect(summary).toHaveTextContent('2 open');
    expect(summary).toHaveTextContent('1 late');
    expect(summary).toHaveTextContent('2 members');
  });
});

describe('US1 - adding a task refreshes the docket', () => {
  test('a created task triggers a reload and an announcement', async () => {
    api.createTask.mockResolvedValue({ id: 't3', title: 'New thing', assigneeName: 'Alice Member' });
    renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.type(screen.getByLabelText('Task title'), 'New thing');
    await userEvent.selectOptions(screen.getByLabelText('Assign to'), alice.id);
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
    await waitFor(() => expect(api.listTasks.mock.calls.length).toBeGreaterThan(1));
    expect(api.createTask).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'p1', title: 'New thing' }));
  });
});

describe('US4 - the inbox', () => {
  test('the tab shows the unread count; opening an item marks it read and opens its task', async () => {
    api.listNotifications.mockResolvedValue([makeNotification()]);
    api.markNotificationRead.mockResolvedValue({});
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: /Inbox.*1 unread/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Open task' }));

    expect(api.markNotificationRead).toHaveBeenCalledWith('n1');
    expect(await screen.findByRole('complementary', { name: 'Task details' })).toBeInTheDocument();
  });

  test('a notification about a task that is gone says so instead of doing nothing', async () => {
    api.listNotifications.mockResolvedValue([makeNotification({ taskId: 'deleted-task', isRead: true })]);
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: /Inbox/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Open task' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('not in the project you have open');
  });
});

describe('every state has an answer', () => {
  test('a user without a project is told what to do', async () => {
    api.listProjects.mockResolvedValue([]);
    renderAs(alice);
    expect(await screen.findByRole('heading', { name: 'No project yet' })).toBeInTheDocument();
    expect(screen.getByText(/Ask your manager/)).toBeInTheDocument();
  });

  test('projects that fail to load can be retried', async () => {
    api.listProjects.mockRejectedValueOnce(new Error('Cannot reach the server.')).mockResolvedValue([makeProject()]);
    renderAs(alice);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Alice task')).toBeInTheDocument();
  });

  test('tasks that fail to load show an error with Try again', async () => {
    api.listTasks.mockRejectedValue(new Error('Cannot reach the server.'));
    renderAs(alice);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  test('with several projects a switcher appears and loads the chosen project\'s tasks', async () => {
    api.listProjects.mockResolvedValue([makeProject(), makeProject({ id: 'p2', name: 'Mobile App' })]);
    renderAs(manager);
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Project' }), 'p2');
    await waitFor(() => expect(api.listTasks).toHaveBeenLastCalledWith('p2'));
  });

  test('US6: the manager opens the report', async () => {
    api.report.mockResolvedValue({ projectId: 'p1', total: 2, byStatus: { 'To Do': 2, 'In Progress': 0, Done: 0 }, overdue: [aliceTask] });
    renderAs(manager);
    await userEvent.click(await screen.findByRole('button', { name: 'Report' }));
    expect(await screen.findByTestId('stage-total')).toHaveTextContent('2');
  });

  test('v2: the manager opens Workload; a member is not offered it', async () => {
    api.workload.mockResolvedValue({
      projectId: 'p1',
      members: [{ assigneeId: alice.id, name: alice.name, todo: 1, doing: 0, done: 0, open: 1, late: 1, dueSoon: 0, completedLast7Days: 0 }],
      totals: { open: 1, late: 1, done: 0, dueSoon: 0 },
    });
    const { unmount } = renderAs(manager);
    await userEvent.click(await screen.findByRole('button', { name: 'Workload' }));
    expect(await screen.findByRole('table', { name: 'Open work by person' })).toBeInTheDocument();
    unmount();

    renderAs(alice);
    await screen.findByText('Alice task');
    expect(screen.queryByRole('button', { name: 'Workload' })).not.toBeInTheDocument();
  });
});

describe('v2 - command palette', () => {
  test('Ctrl+K opens the palette; typing filters to a task and Enter opens it', async () => {
    renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Search commands and tasks' })).toHaveFocus();

    await userEvent.keyboard('bob');
    const dialog = screen.getByRole('dialog', { name: 'Command palette' });
    const options = within(dialog).getAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent('Bob task');
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByRole('dialog', { name: 'Command palette' })).not.toBeInTheDocument();
    expect(await screen.findByRole('complementary', { name: 'Task details' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bob task' })).toBeInTheDocument();
  });

  test('the palette switches views and lists manager-only commands for managers only', async () => {
    const { unmount } = renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.click(screen.getByRole('button', { name: /Open command palette/ }));
    const dialog = screen.getByRole('dialog', { name: 'Command palette' });
    expect(within(dialog).getByRole('option', { name: /Go to Workload/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('option', { name: /Share project/ })).toBeInTheDocument();
    await userEvent.keyboard('board{Enter}');
    expect(await screen.findByRole('group', { name: 'Board lanes' })).toBeInTheDocument();
    unmount();

    renderAs(alice);
    await screen.findByText('Alice task');
    await userEvent.click(screen.getByRole('button', { name: /Open command palette/ }));
    const memberDialog = screen.getByRole('dialog', { name: 'Command palette' });
    expect(within(memberDialog).queryByRole('option', { name: /Go to Workload/ })).not.toBeInTheDocument();
    expect(within(memberDialog).queryByRole('option', { name: /Report/ })).not.toBeInTheDocument();
    expect(within(memberDialog).queryByRole('option', { name: /Share project/ })).not.toBeInTheDocument();
    expect(within(memberDialog).getByRole('option', { name: /Enter focus mode/ })).toBeInTheDocument();
  });

  test('the manager can reach "Add a task" from the palette and lands in the title field', async () => {
    renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.keyboard('add a task{Enter}');
    await waitFor(() => expect(screen.getByLabelText('Task title')).toHaveFocus());
  });
});

describe('v2 - undo', () => {
  test('finishing a task shows a toast and Undo reopens it and announces the result', async () => {
    api.changeStatus.mockResolvedValue({});
    api.reopenTask.mockResolvedValue({ ...aliceTask, status: 'In Progress' });
    const doing = { ...aliceTask, status: 'In Progress' };
    api.listTasks
      .mockResolvedValueOnce([doing])
      .mockResolvedValueOnce([{ ...doing, status: 'Done' }])
      .mockResolvedValue([doing]);
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish “Alice task”' }));

    expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument();
    expect(document.querySelector('.toast')).toHaveTextContent('“Alice task” moved to Done');
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(api.reopenTask).toHaveBeenCalledWith('t1'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
    expect(screen.getAllByRole('status').some((el) => el.textContent.includes('Reopened “Alice task”'))).toBe(true);
    expect(await screen.findByRole('button', { name: 'Finish “Alice task”' })).toBeInTheDocument();
  });

  test('when undo fails the toast explains why', async () => {
    api.changeStatus.mockResolvedValue({});
    api.reopenTask.mockRejectedValue(new Error('Only the assignee or manager can reopen'));
    const doing = { ...aliceTask, status: 'In Progress' };
    api.listTasks.mockResolvedValueOnce([doing]).mockResolvedValue([{ ...doing, status: 'Done' }]);
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish “Alice task”' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not undo: Only the assignee or manager can reopen');
  });

  test('the toast can be dismissed without undoing', async () => {
    api.changeStatus.mockResolvedValue({});
    const doing = { ...aliceTask, status: 'In Progress' };
    api.listTasks.mockResolvedValueOnce([doing]).mockResolvedValue([{ ...doing, status: 'Done' }]);
    renderAs(alice);
    await userEvent.click(await screen.findByRole('button', { name: 'Finish “Alice task”' }));
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
    expect(api.reopenTask).not.toHaveBeenCalled();
  });
});

describe('v2 - focus mode', () => {
  test('hides the page chrome, shows the focus strip, and returns on exit', async () => {
    renderAs(manager);
    await screen.findByText('Bob task');
    expect(screen.getByRole('form', { name: 'Add a task' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Enter focus mode' }));
    expect(screen.queryByRole('form', { name: 'Add a task' })).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox', { name: 'Search tasks' })).not.toBeInTheDocument();
    expect(screen.getByText('Focus mode')).toBeInTheDocument();
    expect(screen.getByText('Bob task')).toBeInTheDocument();
    expect(screen.getAllByRole('status').some((el) => el.textContent.includes('Focus mode on'))).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Exit focus mode' }));
    expect(await screen.findByRole('form', { name: 'Add a task' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toBeInTheDocument();
  });

  test('the f key toggles focus mode and Escape leaves it when no task is open', async () => {
    renderAs(alice);
    await screen.findByText('Alice task');
    await userEvent.keyboard('f');
    expect(screen.getByText('Focus mode')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText('Focus mode')).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toBeInTheDocument();
  });

  test('entering focus mode from a non-work view moves to the Docket', async () => {
    api.report.mockResolvedValue({ projectId: 'p1', total: 2, byStatus: { 'To Do': 2, 'In Progress': 0, Done: 0 }, overdue: [] });
    renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.click(screen.getByRole('button', { name: 'Report' }));
    await screen.findByTestId('stage-total');
    await userEvent.keyboard('f');
    expect(screen.getByText('Focus mode')).toBeInTheDocument();
    expect(screen.getByText('Bob task')).toBeInTheDocument();
  });

  test('the palette works by shortcut in focus mode and choosing a non-work view leaves focus mode', async () => {
    api.workload.mockResolvedValue({
      projectId: 'p1',
      members: [{ assigneeId: alice.id, name: alice.name, todo: 1, doing: 0, done: 0, open: 1, late: 0, dueSoon: 0, completedLast7Days: 0 }],
      totals: { open: 1, late: 0, done: 0, dueSoon: 0 },
    });
    renderAs(manager);
    await screen.findByText('Bob task');
    await userEvent.click(screen.getByRole('button', { name: 'Enter focus mode' }));
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.keyboard('workload{Enter}');
    expect(await screen.findByRole('table', { name: 'Open work by person' })).toBeInTheDocument();
    expect(screen.queryByText('Focus mode')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Share project' })).toBeInTheDocument();
  });
});
