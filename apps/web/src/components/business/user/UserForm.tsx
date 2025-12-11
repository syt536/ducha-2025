import React, { useCallback, useEffect, useState } from 'react';
import { Drawer, Form, Input, Button, Space, message, Tooltip } from 'antd';
import { InfoCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import {
  passwordRules,
  usernameRules,
  PASSWORD_REQUIREMENTS,
} from '../../../utils/validation';
import {
  createUser,
  updateUser,
  fetchUserMeta,
  type CreateUserRequest,
  type UpdateUserRequest,
  type UserSummary,
} from '../../../services/user';
import RoleSelect from './RoleSelect';
import { generateRandomPassword, type UserRole } from '@minyisuqiu/shared';
import { extractErrorMessage } from '../../../services/auth';
import axios from 'axios';
import UnitSelector from '../selector/UnitSelector';

interface UserFormProps {
  open: boolean;
  onClose: () => void;
  /** 编辑模式: 传入用户信息; 创建模式: 不传 */
  editUser?: UserSummary | null;
  /** 创建成功回调 (仅创建模式) */
  onSuccess?: (payload: { username: string; password: string }) => void;
  /** 编辑成功回调 */
  onEditSuccess?: () => void;
}

type FormValues = CreateUserRequest;

const UserForm: React.FC<UserFormProps> = ({
  open,
  onClose,
  editUser,
  onSuccess,
  onEditSuccess,
}) => {
  const isEditMode = !!editUser;
  const [form] = Form.useForm<FormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [roleOptions, setRoleOptions] = useState<UserRole[]>([]);
  const [metaLoading, setMetaLoading] = useState(false);

  const loadMeta = useCallback(async () => {
    setMetaLoading(true);
    try {
      const data = await fetchUserMeta();
      setRoleOptions(data.roles);
    } catch (error) {
      message.error(extractErrorMessage(error) || '获取用户配置失败');
    } finally {
      setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadMeta();
    }
  }, [open, loadMeta]);

  useEffect(() => {
    if (!open) {
      form.resetFields();
    } else if (isEditMode && editUser) {
      form.setFieldsValue({
        username: editUser.username,
        realName: editUser.realName,
        phone: editUser.phone ?? undefined,
        email: editUser.email ?? undefined,
        organizationId: editUser.organizationId,
        role: editUser.role,
      });
    }
  }, [open, form, isEditMode, editUser]);

  const handleGeneratePassword = () => {
    const password = generateRandomPassword(8);
    form.setFieldsValue({ password });
  };

  const handleSubmit = async (values: FormValues) => {
    setSubmitting(true);
    try {
      if (isEditMode && editUser) {
        const updatePayload: UpdateUserRequest = {
          realName: values.realName,
          phone: values.phone,
          email: values.email,
          role: values.role,
        };
        await updateUser(editUser.id, updatePayload);
        message.success('用户信息修改成功');
        onEditSuccess?.();
        form.resetFields();
        onClose();
      } else {
        await createUser(values);
        onSuccess?.({ username: values.username, password: values.password });
        form.resetFields();
        onClose();
      }
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        form.setFields([{ name: 'username', errors: ['用户名已存在'] }]);
      } else if (axios.isAxiosError(error) && error.response?.status === 403) {
        message.error(extractErrorMessage(error) || '无权分配该角色');
      } else {
        message.error(
          extractErrorMessage(error) ||
            (isEditMode ? '用户信息修改失败' : '用户创建失败'),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const drawerTitle = isEditMode
    ? `编辑用户 - ${editUser?.realName ?? editUser?.username}`
    : '新建用户';

  return (
    <Drawer
      title={drawerTitle}
      placement="right"
      width={560}
      open={open}
      onClose={onClose}
      destroyOnClose
      footer={
        <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
          <Button onClick={onClose}>取消</Button>
          <Button type="primary" onClick={() => form.submit()} loading={submitting}>
            {isEditMode ? '保存' : '确定'}
          </Button>
        </Space>
      }
    >
      <Form form={form} layout="vertical" onFinish={handleSubmit} autoComplete="off">
        <Form.Item
          name="username"
          label={
            <span>
              用户名
              {isEditMode && (
                <Tooltip title="用户名和部门不可修改,如需变更请删除后重建">
                  <InfoCircleOutlined style={{ marginLeft: 4, color: '#999' }} />
                </Tooltip>
              )}
            </span>
          }
          rules={isEditMode ? undefined : usernameRules}
        >
          <Input
            placeholder="请输入用户名 (4-20字符)"
            disabled={isEditMode}
            style={isEditMode ? { backgroundColor: '#f5f5f5' } : undefined}
          />
        </Form.Item>

        {!isEditMode && (
          <Form.Item
            name="password"
            label="初始密码"
            rules={passwordRules}
            extra={PASSWORD_REQUIREMENTS.HINT_TEXT}
          >
            <Input.Password
              placeholder="请输入初始密码"
              addonAfter={
                <Button
                  type="link"
                  icon={<ReloadOutlined />}
                  onClick={handleGeneratePassword}
                  style={{ padding: 0 }}
                >
                  自动生成
                </Button>
              }
            />
          </Form.Item>
        )}

        <Form.Item
          name="realName"
          label="真实姓名"
          rules={[{ required: true, message: '请输入真实姓名' }]}
        >
          <Input placeholder="请输入真实姓名" />
        </Form.Item>

        <Form.Item name="phone" label="手机号">
          <Input placeholder="请输入手机号（可选）" />
        </Form.Item>

        <Form.Item
          name="email"
          label="邮箱"
          rules={[{ type: 'email', message: '邮箱格式不正确' }]}
        >
          <Input placeholder="请输入邮箱（可选）" />
        </Form.Item>

        <Form.Item
          name="organizationId"
          label={
            <span>
              所属单位
              {isEditMode && (
                <Tooltip title="用户名和部门不可修改,如需变更请删除后重建">
                  <InfoCircleOutlined style={{ marginLeft: 4, color: '#999' }} />
                </Tooltip>
              )}
            </span>
          }
          rules={isEditMode ? undefined : [{ required: true, message: '请选择所属单位' }]}
        >
          <UnitSelector
            placeholder="请选择所属单位"
            disabled={isEditMode}
          />
        </Form.Item>

        <Form.Item
          name="role"
          label="角色"
          rules={[{ required: true, message: '请选择角色' }]}
        >
          <RoleSelect availableRoles={roleOptions} loading={metaLoading} />
        </Form.Item>
      </Form>
    </Drawer>
  );
};

export default UserForm;
