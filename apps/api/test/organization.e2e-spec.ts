import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { OrganizationModule } from '../src/modules/organization/organization.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { OrganizationType, OrgStatus, UserRole } from '@minyisuqiu/shared';
import { JwtService } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../src/prisma/prisma.module';

describe('OrganizationController (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let adminToken: string;

  const mockPrismaService = {
    organization: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PrismaModule,
        OrganizationModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    jwtService = new JwtService({ secret: 'test-secret' });

    adminToken = jwtService.sign({
      sub: 'admin-user-id',
      userId: 'admin-user-id',
      organizationId: 'org-1',
      role: UserRole.SYSTEM_ADMIN,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /organizations', () => {
    it('returns organization list', async () => {
      const mockOrgs = [
        { id: '1', name: '市局', code: 'AS001', type: OrganizationType.CITY },
      ];
      mockPrismaService.organization.findMany.mockResolvedValue(mockOrgs);

      const response = await request(app.getHttpServer())
        .get('/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockOrgs);
    });
  });

  describe('GET /organizations/tree', () => {
    it('returns tree structure', async () => {
      const mockOrgs = [
        { id: '1', name: '市局', code: 'AS001', type: OrganizationType.CITY, parentId: null, sortOrder: 0, status: OrgStatus.ACTIVE, policeCount: null },
        { id: '2', name: '铁东', code: 'AS001-TD01', type: OrganizationType.DISTRICT, parentId: '1', sortOrder: 1, status: OrgStatus.ACTIVE, policeCount: null },
      ];
      mockPrismaService.organization.findMany.mockResolvedValue(mockOrgs);

      const response = await request(app.getHttpServer())
        .get('/organizations/tree')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data[0].name).toBe('市局');
      expect(response.body.data[0].children).toHaveLength(1);
    });
  });

  describe('POST /organizations', () => {
    it('creates organization with valid data', async () => {
      mockPrismaService.organization.findUnique.mockResolvedValue(null);
      mockPrismaService.organization.findMany.mockResolvedValue([]);
      mockPrismaService.organization.create.mockResolvedValue({
        id: '1',
        name: '市局',
        code: 'AS001',
        type: OrganizationType.CITY,
      });

      const response = await request(app.getHttpServer())
        .post('/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: '市局',
          type: OrganizationType.CITY,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('部门创建成功');
    });

    it('validates required fields', async () => {
      const response = await request(app.getHttpServer())
        .post('/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(response.body.error.message).toBeDefined();
    });
  });

  describe('PUT /organizations/:id', () => {
    it('updates organization', async () => {
      const existing = { id: '1', name: '市局', code: 'AS001', parentId: null };
      mockPrismaService.organization.findUnique.mockResolvedValue(existing);
      mockPrismaService.organization.update.mockResolvedValue({ ...existing, name: '新名称' });

      const response = await request(app.getHttpServer())
        .put('/organizations/1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: '新名称' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('新名称');
    });

    it('prevents disabling org with children', async () => {
      const existing = { id: '1', name: '市局', code: 'AS001', parentId: null };
      mockPrismaService.organization.findUnique.mockResolvedValue(existing);
      mockPrismaService.organization.count.mockResolvedValue(3);

      const response = await request(app.getHttpServer())
        .put('/organizations/1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: OrgStatus.DISABLED })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('BAD_REQUEST');
      expect(response.body.error.message).toBe('请先处理子部门');
    });
  });
});
