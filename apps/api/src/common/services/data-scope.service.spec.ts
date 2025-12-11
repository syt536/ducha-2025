import { Test, TestingModule } from '@nestjs/testing';
import { DataScopeService } from './data-scope.service';
import { OrganizationType, UserRole, TenantContext } from '@minyisuqiu/shared';

describe('DataScopeService', () => {
  let service: DataScopeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [DataScopeService],
    }).compile();

    service = module.get<DataScopeService>(DataScopeService);
  });

  const createTenant = (
    role: UserRole,
    orgId = 'org-123',
    orgType = OrganizationType.DISTRICT,
  ): TenantContext => ({
    userId: 'user-123',
    organizationId: orgId,
    organizationType: orgType,
    roles: [role],
  });

  describe('buildWhereClause', () => {
    describe('无租户上下文', () => {
      it('应该返回原始 WHERE 条件', () => {
        const baseWhere = { status: 'ACTIVE' };

        const result = service.buildWhereClause(undefined, baseWhere);

        expect(result).toEqual({ status: 'ACTIVE' });
      });
    });

    describe('系统管理员 (AC3)', () => {
      it('不应添加数据隔离条件', () => {
        const tenant = createTenant(UserRole.SYSTEM_ADMIN);
        const baseWhere = { status: 'ACTIVE' };

        const result = service.buildWhereClause(tenant, baseWhere);

        expect(result).toEqual({ status: 'ACTIVE' });
        expect(result).not.toHaveProperty('organizationId');
      });
    });

    describe('市局管理员 (AC2)', () => {
      it('不应添加数据隔离条件', () => {
        const tenant = createTenant(UserRole.CITY_ADMIN);
        const baseWhere = { category: 'TRAFFIC' };

        const result = service.buildWhereClause(tenant, baseWhere, 'assignedOrgId');

        expect(result).toEqual({ category: 'TRAFFIC' });
        expect(result).not.toHaveProperty('assignedOrgId');
      });
    });

    describe('市局操作员 (AC2)', () => {
      it('不应添加数据隔离条件', () => {
        const tenant = createTenant(UserRole.CITY_OPERATOR);
        const baseWhere = {};

        const result = service.buildWhereClause(tenant, baseWhere);

        expect(result).toEqual({});
      });
    });

    describe('分县局管理员 (AC1)', () => {
      it('应该添加 organizationId 过滤条件（默认字段）', () => {
        const tenant = createTenant(UserRole.DISTRICT_ADMIN, 'district-1');
        const baseWhere = { status: 'ACTIVE' };

        const result = service.buildWhereClause(tenant, baseWhere);

        expect(result).toEqual({
          status: 'ACTIVE',
          organizationId: 'district-1',
        });
      });

      it('应该使用指定的字段名', () => {
        const tenant = createTenant(UserRole.DISTRICT_ADMIN, 'district-2');
        const baseWhere = { status: 'PROCESSING' };

        const result = service.buildWhereClause(tenant, baseWhere, 'assignedOrgId');

        expect(result).toEqual({
          status: 'PROCESSING',
          assignedOrgId: 'district-2',
        });
      });
    });

    describe('分县局经办人 (AC1)', () => {
      it('应该添加数据隔离条件', () => {
        const tenant = createTenant(UserRole.DISTRICT_HANDLER, 'district-3');
        const baseWhere = {};

        const result = service.buildWhereClause(tenant, baseWhere, 'assignedOrgId');

        expect(result).toEqual({ assignedOrgId: 'district-3' });
      });
    });

    describe('移交部门经办人 (AC4)', () => {
      it('应该自动使用 transferredOrgId', () => {
        const tenant = createTenant(
          UserRole.TRANSFER_HANDLER,
          'transfer-dept-1',
          OrganizationType.TRANSFER,
        );
        const baseWhere = { status: 'TRANSFERRED' };

        // 即使指定了 assignedOrgId，移交部门也应该使用 transferredOrgId
        const result = service.buildWhereClause(tenant, baseWhere, 'assignedOrgId');

        expect(result).toEqual({
          status: 'TRANSFERRED',
          transferredOrgId: 'transfer-dept-1',
        });
      });
    });

    describe('边界条件', () => {
      it('应该处理空的基础 WHERE 条件', () => {
        const tenant = createTenant(UserRole.DISTRICT_ADMIN, 'org-empty');

        const result = service.buildWhereClause(tenant, {});

        expect(result).toEqual({ organizationId: 'org-empty' });
      });

      it('应该保留复杂的基础 WHERE 条件', () => {
        const tenant = createTenant(UserRole.DISTRICT_HANDLER, 'org-complex');
        const baseWhere = {
          status: 'PROCESSING',
          category: 'TRAFFIC',
          isOverdue: false,
        };

        const result = service.buildWhereClause(tenant, baseWhere, 'assignedOrgId');

        expect(result).toEqual({
          status: 'PROCESSING',
          category: 'TRAFFIC',
          isOverdue: false,
          assignedOrgId: 'org-complex',
        });
      });
    });
  });

  describe('hasGlobalAccess', () => {
    it('系统管理员应该有全局访问权限', () => {
      const tenant = createTenant(UserRole.SYSTEM_ADMIN);
      expect(service.hasGlobalAccess(tenant)).toBe(true);
    });

    it('市局管理员应该有全局访问权限', () => {
      const tenant = createTenant(UserRole.CITY_ADMIN);
      expect(service.hasGlobalAccess(tenant)).toBe(true);
    });

    it('市局操作员应该有全局访问权限', () => {
      const tenant = createTenant(UserRole.CITY_OPERATOR);
      expect(service.hasGlobalAccess(tenant)).toBe(true);
    });

    it('分县局管理员不应该有全局访问权限', () => {
      const tenant = createTenant(UserRole.DISTRICT_ADMIN);
      expect(service.hasGlobalAccess(tenant)).toBe(false);
    });

    it('分县局经办人不应该有全局访问权限', () => {
      const tenant = createTenant(UserRole.DISTRICT_HANDLER);
      expect(service.hasGlobalAccess(tenant)).toBe(false);
    });

    it('移交部门经办人不应该有全局访问权限', () => {
      const tenant = createTenant(UserRole.TRANSFER_HANDLER);
      expect(service.hasGlobalAccess(tenant)).toBe(false);
    });

    it('无租户上下文应该返回 false', () => {
      expect(service.hasGlobalAccess(undefined)).toBe(false);
    });
  });

  describe('isTransferDepartment', () => {
    it('移交部门经办人应该返回 true', () => {
      const tenant = createTenant(UserRole.TRANSFER_HANDLER);
      expect(service.isTransferDepartment(tenant)).toBe(true);
    });

    it('其他角色应该返回 false', () => {
      expect(service.isTransferDepartment(createTenant(UserRole.DISTRICT_ADMIN))).toBe(false);
      expect(service.isTransferDepartment(createTenant(UserRole.CITY_ADMIN))).toBe(false);
      expect(service.isTransferDepartment(createTenant(UserRole.SYSTEM_ADMIN))).toBe(false);
    });

    it('无租户上下文应该返回 false', () => {
      expect(service.isTransferDepartment(undefined)).toBe(false);
    });
  });

  describe('isDistrictLevel', () => {
    it('分县局管理员应该返回 true', () => {
      const tenant = createTenant(UserRole.DISTRICT_ADMIN);
      expect(service.isDistrictLevel(tenant)).toBe(true);
    });

    it('分县局经办人应该返回 true', () => {
      const tenant = createTenant(UserRole.DISTRICT_HANDLER);
      expect(service.isDistrictLevel(tenant)).toBe(true);
    });

    it('其他角色应该返回 false', () => {
      expect(service.isDistrictLevel(createTenant(UserRole.CITY_ADMIN))).toBe(false);
      expect(service.isDistrictLevel(createTenant(UserRole.TRANSFER_HANDLER))).toBe(false);
    });

    it('无租户上下文应该返回 false', () => {
      expect(service.isDistrictLevel(undefined)).toBe(false);
    });
  });
});
