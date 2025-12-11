import { INestApplication, CanActivate, ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { UserController } from '../src/modules/user/user.controller';
import { UserService } from '../src/modules/user/user.service';
import { PasswordService } from '../src/modules/auth/password.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { TokenBlacklistService } from '../src/modules/auth/token-blacklist.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { DataScopeService } from '../src/common/services/data-scope.service';
import { JwtAuthGuard } from '../src/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../src/modules/auth/guards/roles.guard';
import { DataScopeGuard } from '../src/common/guards/data-scope.guard';
import { UserRole, UserStatus } from '@minyisuqiu/shared';

class MockJwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const roleHeader = request.headers['x-user-role'];
    const organizationHeader = request.headers['x-organization-id'];
    request.user = {
      userId: 'operator-1',
      organizationId: typeof organizationHeader === 'string' ? organizationHeader : 'org-1',
      role: typeof roleHeader === 'string' ? (roleHeader as UserRole) : UserRole.SYSTEM_ADMIN,
    };
    return true;
  }
}

describe('UserController (e2e)', () => {
  let app: INestApplication;

const TARGET_USER_ID = '11111111-1111-1111-1111-111111111111';

const mockPrismaService = {
  user: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  };

  const mockTokenBlacklistService = {
    blacklistUser: jest.fn(),
    getDefaultExpirationDate: jest.fn(() => new Date(Date.now() + 3_600_000)),
  };

  const mockAuditService = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        UserService,
        PasswordService,
        DataScopeService,
        RolesGuard,
        DataScopeGuard,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: TokenBlacklistService, useValue: mockTokenBlacklistService },
        { provide: AuditService, useValue: mockAuditService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(MockJwtAuthGuard)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('PUT /users/:id', () => {
    it('updates user information when operator has access', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: TARGET_USER_ID,
        username: 'demo',
        organizationId: 'org-1',
        role: UserRole.CITY_OPERATOR,
        phone: null,
        email: null,
        status: UserStatus.ACTIVE,
      });
      mockPrismaService.user.update.mockResolvedValue({
        id: TARGET_USER_ID,
        username: 'demo',
        realName: '新的姓名',
        organizationId: 'org-1',
        role: UserRole.CITY_OPERATOR,
        status: UserStatus.ACTIVE,
        phone: null,
        email: null,
        createdAt: new Date(),
      });

      const response = await request(app.getHttpServer())
        .put(`/users/${TARGET_USER_ID}`)
        .set('x-user-role', UserRole.SYSTEM_ADMIN)
        .send({ realName: '新的姓名' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.realName).toBe('新的姓名');
      expect(mockPrismaService.user.update).toHaveBeenCalledTimes(1);
    });

    it('rejects district admin editing other organizations', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: TARGET_USER_ID,
        username: 'demo',
        organizationId: 'org-2',
        role: UserRole.CITY_OPERATOR,
        phone: null,
        email: null,
        status: UserStatus.ACTIVE,
      });

      await request(app.getHttpServer())
        .put(`/users/${TARGET_USER_ID}`)
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .set('x-organization-id', 'org-1')
        .send({ realName: '新的姓名' })
        .expect(403);
    });
  });

  describe('PUT /users/:id/reset-password', () => {
    it('resets password successfully and returns plaintext once', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: TARGET_USER_ID,
        username: 'demo',
        organizationId: 'org-1',
      });
      mockPrismaService.user.update.mockResolvedValue({});

      const response = await request(app.getHttpServer())
        .put(`/users/${TARGET_USER_ID}/reset-password`)
        .set('x-user-role', UserRole.SYSTEM_ADMIN)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.newPassword).toHaveLength(8);
      expect(response.body.data.message).toContain('密码重置成功');
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: TARGET_USER_ID },
        data: { password: expect.any(String) },
      });
      expect(mockTokenBlacklistService.blacklistUser).toHaveBeenCalledWith(
        TARGET_USER_ID,
        expect.any(Date),
      );
    });

    it('prevents resetting current logged-in user', async () => {
      await request(app.getHttpServer())
        .put('/users/operator-1/reset-password')
        .set('x-user-role', UserRole.SYSTEM_ADMIN)
        .expect(400);

      expect(mockPrismaService.user.findUnique).not.toHaveBeenCalled();
    });
  });
});
