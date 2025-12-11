import { BadRequestException, NotFoundException } from '@nestjs/common';
import { OrganizationService } from './organization.service';
import { OrganizationType, OrgStatus } from '@minyisuqiu/shared';

describe('OrganizationService', () => {
  let service: OrganizationService;
  const prismaMock = {
    organization: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };
  const userServiceMock = {
    disableByOrganization: jest.fn(),
  };

  beforeEach(() => {
    service = new OrganizationService(prismaMock as unknown as any, userServiceMock as any);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('returns all organizations', async () => {
      const mockOrgs = [
        { id: '1', name: '市局', code: 'AS001', type: OrganizationType.CITY },
        { id: '2', name: '铁东分局', code: 'AS001-TD01', type: OrganizationType.DISTRICT },
      ];
      prismaMock.organization.findMany.mockResolvedValue(mockOrgs);

      const result = await service.findAll();

      expect(result).toEqual(mockOrgs);
      expect(prismaMock.organization.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
    });

    it('filters by type', async () => {
      prismaMock.organization.findMany.mockResolvedValue([]);

      await service.findAll({ type: OrganizationType.DISTRICT });

      expect(prismaMock.organization.findMany).toHaveBeenCalledWith({
        where: { type: OrganizationType.DISTRICT },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
    });
  });

  describe('findTree', () => {
    it('builds tree structure correctly', async () => {
      const mockOrgs = [
        { id: '1', name: '市局', code: 'AS001', type: OrganizationType.CITY, parentId: null, sortOrder: 0, status: OrgStatus.ACTIVE, policeCount: null },
        { id: '2', name: '铁东', code: 'AS001-TD01', type: OrganizationType.DISTRICT, parentId: '1', sortOrder: 1, status: OrgStatus.ACTIVE, policeCount: 50 },
        { id: '3', name: '铁西', code: 'AS001-TX01', type: OrganizationType.DISTRICT, parentId: '1', sortOrder: 2, status: OrgStatus.ACTIVE, policeCount: null },
      ];
      prismaMock.organization.findMany.mockResolvedValue(mockOrgs);

      const result = await service.findTree();

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('市局');
      expect(result[0].children).toHaveLength(2);
      expect(result[0].children[0].name).toBe('铁东');
      expect(result[0].children[1].name).toBe('铁西');
    });

    it('sorts children by sortOrder', async () => {
      const mockOrgs = [
        { id: '1', name: '市局', code: 'AS001', type: OrganizationType.CITY, parentId: null, sortOrder: 0, status: OrgStatus.ACTIVE, policeCount: null },
        { id: '2', name: '铁西', code: 'AS001-TX01', type: OrganizationType.DISTRICT, parentId: '1', sortOrder: 2, status: OrgStatus.ACTIVE, policeCount: null },
        { id: '3', name: '铁东', code: 'AS001-TD01', type: OrganizationType.DISTRICT, parentId: '1', sortOrder: 1, status: OrgStatus.ACTIVE, policeCount: null },
      ];
      prismaMock.organization.findMany.mockResolvedValue(mockOrgs);

      const result = await service.findTree();

      expect(result[0].children[0].name).toBe('铁东');
      expect(result[0].children[1].name).toBe('铁西');
    });
  });

  describe('findOne', () => {
    it('returns organization when found', async () => {
      const mockOrg = { id: '1', name: '市局', code: 'AS001' };
      prismaMock.organization.findUnique.mockResolvedValue(mockOrg);

      const result = await service.findOne('1');

      expect(result).toEqual(mockOrg);
    });

    it('throws NotFoundException when not found', async () => {
      prismaMock.organization.findUnique.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    it('creates organization with generated code', async () => {
      prismaMock.organization.findUnique.mockResolvedValue(null);
      prismaMock.organization.findMany.mockResolvedValue([]);
      prismaMock.organization.create.mockResolvedValue({
        id: '1',
        name: '市局',
        code: 'AS001',
        type: OrganizationType.CITY,
      });

      const result = await service.create({
        name: '市局',
        type: OrganizationType.CITY,
      });

      expect(result.code).toBe('AS001');
      expect(prismaMock.organization.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: '市局',
          code: 'AS001',
          type: OrganizationType.CITY,
        }),
      });
    });

    it('throws when parent not found', async () => {
      prismaMock.organization.findUnique.mockResolvedValue(null);

      await expect(
        service.create({
          name: '铁东分局',
          type: OrganizationType.DISTRICT,
          parentId: 'non-existent',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('update', () => {
    it('updates organization successfully', async () => {
      const existing = { id: '1', name: '市局', code: 'AS001', parentId: null };
      prismaMock.organization.findUnique.mockResolvedValue(existing);
      prismaMock.organization.update.mockResolvedValue({ ...existing, name: '新名称' });

      const result = await service.update('1', { name: '新名称' });

      expect(result.name).toBe('新名称');
    });

    it('throws when disabling org with children', async () => {
      const existing = { id: '1', name: '市局', code: 'AS001', parentId: null };
      prismaMock.organization.findUnique.mockResolvedValue(existing);
      prismaMock.organization.count.mockResolvedValue(3);

      await expect(
        service.update('1', { status: OrgStatus.DISABLED }),
      ).rejects.toThrow(new BadRequestException('请先处理子部门'));
    });

    it('throws when assigning parent to descendant', async () => {
      const rootOrg = { id: 'root', name: '市局', code: 'AS001', parentId: null };
      prismaMock.organization.findUnique.mockImplementation(({ where }) => {
        switch (where.id) {
          case 'root':
            return Promise.resolve(rootOrg);
          case 'child':
            return Promise.resolve({ id: 'child', parentId: 'leaf' });
          case 'leaf':
            return Promise.resolve({ id: 'leaf', parentId: 'root' });
          default:
            return Promise.resolve(null);
        }
      });

      await expect(service.update('root', { parentId: 'child' })).rejects.toThrow(
        new BadRequestException('不能将部门设为其子部门的上级'),
      );
    });
  });

  describe('hasChildren', () => {
    it('returns true when has children', async () => {
      prismaMock.organization.count.mockResolvedValue(2);

      const result = await service.hasChildren('1');

      expect(result).toBe(true);
    });

    it('returns false when no children', async () => {
      prismaMock.organization.count.mockResolvedValue(0);

      const result = await service.hasChildren('1');

      expect(result).toBe(false);
    });
  });

  describe('disable', () => {
    it('throws when organization has children', async () => {
      prismaMock.organization.findUnique.mockResolvedValue({
        id: 'org-1',
        name: 'child',
        parentId: 'parent',
        status: OrgStatus.ACTIVE,
      });
      prismaMock.organization.count.mockResolvedValue(2);

      await expect(service.disable('org-1')).rejects.toThrow(
        new BadRequestException('请先处理子部门'),
      );

      expect(userServiceMock.disableByOrganization).not.toHaveBeenCalled();
    });
  });
});
