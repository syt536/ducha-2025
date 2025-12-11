import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@minyisuqiu/shared';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuditService } from './audit.service';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';

@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN)
  async list(@Query() query: AuditLogQueryDto) {
    const data = await this.auditService.findMany(query);
    return {
      success: true,
      data,
    };
  }
}
