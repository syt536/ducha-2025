import axios from 'axios';
import {
  StatisticsOverviewDto,
  StatisticsQueryParams,
  StatisticsApiResponse,
  StatusDistributionResponse,
} from '@minyisuqiu/shared';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// Cache configuration for category matrix data
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}
const categoryMatrixCache = new Map<string, CacheEntry<CategoryMatrixResponse>>();
const comprehensiveCache = new Map<string, CacheEntry<ComprehensiveStatisticsResponse>>();
const statusDistributionCache = new Map<string, CacheEntry<StatusDistributionResponse>>();

// Comprehensive Statistics Types (AC7 format)
export interface CurrentPeriodStats {
  totalComplaints: number;
  overdueCount: number;
  overdueRate: number;
  returnCount: number;
  returnRate: number;
  satisfiedCount: number;
  unsatisfiedCount: number;
  satisfactionRate: number;
  repeatComplaintCount: number;
  proportion: number;
  complaintsPerHundredOfficers: number | null;
}

export interface ComparisonStats {
  mom: number | null; // 环比
  yoy: number | null; // 同比
}

export interface PeriodInfo {
  startDate: string;
  endDate: string;
}

export interface ComprehensiveStatisticsResponse {
  current: CurrentPeriodStats;
  comparison: ComparisonStats;
  period: PeriodInfo;
}

export interface ComprehensiveStatisticsApiResponse {
  success: boolean;
  data?: ComprehensiveStatisticsResponse;
  code?: string;
  message?: string;
}

/**
 * Fetch statistics overview data
 * @param params Query parameters for filtering (startDate, endDate, organizationId, category)
 * @returns Statistics overview data containing 13 metrics
 */
export const fetchStatisticsOverview = async (
  params: StatisticsQueryParams,
): Promise<StatisticsOverviewDto> => {
  try {
    const response = await apiClient.get<StatisticsApiResponse<StatisticsOverviewDto>>(
      '/statistics/overview',
      { params },
    );

    if (!response.data.success) {
      throw new Error(response.data.message || '统计数据获取失败');
    }

    return response.data.data!;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || '无法连接到服务器';
    throw new Error(message);
  }
};

/**
 * Get statistics data with error handling
 * @param params Statistics query parameters
 * @returns Statistics overview or null if error
 */
export const getStatistics = async (
  params: StatisticsQueryParams,
): Promise<StatisticsOverviewDto | null> => {
  try {
    return await fetchStatisticsOverview(params);
  } catch (error) {
    console.error('Failed to fetch statistics:', error);
    return null;
  }
};

/**
 * Set authentication token for API requests
 * @param token JWT authentication token
 */
export const setAuthToken = (token: string): void => {
  apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
};

/**
 * Clear authentication token
 */
export const clearAuthToken = (): void => {
  delete apiClient.defaults.headers.common['Authorization'];
};

/**
 * Category matrix API response type
 */
export interface CategoryMatrixTotals {
  byOrganization: number[];
  byCategory: number[];
  grand: number;
}

export interface CategoryMatrixResponse {
  organizations: string[];
  categories: string[];
  matrix: number[][];
  totals: CategoryMatrixTotals;
}

export interface CategoryMatrixApiResponse {
  success: boolean;
  data?: CategoryMatrixResponse;
  code?: string;
  message?: string;
}

/**
 * Generate cache key for category matrix query
 * @param startDate Start date
 * @param endDate End date
 * @param organizationId Optional organization ID
 * @returns Cache key string
 */
const generateCacheKey = (startDate: string, endDate: string, organizationId?: string): string => {
  return `category-matrix-${startDate}-${endDate}-${organizationId || 'all'}`;
};

/**
 * Check if cache entry is still valid
 * @param entry Cache entry to check
 * @returns True if cache is still valid (within TTL)
 */
const isCacheValid = (entry: CacheEntry<CategoryMatrixResponse>): boolean => {
  return Date.now() - entry.timestamp < CACHE_TTL_MS;
};

/**
 * Fetch category matrix statistics (with 5-minute client-side caching)
 * @param startDate Start date in ISO 8601 format
 * @param endDate End date in ISO 8601 format
 * @param organizationId Optional organization ID for district bureau users
 * @returns Category matrix data with cross-tabulation
 */
export const fetchCategoryMatrix = async (
  startDate: string,
  endDate: string,
  organizationId?: string,
): Promise<CategoryMatrixResponse> => {
  const cacheKey = generateCacheKey(startDate, endDate, organizationId);

  // Check if data exists in cache and is still valid
  const cachedEntry = categoryMatrixCache.get(cacheKey);
  if (cachedEntry && isCacheValid(cachedEntry)) {
    console.log('返回缓存的分类统计数据 (缓存剩余有效期)');
    return cachedEntry.data;
  }

  try {
    const params: any = { startDate, endDate };
    if (organizationId) {
      params.organizationId = organizationId;
    }

    const response = await apiClient.get<CategoryMatrixApiResponse>(
      '/statistics/category-matrix',
      { params },
    );

    if (!response.data.success) {
      throw new Error(response.data.message || '分类统计数据获取失败');
    }

    const data = response.data.data!;

    // Cache the successful response
    categoryMatrixCache.set(cacheKey, {
      data,
      timestamp: Date.now(),
    });

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || '无法连接到服务器';
    throw new Error(message);
  }
};

/**
 * Export all complaints data as Excel file
 * @param startDate Start date in ISO 8601 format
 * @param endDate End date in ISO 8601 format
 * @param format File format ('xlsx' or 'csv'), defaults to 'xlsx'
 */
export const exportAllComplaints = async (
  startDate: string,
  endDate: string,
  format: 'xlsx' | 'csv' = 'xlsx',
): Promise<void> => {
  try {
    const response = await apiClient.get('/statistics/export/all', {
      params: { startDate, endDate, format },
      responseType: 'blob',
    });

    // Create blob and trigger download
    const blob = new Blob([response.data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `全量数据统计_${startDate}_${endDate}.xlsx`;
    link.click();
    window.URL.revokeObjectURL(url);
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || '导出失败';
    throw new Error(message);
  }
};

/**
 * Export category matrix as Excel file
 * @param startDate Start date in ISO 8601 format
 * @param endDate End date in ISO 8601 format
 */
export const exportCategoryMatrix = async (
  startDate: string,
  endDate: string,
): Promise<void> => {
  try {
    const response = await apiClient.get('/statistics/export/category-matrix', {
      params: { startDate, endDate },
      responseType: 'blob',
    });

    // Create blob and trigger download
    const blob = new Blob([response.data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `分类统计_${startDate}_${endDate}.xlsx`;
    link.click();
    window.URL.revokeObjectURL(url);
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || '导出失败';
    throw new Error(message);
  }
};

/**
 * Generate cache key for comprehensive statistics query
 */
const generateComprehensiveCacheKey = (
  startDate: string,
  endDate: string,
  organizationId?: string,
  category?: string,
): string => {
  return `comprehensive-${startDate}-${endDate}-${organizationId || 'global'}-${category || 'all'}`;
};

/**
 * Check if cache entry is still valid
 */
const isComprehensiveCacheValid = (entry: CacheEntry<ComprehensiveStatisticsResponse>): boolean => {
  return Date.now() - entry.timestamp < CACHE_TTL_MS;
};

const generateStatusDistributionCacheKey = (
  startDate: string,
  endDate: string,
  organizationId?: string,
): string => {
  return `status-distribution-${startDate}-${endDate}-${organizationId || 'global'}`;
};

const isStatusDistributionCacheValid = (entry: CacheEntry<StatusDistributionResponse>): boolean => {
  return Date.now() - entry.timestamp < CACHE_TTL_MS;
};

/**
 * Fetch comprehensive statistics data (AC7 format: current + comparison + period)
 * @param startDate Start date in ISO 8601 format
 * @param endDate End date in ISO 8601 format
 * @param organizationId Optional organization ID for district bureau users
 * @param category Optional complaint category filter
 * @returns Comprehensive statistics with 13 metrics
 */
export const fetchComprehensiveStatistics = async (
  startDate: string,
  endDate: string,
  organizationId?: string,
  category?: string,
): Promise<ComprehensiveStatisticsResponse> => {
  const cacheKey = generateComprehensiveCacheKey(startDate, endDate, organizationId, category);

  // Check cache
  const cachedEntry = comprehensiveCache.get(cacheKey);
  if (cachedEntry && isComprehensiveCacheValid(cachedEntry)) {
    console.log('返回缓存的综合统计数据');
    return cachedEntry.data;
  }

  try {
    const params: Record<string, string> = { startDate, endDate };
    if (organizationId) params.organizationId = organizationId;
    if (category) params.category = category;

    const response = await apiClient.get<ComprehensiveStatisticsApiResponse>(
      '/statistics/comprehensive',
      { params },
    );

    if (!response.data.success) {
      throw new Error(response.data.message || '综合统计数据获取失败');
    }

    const data = response.data.data!;

    // Cache the result
    comprehensiveCache.set(cacheKey, {
      data,
      timestamp: Date.now(),
    });

    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || '无法连接到服务器';
    throw new Error(message);
  }
};

/**
 * Fetch status distribution statistics (Story 7.5)
 * @param startDate ISO start date
 * @param endDate ISO end date
 * @param organizationId optional organization filter (auto-filled for district users)
 */
export const fetchStatusDistribution = async (
  startDate: string,
  endDate: string,
  organizationId?: string,
): Promise<StatusDistributionResponse> => {
  const cacheKey = generateStatusDistributionCacheKey(startDate, endDate, organizationId);
  const cached = statusDistributionCache.get(cacheKey);
  if (cached && isStatusDistributionCacheValid(cached)) {
    return cached.data;
  }

  try {
    const params: Record<string, string> = { startDate, endDate };
    if (organizationId) {
      params.organizationId = organizationId;
    }

    const response = await apiClient.get<StatisticsApiResponse<StatusDistributionResponse>>(
      '/statistics/status-distribution',
      { params },
    );

    if (!response.data.success) {
      throw new Error(response.data.message || '办理状态统计数据获取失败');
    }

    const data = response.data.data!;
    statusDistributionCache.set(cacheKey, { data, timestamp: Date.now() });
    return data;
  } catch (error: any) {
    const message = error.response?.data?.message || error.message || '无法连接到服务器';
    throw new Error(message);
  }
};
