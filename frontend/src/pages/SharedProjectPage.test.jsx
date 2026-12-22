import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import SharedProjectPage from './SharedProjectPage';
import { alice, bob, daysFromNow, manager } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal()), api: { sharedProject: vi.fn() } }));

const snapshot = {
  project: {
    name: 'Website Launch',
    members: [{ id: alice.id, name: alice.name }, { id: bob.id, name: bob.name }],
    managerName: manager.name,
  },
  tasks: [
    { id: 't1', title: 'Write docs', description: 'The handbook', status: 'To Do', priority: 'medium', assigneeName: alice.name, dueDate: daysFromNow(3) },
    { id: 't2', title: 'Ship it', description: '', status: 'In Progress', priority: 'high', assigneeName: bob.name, dueDate: daysFromNow(-1) },
    { id: 't3', title: 'Kickoff', description: '', status: 'Done', priority: 'low', assigneeName: alice.name, dueDate: daysFromNow(-4) },
  ],
  expiresAt: '2026-11-12T09:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  api.sharedProject.mockResolvedValue(snapshot);
});

describe('v2 - public shared project page', () => {
  test('shows the project, its tasks grouped by stage and the expiry time without any login controls', async () => {
    render(<SharedProjectPage token="tok123" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading shared project…');
    expect(await screen.findByRole('heading', { name: 'Website Launch' })).toBeInTheDocument();
    expect(api.sharedProject).toHaveBeenCalledWith('tok123');
    expect(screen.getAllByTestId('shared-task')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: /To Do/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /In progress/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Done/ })).toBeInTheDocument();
    expect(screen.getByText('The handbook')).toBeInTheDocument();
    expect(screen.getByText(/Link expires/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Read-only share')).toBeInTheDocument();
    expect(document.querySelector('.shared__summary')).toHaveTextContent('2 open');
    expect(document.querySelector('.shared__summary')).toHaveTextContent('1 done');
  });

  test('an unknown, revoked or expired link gets one clear message and no retry', async () => {
    api.sharedProject.mockRejectedValue(Object.assign(new Error('Share link is not available'), { status: 404 }));
    render(<SharedProjectPage token="gone" />);
    expect(await screen.findByRole('heading', { name: 'This share link is not available' })).toBeInTheDocument();
    expect(screen.getByText(/expired, been revoked/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  test('a transient failure can be retried', async () => {
    api.sharedProject.mockRejectedValueOnce(new Error('Cannot reach the server.')).mockResolvedValue(snapshot);
    render(<SharedProjectPage token="tok123" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Website Launch' })).toBeInTheDocument();
  });

  test('an empty project says so', async () => {
    api.sharedProject.mockResolvedValue({ ...snapshot, tasks: [] });
    render(<SharedProjectPage token="tok123" />);
    expect(await screen.findByText('There are no tasks in this project yet.')).toBeInTheDocument();
  });
});
