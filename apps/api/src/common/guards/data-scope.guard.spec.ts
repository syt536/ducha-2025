import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { DataScopeGuard } from './data-scope.guard';
import { OrganizationType, UserRole, TenantContext } from '@minyisuqiu/shared';

describe('DataScopeGuard', () => {
  let guard: DataScopeGuard;
  let reflector: Reflector;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DataScopeGuard, Reflector],
    }).compile();

    guard = module.get<DataScopeGuard>(DataScopeGuard);
    reflector = module.get<Reflector>(Reflector);
    jest.clearAllMocks();
  });

  const createMockContext = (tenant?: TenantContext): ExecutionContext => {
    const request = { tenant, dataScope: undefined };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => ({}),
    } as unknown as ExecutionContext;
  };

  const createTenant = (role: UserRole, orgId = 'org-123'): TenantContext => ({
    userId: 'user-123',
    organizationId: orgId,
    organizationType: OrganizationType.DISTRICT,
    roles: [role],
  });

  describe('canActivate', () => {
    describe('无租户信息', () => {
      it('应该允许请求通过且不启用数据隔离', () => {
        const context = createMockContext(undefined);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({ requiresIsolation: false });
      });
    });

    describe('无 @DataScope 装饰器', () => {
      it('应该允许请求通过且不启用数据隔离', () => {
        jest.spyOn(reflector, 'get').mockReturnValue(undefined);
        const tenant = createTenant(UserRole.DISTRICT_ADMIN);
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({ requiresIsolation: false });
      });
    });

    describe('系统管理员角色 (AC3)', () => {
      it('系统管理员应该有全局访问权限', () => {
        jest.spyOn(reflector, 'get').mockReturnValue({ field: 'organizationId' });
        const tenant = createTenant(UserRole.SYSTEM_ADMIN);
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({ requiresIsolation: false });
      });
    });

    describe('市局角色 (AC2)', () => {
      it('市局管理员应该有全局访问权限', () => {
        jest.spyOn(reflector, 'get').mockReturnValue({ field: 'organizationId' });
        const tenant = createTenant(UserRole.CITY_ADMIN);
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({ requiresIsolation: false });
      });

      it('市局操作员应该有全局访问权限', () => {
        jest.spyOn(reflector, 'get').mockReturnValue({ field: 'assignedOrgId' });
        const tenant = createTenant(UserRole.CITY_OPERATOR);
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({ requiresIsolation: false });
      });
    });

    describe('分县局角色 (AC1, AC6)', () => {
      it('分县局管理员应该注入 organizationId 过滤', () => {
        jest.spyOn(reflector, 'get').mockReturnValue({ field: 'organizationId' });
        const tenant = createTenant(UserRole.DISTRICT_ADMIN, 'district-org-1');
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({
          requiresIsolation: true,
          field: 'organizationId',
          value: 'district-org-1',
        });
      });

      it('分县局经办人访问投诉列表应该使用 assignedOrgId', () => {
        jest.spyOn(reflector, 'get').mockReturnValue({ field: 'assignedOrgId' });
        const tenant = createTenant(UserRole.DISTRICT_HANDLER, 'district-org-2');
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({
          requiresIsolation: true,
          field: 'assignedOrgId',
          value: 'district-org-2',
        });
      });
    });

    describe('移交部门角色 (AC4)', () => {
      it('移交部门经办人应该使用 transferredOrgId 过滤', () => {
        jest.spyOn(reflector, 'get').mockReturnValue({ field: 'assignedOrgId' });
        const tenant: TenantContext = {
          userId: 'transfer-user',
          organizationId: 'transfer-org-1',
          organizationType: OrganizationType.TRANSFER,
          roles: [UserRole.TRANSFER_HANDLER],
        };
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({
          requiresIsolation: true,
          field: 'transferredOrgId', // 自动覆盖为 transferredOrgId
          value: 'transfer-org-1',
        });
      });
    });

    describe('默认字段', () => {
      it('未指定字段时应使用 organizationId 作为默认值', () => {
        jest.spyOn(reflector, 'get').mockReturnValue({}); // 空对象，无 field
        const tenant = createTenant(UserRole.DISTRICT_ADMIN, 'district-org-3');
        const context = createMockContext(tenant);
        const request = context.switchToHttp().getRequest();

        const result = guard.canActivate(context);

        expect(result).toBe(true);
        expect(request.dataScope).toEqual({
          requiresIsolation: true,
          field: 'organizationId',
          value: 'district-org-3',
        });
      });
    });
  });
});
