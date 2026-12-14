import { apiClient } from '@/services/api/client';
import { ENDPOINTS } from '@/services/api/endpoints';
import type {
  LoginPayload,
  LoginResponse,
  RegisterPayload,
  RegisterResponse,
  SendOtpPayload,
  VerifyOtpPayload,
  VerifyOtpResponse,
} from '@/features/auth/types/auth.types';

interface ApiEnvelope<T> {
  message: string;
  data: T;
}

export const authService = {
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const { data } = await apiClient.post<ApiEnvelope<LoginResponse>>(
      ENDPOINTS.auth.login,
      payload,
    );
    return data.data;
  },

  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const { data } = await apiClient.post<{ message: string; data: RegisterResponse }>(
      ENDPOINTS.auth.register,
      payload,
    );
    return data.data;
  },

  /**
   * Best-effort server logout. Takes the token explicitly because the local session is
   * cleared before this runs, and never triggers the refresh/retry flow — an expired
   * token here just means the server session is already unusable.
   */
  async logout(accessToken: string): Promise<void> {
    await apiClient.get(ENDPOINTS.auth.logout, {
      headers: { Authorization: `Bearer ${accessToken}` },
      skipAuthRefresh: true,
    });
  },

  async sendOtpForEmailVerification(payload: SendOtpPayload): Promise<void> {
    await apiClient.post(ENDPOINTS.auth.sendOtp, payload);
  },

  async verifyEmailWithOtp(payload: VerifyOtpPayload): Promise<VerifyOtpResponse> {
    const { data } = await apiClient.post<{ message: string; data: VerifyOtpResponse }>(
      ENDPOINTS.auth.verifyEmail,
      payload,
    );
    return data.data;
  },
};
