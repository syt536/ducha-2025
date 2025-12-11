import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Patch,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { OrganizationService } from './organization.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { OrganizationQueryDto } from './dto/organization-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '@minyisuqiu/shared';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@Controller('organizations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrganizationController {
  constructor(
    private readonly organizationService: OrganizationService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  async findAll(@Query() query: OrganizationQueryDto) {
    const data = await this.organizationService.findAll(query);
    return { success: true, data };
  }

  @Get('tree')
  async findTree() {
    const data = await this.organizationService.findTree();
    return { success: true, data };
  }

  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.organizationService.findOne(id);
    return { success: true, data };
  }

  @Post()
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN)
  async create(@Body() dto: CreateOrganizationDto) {
    const data = await this.organizationService.create(dto);
    return { success: true, data, message: '部门创建成功' };
  }

  @Put(':id')
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    const data = await this.organizationService.update(id, dto);
    return { success: true, data, message: '部门更新成功' };
  }

  /**
   * AC1, AC6: Disable organization (SYSTEM_ADMIN only)
   * AC4: Cascade disable users in the organization
   * AC7: Record audit log with affected user IDs
   */
  @Patch(':id/disable')
  @Roles(UserRole.SYSTEM_ADMIN)
  async disable(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    const user = req.user;
    const result = await this.organizationService.disable(id);

    // AC7: Record audit log
    await this.auditService.log({
      action: 'ORGANIZATION_DISABLED',
      resourceType: 'organization',
      resourceId: id,
      userId: user.userId,
      details: {
        organizationName: result.organization.name,
        affectedUserIds: result.disabledUserIds,
        cascadeUserCount: result.disabledUserIds.length,
      },
    });

    // Also log individual user disables for audit trail
    for (const userId of result.disabledUserIds) {
      await this.auditService.log({
        action: 'USER_DISABLED',
        resourceType: 'user',
        resourceId: userId,
        userId: user.userId,
        details: {
          reason: 'CASCADE_FROM_ORG_DISABLE',
          organizationId: id,
          organizationName: result.organization.name,
        },
      });
    }

    return {
      success: true,
      data: result.organization,
      message: '部门已停用',
    };
  }

  /**
   * AC5, AC6: Enable organization (SYSTEM_ADMIN only)
   * Note: Does NOT auto-enable users
   */
  @Patch(':id/enable')
  @Roles(UserRole.SYSTEM_ADMIN)
  async enable(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    const user = req.user;
    const data = await this.organizationService.enable(id);

    // AC7: Record audit log
    await this.auditService.log({
      action: 'ORGANIZATION_ENABLED',
      resourceType: 'organization',
      resourceId: id,
      userId: user.userId,
      details: {
        organizationName: data.name,
      },
    });

    return {
      success: true,
      data,
      message: '部门已启用',
    };
  }
}
