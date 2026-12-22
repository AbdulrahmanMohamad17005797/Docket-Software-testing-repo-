import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { api } from '../api/client';
import ShareDialog from './ShareDialog';
import { makeProject } from '../test/fixtures';

vi.mock('../api/client', async (importOriginal) => ({
  ...(await importOriginal()),
  api: { listShares: vi.fn(), createShare: vi.fn(), revokeShare: vi.fn() },
}));

const existing = {
  id: 's-old', createdAt: '2026-11-01T09:00:00.000Z', expiresAt: '2026-11-08T09:00:00.000Z',
  revokedAt: null, active: true,
};
const expired = { id: 's-exp', createdAt: '2026-10-01T09:00:00.000Z', expiresAt: '2026-10-08T09:00:00.000Z', revokedAt: null, active: false };
const revoked = { id: 's-rev', createdAt: '2026-10-02T09:00:00.000Z', expiresAt: '2026-10-09T09:00:00.000Z', revokedAt: '2026-10-03T09:00:00.000Z', active: false };

const setup = (props = {}) => {
  const handlers = { onClose: vi.fn(), onAnnounce: vi.fn() };
  render(<ShareDialog project={makeProject()} {...handlers} {...props} />);
  return handlers;
};

beforeEach(() => {
  vi.clearAllMocks();
  api.listShares.mockResolvedValue([existing, expired, revoked]);
  api.createShare.mockResolvedValue({
    id: 's-new', token: 'raw-token-123', url: '/s/raw-token-123', createdAt: '2026-11-05T09:00:00.000Z',
    expiresAt: '2026-11-12T09:00:00.000Z', revokedAt: null, active: true,
  });
  api.revokeShare.mockImplementation(async (id) => ({ ...existing, id, revokedAt: '2026-11-05T10:00:00.000Z', active: false }));
  // createShare/revokeShare return the updated record; active flips to false on revoke (above).
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue() }, configurable: true });
});

describe('v2 - share dialog', () => {
  test('lists existing links with their status and explains the 7-day read-only rule', async () => {
    setup();
    const list = await screen.findByRole('list', { name: 'Share links' });
    const items = within(list).getAllByTestId('share-link');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Active');
    expect(items[1]).toHaveTextContent('Expired');
    expect(items[2]).toHaveTextContent('Revoked');
    expect(within(items[1]).queryByRole('button', { name: 'Revoke' })).not.toBeInTheDocument();
    expect(within(items[0]).getByRole('button', { name: 'Revoke' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Share “Website Launch”' })).toBeInTheDocument();
    expect(screen.getByText(/without signing in/)).toBeInTheDocument();
  });

  test('creating a link shows the full URL once, with a copy action, and adds it to the list', async () => {
    const { onAnnounce } = setup();
    await screen.findByRole('list', { name: 'Share links' });
    await userEvent.click(screen.getByRole('button', { name: /Create share link/ }));
    expect(api.createShare).toHaveBeenCalledWith('p1');
    const input = await screen.findByLabelText('Share link');
    expect(input).toHaveValue(`${window.location.origin}/s/raw-token-123`);
    expect(screen.getByText(/will not be shown again/)).toBeInTheDocument();
    expect(screen.getAllByTestId('share-link')).toHaveLength(4);

    await userEvent.click(screen.getByRole('button', { name: /Copy link/ }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/s/raw-token-123`);
    expect(await screen.findByRole('button', { name: /Copied/ })).toBeInTheDocument();
    expect(onAnnounce).toHaveBeenCalledWith('Share link copied');
  });

  test('a failed copy keeps the URL visible and tells the user to copy it manually', async () => {
    navigator.clipboard.writeText.mockRejectedValue(new Error('denied'));
    setup();
    await screen.findByRole('list', { name: 'Share links' });
    await userEvent.click(screen.getByRole('button', { name: /Create share link/ }));
    await screen.findByLabelText('Share link');
    await userEvent.click(screen.getByRole('button', { name: /Copy link/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not copy automatically');
    expect(screen.getByLabelText('Share link')).toHaveValue(`${window.location.origin}/s/raw-token-123`);
  });

  test('revoking a link marks it revoked and announces it', async () => {
    const { onAnnounce } = setup();
    const list = await screen.findByRole('list', { name: 'Share links' });
    const before = within(list).getAllByRole('button', { name: 'Revoke' }).length;
    await userEvent.click(within(list).getAllByRole('button', { name: 'Revoke' })[0]);
    expect(api.revokeShare).toHaveBeenCalledWith('s-old');
    expect(screen.getAllByText(/Revoked/).length).toBeGreaterThan(1);
    expect(within(screen.getByRole('list', { name: 'Share links' })).queryAllByRole('button', { name: 'Revoke' })).toHaveLength(before - 1);
    expect(onAnnounce).toHaveBeenCalledWith('Share link revoked for “Website Launch”');
  });

  test('revoking the freshly created link removes its URL box', async () => {
    setup();
    await screen.findByRole('list', { name: 'Share links' });
    await userEvent.click(screen.getByRole('button', { name: /Create share link/ }));
    await screen.findByLabelText('Share link');
    api.revokeShare.mockResolvedValueOnce({ id: 's-new', createdAt: '2026-11-05T09:00:00.000Z', expiresAt: '2026-11-12T09:00:00.000Z', revokedAt: '2026-11-05T10:00:00.000Z', active: false });
    await userEvent.click(screen.getAllByRole('button', { name: 'Revoke' })[0]);
    await vi.waitFor(() => expect(screen.queryByLabelText('Share link')).not.toBeInTheDocument());
  });

  test('an error while creating stays in the dialog', async () => {
    api.createShare.mockRejectedValue(new Error('Cannot reach the server.'));
    setup();
    await screen.findByRole('list', { name: 'Share links' });
    await userEvent.click(screen.getByRole('button', { name: /Create share link/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    expect(screen.queryByLabelText('Share link')).not.toBeInTheDocument();
  });

  test('loading failure can be retried; empty list says so; close is reported', async () => {
    api.listShares.mockRejectedValueOnce(new Error('Cannot reach the server.')).mockResolvedValue([]);
    const { onClose } = setup();
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No share links yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close share dialog' }));
    expect(onClose).toHaveBeenCalled();
  });
});
