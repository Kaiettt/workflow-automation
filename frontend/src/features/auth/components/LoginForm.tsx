import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useNavigate } from 'react-router-dom';
import { useLogin } from '../hooks/useLogin';
import { useAuthStore } from '../store/auth.store';
import { GoogleSignInButton } from './GoogleSignInButton';
import { errorText } from '@/shared/ui/error-copy';
import { Loader2, Mail, Lock, AlertCircle } from 'lucide-react';

interface LoginFormProps {
  onSuccess?: () => void;
  onSwitchToRegister?: () => void;
  onForgotPassword?: () => void;
  onGoogleLoadingChange?: (isLoading: boolean) => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  onSuccess,
  onSwitchToRegister,
  onForgotPassword,
  onGoogleLoadingChange,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const mutation = useLogin();
  const isSubmitting = loading || googleLoading;

  const handleGoogleLoadingChange = (isLoading: boolean) => {
    setGoogleLoading(isLoading);
    if (isLoading) {
      setError(null);
    }
    onGoogleLoadingChange?.(isLoading);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await mutation.mutateAsync({ email, password });
      login(response.data.accessToken, response.data.refreshToken, response.data.user);
      onSuccess?.();
      if (response.data.user.role === 'ADMIN') navigate('/admin');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Email hoặc mật khẩu không đúng';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorText(error)}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="login-email" className="text-xs font-medium text-foreground">Địa chỉ email</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            id="login-email"
            type="email"
            required
            disabled={isSubmitting}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="login-password" className="text-xs font-medium text-foreground">Mật khẩu</Label>
          {onForgotPassword && (
            <Button
              variant="link"
              type="button"
              disabled={isSubmitting}
              onClick={onForgotPassword}
              className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Quên mật khẩu?
            </Button>
          )}
        </div>
        <div className="relative">
          <Lock className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <Input
            id="login-password"
            type="password"
            required
            disabled={isSubmitting}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <Button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-lg bg-zinc-900 text-zinc-50 hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 text-xs font-medium py-2.5 h-9 mt-2"
      >
        {loading ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
        <span>{loading ? 'Đang đăng nhập…' : 'Đăng nhập'}</span>
      </Button>

      <GoogleSignInButton
        onSuccess={onSuccess}
        onError={setError}
        onLoadingChange={handleGoogleLoadingChange}
        disabled={loading}
      />

      {onSwitchToRegister && (
        <div className="text-center text-xs text-muted-foreground pt-2">
          Chưa có tài khoản?{' '}
          <Button
            variant="link"
            type="button"
            disabled={isSubmitting}
            onClick={onSwitchToRegister}
            className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Tạo tài khoản
          </Button>
        </div>
      )}
    </form>
  );
};
