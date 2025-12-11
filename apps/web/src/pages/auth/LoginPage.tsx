import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Checkbox, Form, Input, Typography } from 'antd';
import { LockOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons';
import { fetchProfile, extractErrorMessage, login } from '../../services/auth';
import type { LoginRequest } from '../../services/auth';
import { useAuthStore } from '../../stores/auth.store';
import './LoginPage.css';

interface LoginFormValues extends LoginRequest {}

const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);

  /**
   * AC2: 读取 URL 参数显示会话过期提示
   * ?expired=true - 显示"会话已过期"提示
   * ?reason=invalidated - 强制下线场景
   */
  useEffect(() => {
    const expired = searchParams.get('expired');
    const reason = searchParams.get('reason');

    if (expired === 'true') {
      if (reason === 'invalidated') {
        setSessionExpiredMessage('您的账号已被管理员强制下线,请重新登录');
      } else {
        setSessionExpiredMessage('会话已过期,请重新登录');
      }
    }
  }, [searchParams]);

  /**
   * AC2: 登录成功后跳转到原来访问的页面(redirect参数)或默认工作台
   */
  const handleSubmit = async (values: LoginFormValues) => {
    const rememberMe = values.rememberMe ?? true;
    try {
      setSubmitting(true);
      setError(null);
      setSessionExpiredMessage(null); // 清除会话过期提示
      const result = await login(values);
      const profile = await fetchProfile(result.accessToken);
      setToken(result.accessToken, rememberMe);
      setUser(profile);

      // AC2: 读取 redirect 参数,登录成功后跳转到指定页面
      const redirect = searchParams.get('redirect');
      const targetPath = redirect && redirect !== '/login' ? decodeURIComponent(redirect) : '/dashboard';

      navigate(targetPath, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-panel">
        <div className="login-hero">
          <div className="hero-icon">
            <SafetyCertificateOutlined />
          </div>
          <Typography.Title level={3} className="hero-title">
            鞍山市公安局民意感知中心
          </Typography.Title>
          <Typography.Paragraph className="hero-description">
            统一认证入口 · 深蓝配色指挥界面 · 一次登录即可协同办理投诉、派发和审核全流程。
          </Typography.Paragraph>
          <ul className="hero-list">
            <li>多角色准入：市局、分县局、专线部门</li>
            <li>8小时JWT有效期，统一守卫保障接口安全</li>
            <li>会话活动记录，为会话管理 Story 预留扩展点</li>
          </ul>
        </div>

        <Card className="login-card" bordered={false}>
          <Typography.Title level={4} className="login-card__title">
            登录工作台
          </Typography.Title>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 16 }}>
            请输入您的警务账号与密码以继续
          </Typography.Paragraph>

          {/* AC2: 显示会话过期提示 */}
          {sessionExpiredMessage ? (
            <Alert message={sessionExpiredMessage} type="warning" showIcon style={{ marginBottom: 16 }} closable />
          ) : null}

          {error ? (
            <Alert message={error} type="error" showIcon style={{ marginBottom: 16 }} />
          ) : null}

          <Form layout="vertical" size="large" initialValues={{ rememberMe: true }} onFinish={handleSubmit}>
            <Form.Item
              label="用户名"
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input prefix={<UserOutlined />} placeholder="请输入警务账号" autoComplete="username" />
            </Form.Item>

            <Form.Item
              label="密码"
              name="password"
              rules={[
                { required: true, message: '请输入密码' },
                { min: 6, message: '密码至少6位' },
              ]}
            >
              <Input.Password prefix={<LockOutlined />} placeholder="请输入密码" autoComplete="current-password" />
            </Form.Item>

            <Form.Item name="rememberMe" valuePropName="checked">
              <Checkbox>记住我</Checkbox>
            </Form.Item>

            <Form.Item style={{ marginTop: 24 }}>
              <Button type="primary" htmlType="submit" block loading={submitting}>
                登录
              </Button>
            </Form.Item>
          </Form>
        </Card>
      </div>
    </div>
  );
};

export default LoginPage;
