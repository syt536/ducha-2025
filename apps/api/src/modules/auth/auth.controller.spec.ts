import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { UserRole, UserStatus, OrganizationType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../../app.module';
import { PrismaService } from '../../prisma/prisma.service';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';

describe('AuthController (integration)', () => {
  let app: INestApplication;
  const prismaMock = {
    user: {
      findUnique: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]), // Mock for OrganizationTreeCacheService
    },
  };
  let hashedPassword: string;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-secret';
    process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '8h';
    hashedPassword = await bcrypt.hash('password', 6);
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterEach(() => {
    prismaMock.user.findUnique.mockReset();
    prismaMock.organization.findUnique.mockReset();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('logs in successfully with correct credentials', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      username: 'city-admin',
      password: hashedPassword,
      organizationId: 'org-1',
      status: UserStatus.ACTIVE,
      role: UserRole.CITY_ADMIN,
    });

    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'city-admin', password: 'password' })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.accessToken).toBeDefined();
    expect(response.body.data.expiresIn).toBe('8h');
  });

  it('rejects invalid credentials', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-2',
      username: 'city-admin',
      password: hashedPassword,
      organizationId: 'org-1',
      status: UserStatus.ACTIVE,
      role: UserRole.CITY_ADMIN,
    });

    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'city-admin', password: 'wrongpass' })
      .expect(401);

    expect(response.body.success).toBe(false);
    expect(response.body.error.message).toBe('用户名或密码错误');
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns user profile for protected route', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-3',
      username: 'city-admin',
      password: hashedPassword,
      organizationId: 'org-1',
      status: UserStatus.ACTIVE,
      role: UserRole.CITY_ADMIN,
    });

    // Mock organization lookup for TenantInterceptor
    prismaMock.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      type: OrganizationType.CITY,
    });

    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'city-admin', password: 'password' })
      .expect(200);

    const token = login.body.data.accessToken;

    const profile = await request(app.getHttpServer())
      .get('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(profile.body.success).toBe(true);
    expect(profile.body.data.userId).toBe('user-3');
    expect(profile.body.data.role).toEqual(UserRole.CITY_ADMIN);
  });
});
