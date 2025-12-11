import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UserRole, UserStatus } from '@minyisuqiu/shared';
import { PasswordService } from '../auth/password.service';
import { UserService } from './user.service';

describe('UserService', () => {
  let service: UserService;
  let passwordService: PasswordService;
  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    organization: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };
  const tokenBlacklistServiceMock = {
    blacklistUser: jest.fn(),
    getDefaultExpirationDate: jest.fn().mockReturnValue(new Date(Date.now() + 3_600_000)),
  };
  const auditServiceMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };
  const userPermissionServiceMock = {
    ensureOrganizationScope: jest.fn().mockResolvedValue(undefined),
    ensureRoleAssignment: jest.fn(),
  };
  const userPasswordServiceMock = {
    resetPassword: jest.fn(),
  };
  const userOrganizationServiceMock = {
    disableByOrganization: jest.fn().mockResolvedValue([]),
  };
  const userQueryServiceMock = {
    findAll: jest.fn(),
    getMeta: jest.fn(),
  };

  beforeEach(() => {
    passwordService = new PasswordService();
    service = new UserService(
      prismaMock as unknown as any,
      passwordService,
      tokenBlacklistServiceMock as any,
      auditServiceMock as any,
      userPermissionServiceMock as any,
      userPasswordServiceMock as any,
      userOrganizationServiceMock as any,
      userQueryServiceMock as any,
    );
    tokenBlacklistServiceMock.getDefaultExpirationDate.mockReturnValue(
      new Date(Date.now() + 3_600_000),
    );
    prismaMock.user.count.mockReset();
    prismaMock.organization.findMany.mockReset();
    prismaMock.organization.findUnique.mockReset();
    prismaMock.organization.findUnique.mockImplementation(async ({ where }) => {
      if (where.id === 'org-1') {
        return { id: 'org-1', parentId: null };
      }
      if (where.id === 'org-child') {
        return { id: 'org-child', parentId: 'org-1' };
      }
      return null;
    });

  });

  afterEach(() => {
    jest.clearAllMocks();
    prismaMock.user.findUnique.mockReset();
    prismaMock.user.create.mockReset();
    prismaMock.user.findMany.mockReset();
    prismaMock.user.update.mockReset();
    prismaMock.user.count.mockReset();
    prismaMock.organization.findMany.mockReset();
    prismaMock.organization.findUnique.mockReset();
    tokenBlacklistServiceMock.blacklistUser.mockReset();
    tokenBlacklistServiceMock.getDefaultExpirationDate.mockReset();
    auditServiceMock.log.mockReset();
    userPermissionServiceMock.ensureOrganizationScope.mockReset();
    userPermissionServiceMock.ensureRoleAssignment.mockReset();
    userPasswordServiceMock.resetPassword.mockReset();
    userOrganizationServiceMock.disableByOrganization.mockReset();
    userQueryServiceMock.findAll.mockReset();
    userQueryServiceMock.getMeta.mockReset();
  });

  const operator = {
    userId: 'admin-1',
    organizationId: 'org-1',
    role: UserRole.SYSTEM_ADMIN,
  };

  const baseDto = {
    username: 'new-user',
    password: 'ValidPass123',
    realName: '张三',
    organizationId: 'org-1',
    role: UserRole.SYSTEM_ADMIN,
  };

  it('creates a user when data is valid', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    const createdUser = {
      id: 'user-1',
      username: baseDto.username,
      realName: baseDto.realName,
      phone: null,
      email: null,
      organizationId: baseDto.organizationId,
      role: baseDto.role,
      status: UserStatus.ACTIVE,
      createdAt: new Date(),
    };
    prismaMock.user.create.mockResolvedValue(createdUser);

    const result = await service.create(operator, baseDto);

    expect(result).toEqual(createdUser);
    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        username: baseDto.username,
        status: UserStatus.ACTIVE,
      }),
      select: expect.objectContaining({
        id: true,
        username: true,
      }),
    });
  });

  it('throws BadRequestException when password is weak', async () => {
    await expect(
      service.create(operator, {
        ...baseDto,
        password: 'weak',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ConflictException when username already exists', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'existing-user' });

    await expect(service.create(operator, baseDto)).rejects.toThrow(ConflictException);
  });

  it('throws BadRequest when organization is missing', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    userPermissionServiceMock.ensureOrganizationScope.mockRejectedValue(
      new BadRequestException('组织不存在'),
    );

    await expect(
      service.create(operator, {
        ...baseDto,
        organizationId: 'missing',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows district admin to create user under child organization', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    const createdUser = {
      id: 'user-2',
      username: 'child-user',
      realName: '李四',
      phone: null,
      email: null,
      organizationId: 'org-child',
      role: UserRole.DISTRICT_HANDLER,
      status: UserStatus.ACTIVE,
      createdAt: new Date(),
    };
    prismaMock.user.create.mockResolvedValue(createdUser);

    const districtAdmin = {
      userId: 'district-1',
      organizationId: 'org-1',
      role: UserRole.DISTRICT_ADMIN,
    };

    const result = await service.create(districtAdmin, {
      ...baseDto,
      organizationId: 'org-child',
      role: UserRole.DISTRICT_HANDLER,
    });

    expect(result).toEqual(createdUser);
  });

  it('delegates findAll to userQueryService', async () => {
    const list = [
      {
        id: 'user-1',
        username: 'u1',
        realName: '张三',
        phone: null,
        email: null,
        organizationId: 'org-1',
        role: UserRole.SYSTEM_ADMIN,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
      },
    ];
    const expectedResult = { items: list, total: 1, page: 1, pageSize: 20 };
    userQueryServiceMock.findAll.mockResolvedValue(expectedResult);

    const result = await service.findAll(operator, { page: 1, pageSize: 20 });

    expect(result).toEqual(expectedResult);
    expect(userQueryServiceMock.findAll).toHaveBeenCalledWith(
      operator,
      { page: 1, pageSize: 20 },
      undefined,
    );
  });

  it('prevents assigning roles outside allowed scope', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    userPermissionServiceMock.ensureRoleAssignment.mockImplementation(() => {
      throw new ForbiddenException('无权分配该角色');
    });
    const districtAdmin = {
      userId: 'district-1',
      organizationId: 'org-2',
      role: UserRole.DISTRICT_ADMIN,
    };

    await expect(
      service.create(districtAdmin, {
        ...baseDto,
        organizationId: 'org-2',
        role: UserRole.CITY_OPERATOR,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents district admins from targeting other branches', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    userPermissionServiceMock.ensureOrganizationScope.mockRejectedValue(
      new ForbiddenException('无权访问该组织'),
    );
    const districtAdmin = {
      userId: 'district-1',
      organizationId: 'org-2',
      role: UserRole.DISTRICT_ADMIN,
    };

    await expect(
      service.create(districtAdmin, {
        ...baseDto,
        organizationId: 'org-outer',
        role: UserRole.DISTRICT_HANDLER,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('delegates getMeta to userQueryService', async () => {
    const expectedResult = {
      organizations: [
        { id: 'org-1', name: '市局' },
        { id: 'org-2', name: '分局' },
      ],
      roles: [
        UserRole.SYSTEM_ADMIN,
        UserRole.CITY_ADMIN,
        UserRole.CITY_OPERATOR,
        UserRole.DISTRICT_ADMIN,
        UserRole.DISTRICT_HANDLER,
        UserRole.TRANSFER_HANDLER,
      ],
    };
    userQueryServiceMock.getMeta.mockResolvedValue(expectedResult);

    const result = await service.getMeta(operator);

    expect(result).toEqual(expectedResult);
    expect(userQueryServiceMock.getMeta).toHaveBeenCalledWith(operator);
  });

  describe('update', () => {
    it('updates user fields and role when operator is authorized', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'demo',
        organizationId: 'org-1',
        role: UserRole.DISTRICT_HANDLER,
        phone: null,
        email: null,
        status: UserStatus.ACTIVE,
      });
      prismaMock.user.update.mockResolvedValue({
        id: 'target-1',
        username: 'demo',
        realName: '李四',
        phone: null,
        email: null,
        organizationId: 'org-1',
        role: UserRole.CITY_OPERATOR,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
      });

      const result = await service.update(operator, 'target-1', {
        realName: '李四',
        role: UserRole.CITY_OPERATOR,
      });

      expect(result.role).toBe(UserRole.CITY_OPERATOR);
      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            realName: '李四',
            role: UserRole.CITY_OPERATOR,
          }),
        }),
      );
    });

    it('prevents district admin from updating other organizations', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'demo',
        organizationId: 'org-2',
        role: UserRole.DISTRICT_HANDLER,
        status: UserStatus.ACTIVE,
      });

      const districtAdmin = {
        userId: 'district-1',
        organizationId: 'org-1',
        role: UserRole.DISTRICT_ADMIN,
      };

      await expect(
        service.update(districtAdmin, 'target-1', { realName: '测试' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('prevents users from changing their own role', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: operator.userId,
        username: 'self',
        organizationId: operator.organizationId,
        role: UserRole.SYSTEM_ADMIN,
        status: UserStatus.ACTIVE,
      });

      await expect(
        service.update(operator, operator.userId, { role: UserRole.CITY_ADMIN }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws NotFound when user does not exist', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      await expect(
        service.update(operator, 'missing-user', { realName: 'tester' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('disables user and triggers force logout', async () => {
      tokenBlacklistServiceMock.getDefaultExpirationDate.mockReturnValue(
        new Date(Date.now() + 3_600_000),
      );
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'demo',
        organizationId: 'org-1',
        role: UserRole.DISTRICT_HANDLER,
        phone: null,
        email: null,
        status: UserStatus.ACTIVE,
      });
      prismaMock.user.update.mockResolvedValue({
        id: 'target-1',
        username: 'demo',
        realName: '张三',
        phone: null,
        email: null,
        organizationId: 'org-1',
        role: UserRole.DISTRICT_HANDLER,
        status: UserStatus.DISABLED,
        createdAt: new Date(),
      });

      const result = await service.update(operator, 'target-1', {
        status: UserStatus.DISABLED,
      });

      expect(result.status).toBe(UserStatus.DISABLED);
      expect(tokenBlacklistServiceMock.blacklistUser).toHaveBeenCalledWith(
        'target-1',
        expect.any(Date),
      );
    });

    it('enables user without triggering force logout', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'demo',
        organizationId: 'org-1',
        role: UserRole.DISTRICT_HANDLER,
        phone: null,
        email: null,
        status: UserStatus.DISABLED,
      });
      prismaMock.user.update.mockResolvedValue({
        id: 'target-1',
        username: 'demo',
        realName: '张三',
        phone: null,
        email: null,
        organizationId: 'org-1',
        role: UserRole.DISTRICT_HANDLER,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
      });

      const result = await service.update(operator, 'target-1', {
        status: UserStatus.ACTIVE,
      });

      expect(result.status).toBe(UserStatus.ACTIVE);
      expect(tokenBlacklistServiceMock.blacklistUser).not.toHaveBeenCalled();
    });

    it('prevents disabling current logged-in user', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: operator.userId,
        username: 'self',
        organizationId: operator.organizationId,
        role: UserRole.SYSTEM_ADMIN,
        status: UserStatus.ACTIVE,
      });

      await expect(
        service.update(operator, operator.userId, { status: UserStatus.DISABLED }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.update(operator, operator.userId, { status: UserStatus.DISABLED }),
      ).rejects.toThrow('不能禁用当前登录用户');
    });

    it('allows updating other fields for current user', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: operator.userId,
        username: 'self',
        organizationId: operator.organizationId,
        role: UserRole.SYSTEM_ADMIN,
        phone: null,
        email: null,
        status: UserStatus.ACTIVE,
      });
      prismaMock.user.update.mockResolvedValue({
        id: operator.userId,
        username: 'self',
        realName: '新名字',
        phone: '13800138000',
        email: null,
        organizationId: operator.organizationId,
        role: UserRole.SYSTEM_ADMIN,
        status: UserStatus.ACTIVE,
        createdAt: new Date(),
      });

      const result = await service.update(operator, operator.userId, {
        realName: '新名字',
        phone: '13800138000',
      });

      expect(result.realName).toBe('新名字');
      expect(result.phone).toBe('13800138000');
    });
  });

  describe('forceLogout', () => {
    const admin = {
      userId: 'admin-1',
      organizationId: 'org-1',
      role: UserRole.SYSTEM_ADMIN,
    };

    it('blacklists user and writes audit log', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'user-a',
        organizationId: 'org-2',
        status: UserStatus.ACTIVE,
      });

      await service.forceLogout(admin, 'target-1', { ipAddress: '1.1.1.1' });

      expect(tokenBlacklistServiceMock.blacklistUser).toHaveBeenCalledWith(
        'target-1',
        tokenBlacklistServiceMock.getDefaultExpirationDate.mock.results[0]?.value,
      );
      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'FORCE_LOGOUT',
          resourceId: 'target-1',
          userId: 'admin-1',
        }),
      );
    });

    it('prevents forcing yourself', async () => {
      await expect(
        service.forceLogout({ ...admin, userId: 'target-1' }, 'target-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws when user not found', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      await expect(service.forceLogout(admin, 'missing')).rejects.toThrow(NotFoundException);
    });

    it('restricts district admins to same organization', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'user-x',
        organizationId: 'org-2',
        status: UserStatus.ACTIVE,
      });
      const districtAdmin = {
        userId: 'admin-2',
        organizationId: 'org-1',
        role: UserRole.DISTRICT_ADMIN,
      };

      await expect(service.forceLogout(districtAdmin, 'target-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('denies users without privileged roles', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'user-x',
        organizationId: 'org-1',
        status: UserStatus.ACTIVE,
      });
      const regularUser = {
        userId: 'operator-1',
        organizationId: 'org-1',
        role: UserRole.CITY_OPERATOR,
      };

      await expect(service.forceLogout(regularUser, 'target-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('resetPassword', () => {
    it('delegates to userPasswordService and logs audit', async () => {
      const newPassword = 'Abc12345';
      userPasswordServiceMock.resetPassword.mockResolvedValue({ newPassword });
      prismaMock.user.findUnique.mockResolvedValue({
        id: 'target-1',
        username: 'user-a',
        organizationId: 'org-1',
      });

      const result = await service.resetPassword(operator, 'target-1');

      expect(result.newPassword).toBe(newPassword);
      expect(userPasswordServiceMock.resetPassword).toHaveBeenCalledWith(operator, 'target-1');
      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PASSWORD_RESET',
          resourceId: 'target-1',
        }),
      );
    });

    it('propagates ForbiddenException from userPasswordService', async () => {
      userPasswordServiceMock.resetPassword.mockRejectedValue(
        new ForbiddenException('无权重置该用户密码'),
      );

      await expect(service.resetPassword(operator, 'target-1')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('propagates BadRequestException from userPasswordService', async () => {
      userPasswordServiceMock.resetPassword.mockRejectedValue(
        new BadRequestException('不能重置自己的密码'),
      );

      await expect(service.resetPassword(operator, operator.userId)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('propagates NotFoundException from userPasswordService', async () => {
      userPasswordServiceMock.resetPassword.mockRejectedValue(
        new NotFoundException('用户不存在'),
      );

      await expect(service.resetPassword(operator, 'missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
