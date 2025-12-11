# Consistency Rules

## Naming Conventions

| 层级 | 命名风格 | 示例 |
|------|----------|------|
| **数据库表** | snake_case (复数) | `complaints`, `workflow_logs`, `audit_logs` |
| **数据库字段** | snake_case | `complaint_no`, `created_at`, `assigned_org_id` |
| **Prisma Model** | PascalCase (单数) | `Complaint`, `WorkflowLog`, `AuditLog` |
| **Prisma 字段** | camelCase | `complaintNo`, `createdAt`, `assignedOrgId` |
| **TypeScript 接口** | PascalCase + 后缀 | `CreateComplaintDto`, `ComplaintVo`, `ComplaintQuery` |
| **NestJS Controller** | PascalCase + Controller | `ComplaintController`, `AuthController` |
| **NestJS Service** | PascalCase + Service | `ComplaintService`, `SlaService` |
| **NestJS Module** | PascalCase + Module | `ComplaintModule`, `AuthModule` |
| **React 组件** | PascalCase | `ComplaintListPage`, `SlaIndicator` |
| **React Hooks** | camelCase + use前缀 | `useComplaintList`, `useAuth` |
| **Zustand Store** | camelCase + Store后缀 | `useAuthStore`, `useComplaintStore` |
| **API 路由** | kebab-case | `/complaints`, `/workflow-logs` |
| **常量** | UPPER_SNAKE_CASE | `COMPLAINT_STATUS`, `MAX_FILE_SIZE` |
| **枚举值** | UPPER_SNAKE_CASE | `ComplaintStatus.REGISTERED` |

## Code Organization

### 模块文件结构 (NestJS)

```
modules/complaint/
├── complaint.module.ts       # 模块定义
├── complaint.controller.ts   # 控制器
├── complaint.service.ts      # 业务逻辑
├── dto/                      # 数据传输对象
│   ├── create-complaint.dto.ts
│   ├── update-complaint.dto.ts
│   └── complaint-query.dto.ts
├── vo/                       # 视图对象
│   └── complaint.vo.ts
├── entities/                 # 实体（如需）
└── complaint.constants.ts    # 模块常量
```

### 页面文件结构 (React)

```
pages/complaint/
├── ComplaintListPage.tsx     # 列表页
├── ComplaintDetailPage.tsx   # 详情页
├── ComplaintCreatePage.tsx   # 新建页
├── components/               # 页面专用组件
│   ├── ComplaintQueryForm.tsx
│   ├── ComplaintDetailDrawer.tsx
│   └── DispatchModal.tsx
└── hooks/                    # 页面专用 Hooks
    └── useComplaintDetail.ts
```

## Error Handling

### 后端统一异常格式

```typescript
// apps/api/src/common/filters/http-exception.filter.ts
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = '服务器内部错误';
    let code = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      message = typeof exceptionResponse === 'string'
        ? exceptionResponse
        : (exceptionResponse as any).message;
      code = (exceptionResponse as any).code || 'HTTP_ERROR';
    } else if (exception instanceof BusinessException) {
      status = HttpStatus.BAD_REQUEST;
      message = exception.message;
      code = exception.code;
    }

    response.status(status).json({
      success: false,
      code,
      message,
      timestamp: new Date().toISOString()
    });
  }
}
```

### 前端统一错误处理

```typescript
// apps/web/src/utils/http.ts
http.interceptors.response.use(
  (response) => {
    const { data } = response;
    if (!data.success) {
      message.error(data.message || '操作失败');
      return Promise.reject(new Error(data.message));
    }
    return data;
  },
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    } else if (error.response?.status === 403) {
      message.error('没有权限执行此操作');
    } else {
      message.error(error.response?.data?.message || '网络错误');
    }
    return Promise.reject(error);
  }
);
```

## Logging Strategy

### 日志级别

| 级别 | 用途 | 示例 |
|------|------|------|
| ERROR | 系统错误、异常 | 数据库连接失败、未捕获异常 |
| WARN | 警告信息 | 即将超期、重试操作 |
| INFO | 关键业务操作 | 投诉派发、用户登录 |
| DEBUG | 调试信息 | 请求参数、SQL 查询 |

### 日志格式

```typescript
// apps/api/src/common/logger/logger.service.ts
export class AppLogger {
  log(level: string, message: string, context?: Record<string, any>) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...context
    };
    console.log(JSON.stringify(logEntry));
  }
}

// 使用示例
logger.log('INFO', '投诉派发成功', {
  complaintId: 'xxx',
  userId: 'xxx',
  targetOrgId: 'xxx'
});
```

## 审计日志管理策略

审计日志是政务系统合规性的重要组成部分，需要制定完善的生命周期管理策略。

### 1. 日志保留策略

| 日志类型 | 保留期限 | 说明 |
|----------|----------|------|
| 核心业务操作 | 永久 | 投诉创建、派发、办结等关键操作 |
| 用户认证 | 3年 | 登录、登出、密码修改 |
| 数据查询 | 1年 | 敏感数据访问记录 |
| 系统配置 | 2年 | 系统参数变更、用户管理 |

### 2. 日志归档服务

```typescript
// apps/api/src/modules/audit/audit-archive.service.ts
@Injectable()
export class AuditArchiveService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 归档过期审计日志
   * 定时任务：每月1日凌晨2:00执行
   */
  @Cron('0 2 1 * *')
  async archiveOldLogs(): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setFullYear(cutoffDate.getFullYear() - 1);

    // 1. 导出到归档表
    const logsToArchive = await this.prisma.auditLog.findMany({
      where: {
        createdAt: { lt: cutoffDate },
        action: { notIn: this.getCriticalActions() }
      }
    });

    if (logsToArchive.length > 0) {
      await this.prisma.auditLogArchive.createMany({
        data: logsToArchive.map(log => ({
          ...log,
          archivedAt: new Date()
        }))
      });

      // 2. 删除已归档的原始日志
      await this.prisma.auditLog.deleteMany({
        where: {
          id: { in: logsToArchive.map(l => l.id) }
        }
      });

      this.logger.log('INFO', `归档审计日志 ${logsToArchive.length} 条`);
    }
  }

  /**
   * 清理过期归档日志
   * 定时任务：每年1月1日凌晨3:00执行
   */
  @Cron('0 3 1 1 *')
  async cleanupArchivedLogs(): Promise<void> {
    const threeYearsAgo = new Date();
    threeYearsAgo.setFullYear(threeYearsAgo.getFullYear() - 3);

    const result = await this.prisma.auditLogArchive.deleteMany({
      where: {
        createdAt: { lt: threeYearsAgo },
        action: { notIn: this.getCriticalActions() }
      }
    });

    this.logger.log('INFO', `清理过期归档日志 ${result.count} 条`);
  }

  /**
   * 获取关键操作列表（永久保留）
   */
  private getCriticalActions(): string[] {
    return [
      'COMPLAINT_CREATE',
      'COMPLAINT_DISPATCH',
      'COMPLAINT_COMPLETE',
      'COMPLAINT_TRANSFER',
      'USER_CREATE',
      'USER_DELETE',
      'ORGANIZATION_CREATE',
      'ORGANIZATION_DELETE'
    ];
  }
}
```

### 3. 归档表结构

```prisma
// apps/api/src/prisma/schema.prisma

// 审计日志归档表
model AuditLogArchive {
  id          String   @id
  action      String
  resourceType String  @map("resource_type")
  resourceId  String   @map("resource_id")
  userId      String   @map("user_id")
  ipAddress   String?  @map("ip_address")
  userAgent   String?  @map("user_agent")
  details     Json?
  createdAt   DateTime @map("created_at")
  archivedAt  DateTime @map("archived_at")

  @@index([createdAt])
  @@index([action])
  @@map("audit_logs_archive")
}
```

### 4. 存储空间监控

| 监控指标 | 阈值 | 告警方式 |
|----------|------|----------|
| 审计日志表大小 | > 5GB | 系统通知 |
| 归档表大小 | > 10GB | 系统通知 |
| 日增长量异常 | > 日均2倍 | 管理员通知 |

---
