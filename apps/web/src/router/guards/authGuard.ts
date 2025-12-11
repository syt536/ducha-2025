import type { UserRole } from '@minyisuqiu/shared'

export interface GuardResult {
  allowed: boolean
  redirectPath?: string
  state?: Record<string, unknown>
}

export const verifyAuthGuard = (token: string | null, fromPath: string): GuardResult => {
  if (!token) {
    return {
      allowed: false,
      redirectPath: '/login',
      state: { from: fromPath },
    }
  }
  return { allowed: true }
}

interface RoleGuardParams {
  token: string | null
  userRole?: UserRole
  allowedRoles: UserRole[]
  fromPath: string
}

export const verifyRoleGuard = ({
  token,
  userRole,
  allowedRoles,
  fromPath,
}: RoleGuardParams): GuardResult => {
  const authResult = verifyAuthGuard(token, fromPath)
  if (!authResult.allowed) {
    return authResult
  }

  if (allowedRoles.length === 0) {
    return { allowed: true }
  }

  if (!userRole) {
    return {
      allowed: false,
      redirectPath: '/login',
      state: { from: fromPath },
    }
  }

  if (allowedRoles.includes(userRole)) {
    return { allowed: true }
  }

  return {
    allowed: false,
    redirectPath: '/403',
    state: {
      from: fromPath,
      requiredRoles: allowedRoles,
    },
  }
}
