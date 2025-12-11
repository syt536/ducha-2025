import { OrganizationType, UserRole } from './prisma-enums.js'

export { OrganizationType, UserRole } from './prisma-enums.js'

/**
 * 租户上下文接口
 * 用于数据隔离和权限控制
 * 在请求生命周期中通过 TenantInterceptor 注入
 */
export interface TenantContext {
  userId: string
  organizationId: string
  organizationType: OrganizationType
  roles: UserRole[]
}

/**
 * 数据隔离过滤字段类型
 * - assignedOrgId: 分配给某单位的数据 (用于投诉分派)
 * - transferredOrgId: 移交给某单位的数据 (用于移交流程)
 * - organizationId: 归属某单位的数据 (用于用户管理)
 */
export type DataScopeField = 'assignedOrgId' | 'transferredOrgId' | 'organizationId'

/**
 * 数据隔离配置选项
 */
export interface DataScopeOptions {
  /** 用于过滤的字段名，默认为 organizationId */
  field?: DataScopeField
}

export interface SlaComputationResult {
  deadline: Date
  remainingWorkingDays: number
}
