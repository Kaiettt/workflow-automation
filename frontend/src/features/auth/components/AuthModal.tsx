import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Workflow, Loader2 } from 'lucide-react';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';
import { ForgotPasswordForm } from './ForgotPasswordForm';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: 'login' | 'register' | 'forgot-password';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  defaultTab = 'login',
}) => {
  const [tab, setTab] = useState<'login' | 'register' | 'forgot-password'>(defaultTab);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const isGoogleLoadingRef = useRef(false);
  const [prevDefaultTab, setPrevDefaultTab] = useState(defaultTab);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  if (defaultTab !== prevDefaultTab || isOpen !== prevIsOpen) {
    setPrevDefaultTab(defaultTab);
    setPrevIsOpen(isOpen);
    setTab(defaultTab);
    setIsGoogleLoading(false);
  }

  useEffect(() => {
    isGoogleLoadingRef.current = isGoogleLoading;
  }, [isGoogleLoading]);

  const handleGoogleLoadingChange = useCallback((isLoading: boolean) => {
    isGoogleLoadingRef.current = isLoading;
    setIsGoogleLoading(isLoading);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isGoogleLoadingRef.current) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (!isGoogleLoadingRef.current) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        data-testid="auth-modal-backdrop"
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={handleClose}
      />

      {/* Modal Card */}
      <div
        className="relative w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-2xl transition-all animate-in zoom-in-95 duration-200 z-10 overflow-hidden"
        aria-busy={isGoogleLoading}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border/60">
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-lg bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900">
              <Workflow className="size-4" />
            </div>
            <div>
              <span className="text-sm font-semibold tracking-tight text-foreground">FlowPilot</span>
              <span className="text-xs text-muted-foreground ml-1.5">Tài khoản</span>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isGoogleLoading}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50 disabled:pointer-events-none"
            aria-label="Đóng"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Tab switchers (only visible when in login or register mode) */}
        {tab !== 'forgot-password' ? (
          <div className="mt-4 grid grid-cols-2 rounded-lg bg-muted p-1 text-xs font-medium text-muted-foreground">
            <button
              type="button"
              disabled={isGoogleLoading}
              onClick={() => setTab('login')}
              className={`rounded-md py-1.5 transition-colors disabled:opacity-50 disabled:pointer-events-none ${
                tab === 'login'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'hover:text-foreground'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              disabled={isGoogleLoading}
              onClick={() => setTab('register')}
              className={`rounded-md py-1.5 transition-colors disabled:opacity-50 disabled:pointer-events-none ${
                tab === 'register'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'hover:text-foreground'
              }`}
            >
              Đăng ký
            </button>
          </div>
        ) : null}

        {/* Content */}
        <div className="mt-5">
          {tab === 'login' && (
            <LoginForm
              onSuccess={onClose}
              onSwitchToRegister={() => setTab('register')}
              onForgotPassword={() => setTab('forgot-password')}
              onGoogleLoadingChange={handleGoogleLoadingChange}
            />
          )}

          {tab === 'register' && (
            <RegisterForm
              onSuccess={onClose}
              onSwitchToLogin={() => setTab('login')}
            />
          )}

          {tab === 'forgot-password' && (
            <ForgotPasswordForm
              onSuccess={onClose}
              onBackToLogin={() => setTab('login')}
            />
          )}
        </div>

        {/* Google sign-in verification overlay */}
        {isGoogleLoading && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-xl bg-card/90 backdrop-blur-[2px] p-6 text-center animate-in fade-in duration-150"
          >
            <Loader2 className="size-7 animate-spin text-indigo-600 dark:text-indigo-400" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Đang đăng nhập bằng Google…</p>
              <p className="text-xs text-muted-foreground">
                Vui lòng chờ trong khi hệ thống xác minh tài khoản.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
