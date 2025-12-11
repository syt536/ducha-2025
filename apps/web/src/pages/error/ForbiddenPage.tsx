import { Button, Result } from 'antd'
import { useLocation, useNavigate } from 'react-router-dom'
import type { UserRole } from '@minyisuqiu/shared'
import { ROLE_LABELS } from '@minyisuqiu/shared'

const ForbiddenPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const requiredRoles = (location.state?.requiredRoles as UserRole[] | undefined) ?? []

  const description =
    requiredRoles.length > 0
      ? `需要角色：${requiredRoles.map((role) => ROLE_LABELS[role] ?? role).join(' / ')}`
      : '请检查账号权限或联系管理员开通访问权限。'

  return (
    <Result
      status="403"
      title="没有访问权限"
      subTitle={description}
      extra={
        <Button type="primary" onClick={() => navigate('/dashboard')}>
          返回工作台
        </Button>
      }
    />
  )
}

export default ForbiddenPage
