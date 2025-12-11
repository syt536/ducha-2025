import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { Workbook } from 'exceljs';
import dayjs from 'dayjs';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { ExportAllReportDto, ComplaintExportDto, CategoryMatrixQueryDto } from '../dto';
import { StatisticsService } from '../statistics.service';

interface TenantContext {
  userId: string;
  organizationId: string;
  organizationType: string;
}

@Injectable()
export class ReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly statisticsService: StatisticsService,
  ) {}

  async exportAllComplaints(
    query: ExportAllReportDto,
    tenantContext: TenantContext,
    ipAddress?: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    // 验证日期格式和范围
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException({
        code: 'INVALID_DATE_FORMAT',
        message: '日期格式不符合 ISO 8601',
      });
    }

    if (endDate < startDate) {
      throw new BadRequestException({
        code: 'INVALID_DATE_RANGE',
        message: '结束日期不能早于开始日期',
      });
    }

    // 查询投诉数据（应用租户隔离）
    const complaints = await this.prisma.complaint.findMany({
      where: {
        createdAt: { gte: startDate, lte: endDate },
        ...(tenantContext.organizationType !== 'CITY' && {
          assignedOrgId: tenantContext.organizationId,
        }),
      },
      include: {
        assignedOrg: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (complaints.length === 0) {
      throw new BadRequestException({
        code: 'NO_DATA_FOUND',
        message: '查询范围内无投诉数据',
      });
    }

    // 生成 Excel 文件
    try {
      const workbook = new Workbook();
      const worksheet = workbook.addWorksheet('投诉统计');

      // 设置表头
      const headers = [
        '投诉编号', '投诉人姓名', '联系电话', '投诉渠道', '投诉类别',
        '投诉内容', '事发地点', '责任单位', '状态',
        '登记时间', '派发时间', '办结时间', '是否超期', '满意度'
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.font = { bold: true };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD3D3D3' },
      };
      worksheet.getRow(1).height = 25;

      // 冻结首行
      worksheet.views = [{ state: 'frozen', ySplit: 1 }];

      // 添加数据行
      complaints.forEach((complaint: any) => {
        const data: ComplaintExportDto = {
          complaintNumber: complaint.complaintNo,
          complainantName: complaint.complainantName,
          complainantPhone: complaint.complainantPhone || '',
          channel: complaint.channel,
          category: complaint.category,
          content: complaint.content,
          location: complaint.location || '',
          assignedOrgName: complaint.assignedOrg?.name || '',
          status: complaint.status,
          registeredAt: dayjs(complaint.createdAt).format('YYYY-MM-DD HH:mm:ss'),
          dispatchedAt: complaint.dispatchedAt
            ? dayjs(complaint.dispatchedAt).format('YYYY-MM-DD HH:mm:ss')
            : '',
          completedAt: complaint.completedAt
            ? dayjs(complaint.completedAt).format('YYYY-MM-DD HH:mm:ss')
            : '',
          isOverdue: complaint.isOverdue ? '是' : '否',
          satisfactionRating: complaint.satisfaction || '',
        };

        worksheet.addRow([
          data.complaintNumber, data.complainantName, data.complainantPhone,
          data.channel, data.category, data.content, data.location,
          data.assignedOrgName, data.status, data.registeredAt,
          data.dispatchedAt, data.completedAt, data.isOverdue,
          data.satisfactionRating,
        ]);
      });

      // 设置列宽（自动调整）
      const columnWidths = [15, 12, 13, 12, 12, 20, 12, 12, 10, 16, 16, 16, 8, 8];
      worksheet.columns.forEach((column, index) => {
        column.width = columnWidths[index] || 15;
      });

      // 数据行格式（区分数字列和文本列对齐）
      for (let i = 2; i <= complaints.length + 1; i++) {
        const row = worksheet.getRow(i);
        row.eachCell((cell, cellIndex) => {
          // 是否超期（第13列）和满意度（第14列）为数字列，右对齐
          if (cellIndex === 13 || cellIndex === 14) {
            cell.alignment = { horizontal: 'right', wrapText: true, vertical: 'top' };
          } else {
            cell.alignment = { horizontal: 'left', wrapText: true, vertical: 'top' };
          }
        });
      }

      // 生成文件
      const bufferData = await workbook.xlsx.writeBuffer();
      const buffer = Buffer.isBuffer(bufferData) ? bufferData : Buffer.from(bufferData as any);

      // AC1: 验证文件大小 < 10MB
      const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
      const fileSize = Buffer.byteLength(buffer);
      if (fileSize > MAX_FILE_SIZE) {
        throw new BadRequestException({
          code: 'EXPORT_FAILED',
          message: `生成的文件大小(${(fileSize / 1024 / 1024).toFixed(2)}MB)超过限制(10MB)`,
        });
      }

      // 记录审计日志
      const filename = `全量数据统计_${query.startDate}_${query.endDate}.xlsx`;
      await this.auditService.log({
        action: 'EXPORT_REPORT',
        resourceType: 'complaint',
        resourceId: `range_${startDate.getTime()}_${endDate.getTime()}`,
        userId: tenantContext.userId,
        ipAddress: ipAddress || null,
        details: {
          startDate: query.startDate,
          endDate: query.endDate,
          format: query.format || 'xlsx',
          recordCount: complaints.length,
          organizationId: tenantContext.organizationId,
        },
      });

      return { buffer, filename };
    } catch (error) {
      throw new InternalServerErrorException({
        code: 'EXPORT_FAILED',
        message: '文件生成失败',
      });
    }
  }

  async exportCategoryMatrix(
    query: CategoryMatrixQueryDto,
    tenantContext: TenantContext,
    ipAddress?: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    // 获取分类矩阵数据
    const matrixData = await this.statisticsService.getCategoryMatrix(
      query,
      tenantContext.organizationType !== 'CITY' ? tenantContext.organizationId : undefined,
    );

    if (matrixData.matrix.length === 0) {
      throw new BadRequestException({
        code: 'NO_DATA_FOUND',
        message: '查询范围内无投诉数据',
      });
    }

    // 生成 Excel 文件
    try {
      const workbook = new Workbook();
      const worksheet = workbook.addWorksheet('分类统计');

      // 设置表头行
      const headers = ['单位', ...matrixData.categories, '合计'];
      const headerRow = worksheet.addRow(headers);
      headerRow.font = { bold: true };
      headerRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFD3D3D3' },
      };
      worksheet.getRow(1).height = 25;

      // 冻结首行
      worksheet.views = [{ state: 'frozen', ySplit: 1 }];

      // 添加数据行
      matrixData.organizations.forEach((org, orgIndex) => {
        const row = [org];
        matrixData.matrix[orgIndex].forEach(count => {
          row.push(count);
        });
        row.push(matrixData.totals.byOrganization[orgIndex]);
        worksheet.addRow(row);
      });

      // 添加合计行
      const totalRow = ['合计'];
      matrixData.totals.byCategory.forEach(count => {
        totalRow.push(count);
      });
      totalRow.push(matrixData.totals.grand);
      const totalRowObj = worksheet.addRow(totalRow);
      totalRowObj.font = { bold: true };
      totalRowObj.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF0F0F0' },
      };

      // 设置列宽和对齐方式
      worksheet.columns.forEach((column, index) => {
        column.width = index === 0 ? 15 : 12;
        column.alignment = { horizontal: index === 0 ? 'left' : 'right', vertical: 'middle' };
      });

      // 生成文件
      const bufferData = await workbook.xlsx.writeBuffer();
      const buffer = Buffer.isBuffer(bufferData) ? bufferData : Buffer.from(bufferData as any);

      // 验证文件大小 < 10MB
      const MAX_FILE_SIZE = 10 * 1024 * 1024;
      const fileSize = Buffer.byteLength(buffer);
      if (fileSize > MAX_FILE_SIZE) {
        throw new BadRequestException({
          code: 'EXPORT_FAILED',
          message: `生成的文件大小(${(fileSize / 1024 / 1024).toFixed(2)}MB)超过限制(10MB)`,
        });
      }

      // 记录审计日志
      const filename = `分类统计_${query.startDate}_${query.endDate}.xlsx`;
      await this.auditService.log({
        action: 'EXPORT_CATEGORY_MATRIX',
        resourceType: 'statistics',
        resourceId: `category-matrix_${query.startDate}_${query.endDate}`,
        userId: tenantContext.userId,
        ipAddress: ipAddress || null,
        details: {
          startDate: query.startDate,
          endDate: query.endDate,
          recordCount: matrixData.organizations.length,
          organizationId: tenantContext.organizationId,
        },
      });

      return { buffer, filename };
    } catch (error) {
      throw new InternalServerErrorException({
        code: 'EXPORT_FAILED',
        message: '文件生成失败',
      });
    }
  }
}
