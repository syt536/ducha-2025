# Project Initialization

## 项目初始化命令

```bash
# 1. 创建 Monorepo 结构
mkdir minyisuqiu-platform && cd minyisuqiu-platform
pnpm init

# 2. 配置 pnpm workspaces
cat > pnpm-workspace.yaml << 'EOF'
packages:
  - 'apps/*'
  - 'packages/*'
EOF

# 3. 创建目录结构
mkdir -p apps/web apps/api packages/shared

# 4. 初始化前端项目 (Vite + React)
cd apps/web
pnpm create vite . --template react-ts
pnpm add antd @ant-design/icons @ant-design/charts zustand axios dayjs
pnpm add -D @types/node

# 5. 初始化后端项目 (NestJS)
cd ../api
npx @nestjs/cli new . --package-manager pnpm --skip-git
pnpm add @prisma/client class-validator class-transformer bcrypt jsonwebtoken uuid
pnpm add -D prisma @types/bcrypt @types/jsonwebtoken

# 6. 初始化共享包
cd ../../packages/shared
pnpm init
mkdir -p src/types src/constants src/utils

# 7. 返回根目录安装依赖
cd ../..
pnpm install
```

## 环境配置

```bash
# apps/api/.env
DATABASE_URL="postgresql://user:password@localhost:5432/minyisuqiu"
JWT_SECRET="your-jwt-secret-key-here"
JWT_EXPIRES_IN="8h"
NODE_ENV="development"
PORT=3000

# 文件存储配置
FILE_STORAGE_TYPE="local"                    # local | nas | minio
FILE_STORAGE_PATH="/data/minyisuqiu/uploads" # 本地存储根路径
FILE_MAX_SIZE_MB=50                          # 单文件最大大小(MB)
FILE_MAX_COUNT=10                            # 单次上传最大文件数

# apps/web/.env
VITE_API_BASE_URL="http://localhost:3000/api"
```

## 文件存储架构

### 存储目录结构

```
/data/minyisuqiu/
├── uploads/                    # 上传文件根目录
│   ├── complaints/             # 投诉附件
│   │   ├── 2025/               # 按年份分目录
│   │   │   ├── 01/             # 按月份分目录
│   │   │   │   ├── {complaint_id}/
│   │   │   │   │   ├── audio/  # 录音文件
│   │   │   │   │   ├── image/  # 图片文件
│   │   │   │   │   └── doc/    # 文档文件
│   │   │   │   └── ...
│   │   │   └── ...
│   │   └── ...
│   └── exports/                # 导出文件临时目录
│       └── {date}/             # 按日期分目录（24小时后清理）
└── backups/                    # 备份目录
```

### 文件存储服务

```typescript
// apps/api/src/modules/file/file-storage.service.ts
@Injectable()
export class FileStorageService {
  private readonly storagePath: string;
  private readonly maxFileSize: number;

  constructor(private readonly configService: ConfigService) {
    this.storagePath = this.configService.get('FILE_STORAGE_PATH', '/data/minyisuqiu/uploads');
    this.maxFileSize = this.configService.get('FILE_MAX_SIZE_MB', 50) * 1024 * 1024;
  }

  /**
   * 保存上传文件
   */
  async saveFile(
    file: Express.Multer.File,
    complaintId: string,
    category: 'audio' | 'image' | 'doc'
  ): Promise<FileInfo> {
    // 验证文件大小
    if (file.size > this.maxFileSize) {
      throw new BadRequestException(`文件大小不能超过 ${this.maxFileSize / 1024 / 1024}MB`);
    }

    // 验证文件类型
    this.validateFileType(file.mimetype, category);

    // 生成存储路径
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const fileName = `${uuid()}${path.extname(file.originalname)}`;

    const relativePath = path.join(
      'complaints',
      String(year),
      month,
      complaintId,
      category,
      fileName
    );

    const absolutePath = path.join(this.storagePath, relativePath);

    // 确保目录存在
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });

    // 写入文件
    await fs.writeFile(absolutePath, file.buffer);

    return {
      fileName: file.originalname,
      filePath: relativePath,
      fileType: file.mimetype,
      fileSize: file.size
    };
  }

  /**
   * 读取文件
   */
  async readFile(relativePath: string): Promise<Buffer> {
    const absolutePath = path.join(this.storagePath, relativePath);

    // 安全检查：防止路径遍历攻击
    if (!absolutePath.startsWith(this.storagePath)) {
      throw new ForbiddenException('非法文件路径');
    }

    return fs.readFile(absolutePath);
  }

  /**
   * 删除文件
   */
  async deleteFile(relativePath: string): Promise<void> {
    const absolutePath = path.join(this.storagePath, relativePath);

    if (!absolutePath.startsWith(this.storagePath)) {
      throw new ForbiddenException('非法文件路径');
    }

    await fs.unlink(absolutePath).catch(() => {
      // 文件不存在时忽略错误
    });
  }

  /**
   * 验证文件类型
   */
  private validateFileType(mimetype: string, category: string): void {
    const allowedTypes: Record<string, string[]> = {
      audio: ['audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav'],
      image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
      doc: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ]
    };

    if (!allowedTypes[category]?.includes(mimetype)) {
      throw new BadRequestException(`不支持的文件类型: ${mimetype}`);
    }
  }
}
```

### 存储配置选项

| 配置项 | 类型 | 默认值 | 说明 |
|--------|------|--------|------|
| FILE_STORAGE_TYPE | string | local | 存储类型 (local/nas/minio) |
| FILE_STORAGE_PATH | string | /data/minyisuqiu/uploads | 存储根路径 |
| FILE_MAX_SIZE_MB | number | 50 | 单文件最大大小 |
| FILE_MAX_COUNT | number | 10 | 单次上传最大文件数 |
| FILE_ALLOWED_AUDIO | string | mp3,wav | 允许的音频格式 |
| FILE_ALLOWED_IMAGE | string | jpg,jpeg,png,gif | 允许的图片格式 |
| FILE_ALLOWED_DOC | string | pdf,doc,docx,xls,xlsx | 允许的文档格式 |

### 部署注意事项

1. **目录权限**：确保应用进程对存储目录有读写权限
   ```bash
   mkdir -p /data/minyisuqiu/uploads
   chown -R node:node /data/minyisuqiu
   chmod -R 755 /data/minyisuqiu
   ```

2. **磁盘空间监控**：设置告警阈值（如使用率 > 80%）

3. **备份策略**：
   - 每日增量备份
   - 每周全量备份
   - 保留 30 天备份历史

4. **NAS 挂载**（可选）：
   ```bash
   mount -t nfs nas-server:/minyisuqiu /data/minyisuqiu
   ```

---
