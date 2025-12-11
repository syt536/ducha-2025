import { LogoutOutlined } from '@ant-design/icons';
import { ROLE_LABELS } from '@minyisuqiu/shared';
import { Button, Card, Space, Tag, Typography } from 'antd';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/auth.store';
import './DashboardPage.css';

const DashboardPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore((state) => ({
    user: state.user,
    logout: state.logout,
  }));

  const roleTags = useMemo(() => {
    if (!user) {
      return null;
    }
    return (
      <Tag color="blue" key={user.role}>
        {ROLE_LABELS[user.role] ?? user.role}
      </Tag>
    );
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="dashboard-shell">
      <Card className="dashboard-card">
        <div className="dashboard-header">
          <div>
            <Typography.Title level={3} style={{ marginBottom: 8 }}>
              市局工作台 · 登录成功
            </Typography.Title>
            <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
              访问统计分析、投诉派发与督办模块前，请保持会话有效以保障业务连续。
            </Typography.Paragraph>
          </div>
          <Button icon={<LogoutOutlined />} onClick={handleLogout}>
            安全退出
          </Button>
        </div>

        {user ? (
          <Space direction="vertical" size="middle" style={{ marginTop: 24, width: '100%' }}>
            <div>
              <Typography.Text type="secondary">当前用户ID</Typography.Text>
              <Typography.Paragraph strong style={{ marginBottom: 0 }}>
                {user.userId}
              </Typography.Paragraph>
            </div>

            <div>
              <Typography.Text type="secondary">所属组织</Typography.Text>
              <Typography.Paragraph strong style={{ marginBottom: 0 }}>
                {user.organizationId}
              </Typography.Paragraph>
            </div>

            <div>
              <Typography.Text type="secondary">角色权限</Typography.Text>
                <Space size="small" wrap style={{ marginTop: 8 }}>
                  {roleTags}
                </Space>
            </div>
          </Space>
        ) : (
          <Typography.Paragraph style={{ marginTop: 24 }}>
            正在同步用户信息...
          </Typography.Paragraph>
        )}
      </Card>
    </div>
  );
};

export default DashboardPage;
