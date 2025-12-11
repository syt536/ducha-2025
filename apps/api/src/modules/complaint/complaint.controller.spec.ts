import { ComplaintController } from './complaint.controller';
import { ComplaintService } from './complaint.service';
import {
  OrganizationType,
  TenantContext,
  UserRole,
  ComplaintCategory,
  ComplaintChannel,
  ComplaintStatus,
} from '@minyisuqiu/shared';

describe('ComplaintController', () => {
  let controller: ComplaintController;
  let service: jest.Mocked<ComplaintService>;
  const tenant: TenantContext = {
    userId: 'user-1',
    organizationId: 'org-city',
    organizationType: OrganizationType.CITY,
    roles: [UserRole.CITY_ADMIN],
  };

  beforeEach(() => {
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
    } as unknown as jest.Mocked<ComplaintService>;
    const extensionService = { create: jest.fn() } as any;
    const dispatchRecommendationService = { getRecommendation: jest.fn() } as any;
    controller = new ComplaintController(service as ComplaintService, extensionService, dispatchRecommendationService);
  });

  it('wraps ComplaintService.create results with metadata', async () => {
    const payload = {
      complainantName: '张三',
      complainantPhone: '13800138000',
      channel: ComplaintChannel.PHONE,
      category: ComplaintCategory.TRAFFIC,
      content: '测试内容',
      location: '铁东区',
    };
    const created = { id: 'complaint-1', complaintNo: 'TS202512030001' } as any;
    service.create.mockResolvedValue(created);

    const response = await controller.create(tenant, payload as any);

    expect(service.create).toHaveBeenCalledWith(tenant, payload);
    expect(response).toEqual({
      success: true,
      data: created,
      message: '投诉登记成功',
    });
  });

  it('returns a structured error when tenant context is missing for list query', async () => {
    const response = await controller.findAll(undefined, {} as any);

    expect(response.success).toBe(false);
    expect(response.error).toEqual({
      code: 'UNAUTHORIZED',
      message: '缺少租户上下文',
    });
    expect(service.findAll).not.toHaveBeenCalled();
  });

  it('delegates findAll to ComplaintService with tenant-scoped query params', async () => {
    const query = { page: 2, status: 'REGISTERED' } as any;
    const listResult = {
      items: [{
        id: 'complaint-1',
        slaInfo: null,
        createdBy: { id: 'user-1', realName: '张三' },
        assignedOrg: { id: 'org-1', name: '市局' },
        transferredOrg: null,
        assignedOrgId: 'org-1',
        transferredOrgId: null,
        complaintNo: 'TS202512010001',
        channel: ComplaintChannel.PHONE,
        category: ComplaintCategory.TRAFFIC,
        location: '铁东区',
        content: '测试内容',
        complainantName: '张三',
        complainantPhone: '13800138000',
        complainantIdCard: null,
        status: ComplaintStatus.REGISTERED,
        handlingProcess: null,
        conclusion: null,
        satisfactionSuggestion: null,
        transferReason: null,
        transferFeedbackContent: null,
        dispatchedAt: null,
        deadline: null,
        completedAt: null,
        satisfaction: null,
        isOverdue: false,
        createdById: 'user-1',
        createdAt: new Date(),
        updatedAt: new Date(),
      }],
      total: 1,
      page: 2,
      pageSize: 20,
      totalPages: 1,
    };
    service.findAll.mockResolvedValue(listResult);

    const response = await controller.findAll(tenant, query);

    expect(service.findAll).toHaveBeenCalledWith(tenant, query);
    expect(response).toEqual({
      success: true,
      data: listResult,
    });
  });
});
