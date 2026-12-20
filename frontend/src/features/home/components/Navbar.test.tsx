import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/features/auth';
import { Navbar } from './Navbar';

vi.mock('@/features/notifications', () => ({
  NotificationBell: () => null,
}));

describe('Navbar', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  afterEach(cleanup);

  it('renders brand and navigation links', () => {
    render(
      <MemoryRouter>
        <Navbar onCreateWorkflow={vi.fn()} onOpenAuthModal={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByText('FlowPilot')).toBeTruthy();
    expect(screen.getByText('Quy trình')).toBeTruthy();
    expect(screen.getByText('Quy trình mẫu')).toBeTruthy();
    expect(screen.getByText('Kiến trúc')).toBeTruthy();
  });

  it('renders Sign In button when unauthenticated and triggers onOpenAuthModal', () => {
    const onOpenAuthModal = vi.fn();
    render(
      <MemoryRouter>
        <Navbar onCreateWorkflow={vi.fn()} onOpenAuthModal={onOpenAuthModal} />
      </MemoryRouter>,
    );

    const signInButton = screen.getByRole('button', { name: 'Đăng nhập' });
    expect(signInButton).toBeTruthy();

    fireEvent.click(signInButton);
    expect(onOpenAuthModal).toHaveBeenCalledWith('login');
  });

  it('renders UserDropdown when authenticated', () => {
    useAuthStore.getState().login('token', 'refresh', {
      id: 'user-1',
      name: 'Developer Bob',
      email: 'bob@example.com',
      role: 'CLIENT',
    });

    render(
      <MemoryRouter>
        <Navbar onCreateWorkflow={vi.fn()} onOpenAuthModal={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: 'Đăng nhập' })).toBeNull();
    expect(screen.getByText('Developer Bob')).toBeTruthy();
  });

  it('calls onCreateWorkflow and shows loading state when button is clicked', () => {
    const onCreateWorkflow = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <Navbar onCreateWorkflow={onCreateWorkflow} onOpenAuthModal={vi.fn()} loading={false} />
      </MemoryRouter>,
    );

    const newWorkflowButton = screen.getByRole('button', { name: 'Quy trình mới' });
    fireEvent.click(newWorkflowButton);
    expect(onCreateWorkflow).toHaveBeenCalledTimes(1);

    rerender(
      <MemoryRouter>
        <Navbar onCreateWorkflow={onCreateWorkflow} onOpenAuthModal={vi.fn()} loading={true} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('button', { name: 'Đang tạo…' }).hasAttribute('disabled')).toBe(true);
  });
  it('shows a direct Admin navigation link for Admin accounts', () => {
    useAuthStore.getState().login('token', 'refresh', { id: 'admin', name: 'Admin', email: 'admin@flowpilot.local', role: 'ADMIN', isActive: true });
    render(<MemoryRouter><Navbar onCreateWorkflow={vi.fn()} onOpenAuthModal={vi.fn()} /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Quản trị' }).getAttribute('href')).toBe('/admin');
  });
});

