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
    options: { theme?: string; size?: string; width?: number; text?: string; locale?: string },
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
  onLoadingChange?: (isLoading: boolean) => void;
  disabled?: boolean;
}

export function GoogleSignInButton({
  onSuccess,
  onError,
  onLoadingChange,
  disabled = false,
}: GoogleSignInButtonProps) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const googleLogin = useGoogleLogin();
  const login = useAuthStore((state) => state.login);

  const mutateRef = useRef(googleLogin.mutate);
  const isPendingRef = useRef(googleLogin.isPending);
  const loginRef = useRef(login);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const wasPendingRef = useRef(false);

  useEffect(() => {
    mutateRef.current = googleLogin.mutate;
    isPendingRef.current = googleLogin.isPending;
    loginRef.current = login;
    onSuccessRef.current = onSuccess;
    onErrorRef.current = onError;
    onLoadingChangeRef.current = onLoadingChange;
  });

  useEffect(() => {
    if (googleLogin.isPending !== wasPendingRef.current) {
      wasPendingRef.current = googleLogin.isPending;
      onLoadingChangeRef.current?.(googleLogin.isPending);
    }
  }, [googleLogin.isPending]);

  useEffect(() => {
    if (!clientId || !buttonRef.current) return;

    const renderGoogleButton = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !buttonRef.current) return;

      gsi.initialize({
        client_id: clientId,
        callback: (response) => {
          if (!response.credential) {
            onErrorRef.current?.('Không lấy được thông tin đăng nhập Google.');
            return;
          }
          if (isPendingRef.current) return;
          mutateRef.current(response.credential, {
            onSuccess: (res) => {
              const { accessToken, refreshToken, user } = res.data;
              loginRef.current(accessToken, refreshToken, user);
              onSuccessRef.current?.();
            },
            onError: (err) => {
              onErrorRef.current?.(err instanceof Error ? err.message : 'Đăng nhập bằng Google thất bại.');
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
        locale: 'vi',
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
      script.src = 'https://accounts.google.com/gsi/client?hl=vi';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderGoogleButton);
    return () => script?.removeEventListener('load', renderGoogleButton);
  }, [clientId]);

  const isDisabled = disabled || googleLogin.isPending;

  return (
    <div className="space-y-3">
      <div className="relative flex items-center justify-center text-xs uppercase">
        <span className="w-full border-t border-border" />
        <span className="bg-background px-2 text-muted-foreground shrink-0">Hoặc</span>
        <span className="w-full border-t border-border" />
      </div>
      {clientId ? (
        <div
          ref={buttonRef}
          className={`flex justify-center ${isDisabled ? 'pointer-events-none opacity-60' : ''}`}
          aria-disabled={isDisabled}
        />
      ) : (
        <button
          type="button"
          disabled={isDisabled}
          onClick={() =>
            onError?.('Tính năng đăng nhập bằng Google chưa được cấu hình.')
          }
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-60 disabled:pointer-events-none"
        >
          <span>Tiếp tục với Google</span>
        </button>
      )}
    </div>
  );
}
