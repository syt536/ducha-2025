import { Layout, Menu, Button, Typography } from 'antd'
import type { MenuProps } from 'antd'
import {
  AuditOutlined,
  DashboardOutlined,
  TeamOutlined,
  ApartmentOutlined,
  FileAddOutlined,
  BarChartOutlined,
  PieChartOutlined,
} from '@ant-design/icons'
import { type ReactElement, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROLE_LABELS, UserRole } from '@minyisuqiu/shared'
import { useAuthStore } from '../../stores/auth.store'

const { Header, Sider, Content } = Layout

interface MenuConfig {
  key: string
  label: string
  icon: ReactElement
  allowedRoles?: UserRole[]
}

const MENU_CONFIG: MenuConfig[] = [
  {
    key: '/dashboard',
    label: '工作台',
    icon: <DashboardOutlined />,
  },
  {
    key: '/complaints/create',
    label: '新建投诉',
    icon: <FileAddOutlined />,
    allowedRoles: [UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR],
  },
  {
    key: '/statistics/comprehensive',
    label: '数据统计',
    icon: <BarChartOutlined />,
  },
  {
    key: '/statistics/status-distribution',
    label: '办理状态统计',
    icon: <PieChartOutlined />,
  },
  {
    key: '/system/organizations',
    label: '组织管理',
    icon: <ApartmentOutlined />,
    allowedRoles: [UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN],
  },
  {
    key: '/system/users',
    label: '用户管理',
    icon: <TeamOutlined />,
    allowedRoles: [UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN],
  },
  {
    key: '/system/audit-logs',
    label: '审计日志',
    icon: <AuditOutlined />,
    allowedRoles: [UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN],
  },
]

const findSelectedKey = (pathname: string, items: MenuConfig[]): string | undefined => {
  const exact = items.find((item) => item.key === pathname)
  if (exact) {
    return exact.key
  }
  return items.find((item) => pathname.startsWith(item.key))?.key
}

const MainLayout = ({ children }: { children: ReactElement }) => {
  const { user, logout } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()

  const filteredMenuItems = useMemo(() => {
    if (!user?.role) {
      return MENU_CONFIG.filter((item) => !item.allowedRoles)
    }
    return MENU_CONFIG.filter((item) => {
      if (!item.allowedRoles || item.allowedRoles.length === 0) {
        return true
      }
      return item.allowedRoles.includes(user.role)
    })
  }, [user?.role])

  const items: MenuProps['items'] = filteredMenuItems.map((item) => ({
    key: item.key,
    icon: item.icon,
    label: item.label,
  }))

  const selectedKey = findSelectedKey(location.pathname, filteredMenuItems)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <Layout className="app-shell">
      <Sider breakpoint="lg" collapsedWidth={64}>
        <div className="app-shell__brand">民意诉求 · 控制台</div>
        <Menu
          theme="dark"
          mode="inline"
          items={items}
          selectedKeys={selectedKey ? [selectedKey] : []}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header className="app-shell__header">
          <div className="app-shell__header-meta">
            <Typography.Text className="app-shell__user-name">{user?.userId}</Typography.Text>
            {user?.role ? (
              <Typography.Text type="secondary">
                {ROLE_LABELS[user.role] ?? user.role}
              </Typography.Text>
            ) : null}
          </div>
          <Button onClick={handleLogout}>退出登录</Button>
        </Header>
        <Content className="app-shell__content">{children}</Content>
      </Layout>
    </Layout>
  )
}

export default MainLayout
