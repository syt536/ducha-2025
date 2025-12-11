import { Module } from '@nestjs/common';
import { OrganizationController } from './organization.controller';
import { OrganizationService } from './organization.service';
import { OrganizationUserBridgeService } from './organization-user-bridge.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';

/**
 * 组织模块
 *
 * 使用 OrganizationUserBridgeService 解决与 UserModule 的循环依赖
 */
@Module({
  imports: [PrismaModule, AuthModule, AuditModule],
  controllers: [OrganizationController],
  providers: [OrganizationService, OrganizationUserBridgeService],
  exports: [OrganizationService],
})
export class OrganizationModule {}
