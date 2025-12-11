import { create } from 'zustand';
import type { OrganizationTreeNode } from '../services/organization';
import { getOrganizationTree } from '../services/organization';

interface OrganizationState {
  tree: OrganizationTreeNode[];
  loading: boolean;
  error: string | null;
  selectedId: string | null;
  expandedKeys: string[];
  fetchTree: () => Promise<void>;
  refreshTree: () => Promise<void>;
  setSelectedId: (id: string | null) => void;
  setExpandedKeys: (keys: string[]) => void;
}

export const useOrganizationStore = create<OrganizationState>((set, get) => ({
  tree: [],
  loading: false,
  error: null,
  selectedId: null,
  expandedKeys: [],

  fetchTree: async () => {
    const { loading } = get();
    if (loading) return;

    set({ loading: true, error: null });
    try {
      const tree = await getOrganizationTree();
      const defaultExpandedKeys = tree.map((node) => node.id);
      set({ tree, expandedKeys: defaultExpandedKeys });
    } catch (err) {
      const message = err instanceof Error ? err.message : '获取组织数据失败';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  refreshTree: async () => {
    set({ loading: true, error: null });
    try {
      const tree = await getOrganizationTree();
      set({ tree });
    } catch (err) {
      const message = err instanceof Error ? err.message : '刷新组织数据失败';
      set({ error: message });
    } finally {
      set({ loading: false });
    }
  },

  setSelectedId: (id) => set({ selectedId: id }),

  setExpandedKeys: (keys) => set({ expandedKeys: keys }),
}));
