import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ComplaintService } from './complaint.service';
import { ExtensionService } from './extension.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole, TenantContext } from '@minyisuqiu/shared';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateComplaintDto } from './dto/create-complaint.dto';
import { QueryComplaintDto } from './dto/query-complaint.dto';
import { TransferComplaintDto } from './dto/transfer-complaint.dto';
import { BatchDispatchDto } from './dto/batch-dispatch.dto';
import { SubmitFeedbackDto } from './dto/submit-feedback.dto';
import { ReviewComplaintDto } from './dto/review-complaint.dto';
import { CreateExtensionDto, RejectExtensionDto } from './dto/extension.dto';
import { CompleteComplaintDto } from './dto/complete-complaint.dto';
import { TransferFeedbackDto } from './dto/transfer-feedback.dto';
import { TransferCompleteDto } from './dto/transfer-complete.dto';
import { DispatchRecommendationService } from '../workflow/dispatch-recommendation.service';

@Controller('complaints')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComplaintController {
  constructor(
    private readonly complaintService: ComplaintService,
    private readonly extensionService: ExtensionService,
    private readonly dispatchRecommendationService: DispatchRecommendationService,
  ) {}

  @Post()
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async create(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Body() dto: CreateComplaintDto,
  ) {
    const data = await this.complaintService.create(tenant, dto);
    return {
      success: true,
      data,
      message: '投诉登记成功',
    };
  }

  @Get()
  @Roles(
    UserRole.CITY_ADMIN,
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
    UserRole.TRANSFER_HANDLER,
  )
  async findAll(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Query() query: QueryComplaintDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.findAll(tenant, query);
    return {
      success: true,
      data,
    };
  }

  @Get('sla-counts')
  @Roles(
    UserRole.CITY_ADMIN,
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
    UserRole.TRANSFER_HANDLER,
  )
  async getSlaStatusCounts(
    @CurrentTenant() tenant: TenantContext | undefined,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.getSlaStatusCounts(tenant);
    return {
      success: true,
      data,
    };
  }

  /**
   * AC7: 移交投诉列表 - GET /complaints/transfer
   * 仅返回 transferredOrgId = 当前用户部门的投诉
   */
  @Get('transfer')
  @Roles(UserRole.TRANSFER_HANDLER)
  async getTransferComplaints(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Query() query: QueryComplaintDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.findTransferComplaints(
      tenant,
      query,
    );
    return {
      success: true,
      data,
    };
  }

  /**
   * AC1: 移交待办数量 - GET /complaints/transfer-count
   * 用于工作台移交待办卡片
   */
  @Get('transfer-count')
  @Roles(UserRole.TRANSFER_HANDLER)
  async getTransferPendingCount(
    @CurrentTenant() tenant: TenantContext | undefined,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const count = await this.complaintService.getTransferPendingCount(tenant);
    return {
      success: true,
      data: { count },
    };
  }

  @Get(':id')
  @Roles(
    UserRole.CITY_ADMIN,
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
    UserRole.TRANSFER_HANDLER,
  )
  async findOne(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.findOne(tenant, id);
    if (!data) {
      throw new NotFoundException('投诉记录不存在或无权限访问');
    }

    return {
      success: true,
      data,
    };
  }

  @Put(':id/start-processing')
  @Roles(UserRole.DISTRICT_ADMIN, UserRole.DISTRICT_HANDLER)
  async startProcessing(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.startProcessing(tenant, id);
    return {
      success: true,
      data,
      message: '已开始办理',
    };
  }

  @Put(':id/accept')
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async accept(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.acceptComplaint(tenant, id);
    return {
      success: true,
      data,
      message: '受理成功',
    };
  }

  @Put(':id/transfer')
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async transfer(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: TransferComplaintDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const result = await this.complaintService.transferComplaint(tenant, id, dto);

    // 获取移交部门名称用于提示
    const deptName = result.transferredOrg?.name || '移交部门';

    return {
      success: true,
      data: result,
      message: `已移交至${deptName}`,
    };
  }

  @Get(':id/recommend-org')
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async getRecommendedOrg(
    @Param('id') id: string,
    @CurrentUser('userId') userId: string | undefined,
  ) {
    if (!userId) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '用户信息缺失',
        },
      };
    }

    const data = await this.dispatchRecommendationService.recommendOrganization(
      id,
      userId,
    );

    return {
      success: true,
      data,
    };
  }

  @Put('batch-dispatch')
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async batchDispatch(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Body() dto: BatchDispatchDto,
    @CurrentUser('userId') userId: string | undefined,
  ) {
    if (!tenant || !userId) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户或用户上下文',
        },
      };
    }

    const data = await this.complaintService.batchDispatch(tenant, dto, userId);
    return {
      success: true,
      data,
      message: `成功派发 ${data.successCount} 件投诉`,
    };
  }

  @Put(':id/feedback')
  @Roles(UserRole.DISTRICT_ADMIN, UserRole.DISTRICT_HANDLER)
  @UseInterceptors(FilesInterceptor('files', 10))
  async submitFeedback(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: SubmitFeedbackDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.submitFeedback(
      tenant,
      id,
      dto,
      files || [],
    );
    return {
      success: true,
      data,
      message: '反馈提交成功',
    };
  }

  /**
   * AC8, AC9: 审核反馈 - PUT /complaints/:id/review
   * 市局用户审核分县局提交的反馈材料
   */
  @Put(':id/review')
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async reviewFeedback(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: ReviewComplaintDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.reviewComplaint(tenant, id, dto);
    return {
      success: true,
      data,
      message: dto.approved ? '审核通过' : '已退回',
    };
  }

  /**
   * AC8, AC9, AC10: 办结投诉 - PUT /complaints/:id/complete
   * 市局用户将审核通过的投诉标记为办结并记录满意度
   */
  @Put(':id/complete')
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async completeComplaint(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: CompleteComplaintDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.completeComplaint(tenant, id, dto);
    return {
      success: true,
      data,
      message: '办结成功',
    };
  }

  /**
   * AC8: 申请延期 - POST /complaints/:id/extension
   * 分县局用户为本单位办理中的投诉申请延期
   */
  @Post(':id/extension')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.DISTRICT_ADMIN, UserRole.DISTRICT_HANDLER)
  async requestExtension(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: CreateExtensionDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.extensionService.createExtension(tenant, id, dto);
    return {
      success: true,
      data,
      message: '延期申请已提交，等待审批',
    };
  }

  /**
   * AC5: 获取投诉的待审批延期申请
   */
  @Get(':id/extension/pending')
  @Roles(
    UserRole.CITY_ADMIN,
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
  )
  async getPendingExtension(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.extensionService.findPendingByComplaintId(
      tenant,
      id,
    );
    return {
      success: true,
      data,
    };
  }

  /**
   * AC9: 同意延期 - PUT /complaints/:id/extension/approve
   * 市局用户审批同意延期申请
   */
  @Put(':id/extension/approve')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async approveExtension(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.extensionService.approveExtension(tenant, id);
    return {
      success: true,
      data,
      message: '已同意延期申请',
    };
  }

  /**
   * AC10: 拒绝延期 - PUT /complaints/:id/extension/reject
   * 市局用户审批拒绝延期申请
   */
  @Put(':id/extension/reject')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async rejectExtension(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: RejectExtensionDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.extensionService.rejectExtension(tenant, id, dto);
    return {
      success: true,
      data,
      message: '已拒绝延期申请',
    };
  }

  /**
   * AC8: 开始移交办理 - PUT /complaints/:id/transfer-start
   * 移交部门用户开始办理移交投诉
   */
  @Put(':id/transfer-start')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.TRANSFER_HANDLER)
  async startTransferProcessing(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.startTransferProcessing(
      tenant,
      id,
    );
    return {
      success: true,
      data,
      message: '已开始办理',
    };
  }

  /**
   * AC9: 提交移交反馈 - PUT /complaints/:id/transfer-feedback
   * 移交部门用户提交处理反馈
   */
  @Put(':id/transfer-feedback')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.TRANSFER_HANDLER)
  async submitTransferFeedback(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: TransferFeedbackDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.submitTransferFeedback(
      tenant,
      id,
      dto,
    );
    return {
      success: true,
      data,
      message: '反馈已提交',
    };
  }

  /**
   * AC4, AC5, AC6, AC7, AC8: 办结移交投诉 - PUT /complaints/:id/transfer-complete
   * 市局用户审核移交反馈并办结
   */
  @Put(':id/transfer-complete')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.CITY_ADMIN, UserRole.CITY_OPERATOR)
  async completeTransfer(
    @CurrentTenant() tenant: TenantContext | undefined,
    @Param('id') id: string,
    @Body() dto: TransferCompleteDto,
  ) {
    if (!tenant) {
      return {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      };
    }

    const data = await this.complaintService.completeTransfer(tenant, id, dto);
    return {
      success: true,
      data,
      message: '移交投诉已办结',
    };
  }
}
