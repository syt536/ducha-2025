import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  RecommendationResult,
  DispatchRecommendationRule,
} from '@minyisuqiu/shared';

@Injectable()
export class DispatchRecommendationService {
  private readonly logger = new Logger(DispatchRecommendationService.name);
  private rulesCache: Map<string, string> = new Map();
  private cacheExpiry = 0;
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * 推荐责任单位
   * @param complaintId 投诉ID
   * @param userId 操作用户ID (用于审计日志)
   * @returns 推荐结果
   */
  async recommendOrganization(
    complaintId: string,
    userId: string,
  ): Promise<RecommendationResult> {
    // 1. 获取投诉信息
    const complaint = await this.prisma.complaint.findUnique({
      where: { id: complaintId },
      select: { location: true },
    });

    if (!complaint) {
      throw new NotFoundException('投诉记录不存在');
    }

    // 2. 地点为空,返回空推荐
    if (!complaint.location || complaint.location.trim() === '') {
      const result: RecommendationResult = {
        recommendedOrgId: null,
        matchedKeyword: null,
        confidence: 0,
      };

      // 记录审计日志
      await this.auditService.log({
        action: 'RECOMMEND_DISPATCH_ORG',
        resourceType: 'complaint',
        resourceId: complaintId,
        userId,
        details: {
          recommendedOrgId: null,
          matchedKeyword: null,
          location: complaint.location,
          reason: 'empty_location',
        },
      });

      return result;
    }

    // 3. 加载推荐规则
    const rules = await this.loadRecommendationRules();

    // 4. 执行关键词匹配
    let matchedKeyword: string | null = null;
    let matchedOrgCode: string | null = null;

    for (const [keyword, orgCode] of rules.entries()) {
      if (complaint.location.includes(keyword)) {
        matchedKeyword = keyword;
        matchedOrgCode = orgCode;
        break; // 找到第一个匹配的关键词就停止
      }
    }

    // 5. 无匹配,返回空推荐
    if (!matchedKeyword || !matchedOrgCode) {
      const result: RecommendationResult = {
        recommendedOrgId: null,
        matchedKeyword: null,
        confidence: 0,
      };

      await this.auditService.log({
        action: 'RECOMMEND_DISPATCH_ORG',
        resourceType: 'complaint',
        resourceId: complaintId,
        userId,
        details: {
          recommendedOrgId: null,
          matchedKeyword: null,
          location: complaint.location,
          reason: 'no_keyword_matched',
        },
      });

      return result;
    }

    // 6. 查找单位ID
    const organization = await this.prisma.organization.findUnique({
      where: { code: matchedOrgCode },
      select: { id: true, name: true },
    });

    if (!organization) {
      this.logger.warn(
        `推荐规则配置错误: 单位代码 ${matchedOrgCode} 不存在`,
      );

      const result: RecommendationResult = {
        recommendedOrgId: null,
        matchedKeyword,
        confidence: 0,
      };

      await this.auditService.log({
        action: 'RECOMMEND_DISPATCH_ORG',
        resourceType: 'complaint',
        resourceId: complaintId,
        userId,
        details: {
          recommendedOrgId: null,
          matchedKeyword,
          location: complaint.location,
          reason: 'org_not_found',
          orgCode: matchedOrgCode,
        },
      });

      return result;
    }

    // 7. 返回推荐结果
    const result: RecommendationResult = {
      recommendedOrgId: organization.id,
      matchedKeyword,
      confidence: 100, // 简单关键词匹配,置信度100%
    };

    // 记录审计日志
    await this.auditService.log({
      action: 'RECOMMEND_DISPATCH_ORG',
      resourceType: 'complaint',
      resourceId: complaintId,
      userId,
      details: {
        recommendedOrgId: organization.id,
        recommendedOrgName: organization.name,
        matchedKeyword,
        location: complaint.location,
        orgCode: matchedOrgCode,
      },
    });

    return result;
  }

  /**
   * 加载推荐规则 (带缓存)
   */
  private async loadRecommendationRules(): Promise<Map<string, string>> {
    const now = Date.now();

    // 缓存有效,直接返回
    if (this.rulesCache.size > 0 && now < this.cacheExpiry) {
      return this.rulesCache;
    }

    // 从数据库加载规则
    const config = await this.prisma.systemConfig.findUnique({
      where: { key: 'dispatch_recommendation_rules' },
    });

    if (!config) {
      this.logger.warn('推荐规则配置不存在,返回空规则');
      return new Map();
    }

    try {
      const rules: DispatchRecommendationRule[] = JSON.parse(config.value);

      // 更新缓存
      this.rulesCache.clear();
      rules.forEach((rule) => {
        this.rulesCache.set(rule.keyword, rule.orgCode);
      });

      // 设置缓存过期时间
      this.cacheExpiry = now + this.CACHE_TTL;

      this.logger.log(`推荐规则已加载,共 ${rules.length} 条`);

      return this.rulesCache;
    } catch (error) {
      this.logger.error('解析推荐规则配置失败', error);
      return new Map();
    }
  }

  /**
   * 清空规则缓存 (配置更新时调用)
   */
  clearCache(): void {
    this.rulesCache.clear();
    this.cacheExpiry = 0;
    this.logger.log('推荐规则缓存已清空');
  }
}
