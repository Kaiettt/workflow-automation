import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthResponse } from '../types/auth.types';
import { useAuthStore } from '../store/auth.store';

const mockAuthApi = vi.hoisted(() => ({
  login: vi.fn(),
  loginWithGoogle: vi.fn(),
}));

vi.mock('../api/auth.api', () => ({
  authApi: mockAuthApi,
}));

import { AuthModal } from './AuthModal';

describe('AuthModal Google login loading UX', () => {
  let queryClient: QueryClient;
  let capturedGoogleCallback: ((response: { credential?: string }) => void) | undefined;

  const mockAuthResponse: AuthResponse = {
    success: true,
    data: {
      accessToken: 'google-access-token',
      refreshToken: 'google-refresh-token',
      user: {
        id: 'user-google-1',
        email: 'google.user@example.test',
        name: 'Google User',
        role: 'CLIENT',
        isActive: true,
      },
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-google-client-id.apps.googleusercontent.com');
    useAuthStore.getState().logout();
    capturedGoogleCallback = undefined;

    window.google = {
      accounts: {
        id: {
          initialize: vi.fn((config) => {
            capturedGoogleCallback = config.callback;
          }),
          renderButton: vi.fn((parent: HTMLElement) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = 'Continue with Google';
            parent.appendChild(btn);
          }),
        },
      },
    };

    queryClient = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.unstubAllEnvs();
    delete window.google;
  });

  function renderAuthModal(onClose = vi.fn()) {
    const view = render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthModal isOpen={true} onClose={onClose} defaultTab="login" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    return { ...view, onClose };
  }

  it('shows a loading state and locks form, tabs, and dismissal while Google login is pending (SC-AUTH-GGL-01)', async () => {
    let resolveGoogleLogin!: (value: AuthResponse) => void;
    mockAuthApi.loginWithGoogle.mockReturnValue(
      new Promise<AuthResponse>((resolve) => {
        resolveGoogleLogin = resolve;
      }),
    );

    const { onClose } = renderAuthModal();
    expect(capturedGoogleCallback).toBeTypeOf('function');

    await act(async () => {
      capturedGoogleCallback?.({ credential: 'mock-google-id-token' });
    });

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toContain('Đang đăng nhập bằng Google');
    });

    expect(screen.getByLabelText('Địa chỉ email').hasAttribute('disabled')).toBe(true);
    expect(screen.getByLabelText('Mật khẩu').hasAttribute('disabled')).toBe(true);
    const signInButtons = screen.getAllByRole('button', { name: 'Đăng nhập' });
    expect(signInButtons.length).toBe(2);
    signInButtons.forEach((button) => {
      expect(button.hasAttribute('disabled')).toBe(true);
    });
    expect(screen.getByRole('button', { name: 'Đóng' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Đăng ký' }).hasAttribute('disabled')).toBe(true);

    // Pressing Escape must not dismiss while verifying
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();

    // Clicking backdrop must not dismiss while verifying
    const backdrop = screen.getByTestId('auth-modal-backdrop');
    fireEvent.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();

    // Finish pending request
    await act(async () => {
      resolveGoogleLogin(mockAuthResponse);
    });
  });

  it('authenticates user and closes modal on Google login success (SC-AUTH-GGL-02)', async () => {
    let resolveGoogleLogin!: (value: AuthResponse) => void;
    mockAuthApi.loginWithGoogle.mockReturnValue(
      new Promise<AuthResponse>((resolve) => {
        resolveGoogleLogin = resolve;
      }),
    );

    const { onClose } = renderAuthModal();

    await act(async () => {
      capturedGoogleCallback?.({ credential: 'mock-google-id-token' });
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeTruthy();
    });

    await act(async () => {
      resolveGoogleLogin(mockAuthResponse);
    });

    await waitFor(() => {
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
      expect(useAuthStore.getState().user).toEqual(mockAuthResponse.data.user);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('clears loading state, re-enables controls, and shows error on Google login failure (SC-AUTH-GGL-03)', async () => {
    let rejectGoogleLogin!: (reason: Error) => void;
    mockAuthApi.loginWithGoogle.mockReturnValue(
      new Promise<AuthResponse>((_resolve, reject) => {
        rejectGoogleLogin = reject;
      }),
    );

    renderAuthModal();

    await act(async () => {
      capturedGoogleCallback?.({ credential: 'bad-token' });
    });

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeTruthy();
    });

    await act(async () => {
      rejectGoogleLogin(new Error('Invalid Google token'));
    });

    await waitFor(() => {
      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.getByText('Thông tin đăng nhập Google không hợp lệ')).toBeTruthy();
    });

    expect(screen.getByLabelText('Địa chỉ email').hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Đóng' }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Đăng ký' }).hasAttribute('disabled')).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('does not re-initialize Google GSI button when pending state changes or parent re-renders (SC-AUTH-GGL-04)', async () => {
    let resolveGoogleLogin!: (value: AuthResponse) => void;
    mockAuthApi.loginWithGoogle.mockReturnValue(
      new Promise<AuthResponse>((resolve) => {
        resolveGoogleLogin = resolve;
      }),
    );

    const { rerender } = renderAuthModal();
    const gsiId = window.google?.accounts?.id;
    expect(gsiId?.initialize).toHaveBeenCalledTimes(1);
    expect(gsiId?.renderButton).toHaveBeenCalledTimes(1);

    // Trigger pending state and force parent re-render with a fresh onClose callback
    await act(async () => {
      capturedGoogleCallback?.({ credential: 'mock-google-id-token' });
    });

    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthModal isOpen={true} onClose={vi.fn()} defaultTab="login" />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('status')).toBeTruthy();
    });

    expect(gsiId?.initialize).toHaveBeenCalledTimes(1);
    expect(gsiId?.renderButton).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveGoogleLogin(mockAuthResponse);
    });
  });
});
