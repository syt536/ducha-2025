import { apiClient } from './http';
import type { ApiResponse } from './types';
import type { OrganizationType, OrgStatus } from '@minyisuqiu/shared';

export interface Organization {
  id: string;
  name: string;
  code: string;
  type: OrganizationType;
  status: OrgStatus;
  parentId: string | null;
  policeCount: number | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationTreeNode extends Organization {
  children: OrganizationTreeNode[];
}

export interface CreateOrganizationDto {
  name: string;
  type: OrganizationType;
  parentId?: string;
  policeCount?: number;
  sortOrder?: number;
}

export interface UpdateOrganizationDto {
  name?: string;
  parentId?: string;
  policeCount?: number;
  sortOrder?: number;
  status?: OrgStatus;
}

export interface OrganizationQueryDto {
  type?: OrganizationType;
  status?: OrgStatus;
  parentId?: string;
}

export async function getOrganizations(
  query?: OrganizationQueryDto,
): Promise<Organization[]> {
  const response = await apiClient.get<ApiResponse<Organization[]>>(
    '/organizations',
    { params: query },
  );
  return response.data.data;
}

export async function getOrganizationTree(): Promise<OrganizationTreeNode[]> {
  const response = await apiClient.get<ApiResponse<OrganizationTreeNode[]>>(
    '/organizations/tree',
  );
  return response.data.data;
}

export async function getOrganization(id: string): Promise<Organization> {
  const response = await apiClient.get<ApiResponse<Organization>>(
    `/organizations/${id}`,
  );
  return response.data.data;
}

export async function createOrganization(
  dto: CreateOrganizationDto,
): Promise<Organization> {
  const response = await apiClient.post<ApiResponse<Organization>>(
    '/organizations',
    dto,
  );
  return response.data.data;
}

export async function updateOrganization(
  id: string,
  dto: UpdateOrganizationDto,
): Promise<Organization> {
  const response = await apiClient.put<ApiResponse<Organization>>(
    `/organizations/${id}`,
    dto,
  );
  return response.data.data;
}

/**
 * AC1: Disable organization (SYSTEM_ADMIN only)
 */
export async function disableOrganization(id: string): Promise<Organization> {
  const response = await apiClient.patch<ApiResponse<Organization>>(
    `/organizations/${id}/disable`,
  );
  return response.data.data;
}

/**
 * AC5: Enable organization (SYSTEM_ADMIN only)
 */
export async function enableOrganization(id: string): Promise<Organization> {
  const response = await apiClient.patch<ApiResponse<Organization>>(
    `/organizations/${id}/enable`,
  );
  return response.data.data;
}

/**
 * Get transfer departments (督察、法制、纪检)
 */
export async function getTransferDepartments(): Promise<Organization[]> {
  const response = await apiClient.get<ApiResponse<Organization[]>>('/organizations', {
    params: { type: 'TRANSFER' },
  });
  return response.data.data;
}
