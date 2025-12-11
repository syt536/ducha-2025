import {
  Controller,
  Get,
  Param,
  Res,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import type { TenantContext } from '@minyisuqiu/shared';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantInterceptor } from '../../common/interceptors/tenant.interceptor';
import { CurrentTenant } from '../../common/decorators/current-tenant.decorator';
import { AttachmentService } from './attachment.service';

/**
 * FileController - 文件下载与预览接口
 *
 * AC8: GET /api/files/:id/download - 下载端点
 * AC9: GET /api/files/:id/preview - 预览端点
 */
@Controller('files')
@UseGuards(JwtAuthGuard)
@UseInterceptors(TenantInterceptor)
export class FileController {
  constructor(private readonly attachmentService: AttachmentService) {}

  /**
   * 下载附件
   * AC6, AC7, AC8, AC10: 通用下载 + 权限校验
   */
  @Get(':id/download')
  async downloadFile(
    @Param('id') id: string,
    @CurrentTenant() tenant: TenantContext,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.attachmentService.downloadById(id, tenant);

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', result.fileSize);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(result.fileName)}"`,
    );
    res.send(result.buffer);
  }

  /**
   * 预览附件
   * AC7, AC9, AC10: 预览 + 权限校验
   */
  @Get(':id/preview')
  async previewFile(
    @Param('id') id: string,
    @CurrentTenant() tenant: TenantContext,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.attachmentService.previewById(id, tenant);

    // 根据文件类型设置正确的 Content-Type
    const contentType = this.getContentType(result.fileType);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', result.fileSize);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(result.fileName)}"`,
    );
    res.send(result.buffer);
  }

  /**
   * 获取文件的 Content-Type
   */
  private getContentType(fileType: string): string {
    // fileType 可能已经是完整的 MIME 类型
    if (fileType.includes('/')) {
      return fileType;
    }

    // 根据扩展名映射 MIME 类型
    const mimeTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      pdf: 'application/pdf',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    };

    const ext = fileType.toLowerCase().replace('.', '');
    return mimeTypes[ext] || 'application/octet-stream';
  }
}
