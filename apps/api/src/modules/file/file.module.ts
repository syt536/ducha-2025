import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { FileStorageService } from './file-storage.service';
import { AttachmentService } from './attachment.service';
import { FileController } from './file.controller';
import { AuditModule } from '../audit/audit.module';

/**
 * FileModule - 文件管理模块
 *
 * 职责:
 * - FileStorageService: 文件存储到磁盘
 * - AttachmentService: 附件记录CRUD
 * - FileController: 文件下载接口
 *
 * Multer配置使用内存存储，由FileStorageService负责写入磁盘
 */
@Module({
  imports: [
    MulterModule.register({
      storage: memoryStorage(),
      limits: {
        fileSize: 50 * 1024 * 1024, // 50MB
        files: 10, // 单次最多10个文件
      },
    }),
    AuditModule,
  ],
  controllers: [FileController],
  providers: [FileStorageService, AttachmentService],
  exports: [FileStorageService, AttachmentService],
})
export class FileModule {}
