import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { UserRole, TenantContext, DataScopeOptions, DataScopeField } from '@minyisuqiu/shared';
import { DATA_SCOPE_KEY } from '../decorators/data-scope.decorator';

/**
 * 数据隔离上下文 - 附加到请求对象
 */
export interface DataScopeContext {
  /** 是否需要数据隔离 */
  requiresIsolation: boolean;
  /** 过滤字段名 */
  field?: DataScopeField;
  /** 过滤值 (organizationId) */
  value?: string;
}

/**
 * 扩展 Request 类型
 */
interface ScopedRequest extends Request {
  tenant?: TenantContext;
  dataScope?: DataScopeContext;
}

/**
 * 全局访问角色 - 不受数据隔离限制
 */
const GLOBAL_ACCESS_ROLES: UserRole[] = [
  UserRole.SYSTEM_ADMIN,
  UserRole.CITY_ADMIN,
  UserRole.CITY_OPERATOR,
];

/**
 * DataScopeGuard - 数据隔离守卫
 *
 * AC6: 根据用户角色决定是否注入数据隔离条件
 * - 系统管理员/市局角色: 不注入过滤条件，可访问全局数据
 * - 分县局角色: 注入 assignedOrgId/organizationId 过滤条件
 * - 移交部门角色: 注入 transferredOrgId 过滤条件
 *
 * 执行顺序: JwtAuthGuard -> TenantInterceptor -> DataScopeGuard -> Controller
 */
@Injectable()
export class DataScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<ScopedRequest>();
    const tenant = request.tenant;

    // 未认证或无租户信息，跳过数据隔离
    if (!tenant) {
      request.dataScope = { requiresIsolation: false };
      return true;
    }

    // 获取装饰器配置的数据隔离选项
    const scopeOptions = this.reflector.get<DataScopeOptions>(
      DATA_SCOPE_KEY,
      context.getHandler(),
    );

    // 未标记 @DataScope() 装饰器，不启用数据隔离
    if (!scopeOptions) {
      request.dataScope = { requiresIsolation: false };
      return true;
    }

    // 检查是否为全局访问角色
    const hasGlobalAccess = tenant.roles.some((role) =>
      GLOBAL_ACCESS_ROLES.includes(role),
    );

    if (hasGlobalAccess) {
      // AC2, AC3: 市局/系统管理员不注入过滤条件
      request.dataScope = { requiresIsolation: false };
      return true;
    }

    // 确定隔离字段
    const isTransferHandler = tenant.roles.includes(UserRole.TRANSFER_HANDLER);
    const configuredField = scopeOptions.field ?? 'organizationId';

    // AC4: 移交部门使用 transferredOrgId，其他使用配置的字段
    const field: DataScopeField = isTransferHandler
      ? 'transferredOrgId'
      : configuredField;

    // AC1, AC4, AC6: 注入数据隔离上下文
    request.dataScope = {
      requiresIsolation: true,
      field,
      value: tenant.organizationId,
    };

    return true;
  }
}
