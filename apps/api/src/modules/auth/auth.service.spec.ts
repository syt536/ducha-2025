import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';

describe('AuthService', () => {
  let service: AuthService;
  let passwordService: PasswordService;
  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };
  const jwtService = new JwtService({
    secret: 'test-secret',
    signOptions: { expiresIn: '8h' },
  });
  const configServiceMock = {
    get: jest.fn((key: string) => (key === 'JWT_EXPIRES_IN' ? '8h' : undefined)),
  };
  const auditServiceMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };
  const tokenBlacklistServiceMock = {
    clearUser: jest.fn(),
  };

  beforeEach(() => {
    passwordService = new PasswordService();
    service = new AuthService(
      prismaMock as unknown as any,
      jwtService,
      configServiceMock as unknown as any,
      passwordService,
      auditServiceMock as any,
      tokenBlacklistServiceMock as any,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
    prismaMock.user.findUnique.mockReset();
    prismaMock.user.update.mockReset();
    auditServiceMock.log.mockReset();
    tokenBlacklistServiceMock.clearUser.mockReset();
  });

  it('returns token for valid credentials', async () => {
    const hashedPassword = await bcrypt.hash('password', 6);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      username: 'city-admin',
      password: hashedPassword,
      organizationId: 'org-1',
      status: UserStatus.ACTIVE,
      role: UserRole.CITY_ADMIN,
    });

    const result = await service.login(
      { username: 'city-admin', password: 'password', rememberMe: true },
      { ipAddress: '1.1.1.1', userAgent: 'jest' },
    );

    expect(result.accessToken).toBeDefined();
    expect(result.expiresIn).toBe('8h');
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({ where: { username: 'city-admin' } });
    expect(auditServiceMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'LOGIN_SUCCESS',
        userId: 'user-1',
        ipAddress: '1.1.1.1',
        details: expect.objectContaining({ rememberMe: true, result: 'success' }),
      }),
    );
    expect(tokenBlacklistServiceMock.clearUser).toHaveBeenCalledWith('user-1');
  });

  it('throws when user not found', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(service.login({ username: 'ghost', password: 'password' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(auditServiceMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'LOGIN_FAILED',
        resourceId: 'ghost',
        details: expect.objectContaining({ reason: '用户名不存在' }),
      }),
    );
  });

  it('throws when password mismatch', async () => {
    const hashedPassword = await bcrypt.hash('password', 6);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-2',
      username: 'city-admin',
      password: hashedPassword,
      organizationId: 'org-1',
      status: UserStatus.ACTIVE,
      role: UserRole.CITY_ADMIN,
    });

    await expect(
      service.login({ username: 'city-admin', password: 'wrongpass' }),
    ).rejects.toThrow(new UnauthorizedException('用户名或密码错误'));
    expect(auditServiceMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'LOGIN_FAILED',
        resourceId: 'city-admin',
        details: expect.objectContaining({ reason: '密码错误' }),
      }),
    );
  });

  it('throws specific message when user is disabled', async () => {
    const hashedPassword = await bcrypt.hash('password', 6);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-disabled',
      username: 'disabled-user',
      password: hashedPassword,
      organizationId: 'org-1',
      status: UserStatus.DISABLED,
      role: UserRole.CITY_ADMIN,
    });

    await expect(
      service.login({ username: 'disabled-user', password: 'password' }),
    ).rejects.toThrow(new UnauthorizedException('账号已被禁用,请联系管理员'));
    expect(auditServiceMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'LOGIN_FAILED',
        resourceId: 'disabled-user',
        details: expect.objectContaining({ reason: '账号已禁用' }),
      }),
    );
  });

  describe('changePassword', () => {
    it('updates password and writes audit log when credentials are valid', async () => {
      const userId = 'user-3';
      const currentPassword = await passwordService.hashPassword('OldPass123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: userId,
        username: 'city-admin',
        password: currentPassword,
        organizationId: 'org-1',
        status: UserStatus.ACTIVE,
      role: UserRole.CITY_ADMIN,
      });
      prismaMock.user.update.mockResolvedValue({});

      await service.changePassword(userId, {
        oldPassword: 'OldPass123',
        newPassword: 'NewPass456',
      });

      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: {
          password: expect.any(String),
        },
      });
      const newPasswordHash = prismaMock.user.update.mock.calls[0][0].data.password;
      expect(newPasswordHash).not.toEqual('NewPass456');
      await expect(passwordService.verifyPassword('NewPass456', newPasswordHash)).resolves.toBe(
        true,
      );
      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PASSWORD_CHANGED',
          resourceId: userId,
          userId,
        }),
      );
    });

    it('throws NotFoundException when user does not exist', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      await expect(
        service.changePassword('missing', {
          oldPassword: 'OldPass123',
          newPassword: 'NewPass456',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when old password mismatch', async () => {
      const userId = 'user-4';
      const currentPassword = await passwordService.hashPassword('OldPass123');
      prismaMock.user.findUnique.mockResolvedValue({
        id: userId,
        username: 'city-admin',
        password: currentPassword,
        organizationId: 'org-1',
        status: UserStatus.ACTIVE,
      role: UserRole.CITY_ADMIN,
      });

      await expect(
        service.changePassword(userId, {
          oldPassword: 'WrongPass123',
          newPassword: 'NewPass456',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
