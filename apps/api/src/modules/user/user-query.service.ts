/**
 * UserQueryService - 用户查询服务
 *
 * 处理用户列表查询和元数据获取
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole, TenantContext, getAssignableRoles } from '@minyisuqiu/shared';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { ListUsersQueryDto } from './dto/list-users.query.dto';
import { DataScopeService } from '../../common/services/data-scope.service';
import { UserPermissionService } from './user-permission.service';
import type { Prisma } from '@prisma/client';

const USER_SELECT = {
  id: true,
  username: true,
  realName: true,
  phone: true,
  email: true,
  organizationId: true,
  role: true,
  status: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UserQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dataScopeService: DataScopeService,
    private readonly userPermissionService: UserPermissionService,
  ) {}

  /**
   * 获取用户列表
   * AC8: 数据隔离应用于用户列表 - 分县局管理员只返回本单位用户
   */
  async findAll(
    operator: AuthenticatedUser,
    query: ListUsersQueryDto,
    tenant?: TenantContext,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;

    const baseWhere = this.buildBaseWhereClause(query);
    const where = this.applyDataScope(operator, baseWhere, query, tenant);

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  /**
   * 获取下拉所需元���据
   */
  async getMeta(operator: AuthenticatedUser) {
    const accessibleOrganizations =
      await this.userPermissionService.collectAccessibleOrganizations(operator);

    return {
      organizations: accessibleOrganizations.map((org) => ({
        id: org.id,
        name: org.name,
      })),
      roles: getAssignableRoles(operator.role),
    };
  }

  private buildBaseWhereClause(query: ListUsersQueryDto): Prisma.UserWhereInput {
    const baseWhere: Prisma.UserWhereInput = {};

    if (query.role) {
      baseWhere.role = query.role;
    }

    if (query.status) {
      baseWhere.status = query.status;
    }

    return baseWhere;
  }

  private applyDataScope(
    operator: AuthenticatedUser,
    baseWhere: Prisma.UserWhereInput,
    query: ListUsersQueryDto,
    tenant?: TenantContext,
  ): Prisma.UserWhereInput {
    if (tenant) {
      const where = this.dataScopeService.buildWhereClause(
        tenant,
        baseWhere,
        'organizationId',
      );

      if (this.dataScopeService.hasGlobalAccess(tenant) && query.organizationId) {
        where.organizationId = query.organizationId;
      }

      return where;
    }

    // 向后兼容
    const where = { ...baseWhere };
    if (operator.role === UserRole.DISTRICT_ADMIN) {
      where.organizationId = operator.organizationId;
    } else if (query.organizationId) {
      where.organizationId = query.organizationId;
    }

    return where;
  }
}
