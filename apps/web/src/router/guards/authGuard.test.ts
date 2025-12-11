import { describe, expect, it } from 'vitest'
import { UserRole } from '@minyisuqiu/shared'
import { verifyAuthGuard, verifyRoleGuard } from './authGuard'

describe('auth guards', () => {
  it('redirects to login when token missing', () => {
    const result = verifyAuthGuard(null, '/protected')
    expect(result.allowed).toBe(false)
    expect(result.redirectPath).toBe('/login')
    expect(result.state).toEqual({ from: '/protected' })
  })

  it('allows navigation when token exists', () => {
    expect(verifyAuthGuard('token', '/dashboard')).toEqual({ allowed: true })
  })

  it('redirects unauthenticated role guard calls to login', () => {
    const result = verifyRoleGuard({
      token: null,
      userRole: undefined,
      allowedRoles: [UserRole.SYSTEM_ADMIN],
      fromPath: '/system/organizations',
    })
    expect(result.allowed).toBe(false)
    expect(result.redirectPath).toBe('/login')
  })

  it('allows when route has no role restrictions', () => {
    const result = verifyRoleGuard({
      token: 'token',
      userRole: undefined,
      allowedRoles: [],
      fromPath: '/dashboard',
    })
    expect(result.allowed).toBe(true)
  })

  it('passes when user role matches allowed roles', () => {
    const result = verifyRoleGuard({
      token: 'token',
      userRole: UserRole.SYSTEM_ADMIN,
      allowedRoles: [UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN],
      fromPath: '/system/organizations',
    })
    expect(result.allowed).toBe(true)
  })

  it('redirects to 403 when role is insufficient', () => {
    const result = verifyRoleGuard({
      token: 'token',
      userRole: UserRole.DISTRICT_HANDLER,
      allowedRoles: [UserRole.SYSTEM_ADMIN],
      fromPath: '/system/organizations',
    })
    expect(result.allowed).toBe(false)
    expect(result.redirectPath).toBe('/403')
    expect(result.state).toEqual({
      from: '/system/organizations',
      requiredRoles: [UserRole.SYSTEM_ADMIN],
    })
  })
})
