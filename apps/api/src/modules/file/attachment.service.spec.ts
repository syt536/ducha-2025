import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { AttachmentService } from './attachment.service';
import { FileStorageService } from './file-storage.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRole, OrganizationType, TenantContext } from '@minyisuqiu/shared';

describe('AttachmentService', () => {
  let service: AttachmentService;
  let mockPrisma: {
    attachment: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
      aggregate: jest.Mock;
    };
  };
  let mockFileStorage: {
    readFile: jest.Mock;
    deleteFile: jest.Mock;
  };

  const mockAttachment = {
    id: 'att-1',
    complaintId: 'complaint-1',
    fileName: 'test.pdf',
    fileType: 'application/pdf',
    fileSize: 1024,
    filePath: 'complaints/2025/01/complaint-1/doc/uuid-test.pdf',
    uploaderId: 'user-1',
    createdAt: new Date(),
    complaint: {
      id: 'complaint-1',
      assignedOrgId: 'org-district-1',
      transferredOrgId: null,
      createdById: 'user-1',
    },
  };

  const createTenant = (
    role: UserRole,
    orgId: string = 'org-district-1',
  ): TenantContext => ({
    userId: 'user-test',
    organizationId: orgId,
    organizationType: OrganizationType.DISTRICT,
    roles: [role],
  });

  beforeEach(async () => {
    mockPrisma = {
      attachment: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
        aggregate: jest.fn(),
      },
    };

    mockFileStorage = {
      readFile: jest.fn().mockResolvedValue(Buffer.from('test content')),
      deleteFile: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttachmentService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: FileStorageService, useValue: mockFileStorage },
      ],
    }).compile();

    service = module.get<AttachmentService>(AttachmentService);
  });

  describe('downloadById - 权限校验', () => {
    it('市局管理员可访问所有附件', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      const tenant = createTenant(UserRole.CITY_ADMIN, 'org-city');

      const result = await service.downloadById('att-1', tenant);

      expect(result.id).toBe('att-1');
      expect(result.buffer).toEqual(Buffer.from('test content'));
    });

    it('市局操作员可访问所有附件', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      const tenant = createTenant(UserRole.CITY_OPERATOR, 'org-city');

      const result = await service.downloadById('att-1', tenant);

      expect(result.id).toBe('att-1');
    });

    it('系统管理员可访问所有附件', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      const tenant = createTenant(UserRole.SYSTEM_ADMIN, 'org-system');

      const result = await service.downloadById('att-1', tenant);

      expect(result.id).toBe('att-1');
    });

    it('分县局用户可访问本单位分配的投诉附件', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      const tenant = createTenant(UserRole.DISTRICT_HANDLER, 'org-district-1');

      const result = await service.downloadById('att-1', tenant);

      expect(result.id).toBe('att-1');
    });

    it('分县局用户不能访问其他单位的附件 - 返回 NotFoundException', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      const tenant = createTenant(UserRole.DISTRICT_HANDLER, 'org-district-2');

      await expect(service.downloadById('att-1', tenant)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('移交部门用户可访问移交给本部门的投诉附件', async () => {
      const transferredAttachment = {
        ...mockAttachment,
        complaint: {
          ...mockAttachment.complaint,
          transferredOrgId: 'org-transfer-1',
        },
      };
      mockPrisma.attachment.findUnique.mockResolvedValue(
        transferredAttachment,
      );
      const tenant = createTenant(UserRole.TRANSFER_HANDLER, 'org-transfer-1');

      const result = await service.downloadById('att-1', tenant);

      expect(result.id).toBe('att-1');
    });

    it('移交部门用户不能访问未移交给本部门的附件', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      const tenant = createTenant(UserRole.TRANSFER_HANDLER, 'org-transfer-1');

      await expect(service.downloadById('att-1', tenant)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('附件不存在时返回 NotFoundException', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(null);
      const tenant = createTenant(UserRole.CITY_ADMIN);

      await expect(service.downloadById('nonexistent', tenant)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('previewById', () => {
    it('应复用 downloadById 的权限校验逻辑', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      const tenant = createTenant(UserRole.CITY_ADMIN, 'org-city');

      const result = await service.previewById('att-1', tenant);

      expect(result.id).toBe('att-1');
      expect(mockFileStorage.readFile).toHaveBeenCalledWith(
        mockAttachment.filePath,
      );
    });
  });

  describe('findById', () => {
    it('应返回附件信息', async () => {
      const simpleAttachment = {
        id: 'att-1',
        fileName: 'test.pdf',
        fileType: 'application/pdf',
        fileSize: 1024,
        filePath: 'path/to/file.pdf',
        uploaderId: 'user-1',
        complaintId: 'complaint-1',
        createdAt: new Date(),
      };
      mockPrisma.attachment.findUnique.mockResolvedValue(simpleAttachment);

      const result = await service.findById('att-1');

      expect(result.fileName).toBe('test.pdf');
    });

    it('附件不存在时抛出 NotFoundException', async () => {
      mockPrisma.attachment.findUnique.mockResolvedValue(null);

      await expect(service.findById('nonexistent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByComplaintId', () => {
    it('应返回投诉的所有附件', async () => {
      const attachments = [
        { ...mockAttachment, id: 'att-1' },
        { ...mockAttachment, id: 'att-2' },
      ];
      mockPrisma.attachment.findMany.mockResolvedValue(attachments);

      const result = await service.findByComplaintId('complaint-1');

      expect(result).toHaveLength(2);
    });
  });

  describe('getTotalSize', () => {
    it('应返回附件累计大小', async () => {
      mockPrisma.attachment.aggregate.mockResolvedValue({
        _sum: { fileSize: 5000 },
        _count: {},
        _avg: {},
        _min: {},
        _max: {},
      });

      const result = await service.getTotalSize('complaint-1');

      expect(result).toBe(5000);
    });

    it('无附件时返回0', async () => {
      mockPrisma.attachment.aggregate.mockResolvedValue({
        _sum: { fileSize: null },
        _count: {},
        _avg: {},
        _min: {},
        _max: {},
      });

      const result = await service.getTotalSize('complaint-1');

      expect(result).toBe(0);
    });
  });
});
