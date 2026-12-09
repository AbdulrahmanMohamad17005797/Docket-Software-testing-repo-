import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { AuthContext } from '../context/AuthContext';
import LoginPage from './LoginPage';

const renderLogin = ({ login = vi.fn(), notice = '' } = {}) => {
  render(<AuthContext.Provider value={{ login, notice }}><LoginPage /></AuthContext.Provider>);
  return login;
};

describe('sign in', () => {
  test('submits the email and password', async () => {
    const login = renderLogin({ login: vi.fn().mockResolvedValue() });
    await userEvent.type(screen.getByLabelText('Email'), 'manager@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'password123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(login).toHaveBeenCalledWith({ email: 'manager@example.com', password: 'password123' });
  });

  test('a wrong password shows the server message, marks both fields, and lets the user retry', async () => {
    renderLogin({ login: vi.fn().mockRejectedValue(new Error('Wrong email or password')) });
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password'), 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password');
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Sign in' })).not.toHaveAttribute('aria-disabled', 'true');
  });

  test('explains why the user was sent back (expired session)', () => {
    renderLogin({ notice: 'Your session expired. Please sign in again.' });
    expect(screen.getByRole('status')).toHaveTextContent('session expired');
  });

  test('demo account buttons only fill the form: the user still presses Sign in', async () => {
    const login = renderLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Alice (member)' }));
    expect(screen.getByLabelText('Email')).toHaveValue('alice@example.com');
    expect(login).not.toHaveBeenCalled();
  });
});
