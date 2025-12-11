import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import { TenantContext, OrganizationType } from '@minyisuqiu/shared';
import type { AuthenticatedUser } from '../../modules/auth/interfaces/authenticated-user.interface';

/**
 * 扩展 Express Request 类型
 */
interface RequestWithAuth extends Request {
  user?: AuthenticatedUser;
  tenant?: TenantContext;
}

/**
 * TenantInterceptor - 租户上下文注入拦截器
 *
 * AC5: 在请求处理前从认证信息中提取用户信息，查询用户的组织信息，
 * 将 TenantContext 注入到 request 对象
 *
 * 执行顺序: JwtAuthGuard -> TenantInterceptor -> DataScopeGuard -> Controller
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const user = request.user;

    // 未认证用户跳过租户注入
    if (!user) {
      return next.handle();
    }

    // 查询用户的组织信息
    const organization = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { id: true, type: true },
    });

    // 映射 Prisma 枚举到 shared 枚举
    const orgType = organization?.type
      ? (organization.type as unknown as OrganizationType)
      : OrganizationType.CITY;

    // 构建租户上下文
    const tenant: TenantContext = {
      userId: user.userId,
      organizationId: user.organizationId,
      organizationType: orgType,
      roles: [user.role], // 当前系统每用户单角色，数组便于未来扩展
    };

    // 注入租户上下文到请求对象
    request.tenant = tenant;

    return next.handle();
  }
}
