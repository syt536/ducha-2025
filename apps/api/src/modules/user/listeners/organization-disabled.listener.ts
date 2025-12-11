import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { OrganizationDisabledEvent } from '../../organization/events/organization-disabled.event';
import { UserOrganizationService } from '../user-organization.service';

/**
 * 组织停用事件监听器
 * 当组织停用时,自动停用该组织下的所有用户
 */
@Injectable()
export class OrganizationDisabledListener {
  private readonly logger = new Logger(OrganizationDisabledListener.name);

  constructor(
    private readonly userOrganizationService: UserOrganizationService,
  ) {}

  /**
   * 处理组织停用事件
   * AC4: 级联停用组织下的用户
   */
  @OnEvent('organization.disabled')
  async handleOrganizationDisabled(event: OrganizationDisabledEvent) {
    this.logger.log(
      `收到组织停用事件: ${event.organizationName} (ID: ${event.organizationId})`,
    );

    const disabledUserIds =
      await this.userOrganizationService.disableByOrganization(
        event.organizationId,
      );

    this.logger.log(
      `组织 ${event.organizationName} 下 ${disabledUserIds.length} 个用户已被停用`,
    );

    return disabledUserIds;
  }
}
