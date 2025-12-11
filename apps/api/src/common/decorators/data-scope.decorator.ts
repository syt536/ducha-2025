import { SetMetadata } from '@nestjs/common';
import type { DataScopeOptions, DataScopeField } from '@minyisuqiu/shared';

export const DATA_SCOPE_KEY = 'dataScope';

/**
 * @DataScope() 装饰器
 * 标记需要数据隔离的 Controller 方法
 *
 * @param field - 用于过滤的字段名
 *   - 'assignedOrgId': 投诉分配单位 (分县局经办人)
 *   - 'transferredOrgId': 移交单位 (移交部门经办人)
 *   - 'organizationId': 归属单位 (用户管理)
 *
 * @example
 * ```typescript
 * // 投诉列表 - 分县局按 assignedOrgId 过滤
 * @Get()
 * @DataScope('assignedOrgId')
 * async findAll(@CurrentTenant() tenant: TenantContext) { ... }
 *
 * // 移交投诉列表 - 移交部门按 transferredOrgId 过滤
 * @Get('transferred')
 * @DataScope('transferredOrgId')
 * async findTransferred(@CurrentTenant() tenant: TenantContext) { ... }
 *
 * // 用户列表 - 按 organizationId 过滤 (默认)
 * @Get()
 * @DataScope()
 * async findUsers(@CurrentTenant() tenant: TenantContext) { ... }
 * ```
 *
 * AC6: Controller 方法标注 @DataScope() 启用数据隔离
 */
export const DataScope = (field: DataScopeField = 'organizationId') =>
  SetMetadata<string, DataScopeOptions>(DATA_SCOPE_KEY, { field });
