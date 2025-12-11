# Story 7.5: 报表4 - 办理状态统计表

Status: ready-for-dev

## Story

作为市局用户，
我想查看各种办理状态的投诉数量统计，
以便了解工作进度。

## Acceptance Criteria

### AC1: 状态统计数据展示 (FR68)

**Given** 市局用户在统计分析页面
**When** 点击"办理状态统计表"Tab
**Then** 显示以下 8 项状态统计数据：

1. **受理/未受理** - 已登记但未受理的数量
   - 未受理：status = 'REGISTERED'
   - 已受理：status IN ('ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', ...)
2. **开始办理/未开始办理** - 已派发但未开始办理
   - 未开始办理：status = 'ASSIGNED'
   - 已开始办理：status IN ('IN_PROGRESS', 'COMPLETED', ...)
3. **办结/未办结**
   - 已办结：status = 'COMPLETED'
   - 未办结：status NOT IN ('COMPLETED', 'CLOSED')
4. **未超期未办结** - isOverdue = false AND status != 'COMPLETED'
5. **超期未办结** - isOverdue = true AND status != 'COMPLETED'
6. **超期已办结** - isOverdue = true AND status = 'COMPLETED'
7. **移交受理** - status = 'TRANSFERRED' OR hasTransferRecord = true
8. **移交已办结** - 有移交记录且已办结

**And** 以柱状图 + 表格双视图形式展示
**And** 支持按时间范围筛选

### AC2: 多维度筛选支持 (FR68)

**Given** 用户在办理状态统计页面
**When** 使用筛选条件
**Then** 支持以下筛选维度：

1. **时间范围**：起始日期 - 结束日期（DatePicker.RangePicker）
2. **单位**：下拉选择单位（市局可选所有单位，分县局仅本单位）

**And** 筛选条件变更后，点击"查询"按钮刷新统计数据
**And** 默认查询：最近 30 天、当前用户所属单位

### AC3: 柱状图可视化 (FR68)

**Given** 用户查看办理状态统计
**When** 页面加载完成
**Then** 显示柱状图：

1. **X轴**：8 种状态类型
2. **Y轴**：投诉数量
3. **柱子颜色**：
   - 正常状态（未超期）：蓝色 #1890ff
   - 警告状态（超期未办结）：红色 #ff4d4f
   - 完成状态（已办结）：绿色 #52c41a
4. **交互**：鼠标悬停显示具体数值

**And** 使用 AntV G2Plot Column 图表组件
**And** 图表支持导出为 PNG 图片

### AC4: 表格数据展示 (FR68)

**Given** 用户查看办理状态统计
**When** 切换到表格视图
**Then** 显示表格包含以下列：

| 状态类型 | 数量 | 占比 |
|---------|------|------|
| 未受理 | 25 | 5.0% |
| 已受理 | 475 | 95.0% |
| 未开始办理 | 30 | 6.0% |
| 已开始办理 | 470 | 94.0% |
| 未办结 | 50 | 10.0% |
| 已办结 | 450 | 90.0% |
| 未超期未办结 | 40 | 8.0% |
| 超期未办结 | 10 | 2.0% |
| 超期已办结 | 15 | 3.0% |
| 移交受理 | 20 | 4.0% |
| 移交已办结 | 18 | 3.6% |

**And** 表格支持导出 Excel

### AC5: 分县局数据隔离 (NFR-SEC2)

**Given** 分县局用户访问办理状态统计页面
**When** 页面加载
**Then** 自动应用以下数据隔离规则：

1. 单位筛选器默认且仅显示本单位（不可更改）
2. 所有统计数据仅计算本单位的投诉
3. 占比计算基于本单位总投诉量

**Given** 市局用户访问
**When** 页面加载
**Then** 单位筛选器显示所有单位 + "全部单位"选项

### AC6: API 端点定义 (FR68)

```
GET /api/statistics/status-distribution

Query Parameters:
- startDate: string (ISO 8601, required)
- endDate: string (ISO 8601, required)
- organizationId?: string (optional, 分县局自动填充)

Response: 200 OK
{
  "success": true,
  "data": {
    "distribution": {
      "notAccepted": 25,
      "accepted": 475,
      "notStarted": 30,
      "started": 470,
      "notCompleted": 50,
      "completed": 450,
      "notOverdueNotCompleted": 40,
      "overdueNotCompleted": 10,
      "overdueCompleted": 15,
      "transferred": 20,
      "transferredCompleted": 18
    },
    "total": 500,
    "period": {
      "startDate": "2025-11-01",
      "endDate": "2025-11-30"
    }
  }
}

权限: 已认证用户（数据隔离自动应用）
```

### AC7: 错误处理 (FR68)

**Given** 用户提供无效参数或遇到错误
**When** 调用状态统计 API
**Then** 返回明确的错误响应：

- `INVALID_DATE_RANGE` - 结束日期早于开始日期（HTTP 400）
- `INVALID_DATE_FORMAT` - 日期格式不符合 ISO 8601（HTTP 400）
- `ORGANIZATION_NOT_FOUND` - 指定的单位不存在（HTTP 404）
- `NO_DATA_FOUND` - 查询范围内无数据（HTTP 200，返回全 0）
- `UNAUTHORIZED` - 权限不足（HTTP 403）

### AC8: 性能要求 (NFR-P1)

**Given** 后端查询投诉记录并计算 11 项状态指标
**When** 用户点击查询
**Then** API 响应时间 < 2 秒（90% 请求）
**And** 使用缓存机制（5 分钟有效期）加速重复查询
**And** 前端图表渲染时间 < 1 秒

## Tasks / Subtasks

### Task 1: 后端 DTO 定义和验证 (AC: 6, 7)

- [ ] 1.1 创建 `apps/api/src/modules/statistics/dto/status-distribution-query.dto.ts`
  - StatusDistributionQueryDto: startDate, endDate, organizationId?
  - 复用 @IsDateRange 装饰器验证日期范围
  - 使用 @IsOptional, @IsUUID 验证可选字段
- [ ] 1.2 创建 `apps/api/src/modules/statistics/dto/status-distribution-response.dto.ts`
  - StatusDistributionResponseDto 包含 distribution, total, period 三部分
  - StatusDistributionDto: 11 项状态指标字段
  - PeriodInfoDto: startDate, endDate（复用现有）

### Task 2: 后端统计计算服务扩展 (AC: 1, 5, 8)

- [ ] 2.1 在 `apps/api/src/modules/statistics/statistics.service.ts` 添加方法
  - 实现 `getStatusDistribution(query, tenantContext)` 方法
  - 应用多租户隔离：tenantOrgId 过滤
- [ ] 2.2 实现状态统计计算逻辑
  - 未受理/已受理：按 status = 'REGISTERED' 分组
  - 未开始办理/已开始办理：按 status = 'ASSIGNED' 分组
  - 未办结/已办结：按 status = 'COMPLETED' 分组
  - 超期相关：结合 isOverdue 字段和 status 计算
  - 移交相关：查询 WorkflowLog 中 action = 'TRANSFERRED' 的记录
- [ ] 2.3 实现缓存策略
  - 缓存 key: `status-distribution-{startDate}-{endDate}-{orgId}`
  - 有效期：5 分钟
  - 复用 CacheService

### Task 3: 后端 API 端点实现 (AC: 6, 7)

- [ ] 3.1 在 `apps/api/src/modules/statistics/statistics.controller.ts` 添加端点
  - Route: GET /statistics/status-distribution
  - Query 参数: startDate, endDate, organizationId?
  - 权限: @UseGuards(JwtAuthGuard)
  - 调用 StatisticsService.getStatusDistribution()
- [ ] 3.2 实现错误处理
  - 验证日期范围有效性（AC7）
  - 处理单位不存在（ORGANIZATION_NOT_FOUND）
  - 返回标准错误响应格式

### Task 4: 后端单元测试 (AC: 1, 5, 7, 8)

- [ ] 4.1 扩展 `apps/api/src/modules/statistics/statistics.service.spec.ts`
  - 测试 getStatusDistribution 方法（8+ 测试用例）
    - 正常查询流程（11 项状态指标全部返回）
    - 各状态计算准确性验证
    - 分县局数据隔离验证
    - 缓存命中和过期验证
    - 空数据返回全 0
  - 测试边界情况：空数据、单条数据
- [ ] 4.2 扩展 controller 测试
  - 测试端点权限验证
  - 测试入参验证（日期格式、范围）
  - 测试错误响应

### Task 5: 前端 API 服务集成 (AC: 6)

- [ ] 5.1 扩展 `apps/web/src/services/statistics.ts`
  - 添加 StatusDistributionResponse 类型定义
  - 实现 `fetchStatusDistribution(startDate, endDate, organizationId?)` 方法
  - 调用 GET /api/statistics/status-distribution
  - 处理错误响应和空数据情况
- [ ] 5.2 实现前端缓存机制（5 分钟）
  - 复用现有缓存模式（内存缓存 Map）
  - Cache key: `status-distribution-{startDate}-{endDate}-{orgId}`

### Task 6: 前端 UI 组件实现 (AC: 1, 3, 4)

- [ ] 6.1 创建状态统计页面 `apps/web/src/pages/statistics/StatusDistribution.tsx`
  - 筛选区域：DatePicker.RangePicker + Select（单位）+ Button（查询、重置）
  - 视图切换：Segmented 组件切换图表/表格视图
  - 加载状态：Spin + Skeleton
  - 空数据状态：Empty 组件
- [ ] 6.2 实现柱状图组件
  - 使用 @ant-design/charts 的 Column 组件
  - 配置 X轴（状态类型）、Y轴（数量）
  - 配置柱子颜色（按状态类型区分）
  - 配置 tooltip 交互
  - 实现图表导出 PNG 功能
- [ ] 6.3 实现表格组件
  - 使用 Ant Design Table 组件
  - 列：状态类型、数量、占比
  - 实现表格导出 Excel 功能
- [ ] 6.4 实现筛选逻辑
  - 默认值：最近 30 天、当前用户单位
  - 分县局用户：单位筛选器禁用且固定为本单位
  - 查询按钮触发 fetchStatusDistribution 调用
  - 重置按钮恢复默认筛选条件

### Task 7: 前端路由集成 (AC: 2)

- [ ] 7.1 在 `apps/web/src/App.tsx` 添加路由
  - Path: /statistics/status-distribution
  - Component: StatusDistribution
  - 权限: 已认证用户
- [ ] 7.2 在统计分析导航菜单中添加入口
  - 菜单项："办理状态统计"
  - 图标：使用 Ant Design Icon（PieChartOutlined）

### Task 8: 集成测试与代码质量 (AC: 8)

- [ ] 8.1 运行后端单元测试: `pnpm --filter api test`
  - 确保 statistics.service.spec.ts (status-distribution 部分) 全部通过
  - 确保现有统计模块测试未回归
- [ ] 8.2 前端构建验证
  - 运行 `pnpm --filter web build` 确保无编译错误
  - TypeScript 类型检查: `pnpm tsc --noEmit`
- [ ] 8.3 代码质量检查
  - 验证 getStatusDistribution 方法增量代码 < 100 行
  - 验证 StatusDistribution.tsx < 250 行
  - 代码格式化: `pnpm run lint --fix`

## Dev Notes

### 架构约束与技术要点

**系统架构定位:**
- 新增方法位于 `apps/api/src/modules/statistics/statistics.service.ts`
- 复用 Story 7.1-7.4 的 StatisticsService 基础设施（缓存、多租户隔离）
- 前端创建新页面 `apps/web/src/pages/statistics/StatusDistribution.tsx`
- [Source: docs/sprint-artifacts/tech-spec-epic-7.md#System-Architecture-Alignment]

**11 项状态指标计算逻辑:**

```typescript
// 状态枚举参考 (Prisma schema)
enum ComplaintStatus {
  REGISTERED = 'REGISTERED',     // 已登记
  ACCEPTED = 'ACCEPTED',         // 已受理
  ASSIGNED = 'ASSIGNED',         // 已派发
  IN_PROGRESS = 'IN_PROGRESS',   // 办理中
  COMPLETED = 'COMPLETED',       // 已办结
  CLOSED = 'CLOSED',             // 已关闭
  TRANSFERRED = 'TRANSFERRED',   // 已移交
}

// 计算逻辑
notAccepted: COUNT WHERE status = 'REGISTERED'
accepted: COUNT WHERE status IN ('ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED', 'TRANSFERRED')
notStarted: COUNT WHERE status = 'ASSIGNED'
started: COUNT WHERE status IN ('IN_PROGRESS', 'COMPLETED', 'CLOSED')
notCompleted: COUNT WHERE status NOT IN ('COMPLETED', 'CLOSED')
completed: COUNT WHERE status IN ('COMPLETED', 'CLOSED')
notOverdueNotCompleted: COUNT WHERE isOverdue = false AND status NOT IN ('COMPLETED', 'CLOSED')
overdueNotCompleted: COUNT WHERE isOverdue = true AND status NOT IN ('COMPLETED', 'CLOSED')
overdueCompleted: COUNT WHERE isOverdue = true AND status IN ('COMPLETED', 'CLOSED')
transferred: COUNT WHERE status = 'TRANSFERRED' OR EXISTS(WorkflowLog WHERE action = 'TRANSFERRED')
transferredCompleted: COUNT WHERE (status = 'TRANSFERRED' OR hasTransferRecord) AND status IN ('COMPLETED', 'CLOSED')
```
- [Source: docs/epics/epic-7-统计分析与可视化.md#Story-7.5]

**移交状态识别:**
- 方式1：status = 'TRANSFERRED'
- 方式2：WorkflowLog 表中存在 action = 'TRANSFERRED' 的记录
- 移交已办结：有移交记录且最终状态为 COMPLETED/CLOSED
- [Source: docs/sprint-artifacts/6-1-transfer-department-handling.md]

**数据隔离与权限:**
- 市局用户：可查看全局或指定单位的统计数据
- 分县局用户：仅查看本单位数据（organizationId 自动填充）
- 使用 @CurrentTenant() 装饰器获取当前用户单位
- [Source: docs/architecture/security-architecture.md, Multi-Tenant Data Isolation]

**缓存策略:**
- 后端缓存 key: `status-distribution-{startDate}-{endDate}-{orgId}`
- 前端缓存 key: 同后端
- 有效期：5 分钟（300,000 ms）
- 复用 CacheService
- [Source: docs/sprint-artifacts/tech-spec-epic-7.md#Workflows-and-Sequencing]

**图表库选择:**
- 使用 @ant-design/charts（基于 G2Plot）
- Column 组件用于柱状图
- 配置参考：https://charts.ant.design/zh/examples/column/basic
- [Source: docs/sprint-artifacts/tech-spec-epic-7.md#System-Architecture-Alignment]

**UX 设计规范:**
- 柱状图颜色：
  - 正常状态：#1890ff（蓝色）
  - 警告状态：#ff4d4f（红色）
  - 完成状态：#52c41a（绿色）
- 视图切换使用 Ant Design Segmented 组件
- 表格使用 Ant Design Table，支持导出
- [Source: docs/ux-design-specification.md#组件设计规范]

### Project Structure Notes

**后端新建/修改文件：**
```
apps/api/src/modules/statistics/
├── dto/
│   ├── status-distribution-query.dto.ts      # 查询参数 DTO
│   ├── status-distribution-response.dto.ts   # 响应 DTO
│   └── index.ts                              # 导出更新
├── statistics.service.ts                     # 添加 getStatusDistribution 方法
├── statistics.controller.ts                  # 添加 status-distribution 端点
└── statistics.service.spec.ts                # 添加测试用例
```

**前端新建文件：**
```
apps/web/src/
├── pages/statistics/
│   ├── StatusDistribution.tsx                # 办理状态统计页面
│   └── index.ts                              # 导出更新
└── services/
    └── statistics.ts                         # 添加 fetchStatusDistribution 方法
```

**修改现有文件：**
- `apps/web/src/App.tsx` - 添加路由
- `apps/web/src/components/layout/MainLayout.tsx` - 添加导航菜单项

### Learnings from Previous Story

**From Story 7-4 (Status: done)**

- **DTO 验证最佳实践**: 使用自定义 @IsDateRange 装饰器验证日期范围
  - 可直接复用 `apps/api/src/common/decorators/is-date-range.decorator.ts`

- **前后端双层缓存**: Story 7.3-7.4 建立了前后端都实现 5 分钟缓存的模式
  - 后端：CacheService
  - 前端：内存 Map 缓存
  - 本 Story 继续采用此模式

- **多租户数据隔离**: @CurrentTenant() 装饰器 + tenantOrgId 参数自动填充的模式已成熟
  - Controller 层使用装饰器获取当前用户单位
  - Service 层接收 tenantOrgId 参数并应用 WHERE 过滤

- **错误处理规范**: 保持一致的错误响应格式
  - 使用 NestJS 的 BadRequestException, NotFoundException 等
  - 返回结构化错误信息和 HTTP 状态码

- **文件大小约束**: 
  - statistics.service.ts 已达 467 行，本 Story 新增方法应控制在 100 行以内
  - 前端页面控制在 250 行以内

**Architecture Insights:**
- Story 7.1-7.4 已建立的 StatisticsService 架构可充分复用
- 本 Story 主要新增：状态分布计算、移交状态识别

**Technical Debt from Story 7.4:**
- Controller 层测试覆盖不完整 - 本 Story 应补充
- 前端缺少单位筛选器 - 本 Story 应实现完整的单位筛选

### References

- [Source: docs/sprint-artifacts/tech-spec-epic-7.md] - Epic 7 完整技术规范
- [Source: docs/epics/epic-7-统计分析与可视化.md#Story-7.5] - Story 7.5 详细需求
- [Source: docs/sprint-artifacts/7-4-report-data-statistics.md] - Story 7.4 实现参考
- [Source: docs/ux-design-specification.md#组件设计规范] - 图表和表格设计规范
- [Source: docs/architecture/data-architecture.md] - Complaint 表结构和状态枚举

## Dev Agent Record

### Context Reference

- docs/sprint-artifacts/7-5-report-processing-status.context.xml

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
