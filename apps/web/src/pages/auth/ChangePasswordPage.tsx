import React from 'react';
import { Form, Input, Button, Card, message } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useAuthStore } from '../../stores/auth.store';
import { passwordRules, PASSWORD_REQUIREMENTS } from '../../utils/validation';
import { changePassword, extractErrorMessage } from '../../services/auth';
import type { Rule } from 'antd/es/form';

/**
 * 修改密码表单值接口
 */
interface ChangePasswordFormValues {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/**
 * 密码修改页面
 * AC3: 前端表单验证
 * AC5: 仅在用户主动修改密码时应用新规则
 */
const ChangePasswordPage: React.FC = () => {
  const [form] = Form.useForm<ChangePasswordFormValues>();
  const [loading, setLoading] = React.useState(false);
  const logout = useAuthStore((state) => state.logout);

  /**
   * 确认密码验证规则
   */
  const confirmPasswordRules: Rule[] = [
    {
      required: true,
      message: '请确认新密码',
    },
    ({ getFieldValue }) => ({
      validator(_, value) {
        if (!value || getFieldValue('newPassword') === value) {
          return Promise.resolve();
        }
        return Promise.reject(new Error('两次输入的密码不一致'));
      },
    }),
  ];

  /**
   * 处理表单提交
   */
  const handleSubmit = async (values: ChangePasswordFormValues) => {
    setLoading(true);
    try {
      const { oldPassword, newPassword } = values;
      const successMessage = await changePassword({ oldPassword, newPassword });
      message.success(successMessage);
      // 密码修改成功后强制用户重新登录（安全最佳实践）
      logout();
    } catch (error: any) {
      message.error(extractErrorMessage(error) || '密码修改失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: '40px auto' }}>
      <Card title="修改密码">
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          autoComplete="off"
        >
          <Form.Item
            name="oldPassword"
            label="当前密码"
            rules={[{ required: true, message: '请输入当前密码' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="请输入当前密码"
            />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label="新密码"
            rules={passwordRules}
            extra={PASSWORD_REQUIREMENTS.HINT_TEXT}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="请输入新密码"
            />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="确认新密码"
            rules={confirmPasswordRules}
            dependencies={['newPassword']}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="请再次输入新密码"
            />
          </Form.Item>

          <Form.Item>
            <Button type="primary" htmlType="submit" loading={loading} block>
              确认修改
            </Button>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default ChangePasswordPage;
