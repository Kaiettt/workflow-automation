import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../store/auth.store';
import { UserDropdown } from './UserDropdown';

vi.mock('../api/auth.api', () => ({ authApi: { logout: vi.fn().mockResolvedValue(undefined) } }));

describe('UserDropdown', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  afterEach(cleanup);

  it('renders nothing when user is not authenticated', () => {
    const { container } = render(<UserDropdown />);
    expect(container.firstChild).toBeNull();
  });

  it('renders user name and Client role when authenticated', () => {
    useAuthStore.getState().login('token', 'refresh', {
      id: '1',
      name: 'John Doe',
      email: 'john@example.com',
      role: 'CLIENT',
    });

    render(<UserDropdown />);

    expect(screen.getByText('John Doe')).toBeTruthy();
    expect(screen.getByText('Người dùng')).toBeTruthy();
  });

  it('opens the Admin menu and logs out', async () => {
    useAuthStore.getState().login('token', 'refresh', {
      id: '1',
      name: 'Alice Admin',
      email: 'admin@example.com',
      role: 'ADMIN',
    });

    render(<UserDropdown />);

    // Initially dropdown details are hidden
    expect(screen.queryByText('Đăng xuất')).toBeNull();

    // Click trigger button
    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });

    // Menu opens
    expect(await screen.findByText('admin@example.com')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Quản trị nền tảng' })).toBeTruthy();

    vi.mocked(authApi.logout).mockImplementationOnce(() => {
      useAuthStore.getState().updateUser({
        id: '1', name: 'Alice Admin', email: 'updated@example.com', role: 'ADMIN',
      });
      return Promise.resolve();
    });
    // Click logout
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));

    expect(authApi.logout).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(useAuthStore.getState().isAuthenticated).toBe(false));
    expect(useAuthStore.getState().user).toBeNull();
  });
});

