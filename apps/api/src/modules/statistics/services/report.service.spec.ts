import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { ReportService } from './report.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { ExportAllReportDto } from '../dto';

describe('ReportService', () => {
  let service: ReportService;
  let prismaService: PrismaService;
  let auditService: AuditService;

  const mockTenantContext = {
    userId: 'user-123',
    organizationId: 'org-city',
    organizationType: 'CITY',
  };

  const mockComplaints = [
    {
      id: '1',
      complaintNo: 'CP001',
      complainantName: '张三',
      complainantPhone: '13800138000',
      channel: 'PHONE',
      category: 'LAW_ENFORCEMENT',
      content: '测试投诉内容',
      location: '市政府',
      status: 'COMPLETED',
      assignedOrgId: 'org-city',
      isOverdue: false,
      satisfaction: 'SATISFIED',
      createdAt: new Date('2025-12-01'),
      dispatchedAt: new Date('2025-12-02'),
      completedAt: new Date('2025-12-08'),
      assignedOrg: { name: '市局' },
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportService,
        {
          provide: PrismaService,
          useValue: {
            complaint: {
              findMany: jest.fn(),
            },
          },
        },
        {
          provide: AuditService,
          useValue: {
            log: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<ReportService>(ReportService);
    prismaService = module.get<PrismaService>(PrismaService);
    auditService = module.get<AuditService>(AuditService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('exportAllComplaints', () => {
    it('should export complaints successfully (AC1)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
        format: 'xlsx',
      };

      jest.spyOn(prismaService.complaint, 'findMany').mockResolvedValueOnce(mockComplaints as any);
      jest.spyOn(auditService, 'log').mockResolvedValueOnce(undefined);

      const result = await service.exportAllComplaints(query, mockTenantContext, '127.0.0.1');

      expect(result).toBeDefined();
      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(result.filename).toBe('全量数据统计_2025-12-01_2025-12-31.xlsx');
      expect(prismaService.complaint.findMany).toHaveBeenCalled();
    });

    it('should filter by organizationId for district users (AC2)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
      };

      const districtContext = {
        userId: 'user-456',
        organizationId: 'org-district',
        organizationType: 'DISTRICT',
      };

      const districtComplaints = [
        {
          ...mockComplaints[0],
          id: '2',
          complaintNo: 'CP002',
          assignedOrgId: 'org-district',
        },
      ];

      jest.spyOn(prismaService.complaint, 'findMany').mockResolvedValueOnce(districtComplaints as any);
      jest.spyOn(auditService, 'log').mockResolvedValueOnce(undefined);

      const result = await service.exportAllComplaints(query, districtContext, '127.0.0.1');

      // Verify organizationId filter is applied
      expect(prismaService.complaint.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            assignedOrgId: 'org-district',
          }),
        }),
      );
      expect(result.buffer).toBeInstanceOf(Buffer);
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          details: expect.objectContaining({
            organizationId: 'org-district',
          }),
        }),
      );
    });

    it('should validate date format (AC6)', async () => {
      const invalidQuery: ExportAllReportDto = {
        startDate: 'invalid-date',
        endDate: '2025-12-31',
      };

      await expect(
        service.exportAllComplaints(invalidQuery, mockTenantContext),
      ).rejects.toThrow(BadRequestException);
    });

    it('should validate date range (AC6)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-12-31',
        endDate: '2025-12-01',
      };

      await expect(
        service.exportAllComplaints(query, mockTenantContext),
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle no data found scenario (AC6)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-01-01',
        endDate: '2025-01-31',
      };

      jest.spyOn(prismaService.complaint, 'findMany').mockResolvedValueOnce([]);

      await expect(
        service.exportAllComplaints(query, mockTenantContext),
      ).rejects.toThrow(BadRequestException);
    });

    it('should record audit log with export details (AC5)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
      };

      jest.spyOn(prismaService.complaint, 'findMany').mockResolvedValueOnce(mockComplaints as any);
      jest.spyOn(auditService, 'log').mockResolvedValueOnce(undefined);

      await service.exportAllComplaints(query, mockTenantContext, '192.168.1.1');

      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'EXPORT_REPORT',
          resourceType: 'complaint',
          userId: 'user-123',
          ipAddress: '192.168.1.1',
          details: expect.objectContaining({
            recordCount: 1,
            organizationId: 'org-city',
          }),
        }),
      );
    });

    it('should handle export failure gracefully (AC6)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
      };

      jest.spyOn(prismaService.complaint, 'findMany').mockRejectedValueOnce(new Error('DB Error'));

      await expect(
        service.exportAllComplaints(query, mockTenantContext),
      ).rejects.toThrow(InternalServerErrorException);
    });

    it('should handle large datasets efficiently (AC7)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
      };

      // Simulate 5000 records
      const largeDataset = Array.from({ length: 5000 }, (_, i) => ({
        ...mockComplaints[0],
        id: `${i}`,
        complaintNo: `CP${String(i).padStart(5, '0')}`,
      }));

      jest.spyOn(prismaService.complaint, 'findMany').mockResolvedValueOnce(largeDataset as any);
      jest.spyOn(auditService, 'log').mockResolvedValueOnce(undefined);

      const startTime = Date.now();
      const result = await service.exportAllComplaints(query, mockTenantContext);
      const endTime = Date.now();

      // Should complete within 30 seconds (per AC7)
      expect(endTime - startTime).toBeLessThan(30000);
      expect(result.buffer.length).toBeGreaterThan(0);
      expect(result.buffer.length).toBeLessThan(10 * 1024 * 1024); // Less than 10MB
    });

    it('should format Excel correctly (AC8)', async () => {
      const query: ExportAllReportDto = {
        startDate: '2025-12-01',
        endDate: '2025-12-31',
      };

      jest.spyOn(prismaService.complaint, 'findMany').mockResolvedValueOnce(mockComplaints as any);
      jest.spyOn(auditService, 'log').mockResolvedValueOnce(undefined);

      const result = await service.exportAllComplaints(query, mockTenantContext);

      expect(result.buffer).toBeInstanceOf(Buffer);
      // Verify it's a valid Excel file (starts with Excel magic bytes)
      expect(result.buffer[0]).toBe(0x50); // P
      expect(result.buffer[1]).toBe(0x4b); // K
    });
  });
});
