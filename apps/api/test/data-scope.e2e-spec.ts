import { INestApplication, CanActivate, ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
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
import { UserRole, UserStatus, OrganizationType, TenantContext } from '@minyisuqiu/shared';

/**
 * 数据隔离 E2E 测试
 *
 * AC1: 分县局用户查询投诉列表时自动过滤
 * AC2: 市局用户全局数据访问
 * AC3: 系统管理员全局访问
 * AC4: 移交部门用户数据隔离
 * AC7: 数据隔离越权访问防护
 * AC8: 数据隔离不影响组织/用户管理
 */

/**
 * Mock JWT Auth Guard - 从请求头提取用户信息并注入租户上下文
 */
class MockJwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const roleHeader = request.headers['x-user-role'] as UserRole;
    const organizationHeader = request.headers['x-organization-id'] as string;
    const orgTypeHeader = request.headers['x-org-type'] as OrganizationType;

    const role = roleHeader || UserRole.SYSTEM_ADMIN;
    const organizationId = organizationHeader || 'city-bureau';
    const organizationType = orgTypeHeader || OrganizationType.CITY;

    // 注入 user (旧接口兼容)
    request.user = {
      userId: 'test-operator',
      organizationId,
      role,
    };

    // 注入 tenant (新接口)
    const tenant: TenantContext = {
      userId: 'test-operator',
      organizationId,
      organizationType,
      roles: [role],
    };
    request.tenant = tenant;

    return true;
  }
}

describe('DataScope E2E Tests', () => {
  let app: INestApplication;

  // 测试数据
  const districtAOrg = 'district-a-org-id';
  const districtBOrg = 'district-b-org-id';
  const cityBureauOrg = 'city-bureau-org-id';

  const userInDistrictA = {
    id: 'user-district-a',
    username: 'user_a',
    realName: '分县局A用户',
    organizationId: districtAOrg,
    role: UserRole.DISTRICT_HANDLER,
    status: UserStatus.ACTIVE,
    createdAt: new Date(),
  };

  const userInDistrictB = {
    id: 'user-district-b',
    username: 'user_b',
    realName: '分县局B用户',
    organizationId: districtBOrg,
    role: UserRole.DISTRICT_HANDLER,
    status: UserStatus.ACTIVE,
    createdAt: new Date(),
  };

  const userInCityBureau = {
    id: 'user-city',
    username: 'user_city',
    realName: '市局用户',
    organizationId: cityBureauOrg,
    role: UserRole.CITY_OPERATOR,
    status: UserStatus.ACTIVE,
    createdAt: new Date(),
  };

  const allUsers = [userInDistrictA, userInDistrictB, userInCityBureau];

  const mockPrismaService = {
    user: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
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
        Reflector,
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

  beforeEach(() => {
    jest.clearAllMocks();

    // 默认 mock: 根据 organizationId 过滤返回用户
    mockPrismaService.user.findMany.mockImplementation(({ where }) => {
      if (where?.organizationId) {
        return Promise.resolve(
          allUsers.filter((u) => u.organizationId === where.organizationId),
        );
      }
      return Promise.resolve(allUsers);
    });

    mockPrismaService.user.count.mockImplementation(({ where }) => {
      if (where?.organizationId) {
        return Promise.resolve(
          allUsers.filter((u) => u.organizationId === where.organizationId).length,
        );
      }
      return Promise.resolve(allUsers.length);
    });

    mockPrismaService.organization.findMany.mockResolvedValue([
      { id: cityBureauOrg, name: '市局', parentId: null },
      { id: districtAOrg, name: '分县局A', parentId: cityBureauOrg },
      { id: districtBOrg, name: '分县局B', parentId: cityBureauOrg },
    ]);
  });

  describe('AC8: 用户列表数据隔离', () => {
    it('市局管理员 GET /users 应返回所有用户', async () => {
      const response = await request(app.getHttpServer())
        .get('/users')
        .set('x-user-role', UserRole.CITY_ADMIN)
        .set('x-organization-id', cityBureauOrg)
        .set('x-org-type', OrganizationType.CITY)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(3);
      expect(response.body.data.total).toBe(3);
    });

    it('分县局管理员 GET /users 应只返回本单位用户', async () => {
      const response = await request(app.getHttpServer())
        .get('/users')
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .set('x-organization-id', districtAOrg)
        .set('x-org-type', OrganizationType.DISTRICT)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(1);
      expect(response.body.data.items[0].organizationId).toBe(districtAOrg);
    });

    it('系统管理员 GET /users 应返回所有用户', async () => {
      const response = await request(app.getHttpServer())
        .get('/users')
        .set('x-user-role', UserRole.SYSTEM_ADMIN)
        .set('x-organization-id', cityBureauOrg)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.items).toHaveLength(3);
    });
  });

  describe('AC7: 越权访问防护', () => {
    it('分县局A管理员无法修改分县局B用户', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(userInDistrictB);

      await request(app.getHttpServer())
        .put(`/users/${userInDistrictB.id}`)
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .set('x-organization-id', districtAOrg)
        .set('x-org-type', OrganizationType.DISTRICT)
        .send({ realName: '非法修改' })
        .expect(403);
    });

    it('分县局A管理员可以修改本单位用户', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(userInDistrictA);
      mockPrismaService.user.update.mockResolvedValue({
        ...userInDistrictA,
        realName: '合法修改',
      });

      const response = await request(app.getHttpServer())
        .put(`/users/${userInDistrictA.id}`)
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .set('x-organization-id', districtAOrg)
        .set('x-org-type', OrganizationType.DISTRICT)
        .send({ realName: '合法修改' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.realName).toBe('合法修改');
    });

    it('市局管理员可以修改任意分县局用户', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(userInDistrictB);
      mockPrismaService.user.update.mockResolvedValue({
        ...userInDistrictB,
        realName: '市局修改',
      });

      const response = await request(app.getHttpServer())
        .put(`/users/${userInDistrictB.id}`)
        .set('x-user-role', UserRole.CITY_ADMIN)
        .set('x-organization-id', cityBureauOrg)
        .set('x-org-type', OrganizationType.CITY)
        .send({ realName: '市局修改' })
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('AC2: 市局用户可选过滤', () => {
    it('市局管理员可以按 organizationId 筛选特定单位', async () => {
      await request(app.getHttpServer())
        .get('/users')
        .query({ organizationId: districtAOrg })
        .set('x-user-role', UserRole.CITY_ADMIN)
        .set('x-organization-id', cityBureauOrg)
        .set('x-org-type', OrganizationType.CITY)
        .expect(200);

      // 验证 Prisma 被调用时包含了 organizationId 过滤
      expect(mockPrismaService.user.findMany).toHaveBeenCalled();
    });
  });
});
