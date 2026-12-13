import { useEffect, useRef } from 'react';
import { useGoogleLogin } from '../hooks/useGoogleLogin';
import { useAuthStore } from '../store/auth.store';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: { theme?: string; size?: string; width?: number; text?: string },
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface GoogleSignInButtonProps {
  onSuccess?: () => void;
  onError?: (message: string) => void;
}

export function GoogleSignInButton({ onSuccess, onError }: GoogleSignInButtonProps) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const googleLogin = useGoogleLogin();
  const login = useAuthStore((state) => state.login);

  useEffect(() => {
    if (!clientId || !buttonRef.current) return;

    const renderGoogleButton = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !buttonRef.current) return;

      gsi.initialize({
        client_id: clientId,
        callback: (response) => {
          if (!response.credential) {
            onError?.('Không nhận được thông tin xác thực từ Google.');
            return;
          }
          googleLogin.mutate(response.credential, {
            onSuccess: (res) => {
              const { accessToken, refreshToken, user } = res.data;
              login(accessToken, refreshToken, user);
              onSuccess?.();
            },
            onError: (err) => {
              onError?.(err instanceof Error ? err.message : 'Đăng nhập Google thất bại.');
            },
          });
        },
      });

      buttonRef.current.innerHTML = '';
      gsi.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
      return;
    }

    const scriptId = 'google-gsi-client';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderGoogleButton);
    return () => script?.removeEventListener('load', renderGoogleButton);
  }, [clientId, googleLogin, onError, onSuccess, login]);

  return (
    <div className="space-y-3">
      <div className="relative flex items-center justify-center text-xs uppercase">
        <span className="w-full border-t border-border" />
        <span className="bg-background px-2 text-muted-foreground shrink-0">Hoặc</span>
        <span className="w-full border-t border-border" />
      </div>
      {clientId ? (
        <div ref={buttonRef} className="flex justify-center" />
      ) : (
        <button
          type="button"
          onClick={() =>
            onError?.('Chưa cấu hình VITE_GOOGLE_CLIENT_ID trong frontend/.env để bật đăng nhập Google.')
          }
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
        >
          <span>Đăng nhập bằng Google</span>
        </button>
      )}
    </div>
  );
}
