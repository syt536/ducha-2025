import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { TenantContext } from '@minyisuqiu/shared';

/**
 * 扩展 Express Request 类型以包含租户上下文
 */
interface RequestWithTenant extends Request {
  tenant?: TenantContext;
}

/**
 * @CurrentTenant() 参数装饰器
 * 从请求上下文中提取租户信息
 *
 * @example
 * ```typescript
 * @Get()
 * async findAll(@CurrentTenant() tenant: TenantContext) {
 *   return this.service.findAll(tenant);
 * }
 * ```
 *
 * AC5: Service 层可通过 @CurrentTenant() 装饰器获取租户上下文
 */
export const CurrentTenant = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TenantContext | undefined => {
    const request = ctx.switchToHttp().getRequest<RequestWithTenant>();
    return request.tenant;
  },
);
