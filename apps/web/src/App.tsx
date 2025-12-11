import { useEffect, type ReactElement } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import './App.css'
import LoginPage from './pages/auth/LoginPage'
import DashboardPage from './pages/dashboard/DashboardPage'
import { useAuthStore } from './stores/auth.store'
import { fetchProfile } from './services/auth'
import { useActivityTracker } from './hooks/useActivityTracker'
import { UserRole } from '@minyisuqiu/shared'
import AuditLogPage from './pages/system/AuditLogPage'
import OrganizationManagementPage from './pages/system/organizations/OrganizationManagementPage'
import ForbiddenPage from './pages/error/ForbiddenPage'
import { verifyAuthGuard, verifyRoleGuard } from './router/guards/authGuard'
import UserManagementPage from './pages/system/UserManagementPage'
import MainLayout from './components/layout/MainLayout'
import ComplaintCreatePage from './pages/complaint/ComplaintCreatePage'
import { ComplaintListPage } from './pages/complaint/ComplaintListPage'
import { TransferListPage } from './pages/complaint/TransferListPage'
import { ComprehensiveStatistics } from './pages/statistics/ComprehensiveStatistics'
import { StatusDistribution } from './pages/statistics/StatusDistribution'

const buildLoginRedirectPath = (pathname: string, search?: string, hash?: string) => {
  const serialized = `${pathname}${search ?? ''}${hash ?? ''}`
  if (!serialized || serialized === '/login') {
    return '/login'
  }
  const params = new URLSearchParams()
  params.set('redirect', serialized)
  return `/login?${params.toString()}`
}

const ProtectedRoute = ({ children }: { children: ReactElement }) => {
  const token = useAuthStore((state) => state.token)
  const location = useLocation()
  const result = verifyAuthGuard(token, location.pathname)
  if (!result.allowed && result.redirectPath) {
    const targetPath =
      result.redirectPath === '/login'
        ? buildLoginRedirectPath(location.pathname, location.search, location.hash)
        : result.redirectPath
    return <Navigate to={targetPath} replace state={result.state} />
  }
  return <MainLayout>{children}</MainLayout>
}

const RoleProtectedRoute = ({
  children,
  allowedRoles,
}: {
  children: ReactElement
  allowedRoles: UserRole[]
}) => {
  const token = useAuthStore((state) => state.token)
  const userRole = useAuthStore((state) => state.user?.role)
  const location = useLocation()
  const result = verifyRoleGuard({
    token,
    userRole,
    allowedRoles,
    fromPath: location.pathname,
  })

  if (!result.allowed && result.redirectPath) {
    const targetPath =
      result.redirectPath === '/login'
        ? buildLoginRedirectPath(location.pathname, location.search, location.hash)
        : result.redirectPath
    return <Navigate to={targetPath} replace state={result.state} />
  }
  return children
}

/**
 * AC1, AC2: 活动跟踪器集成组件
 * 登录页不启用活动监听,其他页面启用
 */
const ActivityTrackerWrapper = ({ children }: { children: ReactElement }) => {
  const location = useLocation()
  const isLoginPage = location.pathname === '/login'

  // AC2: 登录页面不触发超时检测逻辑
  useActivityTracker(!isLoginPage)

  return children
}

function App() {
  const token = useAuthStore((state) => state.token)
  const user = useAuthStore((state) => state.user)
  const hydrate = useAuthStore((state) => state.hydrate)
  const isHydrated = useAuthStore((state) => state.isHydrated)
  const setUser = useAuthStore((state) => state.setUser)
  const logout = useAuthStore((state) => state.logout)

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    if (isHydrated && token && !user) {
      fetchProfile()
        .then((profile) => setUser(profile))
        .catch(() => logout())
    }
  }, [isHydrated, token, user, setUser, logout])

  if (!isHydrated) {
    return <div className="app-loading">正在载入，请稍候...</div>
  }

  return (
    <BrowserRouter>
      <ActivityTrackerWrapper>
        <Routes>
          <Route path="/login" element={token ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/system/audit-logs"
            element={
              <ProtectedRoute>
                <RoleProtectedRoute allowedRoles={[UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN]}>
                  <AuditLogPage />
                </RoleProtectedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/system/organizations"
            element={
              <ProtectedRoute>
                <RoleProtectedRoute allowedRoles={[UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN]}>
                  <OrganizationManagementPage />
                </RoleProtectedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/system/users"
            element={
              <ProtectedRoute>
                <RoleProtectedRoute
                  allowedRoles={[UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN]}
                >
                  <UserManagementPage />
                </RoleProtectedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/complaints"
            element={
              <ProtectedRoute>
                <RoleProtectedRoute
                  allowedRoles={[
                    UserRole.CITY_ADMIN,
                    UserRole.CITY_OPERATOR,
                    UserRole.DISTRICT_ADMIN,
                    UserRole.DISTRICT_HANDLER,
                  ]}
                >
                  <ComplaintListPage />
                </RoleProtectedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/complaints/:complaintId"
            element={
              <ProtectedRoute>
                <RoleProtectedRoute
                  allowedRoles={[
                    UserRole.CITY_ADMIN,
                    UserRole.CITY_OPERATOR,
                    UserRole.DISTRICT_ADMIN,
                    UserRole.DISTRICT_HANDLER,
                  ]}
                >
                  <ComplaintListPage />
                </RoleProtectedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/complaints/create"
            element={
              <ProtectedRoute>
                <RoleProtectedRoute allowedRoles={[UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR]}>
                  <ComplaintCreatePage />
                </RoleProtectedRoute>
              </ProtectedRoute>
            }
          />
          {/* Story 6.1: 移交投诉管理路由 */}
          <Route
            path="/complaints/transfer"
            element={
              <ProtectedRoute>
                <RoleProtectedRoute allowedRoles={[UserRole.TRANSFER_HANDLER]}>
                  <TransferListPage />
                </RoleProtectedRoute>
              </ProtectedRoute>
            }
          />
          {/* Story 7.4: 综合统计页面路由 */}
          <Route
            path="/statistics/comprehensive"
            element={
              <ProtectedRoute>
                <ComprehensiveStatistics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/statistics/status-distribution"
            element={
              <ProtectedRoute>
                <StatusDistribution />
              </ProtectedRoute>
            }
          />
          <Route path="/403" element={<ForbiddenPage />} />
          <Route path="*" element={<Navigate to={token ? '/dashboard' : '/login'} replace />} />
        </Routes>
      </ActivityTrackerWrapper>
    </BrowserRouter>
  )
}

export default App
