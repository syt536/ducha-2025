/**
 * OrganizationUserBridgeService - 组织-用户桥接服务
 *
 * 解决 OrganizationModule 和 UserModule 之间的循环依赖
 * 提供组织相关的用户操作，不依赖 UserService
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { UserStatus } from '@minyisuqiu/shared';
import { TokenBlacklistService } from '../auth/token-blacklist.service';

@Injectable()
export class OrganizationUserBridgeService {
  private readonly logger = new Logger(OrganizationUserBridgeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenBlacklistService: TokenBlacklistService,
  ) {}

  /**
   * 批量停用指定组织下的所有用户
   *
   * @returns 被停用的用户 ID 列表
   */
  async disableUsersByOrganization(organizationId: string): Promise<string[]> {
    const usersToDisable = await this.prisma.user.findMany({
      where: {
        organizationId,
        status: UserStatus.ACTIVE,
      },
      select: { id: true, username: true },
    });

    if (usersToDisable.length === 0) {
      return [];
    }

    const userIds = usersToDisable.map((u) => u.id);

    await this.prisma.user.updateMany({
      where: { id: { in: userIds } },
      data: { status: UserStatus.DISABLED },
    });

    // 强制下线所有被停用的用户
    const expiresAt = this.tokenBlacklistService.getDefaultExpirationDate();
    for (const userId of userIds) {
      this.tokenBlacklistService.blacklistUser(userId, expiresAt);
    }

    this.logger.log(
      `组织 ${organizationId} 下 ${userIds.length} 个用户已停用: ${usersToDisable.map((u) => u.username).join(', ')}`,
    );

    return userIds;
  }
}
