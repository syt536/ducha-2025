import { CanActivate, ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { ComplaintController } from '../src/modules/complaint/complaint.controller';
import { ComplaintService } from '../src/modules/complaint/complaint.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/modules/audit/audit.service';
import { DataScopeService } from '../src/common/services/data-scope.service';
import { JwtAuthGuard } from '../src/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../src/modules/auth/guards/roles.guard';
import { OrganizationType, UserRole } from '@minyisuqiu/shared';
import { WorkflowService } from '../src/modules/workflow/workflow.service';
import { DispatchRecommendationService } from '../src/modules/workflow/dispatch-recommendation.service';
import { NotificationService } from '../src/modules/notification/notification.service';
import { SlaService } from '../src/modules/workflow/sla.service';

class MockJwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const roleHeader = request.headers['x-user-role'];
    const organizationHeader = request.headers['x-organization-id'];
    const role =
      typeof roleHeader === 'string' && roleHeader.length > 0
        ? (roleHeader as UserRole)
        : UserRole.CITY_ADMIN;
    const organizationId =
      typeof organizationHeader === 'string' && organizationHeader.length > 0
        ? organizationHeader
        : 'org-city';

    request.user = {
      userId: 'city-agent',
      organizationId,
      role,
    };

    const tenantMissing = request.headers['x-tenant-missing'] === 'true';
    if (!tenantMissing) {
      const organizationType = role === UserRole.DISTRICT_ADMIN || role === UserRole.DISTRICT_HANDLER
        ? OrganizationType.DISTRICT
        : OrganizationType.CITY;
      request.tenant = {
        userId: request.user.userId,
        organizationId,
        organizationType,
        roles: [role],
      };
    } else {
      request.tenant = undefined;
    }

    return true;
  }
}

describe('ComplaintController (e2e)', () => {
  let app: INestApplication;
  const txMock = {
    complaint: {
      count: jest.fn(),
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    workflowLog: {
      create: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
  };
  const prismaMock = {
    $transaction: jest.fn(),
    complaint: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
  };

  const auditServiceMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  const dispatchRecommendationServiceMock = {
    recommendOrganization: jest.fn(),
  };

  const slaServiceMock = {
    calculateDeadline: jest.fn().mockResolvedValue(new Date('2025-12-05T23:59:59.999Z')),
  };

  const notificationServiceMock = {
    notifyComplaintDispatched: jest.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ComplaintController],
      providers: [
        ComplaintService,
        DataScopeService,
        RolesGuard,
        WorkflowService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: AuditService, useValue: auditServiceMock },
        {
          provide: DispatchRecommendationService,
          useValue: dispatchRecommendationServiceMock,
        },
        { provide: SlaService, useValue: slaServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(MockJwtAuthGuard)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prismaMock.complaint.findMany.mockResolvedValue([]);
    prismaMock.complaint.count.mockResolvedValue(0);
    prismaMock.complaint.findFirst.mockResolvedValue(null);
  });

  beforeEach(() => {
    txMock.complaint.count.mockResolvedValue(0);
    const baseComplaint = {
      id: 'complaint-id',
      complainantName: '张三',
      complainantPhone: '13800138000',
      complainantIdCard: '123456789012345',
      location: '铁东区',
      content: '测试投诉内容，包含足够的文字。',
      status: 'REGISTERED',
      assignedOrgId: 'org-city',
      transferredOrgId: null,
      createdAt: new Date('2025-12-03T08:00:00.000Z'),
      channel: 'PHONE',
      category: 'TRAFFIC',
    };
    txMock.complaint.create.mockImplementation(async ({ data }) => ({
      ...baseComplaint,
      complaintNo: data.complaintNo,
      channel: data.channel,
      category: data.category,
    }));
    txMock.workflowLog.create.mockResolvedValue(undefined);
    prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));
    prismaMock.complaint.findMany.mockResolvedValue([
      {
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        complainantName: '张三',
        complainantPhone: '13800138000',
        content: '测试投诉内容',
        status: 'REGISTERED',
        assignedOrgId: 'org-city',
        transferredOrgId: null,
        createdAt: new Date('2025-12-03T08:00:00.000Z'),
        channel: 'PHONE',
        category: 'TRAFFIC',
        assignedOrg: { id: 'org-city', name: '公安局' },
        transferredOrg: null,
        createdBy: { id: 'city-agent', realName: '王警官' },
      },
    ]);
    prismaMock.complaint.count.mockResolvedValue(1);
    slaServiceMock.calculateDeadline.mockResolvedValue(new Date('2025-12-05T23:59:59.999Z'));
    notificationServiceMock.notifyComplaintDispatched.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /complaints', () => {
    const payload = {
      complainantName: '张三',
      complainantPhone: '13800138000',
      complainantIdCard: '123456789012345',
      channel: 'PHONE',
      category: 'TRAFFIC',
      location: '铁东区胜利路',
      content: '测试投诉详情内容，满足最小字数要求。',
    };

    it('creates a complaint when requester is city level user', async () => {
      const response = await request(app.getHttpServer())
        .post('/complaints')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(payload)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('投诉登记成功');
      expect(response.body.data.complaintNo).toMatch(/^TS\d{8}\d{4}$/);
      expect(response.body.data.status).toBe('REGISTERED');
      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(auditServiceMock.log).toHaveBeenCalledTimes(1);
    });

    it('rejects non city roles via RolesGuard', async () => {
      await request(app.getHttpServer())
        .post('/complaints')
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .send(payload)
        .expect(403);

      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('GET /complaints', () => {
    it('returns paginated complaints for city level users with filters applied', async () => {
      const response = await request(app.getHttpServer())
        .get('/complaints')
        .query({
          page: 2,
          pageSize: 10,
          status: 'REGISTERED',
          keyword: 'TS',
        })
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({
        items: expect.any(Array),
        total: 1,
        page: 2,
        pageSize: 10,
        totalPages: 1,
      });
      const findManyArgs = prismaMock.complaint.findMany.mock.calls[0][0];
      expect(findManyArgs.where).toEqual(
        expect.objectContaining({
          status: 'REGISTERED',
          OR: expect.any(Array),
        }),
      );
      expect(findManyArgs.where).not.toHaveProperty('assignedOrgId');
      expect(findManyArgs.orderBy).toEqual({ createdAt: 'desc' });
      expect(prismaMock.complaint.findMany).toHaveBeenCalledTimes(1);
    });

    it('supports explicit sorting by complaint number', async () => {
      await request(app.getHttpServer())
        .get('/complaints')
        .query({ sortBy: 'complaintNo', sortOrder: 'asc' })
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(200);

      const findManyArgs = prismaMock.complaint.findMany.mock.calls[0][0];
      expect(findManyArgs.orderBy).toEqual({ complaintNo: 'asc' });
    });

    it('restricts district users to their organization', async () => {
      await request(app.getHttpServer())
        .get('/complaints')
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .set('x-organization-id', 'org-district-1')
        .expect(200);

      const findManyArgs = prismaMock.complaint.findMany.mock.calls[0][0];
      expect(findManyArgs.where).toEqual(
        expect.objectContaining({
          assignedOrgId: 'org-district-1',
        }),
      );
      expect(prismaMock.complaint.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assignedOrgId: 'org-district-1',
          }),
        }),
      );
    });

    it('allows transfer handlers and filters by transferred organization', async () => {
      await request(app.getHttpServer())
        .get('/complaints')
        .set('x-user-role', UserRole.TRANSFER_HANDLER)
        .set('x-organization-id', 'org-transfer-1')
        .expect(200);

      const findManyArgs = prismaMock.complaint.findMany.mock.calls[0][0];
      expect(findManyArgs.where).toEqual(
        expect.objectContaining({
          transferredOrgId: 'org-transfer-1',
        }),
      );
      expect(prismaMock.complaint.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            transferredOrgId: 'org-transfer-1',
          }),
        }),
      );
    });

    it('returns structured error when tenant context is missing', async () => {
      const response = await request(app.getHttpServer())
        .get('/complaints')
        .set('x-tenant-missing', 'true')
        .expect(200);

      expect(response.body).toEqual({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: '缺少租户上下文',
        },
      });
      expect(prismaMock.complaint.findMany).not.toHaveBeenCalled();
    });
  });

  describe('GET /complaints/:id', () => {
    const detailRecord = {
      id: 'complaint-id',
      complaintNo: 'TS202512030001',
      complainantName: '张三',
      complainantPhone: '13800138000',
      complainantIdCard: '123456789012345',
      location: '铁东区',
      content: '测试投诉内容',
      status: 'REGISTERED',
      assignedOrgId: 'org-city',
      transferredOrgId: null,
      createdAt: new Date('2025-12-03T08:00:00.000Z'),
      dispatchedAt: new Date('2025-12-03T10:00:00.000Z'),
      completedAt: null,
      channel: 'PHONE',
      category: 'TRAFFIC',
      assignedOrg: { id: 'org-city', name: '公安局' },
      transferredOrg: null,
      createdBy: {
        id: 'city-agent',
        realName: '王警官',
        organization: { name: '市局民意感知中心' },
      },
      workflowLogs: [
        {
          id: 'log-1',
          fromStatus: 'REGISTERED',
          toStatus: 'ACCEPTED',
          action: '市局受理',
          comment: '备注说明',
          operatorId: 'city-agent',
          createdAt: new Date('2025-12-03T08:10:00.000Z'),
          operator: {
            id: 'city-agent',
            realName: '王警官',
            organization: { name: '市局民意感知中心' },
          },
        },
      ],
      attachments: [
        {
          id: 'att-1',
          fileName: 'evidence.jpg',
          fileType: 'image/jpeg',
          fileSize: 2048,
          filePath: 'uploads/evidence.jpg',
          uploaderId: 'city-agent',
          createdAt: new Date('2025-12-03T08:05:00.000Z'),
        },
      ],
    };

    beforeEach(() => {
      prismaMock.complaint.findFirst.mockReset();
    });

    it('returns complaint detail when user has access', async () => {
      prismaMock.complaint.findFirst.mockResolvedValue(detailRecord);

      const response = await request(app.getHttpServer())
        .get('/complaints/complaint-id')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.workflowLogs[0]).toEqual(
        expect.objectContaining({
          fromStatus: 'REGISTERED',
          toStatus: 'ACCEPTED',
          operator: expect.objectContaining({
            organizationName: '市局民意感知中心',
          }),
        }),
      );
      expect(response.body.data.attachments[0]).toEqual(
        expect.objectContaining({
          id: 'att-1',
          downloadUrl: expect.stringContaining('att-1'),
          uploadedAt: expect.any(String),
        }),
      );
    });

    it('returns 404 when record not found', async () => {
      prismaMock.complaint.findFirst.mockResolvedValue(null);

      await request(app.getHttpServer())
        .get('/complaints/missing-id')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(404);
    });

    it('applies organization scope for district roles', async () => {
      prismaMock.complaint.findFirst.mockResolvedValue(null);

      await request(app.getHttpServer())
        .get('/complaints/complaint-id')
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .set('x-organization-id', 'org-district-1')
        .expect(404);

      const whereClause = prismaMock.complaint.findFirst.mock.calls[0][0].where;
      expect(whereClause).toEqual(
        expect.objectContaining({
          id: 'complaint-id',
          assignedOrgId: 'org-district-1',
        }),
      );
    });
  });

  describe('PUT /complaints/:id/accept', () => {
    beforeEach(() => {
      txMock.complaint.findUnique.mockReset();
      txMock.complaint.updateMany.mockReset();
    });

    it('accepts complaint when user is city level and status is REGISTERED', async () => {
      const updatedComplaint = {
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        complainantName: '张三',
        complainantPhone: '13800138000',
        complainantIdCard: null,
        channel: 'PHONE',
        category: 'TRAFFIC',
        location: '铁东区',
        content: '测试投诉内容',
        status: 'ACCEPTED',
        assignedOrgId: 'org-city',
        transferredOrgId: null,
        createdAt: new Date('2025-12-03T08:00:00.000Z'),
      };

      txMock.complaint.findUnique
        .mockResolvedValueOnce({
          id: 'complaint-id',
          complaintNo: 'TS202512030001',
          status: 'REGISTERED',
          assignedOrgId: 'org-city',
        })
        .mockResolvedValue(updatedComplaint);
      txMock.complaint.updateMany.mockResolvedValue({ count: 1 });
      prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));

      const response = await request(app.getHttpServer())
        .put('/complaints/complaint-id/accept')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('受理成功');
      expect(response.body.data.status).toBe('ACCEPTED');
      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: 'complaint-id',
          fromStatus: 'REGISTERED',
          toStatus: 'ACCEPTED',
          action: '受理投诉',
          comment: '受理投诉',
        }),
      });
      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_ACCEPT',
          resourceId: 'complaint-id',
        }),
      );
    });

    it('rejects district users via RolesGuard', async () => {
      await request(app.getHttpServer())
        .put('/complaints/complaint-id/accept')
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .expect(403);

      expect(prismaMock.complaint.findUnique).not.toHaveBeenCalled();
    });

    it('returns 404 when complaint not found', async () => {
      txMock.complaint.findUnique.mockResolvedValueOnce(null);
      prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));

      await request(app.getHttpServer())
        .put('/complaints/missing-id/accept')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(404);
    });

    it('returns 400 when complaint status is not REGISTERED', async () => {
      txMock.complaint.findUnique.mockResolvedValueOnce({
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        status: 'ACCEPTED',
        assignedOrgId: 'org-city',
      });
      prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));

      await request(app.getHttpServer())
        .put('/complaints/complaint-id/accept')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(400);
    });
  });

  describe('GET /complaints/:id/recommend-org', () => {
    it('returns recommendation for city users and passes userId to service', async () => {
      dispatchRecommendationServiceMock.recommendOrganization.mockResolvedValueOnce({
        recommendedOrgId: 'org-hc',
        matchedKeyword: '海城',
        confidence: 100,
      });

      const response = await request(app.getHttpServer())
        .get('/complaints/complaint-id/recommend-org')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({
        recommendedOrgId: 'org-hc',
        matchedKeyword: '海城',
        confidence: 100,
      });
      expect(dispatchRecommendationServiceMock.recommendOrganization).toHaveBeenCalledWith(
        'complaint-id',
        'city-agent',
      );
    });

    it('denies non city roles via RolesGuard', async () => {
      await request(app.getHttpServer())
        .get('/complaints/complaint-id/recommend-org')
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .expect(403);

      expect(dispatchRecommendationServiceMock.recommendOrganization).not.toHaveBeenCalled();
    });
  });

  describe('PUT /complaints/:id/transfer', () => {
    const transferDept = {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: '督察部门',
      type: 'TRANSFER',
    };

    const transferPayload = {
      transferredOrgId: transferDept.id,
      reason: '此投诉涉及纪律问题，需由督察部门处理',
    };

    beforeEach(() => {
      prismaMock.complaint.findUnique.mockReset();
      prismaMock.organization.findUnique.mockReset();
      txMock.complaint.update.mockReset();
      txMock.workflowLog.create.mockReset();
      txMock.notification.create.mockReset();
    });

    it('transfers complaint when user is city level and status is REGISTERED', async () => {
      prismaMock.complaint.findUnique.mockResolvedValue({
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        status: 'REGISTERED',
        assignedOrgId: 'org-city',
      });

      prismaMock.organization.findUnique.mockResolvedValue(transferDept);

      const updatedComplaint = {
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        complainantName: '张三',
        complainantPhone: '13800138000',
        complainantIdCard: null,
        channel: 'PHONE',
        category: 'TRAFFIC',
        location: '铁东区',
        content: '测试投诉内容',
        status: 'TRANSFERRED',
        assignedOrgId: 'org-city',
        transferredOrgId: transferDept.id,
        transferReason: transferPayload.reason,
        createdAt: new Date('2025-12-03T08:00:00.000Z'),
        transferredOrg: transferDept,
      };

      txMock.complaint.update.mockResolvedValue(updatedComplaint);
      prismaMock.$transaction.mockImplementation(async (callback) => callback(txMock));

      const response = await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(transferPayload)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('已移交至督察部门');
      expect(response.body.data.status).toBe('TRANSFERRED');
      expect(response.body.data.transferredOrgId).toBe(transferDept.id);
      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(txMock.workflowLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          complaintId: 'complaint-id',
          fromStatus: 'REGISTERED',
          toStatus: 'TRANSFERRED',
          action: 'transfer',
          comment: expect.stringContaining('督察部门'),
        }),
      });
      expect(txMock.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: 'TRANSFER_RECEIVED',
          targetOrgId: transferDept.id,
          relatedId: 'complaint-id',
        }),
      });
      expect(auditServiceMock.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'COMPLAINT_TRANSFER',
          resourceId: 'complaint-id',
          details: expect.objectContaining({
            transferredOrgId: transferDept.id,
            transferReason: transferPayload.reason,
          }),
        }),
      );
    });

    it('rejects district users via RolesGuard', async () => {
      await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.DISTRICT_ADMIN)
        .send(transferPayload)
        .expect(403);

      expect(prismaMock.complaint.findUnique).not.toHaveBeenCalled();
    });

    it('returns 404 when complaint not found', async () => {
      prismaMock.complaint.findUnique.mockResolvedValue(null);

      await request(app.getHttpServer())
        .put('/complaints/missing-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(transferPayload)
        .expect(404);

      expect(prismaMock.organization.findUnique).not.toHaveBeenCalled();
    });

    it('returns 400 when complaint status is not REGISTERED', async () => {
      prismaMock.complaint.findUnique.mockResolvedValue({
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        status: 'ACCEPTED',
        assignedOrgId: 'org-city',
      });

      await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(transferPayload)
        .expect(400);

      expect(prismaMock.organization.findUnique).not.toHaveBeenCalled();
    });

    it('returns 400 when transfer department does not exist', async () => {
      prismaMock.complaint.findUnique.mockResolvedValue({
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        status: 'REGISTERED',
        assignedOrgId: 'org-city',
      });

      prismaMock.organization.findUnique.mockResolvedValue(null);

      await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(transferPayload)
        .expect(400);

      expect(txMock.complaint.update).not.toHaveBeenCalled();
    });

    it('returns 400 when organization type is not TRANSFER', async () => {
      prismaMock.complaint.findUnique.mockResolvedValue({
        id: 'complaint-id',
        complaintNo: 'TS202512030001',
        status: 'REGISTERED',
        assignedOrgId: 'org-city',
      });

      prismaMock.organization.findUnique.mockResolvedValue({
        ...transferDept,
        type: 'DISTRICT',
      });

      await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(transferPayload)
        .expect(400);

      expect(txMock.complaint.update).not.toHaveBeenCalled();
    });

    it('validates transfer reason minimum length', async () => {
      const shortReasonPayload = {
        transferredOrgId: transferDept.id,
        reason: '太短',
      };

      await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(shortReasonPayload)
        .expect(400);

      expect(prismaMock.complaint.findUnique).not.toHaveBeenCalled();
    });

    it('validates transfer reason maximum length', async () => {
      const longReasonPayload = {
        transferredOrgId: transferDept.id,
        reason: 'x'.repeat(501),
      };

      await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(longReasonPayload)
        .expect(400);

      expect(prismaMock.complaint.findUnique).not.toHaveBeenCalled();
    });

    it('validates transferredOrgId is required', async () => {
      const noOrgPayload = {
        reason: '此投诉涉及纪律问题，需由督察部门处理',
      };

      await request(app.getHttpServer())
        .put('/complaints/complaint-id/transfer')
        .set('x-user-role', UserRole.CITY_OPERATOR)
        .send(noOrgPayload)
        .expect(400);

      expect(prismaMock.complaint.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('PUT /complaints/batch-dispatch', () => {
    it('dispatches multiple complaints when all statuses are ACCEPTED', async () => {
      const organizationId = '11111111-1111-4111-8111-111111111111';
      const complaintIds = [
        '22222222-2222-4222-8222-222222222221',
        '22222222-2222-4222-8222-222222222222',
      ];

      prismaMock.organization.findUnique.mockResolvedValue({
        id: organizationId,
        name: '铁东分局',
        type: 'DISTRICT',
      } as any);
      txMock.complaint.findUnique
        .mockResolvedValueOnce({
          id: complaintIds[0],
          complaintNo: 'TS01',
          status: 'ACCEPTED',
        })
        .mockResolvedValueOnce({
          id: complaintIds[1],
          complaintNo: 'TS02',
          status: 'ACCEPTED',
        });

      const response = await request(app.getHttpServer())
        .put('/complaints/batch-dispatch')
        .set('x-user-role', UserRole.CITY_ADMIN)
        .send({
          complaintIds,
          organizationId,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual({
        successCount: 2,
        failedCount: 0,
        errors: [],
      });
      expect(txMock.complaint.update).toHaveBeenCalledTimes(2);
      expect(notificationServiceMock.notifyComplaintDispatched).toHaveBeenCalledTimes(2);
    });
  });
});
