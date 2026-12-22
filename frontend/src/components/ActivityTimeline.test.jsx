import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import ActivityTimeline from './ActivityTimeline';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal()), api: { listActivity: vi.fn() } }));

const history = [
  { id: 'a1', type: 'assigned', actorName: 'Mona Manager', summary: 'Mona Manager assigned "Write docs" to Alice Member', createdAt: '2026-11-05T09:00:00.000Z' },
  { id: 'a2', type: 'statusChanged', actorName: 'Alice Member', summary: 'Alice Member moved "Write docs" to In Progress', createdAt: '2026-11-05T10:00:00.000Z' },
];

beforeEach(() => {
  vi.clearAllMocks();
  api.listActivity.mockResolvedValue(history);
});

describe('v2 - activity timeline', () => {
  test('lists entries oldest first with their summary and time', async () => {
    render(<ActivityTimeline taskId="t1" />);
    const list = await screen.findByRole('list', { name: 'Task history' });
    const items = screen.getAllByTestId('activity-item');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('assigned "Write docs"');
    expect(items[1]).toHaveTextContent('moved "Write docs" to In Progress');
    expect(items[0].querySelector('time')).toHaveAttribute('dateTime', history[0].createdAt);
    expect(api.listActivity).toHaveBeenCalledWith('t1');
    expect(list).toBeInTheDocument();
  });

  test('a new version reloads the timeline', async () => {
    const { rerender } = render(<ActivityTimeline taskId="t1" version="a" />);
    await screen.findByText(/assigned "Write docs"/);
    expect(api.listActivity).toHaveBeenCalledTimes(1);
    rerender(<ActivityTimeline taskId="t1" version="b" />);
    await vi.waitFor(() => expect(api.listActivity).toHaveBeenCalledTimes(2));
  });

  test('an empty timeline says so', async () => {
    api.listActivity.mockResolvedValue([]);
    render(<ActivityTimeline taskId="t1" />);
    expect(await screen.findByText('No history yet.')).toBeInTheDocument();
  });

  test('a failed load can be retried', async () => {
    api.listActivity.mockRejectedValueOnce(new Error('Cannot reach the server.')).mockResolvedValue(history);
    render(<ActivityTimeline taskId="t1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/moved "Write docs"/)).toBeInTheDocument();
  });
});
