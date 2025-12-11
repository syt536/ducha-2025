import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser } from '../../modules/auth/interfaces/authenticated-user.interface';

/**
 * CurrentUser 装饰器 - 获取当前认证用户信息
 * 从请求对象中提取 JWT Guard 注入的用户信息
 */
export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user;

    // 如果指定了字段名,返回该字段的值
    if (data) {
      return user?.[data];
    }

    // 否则返回完整用户对象
    return user;
  },
);
