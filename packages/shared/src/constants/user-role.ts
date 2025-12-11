import { UserRole } from '../types/prisma-enums.js'

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SYSTEM_ADMIN]: '系统管理员',
  [UserRole.CITY_ADMIN]: '市局管理员',
  [UserRole.CITY_OPERATOR]: '市局操作员',
  [UserRole.DISTRICT_ADMIN]: '分县局管理员',
  [UserRole.DISTRICT_HANDLER]: '分县局经办人',
  [UserRole.TRANSFER_HANDLER]: '移交部门经办人',
}

export const ROLE_SCOPE: Record<UserRole, 'system' | 'city' | 'district' | 'transfer'> = {
  [UserRole.SYSTEM_ADMIN]: 'system',
  [UserRole.CITY_ADMIN]: 'city',
  [UserRole.CITY_OPERATOR]: 'city',
  [UserRole.DISTRICT_ADMIN]: 'district',
  [UserRole.DISTRICT_HANDLER]: 'district',
  [UserRole.TRANSFER_HANDLER]: 'transfer',
}

export const ASSIGNABLE_ROLES: Record<UserRole, UserRole[]> = {
  [UserRole.SYSTEM_ADMIN]: [
    UserRole.SYSTEM_ADMIN,
    UserRole.CITY_ADMIN,
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
    UserRole.TRANSFER_HANDLER,
  ],
  [UserRole.CITY_ADMIN]: [
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
    UserRole.TRANSFER_HANDLER,
  ],
  [UserRole.CITY_OPERATOR]: [],
  [UserRole.DISTRICT_ADMIN]: [UserRole.DISTRICT_HANDLER],
  [UserRole.DISTRICT_HANDLER]: [],
  [UserRole.TRANSFER_HANDLER]: [],
}

export const PRIVILEGED_ROLES: UserRole[] = [
  UserRole.SYSTEM_ADMIN,
  UserRole.CITY_ADMIN,
]

export const DISTRICT_LEVEL_ROLES: UserRole[] = [
  UserRole.DISTRICT_ADMIN,
  UserRole.DISTRICT_HANDLER,
]

export const ALL_USER_ROLES: UserRole[] = Object.values(UserRole)
