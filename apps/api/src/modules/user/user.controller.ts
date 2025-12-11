import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Param,
  Put,
  Req,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import type { TenantContext } from '@minyisuqiu/shared';
import { CreateUserDto } from './dto/create-user.dto';
import { UserService } from './user.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '@minyisuqiu/shared';
import { UpdateUserDto } from './dto/update-user.dto';
import { DataScopeGuard } from '../../common/guards/data-scope.guard';
import { ListUsersQueryDto } from './dto/list-users.query.dto';
import { ResetPasswordResponseDto } from './dto/reset-password-response.dto';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { DataScope } from '../../common/decorators/data-scope.decorator';

/**
 * 用户控制器
 * 提供受保护的用户管理接口
 */
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard, DataScopeGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  /**
   * 创建新用户
   * AC5: 管理员创建用户时必须满足密码复杂度要求
   */
  @Post()
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)
  async create(
    @Body() createUserDto: CreateUserDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    const user = await this.userService.create(req.user, createUserDto);
    return {
      success: true,
      data: user,
    };
  }

  /**
   * 获取用户列表
   */
  @Get()
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)
  @DataScope()
  async findAll(
    @Req() req: Request & { user: AuthenticatedUser },
    @Query(new ValidationPipe({ transform: true, whitelist: true })) query: ListUsersQueryDto,
    @CurrentTenant() tenant: TenantContext | undefined,
  ) {
    const result = await this.userService.findAll(req.user, query, tenant);
    return {
      success: true,
      data: result,
    };
  }

  /**
   * 获取表单下拉所需元数据
   */
  @Get('meta')
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)
  async getMeta(@Req() req: Request & { user: AuthenticatedUser }) {
    const meta = await this.userService.getMeta(req.user);
    return {
      success: true,
      data: meta,
    };
  }

  @Put(':id')
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)
  async update(
    @Param('id', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateUserDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    const user = await this.userService.update(req.user, userId, dto);
    return {
      success: true,
      data: user,
    };
  }

  /**
   * 重置指定用户密码
   */
  @Put(':id/reset-password')
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)
  async resetPassword(
    @Param('id', ParseUUIDPipe) userId: string,
    @Req() req: Request & { user: AuthenticatedUser },
  ): Promise<{ success: true; data: ResetPasswordResponseDto }> {
    const result = await this.userService.resetPassword(req.user, userId);
    return {
      success: true,
      data: result,
    };
  }

  /**
   * 强制下线指定用户
   */
  @Put(':id/force-logout')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)
  async forceLogout(
    @Param('id') targetUserId: string,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    await this.userService.forceLogout(req.user, targetUserId, {
      ipAddress: this.getClientIp(req),
      userAgent: req.headers['user-agent'] ?? undefined,
    });
    return {
      success: true,
      message: '用户已强制下线',
    };
  }

  private getClientIp(req: Request): string | undefined {
    const forwarded = req.headers['x-forwarded-for'];
    if (Array.isArray(forwarded) && forwarded.length > 0) {
      return forwarded[0];
    }
    if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip;
  }
}
