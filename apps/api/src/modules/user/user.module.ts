import { Module } from '@nestjs/common';
import { UserService } from './user.service';
import { UserPermissionService } from './user-permission.service';
import { UserPasswordService } from './user-password.service';
import { UserOrganizationService } from './user-organization.service';
import { UserQueryService } from './user-query.service';
import { AuthModule } from '../auth/auth.module';
import { UserController } from './user.controller';
import { AuditModule } from '../audit/audit.module';
import { RolesGuard } from '../auth/guards/roles.guard';
import { DataScopeGuard } from '../../common/guards/data-scope.guard';

/**
 * 用户模块
 *
 * 拆分为五个服务:
 * - UserService: 核心 CRUD (创建、更新、强制下线)
 * - UserQueryService: 查询和元数据
 * - UserPermissionService: 权限校验
 * - UserPasswordService: 密码重置
 * - UserOrganizationService: 组织相关操作
 */
@Module({
  imports: [AuthModule, AuditModule],
  controllers: [UserController],
  providers: [
    UserService,
    UserQueryService,
    UserPermissionService,
    UserPasswordService,
    UserOrganizationService,
    RolesGuard,
    DataScopeGuard,
  ],
  exports: [UserService, UserOrganizationService],
})
export class UserModule {}
