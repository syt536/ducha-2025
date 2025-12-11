import { Module } from '@nestjs/common';
import { ComplaintService } from './complaint.service';
import { ComplaintQueryService } from './complaint-query.service';
import { ComplaintWorkflowService } from './complaint-workflow.service';
import { ComplaintDispatchService } from './complaint-dispatch.service';
import { ExtensionService } from './extension.service';
import { ComplaintController } from './complaint.controller';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WorkflowModule } from '../workflow/workflow.module';
import { NotificationModule } from '../notification/notification.module';
import { FileModule } from '../file/file.module';

/**
 * ComplaintModule - 投诉模块
 *
 * 拆分为五个服务:
 * - ComplaintService: 投诉创建和编号生成
 * - ComplaintQueryService: 查询和列表功能
 * - ComplaintWorkflowService: 工作流状态转换（开始办理、受理、移交、提交反馈）
 * - ComplaintDispatchService: 派发功能
 * - ExtensionService: 延期申请与审批功能
 */
@Module({
  imports: [AuthModule, AuditModule, WorkflowModule, NotificationModule, FileModule],
  controllers: [ComplaintController],
  providers: [
    ComplaintService,
    ComplaintQueryService,
    ComplaintWorkflowService,
    ComplaintDispatchService,
    ExtensionService,
    RolesGuard,
  ],
  exports: [ComplaintService, ExtensionService],
})
export class ComplaintModule {}
