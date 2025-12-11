import { INestApplication, CanActivate, ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { UserController } from '../src/modules/user/user.controller';
import { UserService } from '../src/modules/user/user.service';
import { JwtAuthGuard } from '../src/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../src/modules/auth/guards/roles.guard';
import { UserRole } from '@minyisuqiu/shared';
import { DataScopeGuard } from '../src/common/guards/data-scope.guard';

class MockJwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const roleHeader = req.headers['x-user-role'];
    const resolvedRole = typeof roleHeader === 'string' ? (roleHeader as UserRole) : UserRole.DISTRICT_HANDLER;
    req.user = {
      userId: 'test-user',
      organizationId: 'org-1',
      role: resolvedRole,
    };
    return true;
  }
}

describe('RBAC real controller integration (e2e)', () => {
  let app: INestApplication;

  const userServiceMock = {
    create: jest.fn(),
    findAll: jest.fn(),
    getMeta: jest.fn(),
    update: jest.fn(),
    forceLogout: jest.fn(),
    resetPassword: jest.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        RolesGuard,
        DataScopeGuard,
        {
          provide: UserService,
          useValue: userServiceMock,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(MockJwtAuthGuard)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows privileged roles to create users', async () => {
    const payload = {
      username: 'demo',
      password: 'Password123!',
      realName: '测试',
      organizationId: 'org-1',
      role: UserRole.CITY_OPERATOR,
    };
    userServiceMock.create.mockResolvedValue({
      id: 'user-1',
      ...payload,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    });

    const response = await request(app.getHttpServer())
      .post('/users')
      .set('x-user-role', UserRole.SYSTEM_ADMIN)
      .send(payload)
      .expect(201);

    expect(response.body.success).toBe(true);
    expect(userServiceMock.create).toHaveBeenCalledTimes(1);
  });

  it('denies roles that are not permitted by @Roles metadata', async () => {
    const payload = {
      username: 'demo',
      password: 'Password123!',
      realName: '测试',
      organizationId: 'org-1',
      role: UserRole.CITY_OPERATOR,
    };

    await request(app.getHttpServer())
      .post('/users')
      .set('x-user-role', UserRole.DISTRICT_HANDLER)
      .send(payload)
      .expect(403);

    expect(userServiceMock.create).not.toHaveBeenCalled();
  });

  it('lists users with pagination and filters applied', async () => {
    userServiceMock.findAll.mockResolvedValue({
      items: [
        {
          id: 'user-1',
          username: 'demo',
          realName: '测试',
          organizationId: 'org-1',
          role: UserRole.CITY_OPERATOR,
          status: 'ACTIVE',
          createdAt: new Date().toISOString(),
        },
      ],
      total: 1,
      page: 2,
      pageSize: 10,
    });

    const response = await request(app.getHttpServer())
      .get('/users')
      .query({ page: 2, pageSize: 10, role: UserRole.CITY_OPERATOR })
      .set('x-user-role', UserRole.SYSTEM_ADMIN)
      .expect(200);

    expect(response.body.data.page).toBe(2);
    expect(userServiceMock.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'test-user' }),
      expect.objectContaining({ page: 2, pageSize: 10, role: UserRole.CITY_OPERATOR }),
    );
  });

  it('rejects invalid pagination input', async () => {
    await request(app.getHttpServer())
      .get('/users')
      .query({ page: 0 })
      .set('x-user-role', UserRole.SYSTEM_ADMIN)
      .expect(400);

    expect(userServiceMock.findAll).not.toHaveBeenCalled();
  });
});
