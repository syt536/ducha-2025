import { AxiosError } from 'axios';
import { apiClient } from './http';
import type { AuthUser } from '../stores/auth.store';
import type { ApiResponse } from './types';

export interface LoginRequest {
  username: string;
  password: string;
  rememberMe?: boolean;
}

export interface LoginResult {
  accessToken: string;
  expiresIn: string;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

interface ChangePasswordResponse {
  message: string;
}

export const login = async (payload: LoginRequest): Promise<LoginResult> => {
  const { data } = await apiClient.post<ApiResponse<LoginResult>>('/auth/login', payload);
  return data.data;
};

export const fetchProfile = async (token?: string): Promise<AuthUser> => {
  const config = token ? { headers: { Authorization: `Bearer ${token}` } } : undefined;
  const { data } = await apiClient.get<ApiResponse<AuthUser>>('/auth/profile', config);
  return data.data;
};

export const changePassword = async (
  payload: ChangePasswordRequest,
): Promise<string> => {
  const { data } = await apiClient.post<ApiResponse<ChangePasswordResponse>>(
    '/auth/change-password',
    payload,
  );
  return data.data.message;
};

export const extractErrorMessage = (error: unknown): string => {
  if (error instanceof AxiosError) {
    const responseData = error.response?.data as
      | { message?: string; error?: { message?: string } }
      | undefined;
    return (
      responseData?.error?.message ??
      responseData?.message ??
      error.message ??
      '请求失败，请稍后再试'
    );
  }
  return '请求失败，请稍后再试';
};
