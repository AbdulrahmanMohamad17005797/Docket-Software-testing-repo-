import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import Masthead from './Masthead';
import { alice, manager } from '../test/fixtures';

const setup = (user, props = {}) => {
  const handlers = { onView: vi.fn(), onLogout: vi.fn() };
  render(<Masthead user={user} view="docket" unread={0} {...handlers} {...props} />);
  return handlers;
};

describe('NFR1 in the UI - navigation by role', () => {
  test('a manager is offered Docket, Board, Inbox and Report', () => {
    setup(manager);
    expect(screen.getAllByRole('button', { name: /Docket|Board|Inbox|Report/ }).map((b) => b.textContent)).toEqual(['Docket', 'Board', 'Inbox', 'Report']);
  });

  test('a member is not offered Report at all', () => {
    setup(alice);
    expect(screen.queryByRole('button', { name: 'Report' })).not.toBeInTheDocument();
  });
});

describe('navigation', () => {
  test('marks the current view for assistive technology and changes view on click', async () => {
    const { onView } = setup(manager);
    expect(screen.getByRole('button', { name: 'Docket' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Board' }));
    expect(onView).toHaveBeenCalledWith('board');
  });

  test('unread notifications are shown as a number and announced in words', () => {
    setup(alice, { unread: 3 });
    expect(screen.getByRole('button', { name: /Inbox.*3 unread/ })).toBeInTheDocument();
  });

  test('shows who is signed in and can log out', async () => {
    const { onLogout } = setup(alice);
    expect(screen.getByText('Alice Member')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(onLogout).toHaveBeenCalled();
  });
});
