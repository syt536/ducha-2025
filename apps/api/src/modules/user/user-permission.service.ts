import {
  Injectable,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  UserRole,
  ROLE_LABELS,
  canAssignRole,
} from '@minyisuqiu/shared';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { OrganizationTreeCacheService } from '../../common/services/organization-tree-cache.service';

/**
 * 用户权限服务
 * 负责角色分配和组织范围校验
 */
@Injectable()
export class UserPermissionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgTreeCache: OrganizationTreeCacheService,
  ) {}

  /**
   * 校验操作者是否有权限分配目标角色
   * AC3: 角色分配权限校验
   */
  ensureRoleAssignment(operator: AuthenticatedUser, targetRole: UserRole): void {
    if (!canAssignRole(operator.role, targetRole)) {
      throw new ForbiddenException(
        `当前角色无权分配 ${ROLE_LABELS[targetRole] ?? targetRole} 角色`,
      );
    }
  }

  /**
   * 校验操作者是否有权限操作目标组织
   * AC2: 分县局管理员只能为本单位及子部门创建用户
   *
   * 优化: 使用组织树缓存,避免 N+1 查询
   */
  async ensureOrganizationScope(
    operator: AuthenticatedUser,
    targetOrganizationId: string,
  ): Promise<void> {
    // 检查组织是否存在
    if (!this.orgTreeCache.exists(targetOrganizationId)) {
      throw new BadRequestException('所属组织不存在');
    }

    // 非分县局管理员无需限制
    if (operator.role !== UserRole.DISTRICT_ADMIN) {
      return;
    }

    // 允许操作本单位
    if (targetOrganizationId === operator.organizationId) {
      return;
    }

    // 检查是否为子部门 (使用缓存,O(1) 查询)
    const isDescendant = this.orgTreeCache.isDescendantOf(
      targetOrganizationId,
      operator.organizationId,
    );

    if (!isDescendant) {
      throw new ForbiddenException('DISTRICT_ADMIN 仅能为本单位及子部门创建用户');
    }
  }

  /**
   * 收集操作者可访问的组织列表
   * - 系统管理员/市局角色: 全部组织
   * - 分县局管理员: 本单位及子部门
   */
  async collectAccessibleOrganizations(operator: AuthenticatedUser) {
    const organizations = await this.prisma.organization.findMany({
      select: { id: true, name: true, parentId: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    // 非分县局管理员可访问全部组织
    if (operator.role !== UserRole.DISTRICT_ADMIN) {
      return organizations;
    }

    // 构建父子关系映射
    const byParent = new Map<string | null, typeof organizations>();
    organizations.forEach((org) => {
      const key = org.parentId ?? null;
      if (!byParent.has(key)) {
        byParent.set(key, []);
      }
      byParent.get(key)!.push(org);
    });

    // 查找操作者的组织节点
    const root = organizations.find((org) => org.id === operator.organizationId);
    if (!root) {
      return [];
    }

    // 递归收集子树
    const result: typeof organizations = [];
    const traverse = (node: typeof root) => {
      result.push(node);
      const children = byParent.get(node.id) ?? [];
      children.forEach(traverse);
    };

    traverse(root);
    return result;
  }
}
