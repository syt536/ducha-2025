# Performance Considerations

## 数据库优化

```sql
-- 复合索引
CREATE INDEX idx_complaints_status_org ON complaints(status, assigned_org_id);
CREATE INDEX idx_complaints_created_at ON complaints(created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs(resource_type, resource_id);

-- 查询优化
-- 使用分页避免大数据量查询
-- 统计数据使用缓存或预计算
```

## 前端优化

| 策略 | 实现 |
|------|------|
| 代码分割 | React.lazy + Suspense |
| 列表虚拟化 | 大数据量使用 virtual list |
| 图片懒加载 | IntersectionObserver |
| 缓存策略 | SWR / React Query |
| 骨架屏 | Ant Design Skeleton |

## 性能目标

| 指标 | 目标值 |
|------|--------|
| 核心操作响应 | < 2秒 (P90) |
| 页面首次加载 | < 3秒 |
| 图表加载 | < 5秒 |
| 报表导出 | < 30秒 (5000条) |

## 报表导出性能策略

针对大数据量报表导出场景，采用以下优化策略：

### 1. 流式导出 (Streaming Export)

```typescript
// apps/api/src/modules/statistics/export.service.ts
@Injectable()
export class ExportService {
  /**
   * 流式导出 Excel - 避免内存溢出
   * 使用 exceljs 的流式写入能力
   */
  async exportToExcelStream(
    query: ExportQueryDto,
    response: Response
  ): Promise<void> {
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
      stream: response,
      useStyles: true
    });

    const worksheet = workbook.addWorksheet('投诉数据');

    // 设置响应头
    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename=complaints_${Date.now()}.xlsx`
    );

    // 写入表头
    worksheet.addRow(['投诉编号', '投诉人', '内容', '状态', '责任单位', '创建时间']);

    // 分批查询并流式写入
    const batchSize = 500;
    let offset = 0;
    let hasMore = true;

    while (hasMore) {
      const batch = await this.prisma.complaint.findMany({
        where: this.buildWhereClause(query),
        skip: offset,
        take: batchSize,
        include: { assignedOrg: true }
      });

      for (const complaint of batch) {
        worksheet.addRow([
          complaint.complaintNo,
          complaint.complainantName,
          complaint.content,
          complaint.status,
          complaint.assignedOrg?.name || '-',
          complaint.createdAt.toISOString()
        ]).commit(); // 立即写入，释放内存
      }

      offset += batchSize;
      hasMore = batch.length === batchSize;
    }

    await workbook.commit();
  }
}
```

### 2. 导出数据量分级策略

| 数据量 | 策略 | 超时时间 |
|--------|------|----------|
| ≤1000条 | 同步导出，直接返回文件 | 10秒 |
| 1001-5000条 | 流式导出，边查询边写入 | 30秒 |
| >5000条 | 异步导出，生成下载链接 | 不限 |

### 3. 异步导出任务队列

```typescript
// apps/api/src/modules/statistics/async-export.service.ts
@Injectable()
export class AsyncExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService
  ) {}

  /**
   * 创建异步导出任务
   */
  async createExportTask(
    userId: string,
    query: ExportQueryDto
  ): Promise<ExportTask> {
    const task = await this.prisma.exportTask.create({
      data: {
        userId,
        status: 'PENDING',
        query: query as any,
        createdAt: new Date()
      }
    });

    // 异步执行导出
    this.executeExport(task.id).catch(err => {
      this.logger.error('Export task failed', { taskId: task.id, error: err });
    });

    return task;
  }

  /**
   * 执行导出任务
   */
  private async executeExport(taskId: string): Promise<void> {
    await this.prisma.exportTask.update({
      where: { id: taskId },
      data: { status: 'PROCESSING' }
    });

    try {
      const task = await this.prisma.exportTask.findUnique({
        where: { id: taskId }
      });

      const filePath = await this.generateExportFile(task.query);

      await this.prisma.exportTask.update({
        where: { id: taskId },
        data: {
          status: 'COMPLETED',
          filePath,
          completedAt: new Date()
        }
      });

      // 通知用户导出完成
      await this.notificationService.send({
        type: NotificationType.EXPORT_COMPLETED,
        targetUserId: task.userId,
        title: '报表导出完成',
        content: '您的报表已生成，请前往下载'
      });
    } catch (error) {
      await this.prisma.exportTask.update({
        where: { id: taskId },
        data: {
          status: 'FAILED',
          errorMessage: error.message
        }
      });
    }
  }
}
```

### 4. 导出文件清理策略

| 策略 | 说明 |
|------|------|
| 自动过期 | 导出文件 24 小时后自动删除 |
| 定时清理 | 每日凌晨 3:00 清理过期文件 |
| 空间阈值 | 导出目录超过 10GB 时清理最旧文件 |

---
