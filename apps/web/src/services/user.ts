import { apiClient } from './http';
import type { ApiResponse } from './types';
import type { UserRole, UserStatus } from '@minyisuqiu/shared';

export interface CreateUserRequest {
  username: string;
  password: string;
  realName: string;
  phone?: string;
  email?: string;
  organizationId: string;
  role: UserRole;
}

export interface UpdateUserRequest {
  realName?: string;
  phone?: string;
  email?: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface UserSummary {
  id: string;
  username: string;
  realName: string;
  phone?: string | null;
  email?: string | null;
  organizationId: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

export interface OrganizationOption {
  id: string;
  name: string;
}

export interface UserMeta {
  organizations: OrganizationOption[];
  roles: UserRole[];
}

export interface FetchUsersParams {
  page?: number;
  pageSize?: number;
  organizationId?: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface UserListResponse {
  items: UserSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ResetPasswordResult {
  newPassword: string;
  message: string;
}

export const createUser = async (
  payload: CreateUserRequest,
): Promise<UserSummary> => {
  const { data } = await apiClient.post<ApiResponse<UserSummary>>('/users', payload);
  return data.data;
};

export const updateUser = async (
  userId: string,
  payload: UpdateUserRequest,
): Promise<UserSummary> => {
  const { data } = await apiClient.put<ApiResponse<UserSummary>>(`/users/${userId}`, payload);
  return data.data;
};

export const disableUser = async (userId: string): Promise<UserSummary> => {
  return updateUser(userId, { status: 'DISABLED' as UserStatus });
};

export const enableUser = async (userId: string): Promise<UserSummary> => {
  return updateUser(userId, { status: 'ACTIVE' as UserStatus });
};

export const resetUserPassword = async (userId: string): Promise<ResetPasswordResult> => {
  const { data } = await apiClient.put<ApiResponse<ResetPasswordResult>>(
    `/users/${userId}/reset-password`,
    undefined,
  );
  return data.data;
};

export const fetchUsers = async (
  params: FetchUsersParams,
): Promise<UserListResponse> => {
  const { data } = await apiClient.get<ApiResponse<UserListResponse>>('/users', {
    params,
  });
  return data.data;
};

export const fetchUserMeta = async (): Promise<UserMeta> => {
  const { data } = await apiClient.get<ApiResponse<UserMeta>>('/users/meta');
  return data.data;
};

export const forceLogout = async (userId: string): Promise<void> => {
  await apiClient.put<ApiResponse<void>>(`/users/${userId}/force-logout`);
};
