import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach, type SpyInstance } from 'vitest';
import UserManagementPage from './UserManagementPage';
import * as userService from '../../services/user';
import * as authStore from '../../stores/auth.store';
import { Modal, message } from 'antd';

vi.mock('../../services/user', () => ({
  fetchUsers: vi.fn(),
  fetchUserMeta: vi.fn(),
  forceLogout: vi.fn(),
  disableUser: vi.fn(),
  enableUser: vi.fn(),
  resetUserPassword: vi.fn(),
}));

vi.mock('../../stores/auth.store', () => ({
  useAuthStore: (selector: any) =>
    selector({
      user: {
        userId: 'current-user',
        organizationId: 'org-1',
        role: 'SYSTEM_ADMIN',
      },
    }),
}));

const mockUsersResponse = {
  items: [
    {
      id: 'user-1',
      username: 'demo',
      realName: '李四',
      organizationId: 'org-1',
      role: 'CITY_OPERATOR',
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    },
  ],
  total: 1,
  page: 1,
  pageSize: 20,
};

describe('UserManagementPage', () => {
  let messageSuccessSpy: SpyInstance;
  let messageErrorSpy: SpyInstance;

  beforeEach(() => {
    vi.spyOn(userService, 'fetchUsers').mockResolvedValue(mockUsersResponse as any);
    vi.spyOn(userService, 'fetchUserMeta').mockResolvedValue({
      organizations: [{ id: 'org-1', name: '市局' }],
      roles: ['CITY_OPERATOR'],
    });
    messageSuccessSpy = vi.spyOn(message, 'success').mockImplementation(() => undefined);
    messageErrorSpy = vi.spyOn(message, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it('confirms and executes reset password flow', async () => {
    const resetSpy = vi.spyOn(userService, 'resetUserPassword').mockResolvedValue({
      newPassword: 'TempPass123',
      message: '请将新密码告知用户, 此密码仅显示一次',
    } as any);
    const confirmSpy = vi
      .spyOn(Modal, 'confirm')
      .mockImplementation((config) => {
        config.onOk?.();
        return { destroy: () => undefined } as any;
      });

    render(<UserManagementPage />);

    await waitFor(() => expect(userService.fetchUsers).toHaveBeenCalled());

    const resetButton = await screen.findByRole('button', { name: '重置密码' });
    fireEvent.click(resetButton);

    await waitFor(() => expect(confirmSpy).toHaveBeenCalled());
    await waitFor(() => expect(resetSpy).toHaveBeenCalledWith('user-1'));

    expect(await screen.findByText('密码重置成功')).toBeInTheDocument();
    expect(await screen.findByText(/TempPass123/)).toBeInTheDocument();
  });

  it('confirms disabling user when clicking 禁用', async () => {
    const disableSpy = vi.spyOn(userService, 'disableUser').mockResolvedValue(mockUsersResponse.items[0] as any);
    const confirmSpy = vi
      .spyOn(Modal, 'confirm')
      .mockImplementation((config) => {
        config.onOk?.();
        return { destroy: () => undefined } as any;
      });

    render(<UserManagementPage />);

    await waitFor(() => expect(userService.fetchUsers).toHaveBeenCalled());

    const disableButton = await screen.findByRole('button', { name: '禁用' });
    fireEvent.click(disableButton);

    await waitFor(() => expect(confirmSpy).toHaveBeenCalled());
    await waitFor(() => expect(disableSpy).toHaveBeenCalledWith('user-1'));
  });
});
