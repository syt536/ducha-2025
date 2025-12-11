import React from 'react';
import { Button, Card } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { UserForm } from '../../components/business/user';
import {
  useUserManagement,
  UserFilters,
  UserTable,
  CreatePasswordModal,
  ResetPasswordModal,
} from './user-management';

const DEFAULT_PAGE_SIZE = 20;

const UserManagementPage: React.FC = () => {
  const {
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
    setCreateDrawerOpen,
    setEditDrawerOpen,
    setEditingUser,
    handleFilterOrgChange,
    handleFilterRoleChange,
    handleFilterStatusChange,
    handlePageChange,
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
  } = useUserManagement();

  return (
    <div style={{ padding: 24 }}>
      <Card
        title="用户管理"
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setCreateDrawerOpen(true)}
          >
            新建用户
          </Button>
        }
      >
        <UserFilters
          organizationOptions={organizationOptions}
          roleOptions={roleOptions}
          filterOrgId={filterOrgId}
          filterRole={filterRole}
          filterStatus={filterStatus}
          metaLoading={metaLoading}
          onOrgChange={handleFilterOrgChange}
          onRoleChange={handleFilterRoleChange}
          onStatusChange={handleFilterStatusChange}
        />

        <UserTable
          users={userResult.items}
          loading={tableLoading}
          currentPage={currentPage}
          total={userResult.total}
          pageSize={DEFAULT_PAGE_SIZE}
          organizationNameMap={organizationNameMap}
          currentUserId={currentUserId}
          disableLoadingId={disableLoadingId}
          forceLogoutLoadingId={forceLogoutLoadingId}
          resetLoadingId={resetLoadingId}
          onPageChange={handlePageChange}
          onEdit={handleEdit}
          onDisable={handleDisable}
          onEnable={handleEnable}
          onResetPassword={handleResetPassword}
          onForceLogout={handleForceLogout}
        />
      </Card>

      <UserForm
        open={createDrawerOpen}
        onClose={() => setCreateDrawerOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      <UserForm
        open={editDrawerOpen}
        onClose={() => {
          setEditDrawerOpen(false);
          setEditingUser(null);
        }}
        editUser={editingUser}
        onEditSuccess={handleEditSuccess}
      />

      <CreatePasswordModal
        visible={passwordModal.visible}
        username={passwordModal.username}
        password={passwordModal.password}
        onClose={closePasswordModal}
        onCopy={handleCopyPassword}
      />

      <ResetPasswordModal
        visible={resetResult.visible}
        username={resetResult.username}
        realName={resetResult.realName}
        newPassword={resetResult.newPassword}
        message={resetResult.message}
        onClose={closeResetResultModal}
        onCopy={handleCopyResetPassword}
      />
    </div>
  );
};

export default UserManagementPage;
