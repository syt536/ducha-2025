import React from 'react';
import { Row, Col, Select } from 'antd';
import { ROLE_LABELS, type UserRole, UserStatus } from '@minyisuqiu/shared';
import type { DefaultOptionType } from 'antd/es/select';

interface UserFiltersProps {
  organizationOptions: DefaultOptionType[];
  roleOptions: UserRole[];
  filterOrgId: string | undefined;
  filterRole: UserRole | undefined;
  filterStatus: UserStatus | undefined;
  metaLoading: boolean;
  onOrgChange: (value: string | undefined) => void;
  onRoleChange: (value: UserRole | undefined) => void;
  onStatusChange: (value: UserStatus | undefined) => void;
}

const UserFilters: React.FC<UserFiltersProps> = ({
  organizationOptions,
  roleOptions,
  filterOrgId,
  filterRole,
  filterStatus,
  metaLoading,
  onOrgChange,
  onRoleChange,
  onStatusChange,
}) => {
  return (
    <Row gutter={16} style={{ marginBottom: 16 }}>
      <Col span={6}>
        <Select
          placeholder="筛选所属单位"
          options={[{ label: '全部单位', value: undefined }, ...organizationOptions]}
          value={filterOrgId}
          onChange={onOrgChange}
          style={{ width: '100%' }}
          loading={metaLoading}
          allowClear
        />
      </Col>
      <Col span={6}>
        <Select
          placeholder="筛选角色"
          value={filterRole}
          onChange={onRoleChange}
          style={{ width: '100%' }}
          allowClear
          loading={metaLoading}
        >
          <Select.Option value={undefined}>全部角色</Select.Option>
          {roleOptions.map((role) => (
            <Select.Option key={role} value={role}>
              {ROLE_LABELS[role] ?? role}
            </Select.Option>
          ))}
        </Select>
      </Col>
      <Col span={6}>
        <Select
          placeholder="筛选状态"
          value={filterStatus}
          onChange={onStatusChange}
          style={{ width: '100%' }}
          allowClear
        >
          <Select.Option value={undefined}>全部状态</Select.Option>
          <Select.Option value={UserStatus.ACTIVE}>启用</Select.Option>
          <Select.Option value={UserStatus.DISABLED}>禁用</Select.Option>
        </Select>
      </Col>
    </Row>
  );
};

export default UserFilters;
