import { errorText } from '@/shared/ui/error-copy';
import { AxiosError } from 'axios';
import { apiClient } from '../../../shared/api/http-client';
import type {
  AuthResponse,
  LoginCredentials,
  RegisterData,
  User,
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
  SendRegisterOtpRequest,
  SendRegisterOtpResponse,
  VerifyOtpRequest,
  VerifyOtpResponse,
  RefreshTokenRequest,
  RefreshTokenResponse,
} from '../types/auth.types';

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (
    error instanceof AxiosError &&
    error.response?.data &&
    typeof error.response.data === 'object' &&
    'message' in error.response.data
  ) {
    const message = error.response.data.message;
    if (typeof message === 'string') return errorText(message);
    if (Array.isArray(message)) {
      const details = message.filter((entry): entry is string => typeof entry === 'string');
      return details.length ? details.map(errorText).join(', ') : fallback;
    }
  }
  return fallback;
};

export const authApi = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    try {
      const res = await apiClient.post<AuthResponse>('/api/auth/login', credentials);
      return res.data;
    } catch (error: unknown) {
      throw new Error(extractErrorMessage(error, 'Đăng nhập thất bại'), {
        cause: error,
      });
    }
  },

  loginWithGoogle: async (idToken: string): Promise<AuthResponse> => {
    try {
      const res = await apiClient.post<AuthResponse>('/api/auth/google', { idToken });
      return res.data;
    } catch (error: unknown) {
      throw new Error(extractErrorMessage(error, 'Đăng nhập bằng Google thất bại'), {
        cause: error,
      });
    }
  },

  sendRegisterOtp: async (
    payload: SendRegisterOtpRequest,
  ): Promise<SendRegisterOtpResponse> => {
    try {
      const res = await apiClient.post<SendRegisterOtpResponse>(
        '/api/auth/send-register-otp',
        payload,
      );
      return res.data;
    } catch (error: unknown) {
      throw new Error(
        extractErrorMessage(error, 'Không gửi được mã xác minh'),
        { cause: error },
      );
    }
  },

  verifyOtp: async (
    payload: VerifyOtpRequest,
  ): Promise<VerifyOtpResponse> => {
    try {
      const res = await apiClient.post<VerifyOtpResponse>(
        '/api/auth/verify-otp',
        payload,
      );
      return res.data;
    } catch (error: unknown) {
      throw new Error(
        extractErrorMessage(error, 'Mã xác minh không hợp lệ hoặc đã hết hạn'),
        { cause: error },
      );
    }
  },

  register: async (data: RegisterData): Promise<AuthResponse> => {
    try {
      const res = await apiClient.post<AuthResponse>('/api/auth/register', data);
      return res.data;
    } catch (error: unknown) {
      throw new Error(extractErrorMessage(error, 'Đăng ký thất bại'), {
        cause: error,
      });
    }
  },

  refreshToken: async (
    payload: RefreshTokenRequest,
  ): Promise<RefreshTokenResponse> => {
    try {
      const res = await apiClient.post<RefreshTokenResponse>(
        '/api/auth/refresh',
        payload,
      );
      return res.data;
    } catch (error: unknown) {
      throw new Error(extractErrorMessage(error, 'Không thể làm mới phiên đăng nhập'), {
        cause: error,
      });
    }
  },

  logout: async (): Promise<void> => {
    await apiClient.post('/api/auth/logout', undefined, { timeout: 5000 });
  },

  getMe: async (signal?: AbortSignal): Promise<{ success: boolean; data: User }> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: User }>('/api/auth/me', { signal });
      return res.data;
    } catch (error: unknown) {
      throw new Error(extractErrorMessage(error, 'Không tải được hồ sơ tài khoản'), {
        cause: error,
      });
    }
  },

  forgotPassword: async (
    payload: ForgotPasswordRequest,
  ): Promise<ForgotPasswordResponse> => {
    try {
      const res = await apiClient.post<ForgotPasswordResponse>(
        '/api/auth/forgot-password',
        payload,
      );
      return res.data;
    } catch (error: unknown) {
      throw new Error(
        extractErrorMessage(error, 'Không gửi được mã đặt lại mật khẩu'),
        { cause: error },
      );
    }
  },

  resetPassword: async (
    payload: ResetPasswordRequest,
  ): Promise<ResetPasswordResponse> => {
    try {
      const res = await apiClient.post<ResetPasswordResponse>(
        '/api/auth/reset-password',
        payload,
      );
      return res.data;
    } catch (error: unknown) {
      throw new Error(extractErrorMessage(error, 'Không đặt lại được mật khẩu'), {
        cause: error,
      });
    }
  },
};
