import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { TokenBlacklistService } from '../auth/token-blacklist.service';
import { UserStatus } from '@minyisuqiu/shared';

/**
 * 用户组织服务
 * 负责组织相关的用户批量操作
 */
@Injectable()
export class UserOrganizationService {
  private readonly logger = new Logger(UserOrganizationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenBlacklistService: TokenBlacklistService,
  ) {}

  /**
   * AC4: 批量停用组织下的用户并清除会话
   * 当组织停用时调用 (级联操作)
   *
   * @param organizationId - 被停用组织的 ID
   * @returns 停用的用户 ID 数组 (用于审计日志)
   */
  async disableByOrganization(organizationId: string): Promise<string[]> {
    // 查找组织下所有 ACTIVE 用户
    const activeUsers = await this.prisma.user.findMany({
      where: {
        organizationId,
        status: UserStatus.ACTIVE,
      },
      select: {
        id: true,
        username: true,
      },
    });

    if (activeUsers.length === 0) {
      return [];
    }

    // 批量更新用户状态为 DISABLED
    await this.prisma.user.updateMany({
      where: {
        id: { in: activeUsers.map((u) => u.id) },
      },
      data: {
        status: UserStatus.DISABLED,
      },
    });

    // 清除每个用户的会话 (强制下线)
    const expiresAt = this.tokenBlacklistService.getDefaultExpirationDate();
    activeUsers.forEach((user) => {
      this.tokenBlacklistService.blacklistUser(user.id, expiresAt);
      this.logger.log(
        `用户 ${user.username} (ID: ${user.id}) 因组织停用被禁用并强制下线`,
      );
    });

    return activeUsers.map((u) => u.id);
  }
}
