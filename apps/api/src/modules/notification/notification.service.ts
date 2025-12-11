import { Injectable, Logger } from '@nestjs/common';
import {
  NotificationType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { format } from 'date-fns';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(private readonly prisma: PrismaService) {}

  async notifyComplaintDispatched(
    complaintId: string,
    organizationId: string,
    deadline: Date,
  ): Promise<void> {
    const complaint = await this.prisma.complaint.findUnique({
      where: { id: complaintId },
      select: {
        complaintNo: true,
        content: true,
      },
    });

    if (!complaint) {
      this.logger.warn(
        `派发通知失败，投诉 ${complaintId} 不存在或已被删除`,
      );
      return;
    }

    const users = await this.prisma.user.findMany({
      where: {
        organizationId,
        role: { in: [UserRole.DISTRICT_ADMIN, UserRole.DISTRICT_HANDLER] },
        status: UserStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (users.length === 0) {
      this.logger.warn(
        `未找到责任单位 ${organizationId} 的活跃通知接收人，投诉 ${complaint.complaintNo}`,
      );
      return;
    }

    const summary =
      complaint.content?.length && complaint.content.length > 70
        ? `${complaint.content.slice(0, 70)}...`
        : complaint.content ?? '';

    // 使用中文友好格式显示截止日期
    const deadlineDisplay = format(deadline, 'yyyy年MM月dd日 HH:mm');

    await this.prisma.notification.createMany({
      data: users.map((user) => ({
        type: NotificationType.COMPLAINT_DISPATCHED,
        title: '新派发投诉',
        content: `投诉${complaint.complaintNo}已派发，请在${deadlineDisplay}前完成处理。摘要：${summary}`,
        targetUserId: user.id,
        targetOrgId: organizationId,
        relatedId: complaintId,
        isRead: false,
      })),
    });

    this.logger.log(
      `已向 ${users.length} 位用户发送派发通知 (投诉: ${complaint.complaintNo})`,
    );
  }
}
