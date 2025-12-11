import { Injectable } from '@nestjs/common';
import {
  TenantContext,
  UserRole,
  DataScopeField,
} from '@minyisuqiu/shared';

/**
 * 全局访问角色 - 不受数据隔离限制
 */
const GLOBAL_ACCESS_ROLES: UserRole[] = [
  UserRole.SYSTEM_ADMIN,
  UserRole.CITY_ADMIN,
  UserRole.CITY_OPERATOR,
];

/**
 * DataScopeService - 数据隔离辅助服务
 *
 * 提供统一的 Prisma WHERE 条件构建方法
 * 根据租户角色自动决定是否添加数据隔离过滤条件
 *
 * AC1: 分县局用户自动过滤 assignedOrgId
 * AC2: 市局用户不添加过滤条件
 * AC3: 系统管理员不受数据隔离限制
 * AC4: 移交部门用户自动过滤 transferredOrgId
 */
@Injectable()
export class DataScopeService {
  /**
   * 构建带数据隔离的 WHERE 条件
   *
   * @param tenant - 租户上下文
   * @param baseWhere - 基础 WHERE 条件
   * @param field - 过滤字段名，默认为 organizationId
   * @returns 合并后的 WHERE 条件
   *
   * @example
   * ```typescript
   * // 投诉列表查询
   * const where = this.dataScopeService.buildWhereClause(
   *   tenant,
   *   { status: 'PROCESSING' },
   *   'assignedOrgId'
   * );
   * // 分县局用户结果: { status: 'PROCESSING', assignedOrgId: 'org-123' }
   * // 市局用户结果: { status: 'PROCESSING' }
   * ```
   */
  buildWhereClause<T extends Record<string, unknown>>(
    tenant: TenantContext | undefined,
    baseWhere: T,
    field: DataScopeField = 'organizationId',
  ): T {
    // 无租户上下文，返回原始条件
    if (!tenant) {
      return baseWhere;
    }

    // 检查是否为全局访问角色
    const hasGlobalAccess = tenant.roles.some((role) =>
      GLOBAL_ACCESS_ROLES.includes(role),
    );

    // AC2, AC3: 全局访问角色不添加过滤条件
    if (hasGlobalAccess) {
      return baseWhere;
    }

    // AC4: 移交部门使用 transferredOrgId
    const isTransferHandler = tenant.roles.includes(UserRole.TRANSFER_HANDLER);
    const scopeField: DataScopeField = isTransferHandler
      ? 'transferredOrgId'
      : field;

    // AC1, AC4: 添加数据隔离条件
    return {
      ...baseWhere,
      [scopeField]: tenant.organizationId,
    };
  }

  /**
   * 检查租户是否具有全局访问权限
   *
   * @param tenant - 租户上下文
   * @returns 是否可访问全局数据
   */
  hasGlobalAccess(tenant: TenantContext | undefined): boolean {
    if (!tenant) {
      return false;
    }

    return tenant.roles.some((role) => GLOBAL_ACCESS_ROLES.includes(role));
  }

  /**
   * 检查租户是否为移交部门用户
   *
   * @param tenant - 租户上下文
   * @returns 是否为移交部门
   */
  isTransferDepartment(tenant: TenantContext | undefined): boolean {
    if (!tenant) {
      return false;
    }

    return tenant.roles.includes(UserRole.TRANSFER_HANDLER);
  }

  /**
   * 检查租户是否为分县局用户
   *
   * @param tenant - 租户上下文
   * @returns 是否为分县局
   */
  isDistrictLevel(tenant: TenantContext | undefined): boolean {
    if (!tenant) {
      return false;
    }

    return tenant.roles.some(
      (role) =>
        role === UserRole.DISTRICT_ADMIN || role === UserRole.DISTRICT_HANDLER,
    );
  }
}
