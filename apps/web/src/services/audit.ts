import { apiClient } from './http';
import type { ApiResponse } from './types';

export interface AuditLogListItem {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  userId: string | null;
  username: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  details: Record<string, any> | null;
  createdAt: string;
}

export interface AuditLogQueryParams {
  startDate?: string;
  endDate?: string;
  username?: string;
  action?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditLogListResult {
  items: AuditLogListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export const fetchAuditLogs = async (
  params: AuditLogQueryParams,
): Promise<AuditLogListResult> => {
  const { data } = await apiClient.get<ApiResponse<AuditLogListResult>>('/audit-logs', {
    params,
  });
  return data.data;
};
