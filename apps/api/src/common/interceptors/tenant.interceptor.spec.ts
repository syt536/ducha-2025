import { ExecutionContext, CallHandler } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { of } from 'rxjs';
import { TenantInterceptor } from './tenant.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationType, UserRole } from '@minyisuqiu/shared';

describe('TenantInterceptor', () => {
  let interceptor: TenantInterceptor;

  const mockPrismaService = {
    organization: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantInterceptor,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    interceptor = module.get<TenantInterceptor>(TenantInterceptor);
    jest.clearAllMocks();
  });

  const createMockContext = (user?: unknown): ExecutionContext => {
    const request = { user, tenant: undefined };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  };

  const createMockCallHandler = (): CallHandler => ({
    handle: () => of({}),
  });

  describe('intercept', () => {
    it('应该跳过未认证请求', async () => {
      const context = createMockContext(undefined);
      const handler = createMockCallHandler();

      const result = await interceptor.intercept(context, handler);

      expect(result).toBeDefined();
      expect(mockPrismaService.organization.findUnique).not.toHaveBeenCalled();
    });

    it('应该为已认证用户注入租户上下文', async () => {
      const user = {
        userId: 'user-123',
        organizationId: 'org-456',
        role: UserRole.DISTRICT_ADMIN,
      };

      mockPrismaService.organization.findUnique.mockResolvedValue({
        id: 'org-456',
        type: OrganizationType.DISTRICT,
      });

      const context = createMockContext(user);
      const request = context.switchToHttp().getRequest();
      const handler = createMockCallHandler();

      await interceptor.intercept(context, handler);

      expect(request.tenant).toEqual({
        userId: 'user-123',
        organizationId: 'org-456',
        organizationType: OrganizationType.DISTRICT,
        roles: [UserRole.DISTRICT_ADMIN],
      });
    });

    it('应该处理组织不存在的情况并使用默认值', async () => {
      const user = {
        userId: 'user-123',
        organizationId: 'org-nonexistent',
        role: UserRole.CITY_ADMIN,
      };

      mockPrismaService.organization.findUnique.mockResolvedValue(null);

      const context = createMockContext(user);
      const request = context.switchToHttp().getRequest();
      const handler = createMockCallHandler();

      await interceptor.intercept(context, handler);

      expect(request.tenant).toEqual({
        userId: 'user-123',
        organizationId: 'org-nonexistent',
        organizationType: 'CITY', // 默认值
        roles: [UserRole.CITY_ADMIN],
      });
    });

    it('应该为系统管理员正确注入租户上下文', async () => {
      const user = {
        userId: 'admin-123',
        organizationId: 'org-city',
        role: UserRole.SYSTEM_ADMIN,
      };

      mockPrismaService.organization.findUnique.mockResolvedValue({
        id: 'org-city',
        type: OrganizationType.CITY,
      });

      const context = createMockContext(user);
      const request = context.switchToHttp().getRequest();
      const handler = createMockCallHandler();

      await interceptor.intercept(context, handler);

      expect(request.tenant).toEqual({
        userId: 'admin-123',
        organizationId: 'org-city',
        organizationType: OrganizationType.CITY,
        roles: [UserRole.SYSTEM_ADMIN],
      });
    });

    it('应该为移交部门用户正确注入租户上下文', async () => {
      const user = {
        userId: 'transfer-user',
        organizationId: 'org-transfer',
        role: UserRole.TRANSFER_HANDLER,
      };

      mockPrismaService.organization.findUnique.mockResolvedValue({
        id: 'org-transfer',
        type: OrganizationType.TRANSFER,
      });

      const context = createMockContext(user);
      const request = context.switchToHttp().getRequest();
      const handler = createMockCallHandler();

      await interceptor.intercept(context, handler);

      expect(request.tenant).toEqual({
        userId: 'transfer-user',
        organizationId: 'org-transfer',
        organizationType: OrganizationType.TRANSFER,
        roles: [UserRole.TRANSFER_HANDLER],
      });
    });
  });
});
