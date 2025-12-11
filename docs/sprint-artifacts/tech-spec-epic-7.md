# Epic Technical Specification: 统计分析与可视化

Date: 2025-12-09
Author: BMad
Epic ID: 7
Status: Draft

---

## Overview

Epic 7 实现鞍山市公安局民意感知中心的统计分析与数据可视化能力，为市局和分县局提供全面的投诉管理数据洞察。本 Epic 覆盖 FR65-FR77 功能需求，包括4大核心报表（全量数据统计、分类统计、数据统计、办理状态统计）和30+数据可视化图表（全局态势图10种、单位分析图8种）。

核心业务价值在于：
- **决策支持**：领导通过可视化图表快速掌握全局投诉态势、热点问题和单位表现
- **绩效评估**：基于12项统计指标（投诉总量、超期率、满意率、同比环比等）科学评估单位工作质量
- **趋势分析**：通过多维度时间序列图表识别投诉变化规律和预警风险
- **数据透明**：分县局实时查看本单位数据，促进工作自查和改进

本 Epic 依赖 Epic 5（投诉办理与审核）已完成，确保统计数据来源完整可靠。

## Objectives and Scope

### In Scope

本 Epic 实现以下核心功能：

**统计报表模块（4类）**
1. **全量数据统计总表** - 导出指定时间范围内的所有投诉记录（FR65）
2. **分类统计表** - 各单位各类别问题诉求的交叉统计（FR66）
3. **数据统计表** - 12项核心指标的综合统计视图（FR67）
4. **办理状态统计表** - 各状态投诉件数量分布（FR68）

**数据可视化模块（18+图表）**
1. **全局态势图表**（10种）- 年度/月度趋势、类别占比、单位对比等（FR72）
2. **单位分析图表**（8种）- 各单位投诉量/满意率/超期率等对比分析（FR73）

**统计计算服务**
- 实现12项核心统计指标的准确计算（投诉总量、超期率、满意率、环比、同比、百警投诉数等）
- 支持多维度筛选（时间范围、单位、类别）
- 数据隔离：分县局仅查看本单位数据

**性能与导出**
- 报表导出功能（Excel/CSV格式）（FR69-FR71）
- 图表导出为图片（FR77）
- 满足性能要求：图表加载<5秒，报表导出<30秒（FR76, NFR-P1）

### Out of Scope

以下功能不在本 Epic 范围内：
- ❌ 数据预测和AI分析（留待未来扩展）
- ❌ 自定义报表模板功能
- ❌ 实时数据流Dashboard（当前为准实时，最多1分钟延迟）
- ❌ 移动端图表适配（当前仅支持PC端）
- ❌ 图表交互式钻取功能（仅支持基础hover和点击跳转）

## System Architecture Alignment

本 Epic 在系统架构中的定位和约束：

### 后端模块
- **新增 StatisticsModule** - 位于 `apps/api/src/modules/statistics/`
  - StatisticsService: 核心统计计算逻辑
  - StatisticsController: 统计API端点
  - ReportService: 报表生成与导出服务
  - ChartDataService: 图表数据聚合服务

### 数据层
- **数据源**：直接查询 Complaint、WorkflowLog、Organization 等现有表（Data Architecture 第1-262行）
- **聚合策略**：使用 Prisma 的 `groupBy()` 和 `aggregate()` 进行高效聚合
- **缓存机制**：统计数据缓存5分钟（内存缓存或 Redis），避免重复计算

### 前端模块
- **新增 StatisticsPage** - 位于 `apps/web/src/pages/statistics/`
  - 使用 Ant Design 的 Tabs 组件切换报表/图表视图
  - 集成 AntV G2Plot 库渲染图表（Technology Stack 第95-97行）
  - 复用 KpiCard 组件展示关键指标（UX Design 第465-468行）

### API 端点设计
遵循系统 REST API 规范（API Contracts 第1-60行）：
- `GET /api/statistics/overview` - 统计概览
- `GET /api/statistics/trend` - 趋势数据
- `GET /api/statistics/export` - 导出报表
- `GET /api/statistics/charts/*` - 各类图表数据

### 权限与数据隔离
- 继承现有 Multi-Tenant Data Isolation 模式（Novel Pattern Designs 第36-40行）
- 使用 TenantInterceptor 确保分县局仅访问本单位数据
- 市局用户可查看全局数据

## Detailed Design

### Services and Modules

| 服务/模块 | 职责 | 输入 | 输出 | 负责人 |
|----------|------|------|------|--------|
| **StatisticsService** | 核心统计指标计算 | 筛选条件（时间、单位、类别） | 12项统计指标数据 | Backend Dev |
| **ReportService** | 报表生成与导出 | 报表类型、筛选条件 | Excel/CSV 文件流 | Backend Dev |
| **ChartDataService** | 图表数据聚合 | 图表类型、筛选条件 | 图表标准化数据格式 | Backend Dev |
| **TrendAnalysisService** | 趋势计算（同比/环比） | 时间范围、对比维度 | 趋势数据和变化百分比 | Backend Dev |
| **StatisticsController** | 统计 API 端点 | HTTP 请求 | JSON 响应 | Backend Dev |
| **StatisticsPage (Frontend)** | 统计分析页面 | 用户交互 | 报表/图表展示 | Frontend Dev |
| **ChartComponents** | 可复用图表组件 | 图表数据 | AntV G2Plot 图表渲染 | Frontend Dev |

**模块依赖关系：**
```
StatisticsController
  ├── StatisticsService (核心计算)
  ├── ReportService (报表导出)
  ├── ChartDataService (图表数据)
  └── TrendAnalysisService (趋势分析)
       └── StatisticsService (基础数据)

前端 StatisticsPage
  ├── ChartComponents (图表渲染)
  ├── KpiCard (指标卡片)
  └── API Service (调用后端统计接口)
```

### Data Models and Contracts

**数据源（现有表）：**
- `Complaint` - 投诉主表（状态、时间、单位、类别、满意度）
- `WorkflowLog` - 流转日志（用于计算退回率）
- `Organization` - 组织表（单位名称、警力人数）
- `Holiday` - 节假日表（SLA计算）

**统计指标定义（DTO）：**

```typescript
// 统计概览响应 DTO
export class StatisticsOverviewDto {
  totalComplaints: number;        // 投诉总量
  overdueCount: number;           // 超期件数
  overdueRate: number;            // 超期率 (%)
  returnCount: number;            // 退回件数
  returnRate: number;             // 退回率 (%)
  satisfiedCount: number;         // 满意件数
  unsatisfiedCount: number;       // 不满意件数
  satisfactionRate: number;       // 满意率 (%)
  repeatComplaintCount: number;   // 重复投诉次数
  momChange: number;              // 环比 (%)
  yoyChange: number;              // 同比 (%)
  proportion: number;             // 比重 (%)
  complaintsPerHundredOfficers: number; // 百警投诉数
}

// 趋势数据点 DTO
export class TrendDataPointDto {
  time: string;                   // 时间（年/月/日）
  value: number;                  // 数值
  category?: string;              // 分类（可选）
  organizationName?: string;      // 单位名称（可选）
}

// 图表数据响应 DTO
export class ChartDataDto {
  type: string;                   // 图表类型
  data: TrendDataPointDto[];      // 数据点数组
  metadata?: {
    title: string;
    xAxisLabel?: string;
    yAxisLabel?: string;
  };
}

// 报表导出请求 DTO
export class ExportReportDto {
  reportType: 'all' | 'category' | 'status' | 'comprehensive';
  startDate: Date;
  endDate: Date;
  organizationId?: string;        // 可选：指定单位
  format: 'xlsx' | 'csv';
}
```

**数据库查询策略：**
- 使用 Prisma `groupBy()` 进行多维度聚合
- 使用 Prisma `aggregate()` 计算 COUNT、AVG 等
- 添加数据库索引优化查询性能：
  - `complaints(status, createdAt)`
  - `complaints(assignedOrgId, createdAt)`
  - `workflow_logs(complaintId, action)`

### APIs and Interfaces

**RESTful API 端点规范：**

#### 1. 统计概览 API

```
GET /api/statistics/overview

Query Parameters:
- startDate: string (ISO 8601, required)
- endDate: string (ISO 8601, required)
- organizationId?: string (optional, 分县局自动填充)
- category?: ComplaintCategory (optional)

Response: 200 OK
{
  "success": true,
  "data": StatisticsOverviewDto
}

权限: 已认证用户（数据隔离自动应用）
```

#### 2. 趋势数据 API

```
GET /api/statistics/trend

Query Parameters:
- type: 'yearly' | 'monthly' | 'category' (required)
- startYear?: number
- endYear?: number
- year?: number (for monthly trend)
- organizationId?: string

Response: 200 OK
{
  "success": true,
  "data": TrendDataPointDto[]
}

权限: 已认证用户
```

#### 3. 图表数据 API

```
GET /api/statistics/charts/:chartType

Path Parameters:
- chartType: 'org-comparison' | 'category-pie' | 'satisfaction-rate' | ...

Query Parameters:
- startDate?: string
- endDate?: string
- year?: number
- organizationId?: string

Response: 200 OK
{
  "success": true,
  "data": ChartDataDto
}

权限: 已认证用户
```

#### 4. 报表导出 API

```
POST /api/statistics/export

Body: ExportReportDto

Response: 200 OK (文件流)
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="report_2025-12-09.xlsx"

权限: 市局管理员、分县局管理员
审计: 记录导出操作到 AuditLog
```

#### 5. 分类统计 API

```
GET /api/statistics/category-matrix

Query Parameters:
- startDate: string
- endDate: string

Response: 200 OK
{
  "success": true,
  "data": {
    "organizations": string[],
    "categories": string[],
    "matrix": number[][] // [orgIndex][categoryIndex] = count
  }
}

权限: 市局用户
```

#### 6. 状态统计 API

```
GET /api/statistics/status-distribution

Query Parameters:
- startDate: string
- endDate: string
- organizationId?: string

Response: 200 OK
{
  "success": true,
  "data": {
    "accepted": number,
    "pending": number,
    "completed": number,
    "overdue": number,
    // ... other statuses
  }
}

权限: 已认证用户
```

**错误响应格式：**
```json
{
  "success": false,
  "code": "INVALID_DATE_RANGE",
  "message": "结束日期不能早于开始日期",
  "timestamp": "2025-12-09T10:00:00.000Z"
}
```

### Workflows and Sequencing

**核心工作流程：**

#### 工作流1：查看统计报表

```
用户（市局/分县局） → 前端
1. 用户访问"统计分析"页面
2. 前端显示筛选条件表单（时间范围、单位、类别）
3. 用户选择筛选条件并点击"查询"

前端 → 后端
4. 前端发送 GET /api/statistics/overview 请求

后端处理
5. StatisticsController 接收请求
6. 应用 TenantInterceptor 进行数据隔离
7. StatisticsService 执行以下计算：
   - 查询 Complaint 表获取基础数据
   - 计算12项统计指标
   - 查询上期和去年同期数据计算环比/同比
   - 从 Organization 表获取警力人数计算百警投诉数
8. 检查缓存（5分钟有效期）
9. 返回统计数据

后端 → 前端
10. 前端接收数据并渲染 KpiCard 组件
11. 显示12项指标卡片（网格布局）
12. 显示环比/同比箭头和百分比
```

#### 工作流2：查看数据可视化图表

```
用户 → 前端
1. 用户切换到"数据可视化"Tab
2. 用户选择图表类型和筛选条件

前端 → 后端
3. 前端发送 GET /api/statistics/charts/:chartType 请求

后端处理
4. ChartDataService 根据图表类型执行相应聚合查询：
   - 趋势图：按时间维度 groupBy
   - 饼图：按类别/单位维度 groupBy + 计算占比
   - 柱状图：按单位维度 aggregate + 排序
5. 转换为标准化图表数据格式
6. 应用数据隔离（分县局仅本单位）

后端 → 前端
7. 前端接收 ChartDataDto
8. 使用 AntV G2Plot 渲染对应图表类型
9. 配置交互（tooltip、legend）
10. 显示图表
```

#### 工作流3：导出统计报表

```
用户 → 前端
1. 用户在报表页面点击"导出Excel"按钮
2. 前端显示导出确认对话框（报表类型、格式选择）

前端 → 后端
3. 前端发送 POST /api/statistics/export 请求

后端处理
4. 验证用户权限（管理员角色）
5. ReportService 执行：
   - 查询符合条件的所有投诉记录
   - 使用 exceljs 库创建 Excel 工作簿
   - 流式写入数据（避免内存溢出）
   - 生成文件流
6. 记录审计日志：
   - 操作人、操作时间
   - 导出范围（时间、单位、数量）
   - IP地址

后端 → 前端
7. 返回文件流（Content-Type: xlsx）
8. 前端触发浏览器下载
9. 显示导出成功提示
```

#### 序列图：统计数据计算流程

```
[用户] → [前端] → [StatisticsController] → [StatisticsService] → [Prisma/DB]
                                           ↓
                              [TrendAnalysisService]
                                           ↓
                                    [缓存层（可选）]
                                           ↓
                              [返回统计结果]
```

**关键时序要求：**
- 统计查询响应时间 < 2秒（90%请求）
- 图表数据加载 < 5秒
- 报表导出 < 30秒（5000条记录）
- 缓存刷新周期：5分钟

## Non-Functional Requirements

### Performance

{{nfr_performance}}

### Security

{{nfr_security}}

### Reliability/Availability

{{nfr_reliability}}

### Observability

{{nfr_observability}}

## Dependencies and Integrations

{{dependencies_integrations}}

## Acceptance Criteria (Authoritative)

{{acceptance_criteria}}

## Traceability Mapping

{{traceability_mapping}}

## Risks, Assumptions, Open Questions

{{risks_assumptions_questions}}

## Test Strategy Summary

{{test_strategy}}
