/**
 * AttachmentService - 附件服务
 *
 * 职责: 附件记录的CRUD操作及访问权限校验
 */
import { Injectable, NotFoundException } from '@nestjs/common';
import { TenantContext, UserRole } from '@minyisuqiu/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { FileStorageService } from './file-storage.service';

export interface CreateAttachmentDto {
  complaintId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  filePath: string;
  uploaderId: string;
}

export interface AttachmentWithFile {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  filePath: string;
  buffer: Buffer;
}

/** 具有全局访问权限的角色 */
const GLOBAL_ACCESS_ROLES: UserRole[] = [
  UserRole.SYSTEM_ADMIN,
  UserRole.CITY_ADMIN,
  UserRole.CITY_OPERATOR,
];

@Injectable()
export class AttachmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fileStorageService: FileStorageService,
  ) {}

  /**
   * 创建附件记录
   */
  async create(data: CreateAttachmentDto) {
    return this.prisma.attachment.create({
      data: {
        complaintId: data.complaintId,
        fileName: data.fileName,
        fileType: data.fileType,
        fileSize: data.fileSize,
        filePath: data.filePath,
        uploaderId: data.uploaderId,
      },
    });
  }

  /**
   * 批量创建附件记录
   */
  async createMany(
    attachments: CreateAttachmentDto[],
    tx?: Parameters<Parameters<typeof this.prisma.$transaction>[0]>[0],
  ) {
    const client = tx || this.prisma;
    return Promise.all(
      attachments.map((data) =>
        client.attachment.create({
          data: {
            complaintId: data.complaintId,
            fileName: data.fileName,
            fileType: data.fileType,
            fileSize: data.fileSize,
            filePath: data.filePath,
            uploaderId: data.uploaderId,
          },
        }),
      ),
    );
  }

  /**
   * 获取单个附件
   */
  async findById(id: string) {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id },
    });
    if (!attachment) {
      throw new NotFoundException('附件不存在');
    }
    return attachment;
  }

  /**
   * 获取投诉的所有附件
   */
  async findByComplaintId(complaintId: string) {
    return this.prisma.attachment.findMany({
      where: { complaintId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * 计算投诉附件累计大小
   */
  async getTotalSize(complaintId: string): Promise<number> {
    const result = await this.prisma.attachment.aggregate({
      where: { complaintId },
      _sum: { fileSize: true },
    });
    return result._sum.fileSize || 0;
  }

  /**
   * 删除附件（含物理文件）
   */
  async delete(id: string): Promise<void> {
    const attachment = await this.findById(id);
    await this.fileStorageService.deleteFile(attachment.filePath);
    await this.prisma.attachment.delete({ where: { id } });
  }

  /**
   * 获取附件用于下载（含权限校验）
   * AC7, AC8, AC10: 权限校验 + 文件流返回
   */
  async downloadById(
    id: string,
    tenant: TenantContext,
  ): Promise<AttachmentWithFile> {
    const attachment = await this.findByIdWithComplaint(id);
    this.checkAccess(attachment, tenant);

    const buffer = await this.fileStorageService.readFile(attachment.filePath);
    return {
      id: attachment.id,
      fileName: attachment.fileName,
      fileType: attachment.fileType,
      fileSize: attachment.fileSize,
      filePath: attachment.filePath,
      buffer,
    };
  }

  /**
   * 获取附件用于预览（含权限校验）
   * AC7, AC9, AC10: 权限校验 + 文件流返回
   */
  async previewById(
    id: string,
    tenant: TenantContext,
  ): Promise<AttachmentWithFile> {
    // 预览和下载共用相同的权限校验和文件读取逻辑
    return this.downloadById(id, tenant);
  }

  /**
   * 获取附件及关联的投诉信息
   */
  private async findByIdWithComplaint(id: string) {
    const attachment = await this.prisma.attachment.findUnique({
      where: { id },
      include: {
        complaint: {
          select: {
            id: true,
            assignedOrgId: true,
            transferredOrgId: true,
            createdById: true,
          },
        },
      },
    });

    if (!attachment) {
      throw new NotFoundException('附件不存在或无权限访问');
    }

    return attachment;
  }

  /**
   * 校验用户对附件的访问权限
   * AC7: 仅投诉相关用户可访问
   * AC10: 非授权返回404隐藏存在性
   */
  private checkAccess(
    attachment: Awaited<ReturnType<typeof this.findByIdWithComplaint>>,
    tenant: TenantContext,
  ): void {
    const complaint = attachment.complaint;
    if (!complaint) {
      throw new NotFoundException('附件不存在或无权限访问');
    }

    // 全局访问角色：市局用户可访问所有
    if (tenant.roles.some((role) => GLOBAL_ACCESS_ROLES.includes(role))) {
      return;
    }

    // 移交部门用户：仅可访问移交给本部门的投诉附件
    if (tenant.roles.includes(UserRole.TRANSFER_HANDLER)) {
      if (complaint.transferredOrgId === tenant.organizationId) {
        return;
      }
      throw new NotFoundException('附件不存在或无权限访问');
    }

    // 分县局用户：仅可访问本单位相关投诉的附件
    const isAssignedOrg = complaint.assignedOrgId === tenant.organizationId;
    if (isAssignedOrg) {
      return;
    }

    throw new NotFoundException('附件不存在或无权限访问');
  }
}
