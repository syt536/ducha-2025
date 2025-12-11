import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * 组织树缓存服务
 * 解决 N+1 查询问题: 一次性加载所有组织,在内存中构建父子关系映射
 *
 * 优化前: ensureOrganizationScope() 在深层组织树中可能触发 N 次数据库查询
 * 优化后: 仅 1 次数据库查询,后续在内存中查找
 */
@Injectable()
export class OrganizationTreeCacheService implements OnModuleInit {
  private readonly logger = new Logger(OrganizationTreeCacheService.name);

  /** 组织 ID -> 组织信息的映射 */
  private organizationMap = new Map<string, { id: string; parentId: string | null }>();

  /** 组织 ID -> 所有祖先 ID 集合的映射 (用于快速判断层级关系) */
  private ancestorsCache = new Map<string, Set<string>>();

  /** 缓存刷新间隔 (毫秒) - 默认 5 分钟 */
  private readonly CACHE_REFRESH_INTERVAL = 5 * 60 * 1000;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 模块初始化时加载组织树
   */
  async onModuleInit() {
    await this.refreshCache();

    // 定期刷新缓存 (防止组织架构变更后缓存过期)
    setInterval(() => {
      this.refreshCache().catch((error) => {
        this.logger.error('组织树缓存刷新失败', error);
      });
    }, this.CACHE_REFRESH_INTERVAL);
  }

  /**
   * 刷新组织树缓存
   */
  async refreshCache(): Promise<void> {
    const organizations = await this.prisma.organization.findMany({
      select: { id: true, parentId: true },
    });

    this.organizationMap.clear();
    this.ancestorsCache.clear();

    // 构建组织映射
    organizations.forEach((org) => {
      this.organizationMap.set(org.id, {
        id: org.id,
        parentId: org.parentId,
      });
    });

    // 预计算所有组织的祖先集合
    organizations.forEach((org) => {
      this.ancestorsCache.set(org.id, this.computeAncestors(org.id));
    });

    this.logger.log(`组织树缓存已刷新: ${organizations.length} 个组织`);
  }

  /**
   * 计算指定组织的所有祖先 ID
   * @param organizationId - 组织 ID
   * @returns 祖先 ID 集合
   */
  private computeAncestors(organizationId: string): Set<string> {
    const ancestors = new Set<string>();
    let currentId: string | null | undefined = organizationId;
    let visited = 0;
    const MAX_DEPTH = 20; // 防止无限循环

    while (currentId && visited < MAX_DEPTH) {
      const org = this.organizationMap.get(currentId);
      if (!org || !org.parentId) {
        break;
      }
      ancestors.add(org.parentId);
      currentId = org.parentId;
      visited++;
    }

    return ancestors;
  }

  /**
   * 判断 targetId 是否为 ancestorId 的后代
   *
   * @param targetId - 目标组织 ID
   * @param ancestorId - 潜在祖先组织 ID
   * @returns true 如果 targetId 是 ancestorId 的后代
   *
   * 示例:
   * - isDescendantOf('铁东分局', '鞍山市局') => true
   * - isDescendantOf('鞍山市局', '铁东分局') => false
   */
  isDescendantOf(targetId: string, ancestorId: string): boolean {
    if (targetId === ancestorId) {
      return false; // 自己不是自己的后代
    }

    const ancestors = this.ancestorsCache.get(targetId);
    if (!ancestors) {
      return false; // 组织不存在
    }

    return ancestors.has(ancestorId);
  }

  /**
   * 判断 candidateId 是否为 targetId 的祖先
   * (isDescendantOf 的反向操作)
   */
  isAncestorOf(candidateId: string, targetId: string): boolean {
    return this.isDescendantOf(targetId, candidateId);
  }

  /**
   * 获取组织的直接父组织 ID
   */
  getParentId(organizationId: string): string | null | undefined {
    return this.organizationMap.get(organizationId)?.parentId;
  }

  /**
   * 获取组织的所有祖先 ID
   */
  getAncestors(organizationId: string): string[] {
    const ancestors = this.ancestorsCache.get(organizationId);
    return ancestors ? Array.from(ancestors) : [];
  }

  /**
   * 检查组织是否存在
   */
  exists(organizationId: string): boolean {
    return this.organizationMap.has(organizationId);
  }
}
