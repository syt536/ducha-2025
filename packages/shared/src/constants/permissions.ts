import { UserRole } from '../types/prisma-enums.js'

export type PermissionKey =
  | 'MANAGE_ORGANIZATIONS'
  | 'MANAGE_USERS'
  | 'VIEW_AUDIT_LOGS'
  | 'REGISTER_COMPLAINT'
  | 'DISPATCH_COMPLAINT'
  | 'PROCESS_COMPLAINT'
  | 'TRANSFER_COMPLAINT'
  | 'REVIEW_COMPLAINT'
  | 'VIEW_REPORTS'

export interface PermissionDefinition {
  description: string
  apis: string[]
  menus: string[]
}

export const PERMISSIONS: Record<PermissionKey, PermissionDefinition> = {
  MANAGE_ORGANIZATIONS: {
    description: '创建、更新、禁用组织架构节点',
    apis: ['/api/organizations*'],
    menus: ['/system/organizations'],
  },
  MANAGE_USERS: {
    description: '创建、更新用户并分配角色',
    apis: ['/api/users*'],
    menus: ['/system/users'],
  },
  VIEW_AUDIT_LOGS: {
    description: '查询安全审计日志',
    apis: ['/api/audit-logs*'],
    menus: ['/system/audit-logs'],
  },
  REGISTER_COMPLAINT: {
    description: '登记新的投诉记录',
    apis: ['/api/complaints (POST)'],
    menus: ['/complaints/create'],
  },
  DISPATCH_COMPLAINT: {
    description: '派发投诉并调整责任单位',
    apis: ['/api/complaints/:id/dispatch'],
    menus: ['/complaints/dispatch'],
  },
  PROCESS_COMPLAINT: {
    description: '受理投诉并提交办理反馈',
    apis: ['/api/complaints/:id/process'],
    menus: ['/complaints/process'],
  },
  TRANSFER_COMPLAINT: {
    description: '处理移交流程相关操作',
    apis: ['/api/complaints/:id/transfer'],
    menus: ['/complaints/transfer'],
  },
  REVIEW_COMPLAINT: {
    description: '审核结案并给出市局反馈',
    apis: ['/api/complaints/:id/review'],
    menus: ['/complaints/review'],
  },
  VIEW_REPORTS: {
    description: '查看可视化统计报表',
    apis: ['/api/reports*'],
    menus: ['/reports/*'],
  },
}

export interface RolePermissionDetail {
  description: string
  permissions: PermissionKey[]
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissionDetail> = {
  [UserRole.SYSTEM_ADMIN]: {
    description: '系统级用户，可访问所有功能与配置。',
    permissions: Object.keys(PERMISSIONS) as PermissionKey[],
  },
  [UserRole.CITY_ADMIN]: {
    description: '市局管理员，可管理市级及下级单位但无系统配置权。',
    permissions: [
      'MANAGE_ORGANIZATIONS',
      'MANAGE_USERS',
      'VIEW_AUDIT_LOGS',
      'REGISTER_COMPLAINT',
      'DISPATCH_COMPLAINT',
      'REVIEW_COMPLAINT',
      'VIEW_REPORTS',
    ],
  },
  [UserRole.CITY_OPERATOR]: {
    description: '市局操作员，负责投诉登记、派发与审核。',
    permissions: [
      'REGISTER_COMPLAINT',
      'DISPATCH_COMPLAINT',
      'REVIEW_COMPLAINT',
      'VIEW_REPORTS',
    ],
  },
  [UserRole.DISTRICT_ADMIN]: {
    description: '分县局管理员，只能管理本单位用户并办理本单位投诉。',
    permissions: [
      'MANAGE_USERS',
      'PROCESS_COMPLAINT',
      'REGISTER_COMPLAINT',
      'VIEW_REPORTS',
    ],
  },
  [UserRole.DISTRICT_HANDLER]: {
    description: '分县局经办人，处理本单位投诉。',
    permissions: ['PROCESS_COMPLAINT', 'REGISTER_COMPLAINT'],
  },
  [UserRole.TRANSFER_HANDLER]: {
    description: '移交流程经办人，处理移交流程相关任务。',
    permissions: ['TRANSFER_COMPLAINT'],
  },
}

export const FORBIDDEN_MESSAGE_PREFIX = '权限不足：需要角色'
