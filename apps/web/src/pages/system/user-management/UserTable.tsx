import React from 'react';
import { Table, Tag, Button, Space, Tooltip, Pagination } from 'antd';
import { ROLE_LABELS, type UserRole, UserStatus } from '@minyisuqiu/shared';
import type { UserSummary } from '../../../services/user';

interface UserTableProps {
  users: UserSummary[];
  loading: boolean;
  currentPage: number;
  total: number;
  pageSize: number;
  organizationNameMap: Map<string, string>;
  currentUserId: string | undefined;
  disableLoadingId: string | null;
  forceLogoutLoadingId: string | null;
  resetLoadingId: string | null;
  onPageChange: (page: number) => void;
  onEdit: (user: UserSummary) => void;
  onDisable: (user: UserSummary) => void;
  onEnable: (user: UserSummary) => void;
  onResetPassword: (user: UserSummary) => void;
  onForceLogout: (user: UserSummary) => void;
}

const disabledRowStyle = `
  .user-row-disabled {
    background-color: #fafafa;
    color: #999;
  }
  .user-row-disabled:hover > td {
    background-color: #f5f5f5 !important;
  }
`;

const UserTable: React.FC<UserTableProps> = ({
  users,
  loading,
  currentPage,
  total,
  pageSize,
  organizationNameMap,
  currentUserId,
  disableLoadingId,
  forceLogoutLoadingId,
  resetLoadingId,
  onPageChange,
  onEdit,
  onDisable,
  onEnable,
  onResetPassword,
  onForceLogout,
}) => {
  const columns = [
    { title: '用户名', dataIndex: 'username', key: 'username' },
    { title: '姓名', dataIndex: 'realName', key: 'realName' },
    {
      title: '所属单位',
      dataIndex: 'organizationId',
      key: 'organizationId',
      render: (orgId: string) => organizationNameMap.get(orgId) ?? orgId,
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      render: (role: UserRole) => ROLE_LABELS[role] ?? role,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: UserStatus) =>
        status === UserStatus.ACTIVE ? (
          <Tag color="success">启用</Tag>
        ) : (
          <Tag color="default">已禁用</Tag>
        ),
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_value: unknown, record: UserSummary) => {
        const isCurrentUser = record.id === currentUserId;
        const isActive = record.status === UserStatus.ACTIVE;
        const isLoading =
          disableLoadingId === record.id || forceLogoutLoadingId === record.id;

        if (!isActive) {
          return (
            <Button type="link" onClick={() => onEnable(record)} loading={isLoading}>
              启用
            </Button>
          );
        }

        return (
          <Space size="small">
            <Button type="link" onClick={() => onEdit(record)}>
              编辑
            </Button>
            {isCurrentUser ? (
              <Tooltip title="不能禁用当前登录用户">
                <span>
                  <Button type="link" danger disabled>
                    禁用
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <Button
                type="link"
                danger
                onClick={() => onDisable(record)}
                loading={disableLoadingId === record.id}
              >
                禁用
              </Button>
            )}
            {isCurrentUser ? (
              <Tooltip title="不能重置当前登录用户的密码">
                <span>
                  <Button type="link" disabled>
                    重置密码
                  </Button>
                </span>
              </Tooltip>
            ) : (
              <Button
                type="link"
                onClick={() => onResetPassword(record)}
                loading={resetLoadingId === record.id}
              >
                重置密码
              </Button>
            )}
            {!isCurrentUser && (
              <Button
                type="link"
                onClick={() => onForceLogout(record)}
                loading={forceLogoutLoadingId === record.id}
              >
                强制下线
              </Button>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <>
      <style>{disabledRowStyle}</style>
      <Table
        dataSource={users}
        loading={loading}
        rowKey="id"
        pagination={false}
        rowClassName={(record) =>
          record.status === UserStatus.DISABLED ? 'user-row-disabled' : ''
        }
        columns={columns}
        locale={{ emptyText: '暂无数据' }}
      />
      <div style={{ marginTop: 16, textAlign: 'right' }}>
        <Pagination
          current={currentPage}
          pageSize={pageSize}
          total={total}
          onChange={onPageChange}
          showSizeChanger={false}
          showTotal={(t) => `共 ${t} 条`}
        />
      </div>
    </>
  );
};

export default UserTable;
