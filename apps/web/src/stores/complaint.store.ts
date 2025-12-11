import { create } from 'zustand';
import type {
  Complaint,
  ComplaintChannel,
  ComplaintFilters,
  ComplaintQueryParams,
  ComplaintSortField,
  ComplaintSortOrder,
  CreateComplaintPayload,
  SlaStatusCounts,
} from '@minyisuqiu/shared';
import { SlaStatus } from '@minyisuqiu/shared';
import { fetchComplaints, getSlaStatusCounts } from '../services/complaint';

/** Tab类型定义 */
export type ComplaintTabType = 'all' | 'pending' | 'warning' | 'overdue';

const STORAGE_KEY = 'complaint-drafts-v1';
const MAX_DRAFTS = 5;

export interface ComplaintDraft {
  key: string;
  channel: ComplaintChannel;
  payload: Partial<CreateComplaintPayload>;
  savedAt: number;
}

interface ComplaintStoreState {
  // 草稿管理 (已有)
  latestCreated: Complaint | null;
  drafts: ComplaintDraft[];
  hydrateDrafts: () => void;
  markLatestCreated: (complaint: Complaint) => void;
  clearLatest: () => void;
  saveDraft: (key: string, channel: ComplaintChannel, payload: Partial<CreateComplaintPayload>) => void;
  removeDraft: (key: string) => void;
  getDraft: (key: string) => ComplaintDraft | undefined;
  clearAllDrafts: () => void;

  // 列表管理 (新增)
  complaints: Complaint[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  filters: ComplaintFilters;
  loading: boolean;
  error: string | null;
  sortBy: ComplaintSortField;
  sortOrder: ComplaintSortOrder;

  // Tab和SLA状态统计
  activeTab: ComplaintTabType;
  slaCounts: SlaStatusCounts;
  slaCountsLoading: boolean;

  // 列表操作
  fetchComplaintList: (params?: ComplaintQueryParams) => Promise<void>;
  fetchSlaCounts: () => Promise<void>;
  setActiveTab: (tab: ComplaintTabType) => void;
  setFilters: (filters: ComplaintFilters) => void;
  setPage: (page: number) => void;
  setPageSize: (pageSize: number) => void;
  setSort: (sortBy?: ComplaintSortField, sortOrder?: ComplaintSortOrder) => void;
  resetFilters: () => void;
}

const readDrafts = (): ComplaintDraft[] => {
  if (typeof window === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as ComplaintDraft[];
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed;
  } catch {
    return [];
  }
};

const persistDrafts = (drafts: ComplaintDraft[]) => {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // ignore write errors
  }
};

export const buildDraftKey = (userId: string, channel: ComplaintChannel): string =>
  `${userId || 'anonymous'}:${channel}`;

export const useComplaintStore = create<ComplaintStoreState>((set, get) => ({
  // 草稿管理 (已有)
  latestCreated: null,
  drafts: readDrafts(),

  hydrateDrafts: () => {
    set({ drafts: readDrafts() });
  },

  markLatestCreated: (complaint) => set({ latestCreated: complaint }),

  clearLatest: () => set({ latestCreated: null }),

  saveDraft: (key, channel, payload) => {
    const normalized: ComplaintDraft = {
      key,
      channel,
      payload,
      savedAt: Date.now(),
    };
    set((state) => {
      const existing = state.drafts.filter((draft) => draft.key !== key);
      const nextDrafts = [normalized, ...existing].slice(0, MAX_DRAFTS);
      persistDrafts(nextDrafts);
      return { drafts: nextDrafts };
    });
  },

  removeDraft: (key) => {
    set((state) => {
      const nextDrafts = state.drafts.filter((draft) => draft.key !== key);
      persistDrafts(nextDrafts);
      return { drafts: nextDrafts };
    });
  },

  getDraft: (key) => get().drafts.find((draft) => draft.key === key),

  clearAllDrafts: () => {
    persistDrafts([]);
    set({ drafts: [] });
  },

  // 列表管理 (新增)
  complaints: [],
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 0,
  filters: {},
  loading: false,
  error: null,
  sortBy: 'createdAt',
  sortOrder: 'desc',

  // Tab和SLA状态统计
  activeTab: 'all',
  slaCounts: { warning: 0, overdue: 0, normal: 0, completed: 0 },
  slaCountsLoading: false,

  fetchSlaCounts: async () => {
    set({ slaCountsLoading: true });
    try {
      const counts = await getSlaStatusCounts();
      set({ slaCounts: counts, slaCountsLoading: false });
    } catch {
      set({ slaCountsLoading: false });
    }
  },

  setActiveTab: (tab) => {
    const slaStatus =
      tab === 'warning'
        ? SlaStatus.WARNING
        : tab === 'overdue'
          ? SlaStatus.OVERDUE
          : undefined;

    set((state) => ({
      activeTab: tab,
      filters: { ...state.filters, slaStatus },
      page: 1,
    }));
  },

  fetchComplaintList: async (params) => {
    set({ loading: true, error: null });
    try {
      const state = get();
      const queryParams: ComplaintQueryParams = {
        page: params?.page ?? state.page,
        pageSize: params?.pageSize ?? state.pageSize,
        sortBy: params?.sortBy ?? state.sortBy,
        sortOrder: params?.sortOrder ?? state.sortOrder,
        ...state.filters,
        ...params,
      };

      const response = await fetchComplaints(queryParams);

      set({
        complaints: response.items,
        total: response.total,
        page: response.page,
        pageSize: response.pageSize,
        totalPages: response.totalPages,
        loading: false,
        sortBy: queryParams.sortBy ?? 'createdAt',
        sortOrder: queryParams.sortOrder ?? 'desc',
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '获取投诉列表失败',
        loading: false,
      });
    }
  },

  setFilters: (filters) => {
    set({ filters, page: 1 }); // 重置到第一页
  },

  setPage: (page) => {
    set({ page });
  },

  setPageSize: (pageSize) => {
    set({ pageSize, page: 1 }); // 重置到第一页
  },

  setSort: (sortBy, sortOrder) => {
    set({
      sortBy: sortBy ?? 'createdAt',
      sortOrder: sortOrder ?? 'desc',
      page: 1,
    });
  },

  resetFilters: () => {
    set({ filters: {}, page: 1 });
  },
}));
