import { ASSIGNABLE_ROLES, ROLE_LABELS } from '../constants/user-role.js'
import { PERMISSIONS, ROLE_PERMISSIONS } from '../constants/permissions.js'
import type { PermissionKey } from '../constants/permissions.js'
import { UserRole } from '../types/prisma-enums.js'

export const isSystemAdmin = (role?: UserRole | null): role is UserRole =>
  role === UserRole.SYSTEM_ADMIN

export const isCityLevel = (role?: UserRole | null): boolean =>
  role === UserRole.CITY_ADMIN || role === UserRole.CITY_OPERATOR

export const isDistrictLevel = (role?: UserRole | null): boolean =>
  role === UserRole.DISTRICT_ADMIN || role === UserRole.DISTRICT_HANDLER

export const isTransferLevel = (role?: UserRole | null): boolean =>
  role === UserRole.TRANSFER_HANDLER

export const getAssignableRoles = (role: UserRole): UserRole[] =>
  ASSIGNABLE_ROLES[role] ?? []

export const canAssignRole = (operatorRole: UserRole, targetRole: UserRole): boolean =>
  getAssignableRoles(operatorRole).includes(targetRole)

export const getPermissionDefinition = (permission: PermissionKey) => PERMISSIONS[permission]

export const hasPermission = (role: UserRole, permission: PermissionKey): boolean =>
  ROLE_PERMISSIONS[role]?.permissions.includes(permission) ?? false

export const formatRequiredRolesMessage = (requiredRoles: UserRole[]): string => {
  const readable = requiredRoles.map((role) => ROLE_LABELS[role] ?? role).join(' / ')
  return `权限不足：需要角色 [${readable}]`
}
