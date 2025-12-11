import { useState, useCallback, useMemo, useEffect } from 'react';
import { message, Modal } from 'antd';
import {
  fetchUsers,
  fetchUserMeta,
  forceLogout,
  disableUser,
  enableUser,
  resetUserPassword,
  type UserSummary,
  type UserListResponse,
} from '../../../services/user';
import { extractErrorMessage } from '../../../services/auth';
import { useAuthStore } from '../../../stores/auth.store';
import type { UserRole, UserStatus } from '@minyisuqiu/shared';
import type { DefaultOptionType } from 'antd/es/select';

const DEFAULT_PAGE_SIZE = 20;

export interface UseUserManagementReturn {
  // 数据状态
  userResult: UserListResponse;
  organizationOptions: DefaultOptionType[];
  roleOptions: UserRole[];
  organizationNameMap: Map<string, string>;
  currentUserId: string | undefined;
  // 加载状态
  tableLoading: boolean;
  metaLoading: boolean;
  forceLogoutLoadingId: string | null;
  disableLoadingId: string | null;
  resetLoadingId: string | null;
  // 分页和筛选
  currentPage: number;
  filterOrgId: string | undefined;
  filterRole: UserRole | undefined;
  filterStatus: UserStatus | undefined;
  // 弹窗和表单状态
  createDrawerOpen: boolean;
  editDrawerOpen: boolean;
  editingUser: UserSummary | null;
  passwordModal: { visible: boolean; username: string; password: string };
  resetResult: ResetResult;
  // 操作方法
  loadUsers: (page?: number) => Promise<void>;
  setCreateDrawerOpen: (open: boolean) => void;
  setEditDrawerOpen: (open: boolean) => void;
  setEditingUser: (user: UserSummary | null) => void;
  handleFilterOrgChange: (value: string | undefined) => void;
  handleFilterRoleChange: (value: UserRole | undefined) => void;
  handleFilterStatusChange: (value: UserStatus | undefined) => void;
  handlePageChange: (page: number) => void;
  handleForceLogout: (user: UserSummary) => void;
  handleEdit: (user: UserSummary) => void;
  handleEditSuccess: () => void;
  handleDisable: (user: UserSummary) => void;
  handleEnable: (user: UserSummary) => void;
  handleResetPassword: (user: UserSummary) => void;
  handleCreateSuccess: (data: { username: string; password: string }) => void;
  closePasswordModal: () => void;
  closeResetResultModal: () => void;
  handleCopyPassword: () => Promise<void>;
  handleCopyResetPassword: () => Promise<void>;
}

interface ResetResult {
  visible: boolean;
  username: string;
  realName: string;
  newPassword: string;
  message?: string;
}

export function useUserManagement(): UseUserManagementReturn {
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [tableLoading, setTableLoading] = useState(false);
  const [userResult, setUserResult] = useState<UserListResponse>({
    items: [],
    total: 0,
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
  });
  const [organizationOptions, setOrganizationOptions] = useState<DefaultOptionType[]>([]);
  const [roleOptions, setRoleOptions] = useState<UserRole[]>([]);
  const [metaLoading, setMetaLoading] = useState(false);
  const [forceLogoutLoadingId, setForceLogoutLoadingId] = useState<string | null>(null);
  const [disableLoadingId, setDisableLoadingId] = useState<string | null>(null);
  const [resetLoadingId, setResetLoadingId] = useState<string | null>(null);
  const currentUserId = useAuthStore((state) => state.user?.userId);

  const [currentPage, setCurrentPage] = useState(1);
  const [filterOrgId, setFilterOrgId] = useState<string | undefined>(undefined);
  const [filterRole, setFilterRole] = useState<UserRole | undefined>(undefined);
  const [filterStatus, setFilterStatus] = useState<UserStatus | undefined>(undefined);

  const [passwordModal, setPasswordModal] = useState({
    visible: false,
    username: '',
    password: '',
  });
  const [resetResult, setResetResult] = useState<ResetResult>({
    visible: false,
    username: '',
    realName: '',
    newPassword: '',
  });

  const organizationNameMap = useMemo(() => {
    const map = new Map<string, string>();
    organizationOptions.forEach((opt) => {
      if (opt?.value && typeof opt.value === 'string' && typeof opt.label === 'string') {
        map.set(opt.value, opt.label);
      }
    });
    return map;
  }, [organizationOptions]);

  const loadUsers = useCallback(
    async (page: number = 1) => {
      setTableLoading(true);
      try {
        const data = await fetchUsers({
          page,
          pageSize: DEFAULT_PAGE_SIZE,
          organizationId: filterOrgId,
          role: filterRole,
          status: filterStatus,
        });
        setUserResult(data);
        setCurrentPage(data.page);
      } catch (error) {
        message.error(extractErrorMessage(error) || '获取用户列表失败');
      } finally {
        setTableLoading(false);
      }
    },
    [filterOrgId, filterRole, filterStatus],
  );

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    try {
      const data = await fetchUserMeta();
      setOrganizationOptions(
        data.organizations.map((org) => ({ label: org.name, value: org.id })),
      );
      setRoleOptions(data.roles);
    } catch (error) {
      message.error(extractErrorMessage(error) || '获取用户配置失败');
    } finally {
      setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadUsers(1);
  }, [loadUsers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterOrgId, filterRole, filterStatus]);

  const handleForceLogout = useCallback(
    (userRecord: UserSummary) => {
      Modal.confirm({
        title: `确定要强制下线用户 ${userRecord.username} 吗？`,
        content: '确认后该用户将被要求重新登录系统。',
        okText: '确定',
        cancelText: '取消',
        centered: true,
        onOk: async () => {
          setForceLogoutLoadingId(userRecord.id);
          try {
            await forceLogout(userRecord.id);
            message.success(`已强制下线 ${userRecord.username}`);
            await loadUsers(currentPage);
          } catch (error) {
            message.error(extractErrorMessage(error) || '强制下线失败');
          } finally {
            setForceLogoutLoadingId(null);
          }
        },
      });
    },
    [currentPage, loadUsers],
  );

  const handleEdit = useCallback((userRecord: UserSummary) => {
    setEditingUser(userRecord);
    setEditDrawerOpen(true);
  }, []);

  const handleEditSuccess = useCallback(() => {
    loadUsers(currentPage);
    setEditDrawerOpen(false);
    setEditingUser(null);
  }, [currentPage, loadUsers]);

  const handleDisable = useCallback(
    (userRecord: UserSummary) => {
      Modal.confirm({
        title: '确认禁用用户',
        content: `确认禁用用户 ${userRecord.realName} (${userRecord.username})? 禁用后该用户将无法登录系统。`,
        okText: '确定',
        cancelText: '取消',
        okButtonProps: { danger: true },
        centered: true,
        onOk: async () => {
          setDisableLoadingId(userRecord.id);
          try {
            await disableUser(userRecord.id);
            message.success('用户已禁用');
            await loadUsers(currentPage);
          } catch (error) {
            message.error(extractErrorMessage(error) || '禁用用户失败');
          } finally {
            setDisableLoadingId(null);
          }
        },
      });
    },
    [currentPage, loadUsers],
  );

  const handleEnable = useCallback(
    (userRecord: UserSummary) => {
      Modal.confirm({
        title: '确认启用用户',
        content: `确认启用用户 ${userRecord.realName} (${userRecord.username})?`,
        okText: '确定',
        cancelText: '取消',
        centered: true,
        onOk: async () => {
          setDisableLoadingId(userRecord.id);
          try {
            await enableUser(userRecord.id);
            message.success('用户已启用');
            await loadUsers(currentPage);
          } catch (error) {
            message.error(extractErrorMessage(error) || '启用用户失败');
          } finally {
            setDisableLoadingId(null);
          }
        },
      });
    },
    [currentPage, loadUsers],
  );

  const handleResetPassword = useCallback(
    (userRecord: UserSummary) => {
      Modal.confirm({
        title: '确认重置密码',
        content: `确认重置用户 ${userRecord.realName} (${userRecord.username}) 的密码?`,
        okText: '确定',
        cancelText: '取消',
        centered: true,
        onOk: () => {
          setResetLoadingId(userRecord.id);
          return resetUserPassword(userRecord.id)
            .then((result) => {
              message.success('密码重置成功');
              setResetResult({
                visible: true,
                username: userRecord.username,
                realName: userRecord.realName,
                newPassword: result.newPassword,
                message: result.message,
              });
            })
            .catch((error) => {
              message.error(extractErrorMessage(error) || '重置密码失败');
            })
            .finally(() => {
              setResetLoadingId(null);
            });
        },
      });
    },
    [],
  );

  const handleCreateSuccess = useCallback(
    ({ username, password }: { username: string; password: string }) => {
      message.success('用户创建成功');
      setPasswordModal({ visible: true, username, password });
      loadUsers(currentPage);
    },
    [currentPage, loadUsers],
  );

  const closePasswordModal = useCallback(() => {
    setPasswordModal({ visible: false, username: '', password: '' });
  }, []);

  const closeResetResultModal = useCallback(() => {
    setResetResult({
      visible: false,
      username: '',
      realName: '',
      newPassword: '',
    });
  }, []);

  const handleCopyPassword = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(passwordModal.password);
      message.success('密码已复制到剪贴板');
    } catch {
      message.error('复制失败,请手动复制');
    }
  }, [passwordModal.password]);

  const handleCopyResetPassword = useCallback(async () => {
    if (!resetResult.newPassword) return;
    try {
      await navigator.clipboard.writeText(resetResult.newPassword);
      message.success('密码已复制到剪贴板');
    } catch {
      message.error('复制失败,请手动复制');
    }
  }, [resetResult.newPassword]);

  return {
    userResult,
    organizationOptions,
    roleOptions,
    organizationNameMap,
    currentUserId,
    tableLoading,
    metaLoading,
    forceLogoutLoadingId,
    disableLoadingId,
    resetLoadingId,
    currentPage,
    filterOrgId,
    filterRole,
    filterStatus,
    createDrawerOpen,
    editDrawerOpen,
    editingUser,
    passwordModal,
    resetResult,
    loadUsers,
    setCreateDrawerOpen,
    setEditDrawerOpen,
    setEditingUser,
    handleFilterOrgChange: setFilterOrgId,
    handleFilterRoleChange: setFilterRole,
    handleFilterStatusChange: setFilterStatus,
    handlePageChange: (page: number) => {
      setCurrentPage(page);
      loadUsers(page);
    },
    handleForceLogout,
    handleEdit,
    handleEditSuccess,
    handleDisable,
    handleEnable,
    handleResetPassword,
    handleCreateSuccess,
    closePasswordModal,
    closeResetResultModal,
    handleCopyPassword,
    handleCopyResetPassword,
  };
}
