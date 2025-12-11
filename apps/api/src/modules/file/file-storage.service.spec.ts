import { Test, TestingModule } from '@nestjs/testing';
import { FileStorageService } from './file-storage.service';
import { BadRequestException } from '@nestjs/common';

// Mock fs module
jest.mock('fs', () => ({
  promises: {
    mkdir: jest.fn().mockResolvedValue(undefined),
    writeFile: jest.fn().mockResolvedValue(undefined),
    readFile: jest.fn().mockResolvedValue(Buffer.from('test')),
    unlink: jest.fn().mockResolvedValue(undefined),
  },
}));

describe('FileStorageService', () => {
  let service: FileStorageService;

  const mockFile = (
    mimetype: string,
    size: number = 1024,
    originalname: string = 'test.pdf',
  ): Express.Multer.File => ({
    fieldname: 'file',
    originalname,
    encoding: '7bit',
    mimetype,
    size,
    buffer: Buffer.alloc(size),
    stream: null as any,
    destination: '',
    filename: '',
    path: '',
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FileStorageService],
    }).compile();

    service = module.get<FileStorageService>(FileStorageService);
    jest.clearAllMocks();
  });

  describe('文件类型验证', () => {
    it('应允许PDF文件上传到doc类别', async () => {
      const file = mockFile('application/pdf', 1024, 'document.pdf');
      const result = await service.saveFile(file, 'complaint-1', 'doc');
      expect(result.mimeType).toBe('application/pdf');
    });

    it('应允许JPEG图片上传到image类别', async () => {
      const file = mockFile('image/jpeg', 1024, 'photo.jpg');
      const result = await service.saveFile(file, 'complaint-1', 'image');
      expect(result.mimeType).toBe('image/jpeg');
    });

    it('应允许MP3音频上传到audio类别', async () => {
      const file = mockFile('audio/mpeg', 1024, 'recording.mp3');
      const result = await service.saveFile(file, 'complaint-1', 'audio');
      expect(result.mimeType).toBe('audio/mpeg');
    });

    it('应拒绝不支持的文件类型', async () => {
      const file = mockFile('application/x-executable', 1024, 'malware.exe');
      await expect(
        service.saveFile(file, 'complaint-1', 'doc'),
      ).rejects.toThrow(BadRequestException);
    });

    it('应拒绝类别不匹配的文件', async () => {
      const file = mockFile('image/jpeg', 1024, 'photo.jpg');
      await expect(
        service.saveFile(file, 'complaint-1', 'audio'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('文件大小验证', () => {
    it('应允许小于50MB的文件', async () => {
      const file = mockFile('application/pdf', 49 * 1024 * 1024, 'large.pdf');
      const result = await service.saveFile(file, 'complaint-1', 'doc');
      expect(result.fileSize).toBe(49 * 1024 * 1024);
    });

    it('应允许恰好50MB的文件', async () => {
      const file = mockFile('application/pdf', 50 * 1024 * 1024, 'exact50.pdf');
      const result = await service.saveFile(file, 'complaint-1', 'doc');
      expect(result.fileSize).toBe(50 * 1024 * 1024);
    });

    it('应拒绝超过50MB的文件', async () => {
      const tooLarge = 50 * 1024 * 1024 + 1;
      const file = mockFile('application/pdf', tooLarge, 'toolarge.pdf');
      await expect(
        service.saveFile(file, 'complaint-1', 'doc'),
      ).rejects.toThrow('单个文件不能超过50MB');
    });
  });

  describe('路径生成', () => {
    it('应生成正确格式的存储路径', async () => {
      const file = mockFile('application/pdf', 1024, 'test.pdf');
      const result = await service.saveFile(file, 'complaint-123', 'doc');

      // 路径格式: complaints/{year}/{month}/{complaintId}/{category}/{uuid}-{filename}
      // 允许 / 或 \ 作为分隔符(Windows兼容), uuid可能是mock格式(test-uuid-XXXX)或真实UUID
      expect(result.filePath).toMatch(
        /^complaints[\/\\]\d{4}[\/\\]\d{2}[\/\\]complaint-123[\/\\]doc[\/\\][\w-]+-test\.pdf$/,
      );
    });

    it('应清理文件名中的不安全字符', async () => {
      const file = mockFile('application/pdf', 1024, 'test<>:"/\\|?*.pdf');
      const result = await service.saveFile(file, 'complaint-1', 'doc');
      expect(result.fileName).not.toContain('<');
      expect(result.fileName).not.toContain('>');
      expect(result.fileName).not.toContain(':');
    });
  });

  describe('文件类别检测', () => {
    it('应正确检测PDF为doc类别', () => {
      expect(service.detectCategory('application/pdf')).toBe('doc');
    });

    it('应正确检测JPEG为image类别', () => {
      expect(service.detectCategory('image/jpeg')).toBe('image');
    });

    it('应正确检测MP3为audio类别', () => {
      expect(service.detectCategory('audio/mpeg')).toBe('audio');
    });

    it('对不支持的类型应返回null', () => {
      expect(service.detectCategory('application/x-executable')).toBeNull();
    });
  });

  describe('路径安全验证', () => {
    it('应拒绝包含..的路径', async () => {
      await expect(service.readFile('../etc/passwd')).rejects.toThrow(
        '非法的文件路径',
      );
    });

    it('应拒绝绝对路径', async () => {
      await expect(service.readFile('/etc/passwd')).rejects.toThrow(
        '非法的文件路径',
      );
    });
  });
});
