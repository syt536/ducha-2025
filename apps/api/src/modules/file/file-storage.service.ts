/**
 * FileStorageService - 文件存储服务
 *
 * 职责: 文件保存、验证、读取和删除
 * 路径格式: /complaints/{year}/{month}/{complaintId}/{category}/{uuid}-{filename}
 */
import {
  Injectable,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

export interface FileInfo {
  originalName: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
}

export type FileCategory = 'audio' | 'image' | 'doc';

const ALLOWED_MIME_TYPES: Record<FileCategory, string[]> = {
  audio: ['audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav'],
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  doc: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
};

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

@Injectable()
export class FileStorageService {
  private readonly basePath: string;

  constructor() {
    this.basePath =
      process.env.FILE_STORAGE_PATH || './data/minyisuqiu/uploads';
  }

  /**
   * 保存文件到磁盘
   */
  async saveFile(
    file: Express.Multer.File,
    complaintId: string,
    category: FileCategory,
  ): Promise<FileInfo> {
    this.validateFileType(file.mimetype, category);
    this.validateFileSize(file.size);

    const now = new Date();
    const year = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const uuid = uuidv4();
    const safeFileName = this.sanitizeFileName(file.originalname);
    const fileName = `${uuid}-${safeFileName}`;

    const relativePath = path.join(
      'complaints',
      year,
      month,
      complaintId,
      category,
      fileName,
    );
    const absolutePath = path.join(this.basePath, relativePath);
    const directory = path.dirname(absolutePath);

    try {
      await fs.promises.mkdir(directory, { recursive: true });
      await fs.promises.writeFile(absolutePath, file.buffer);
    } catch (error) {
      throw new InternalServerErrorException('文件保存失败');
    }

    return {
      originalName: file.originalname,
      fileName,
      filePath: relativePath,
      fileSize: file.size,
      mimeType: file.mimetype,
    };
  }

  /**
   * 读取文件内容
   */
  async readFile(relativePath: string): Promise<Buffer> {
    const absolutePath = path.join(this.basePath, relativePath);
    this.validatePathSafety(relativePath);

    try {
      return await fs.promises.readFile(absolutePath);
    } catch {
      throw new BadRequestException('文件不存在或无法读取');
    }
  }

  /**
   * 删除文件
   */
  async deleteFile(relativePath: string): Promise<void> {
    const absolutePath = path.join(this.basePath, relativePath);
    this.validatePathSafety(relativePath);

    try {
      await fs.promises.unlink(absolutePath);
    } catch {
      // 文件不存在时忽略错误
    }
  }

  /**
   * 验证文件类型
   */
  private validateFileType(mimetype: string, category: FileCategory): void {
    const allowed = ALLOWED_MIME_TYPES[category];
    if (!allowed || !allowed.includes(mimetype)) {
      throw new BadRequestException(
        `不支持的文件类型，${category}类别允许: ${allowed?.join(', ')}`,
      );
    }
  }

  /**
   * 验证文件大小
   */
  private validateFileSize(size: number): void {
    if (size > MAX_FILE_SIZE) {
      throw new BadRequestException('单个文件不能超过50MB');
    }
  }

  /**
   * 防止路径遍历攻击
   */
  private validatePathSafety(relativePath: string): void {
    if (relativePath.includes('..') || path.isAbsolute(relativePath)) {
      throw new BadRequestException('非法的文件路径');
    }
  }

  /**
   * 清理文件名中的不安全字符
   */
  private sanitizeFileName(originalName: string): string {
    return originalName
      .replace(/[<>:"/\\|?*]/g, '_')
      .replace(/\s+/g, '_')
      .substring(0, 200);
  }

  /**
   * 根据MIME类型推断文件类别
   */
  detectCategory(mimetype: string): FileCategory | null {
    for (const [category, mimes] of Object.entries(ALLOWED_MIME_TYPES)) {
      if (mimes.includes(mimetype)) {
        return category as FileCategory;
      }
    }
    return null;
  }

  /**
   * 验证文件是否为允许的类型(不区分类别)
   */
  isAllowedMimeType(mimetype: string): boolean {
    return this.detectCategory(mimetype) !== null;
  }
}
