# Epic Technical Specification: 投诉登记与受理

Date: 2025-12-03
Author: BMad
Epic ID: 3
Status: Draft

---

## Overview

Epic 3 实现民意感知中心系统的核心业务入口——投诉登记与受理功能。本 Epic 覆盖四种渠道（来电、来信、来访、网络留言）的投诉登记,并支持市局对投诉进行受理审核或移交处理。这是整个投诉生命周期的起点,直接影响后续派发、办理、审核等流程的数据质量。

根据 PRD 和 Architecture 文档,本 Epic 需要实现:
- 统一的四渠道投诉登记表单 (FR19-FR24)
- 投诉查询与列表展示,支持多条件筛选 (FR25-FR27)
- 投诉详情查看,包含完整流转历史 (FR26-FR27)
- 市局受理审核功能 (FR28)
- 投诉移交至督察/法制/纪检部门 (FR29)

业务价值:市局工作人员能够在接听电话或接待群众的同时快速完成登记,减少手工Excel录入的低效和错误;通过受理审核判断投诉是否属于公安职责范围,为后续正确派发或移交做准备。

## Objectives and Scope

### In Scope

**核心功能:**
- 投诉登记表单,支持来电/来信/来访/网络留言四种渠道切换
- 投诉人信息录入(姓名、联系方式、身份证号)
- 投诉内容录入(类别、事发地点、详情描述)
- 自动生成唯一投诉编号(格式: TS + YYYYMMDD + 4位序号)
- 投诉列表查询,支持按时间、单位、类别、状态、关键词筛选
- 投诉详情抽屉展示,包含基础信息、内容、流转历史、附件列表
- 市局受理功能,将状态从"已登记"更新为"已受理"
- 市局移交功能,将非公安业务投诉移交至督察/法制/纪检部门

**数据隔离:**
- 市局用户可查看全局所有投诉
- 分县局用户仅可查看本单位相关投诉(assignedOrgId 或 transferredOrgId 匹配)

**用户体验特性:**
- 表单自动保存草稿(每30秒)
- 支持 Ctrl+S 快捷键保存
- 列表支持列显示/隐藏配置与列宽拖动
- 空状态友好提示
- 统一状态Tag展示(ComplaintStatusTag组件)
- SLA指示器显示剩余工作日(SLAIndicator组件)

### Out of Scope

以下功能**不在** Epic 3 范围内,将在后续 Epic 实现:
- 投诉派发功能 (Epic 4)
- SLA 自动计算与督办管理 (Epic 4)
- 投诉办理与反馈上传 (Epic 5)
- 审核与办结流程 (Epic 5)
- 移交部门的处理流程 (Epic 6)
- 统计报表与数据可视化 (Epic 7)
- 消息通知 (Epic 8)

### Prerequisites

本 Epic 依赖以下已完成的 Epic:
- **Epic 1 (基础设施与认证)**: JWT 认证、会话管理、登录日志
- **Epic 2 (组织架构管理)**: 组织树结构、RBAC 权限、数据隔离中间件

## System Architecture Alignment

### 架构组件对齐

本 Epic 实现涉及以下架构组件:

**后端模块 (NestJS):**
- `apps/api/src/modules/complaint/` - 投诉管理核心模块
  - `complaint.controller.ts` - REST API 端点
  - `complaint.service.ts` - 业务逻辑
  - `dto/create-complaint.dto.ts` - 登记投诉 DTO
  - `dto/query-complaint.dto.ts` - 查询投诉 DTO
  - `dto/accept-complaint.dto.ts` - 受理投诉 DTO
  - `dto/transfer-complaint.dto.ts` - 移交投诉 DTO
- `apps/api/src/modules/workflow/` - 工作流模块
  - `workflow.service.ts` - 状态机逻辑,记录 WorkflowLog
- `apps/api/src/common/interceptors/tenant.interceptor.ts` - 租户拦截器,实现数据隔离

**前端模块 (React):**
- `apps/web/src/pages/complaint/` - 投诉管理页面
  - `ComplaintList.tsx` - 投诉列表页
  - `ComplaintForm.tsx` - 投诉登记表单
  - `ComplaintDetail.tsx` - 投诉详情抽屉
- `apps/web/src/components/business/` - 业务组件
  - `ComplaintStatusTag.tsx` - 状态标签组件
  - `SLAIndicator.tsx` - SLA指示器组件
- `apps/web/src/services/complaint.service.ts` - API 调用服务
- `apps/web/src/stores/complaint.store.ts` - Zustand 状态管理

**数据模型 (Prisma):**
- `Complaint` 表 - 投诉主表
- `WorkflowLog` 表 - 流转日志表
- `User` 表 - 用户表 (关联操作人)
- `Organization` 表 - 组织表 (关联责任单位/移交部门)

### 架构约束与决策

**遵循的架构决策:**
- **ADR-001 (Monorepo)**: 前后端共享 TypeScript 类型定义
- **ADR-002 (Prisma ORM)**: 使用 Prisma 进行类型安全的数据库操作
- **ADR-003 (REST API)**: 采用 RESTful 风格设计 API
- **ADR-004 (状态机驱动工作流)**: 投诉状态转换通过 WorkflowService 管理,确保状态机规则一致性

**多租户数据隔离 (Novel Pattern 3):**
- 使用 TenantInterceptor 自动在查询中注入 `organizationId` 过滤条件
- 市局用户 (cityBureauRole) 跳过过滤,分县局用户仅看本单位数据
- 前端 API 调用无需手动处理租户逻辑,后端拦截器统一处理

**投诉状态机 (Novel Pattern 1):**
- 初始状态: `REGISTERED` (已登记)
- 受理转换: `REGISTERED → ACCEPTED` (已受理)
- 移交转换: `REGISTERED → TRANSFERRED` (已移交)
- 所有状态转换通过 WorkflowService 执行,自动记录 WorkflowLog

## Detailed Design

### Services and Modules

#### 后端服务

| 服务/模块 | 职责 | 输入 | 输出 | 所有者 |
|-----------|------|------|------|--------|
| **ComplaintController** | 处理 HTTP 请求,参数验证,调用服务层 | HTTP Request (DTO) | HTTP Response (JSON) | apps/api/src/modules/complaint/complaint.controller.ts |
| **ComplaintService** | 投诉核心业务逻辑:创建、查询、受理、移交 | DTO 对象 | Complaint 实体 | apps/api/src/modules/complaint/complaint.service.ts |
| **WorkflowService** | 状态机管理,记录状态转换日志 | fromStatus, toStatus, action, userId, complaintId | WorkflowLog 实体 | apps/api/src/modules/workflow/workflow.service.ts |
| **TenantInterceptor** | 多租户数据隔离,自动注入 organizationId 过滤条件 | User 对象 (from JWT) | 修改后的 Query | apps/api/src/common/interceptors/tenant.interceptor.ts |

#### 前端组件

| 组件 | 职责 | Props | 输出 | 文件路径 |
|------|------|-------|------|----------|
| **ComplaintList** | 投诉列表页,展示表格、筛选器、分页 | - | 投诉列表 | apps/web/src/pages/complaint/ComplaintList.tsx |
| **ComplaintForm** | 投诉登记表单,四渠道Tab切换 | onSubmit, initialValues | 表单提交事件 | apps/web/src/pages/complaint/ComplaintForm.tsx |
| **ComplaintDetail** | 投诉详情抽屉,展示基础信息、流转历史 | complaintId, visible, onClose | - | apps/web/src/pages/complaint/ComplaintDetail.tsx |
| **ComplaintStatusTag** | 状态标签,统一展示投诉状态 | status: string | 渲染 Tag | apps/web/src/components/business/ComplaintStatusTag.tsx |
| **SLAIndicator** | SLA指示器,显示剩余工作日 | remainingDays: number, status: string | 渲染指示器 | apps/web/src/components/business/SLAIndicator.tsx |

### Data Models and Contracts

#### Complaint 表结构

```prisma
model Complaint {
  id                String        @id @default(uuid())
  complaintNumber   String        @unique // TS + YYYYMMDD + 序号
  channel           Channel       // 渠道: PHONE, LETTER, VISIT, ONLINE
  category          Category      // 类别: 执法办案、交通管理等
  status            ComplaintStatus @default(REGISTERED) // 状态

  // 投诉人信息
  complainantName   String        // 投诉人姓名
  complainantPhone  String?       // 联系方式
  complainantIdCard String?       // 身份证号

  // 投诉内容
  location          String?       // 事发地点
  content           String        @db.Text // 投诉详情

  // 关联字段
  createdById       String        // 登记人ID
  createdBy         User          @relation("ComplaintCreatedBy", fields: [createdById], references: [id])
  organizationId    String        // 登记单位ID (市局)
  organization      Organization  @relation("ComplaintOrganization", fields: [organizationId], references: [id])

  assignedOrgId     String?       // 派发责任单位ID (Epic 4)
  assignedOrg       Organization? @relation("ComplaintAssignedOrg", fields: [assignedOrgId], references: [id])

  transferredOrgId  String?       // 移交部门ID
  transferredOrg    Organization? @relation("ComplaintTransferredOrg", fields: [transferredOrgId], references: [id])
  transferReason    String?       // 移交原因

  // 时间字段
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt
  dispatchedAt      DateTime?     // 派发时间 (Epic 4)
  completedAt       DateTime?     // 办结时间 (Epic 5)

  // 关联关系
  workflowLogs      WorkflowLog[]
  attachments       Attachment[]  // Epic 5

  @@map("complaints")
}

enum Channel {
  PHONE   // 来电
  LETTER  // 来信
  VISIT   // 来访
  ONLINE  // 网络留言
}

enum Category {
  LAW_ENFORCEMENT  // 执法办案
  TRAFFIC          // 交通管理
  WINDOW_SERVICE   // 窗口服务
  NOISE            // 噪音扰民
  PET              // 犬只管理
  FIRE             // 消防
  OTHER            // 其他
}

enum ComplaintStatus {
  REGISTERED    // 已登记
  ACCEPTED      // 已受理
  TRANSFERRED   // 已移交
  DISPATCHED    // 已派发 (Epic 4)
  PROCESSING    // 办理中 (Epic 5)
  SUBMITTED     // 已提交反馈 (Epic 5)
  APPROVED      // 审核通过 (Epic 5)
  REJECTED      // 退回重办 (Epic 5)
  COMPLETED     // 已办结 (Epic 5)
}
```

#### WorkflowLog 表结构

```prisma
model WorkflowLog {
  id          String    @id @default(uuid())
  complaintId String
  complaint   Complaint @relation(fields: [complaintId], references: [id])

  fromStatus  ComplaintStatus? // 原状态
  toStatus    ComplaintStatus  // 目标状态
  action      String           // 操作描述
  notes       String?          // 备注

  operatedById String
  operatedBy   User     @relation(fields: [operatedById], references: [id])

  createdAt    DateTime @default(now())

  @@map("workflow_logs")
}
```

### APIs and Interfaces

#### REST API 端点

| 方法 | 路径 | 请求体 | 响应 | 描述 |
|------|------|--------|------|------|
| POST | `/api/v1/complaints` | CreateComplaintDto | Complaint | 登记新投诉 |
| GET | `/api/v1/complaints` | Query Params | Complaint[] + Pagination | 查询投诉列表 |
| GET | `/api/v1/complaints/:id` | - | Complaint (包含关联) | 获取投诉详情 |
| PUT | `/api/v1/complaints/:id/accept` | - | Complaint | 受理投诉 |
| PUT | `/api/v1/complaints/:id/transfer` | TransferComplaintDto | Complaint | 移交投诉 |

#### DTO 定义

**CreateComplaintDto:**
```typescript
export class CreateComplaintDto {
  @IsEnum(Channel)
  @IsNotEmpty()
  channel: Channel; // 渠道

  @IsEnum(Category)
  @IsNotEmpty()
  category: Category; // 类别

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(50)
  complainantName: string; // 投诉人姓名

  @IsString()
  @IsOptional()
  @Matches(/^1[3-9]\d{9}$/, { message: '手机号格式不正确' })
  complainantPhone?: string; // 联系方式

  @IsString()
  @IsOptional()
  @Matches(/^\d{15}|\d{18}$/, { message: '身份证号格式不正确' })
  complainantIdCard?: string; // 身份证号

  @IsString()
  @IsOptional()
  @MaxLength(200)
  location?: string; // 事发地点

  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(5000)
  content: string; // 投诉详情
}
```

**QueryComplaintDto:**
```typescript
export class QueryComplaintDto {
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  page?: number = 1; // 页码

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  pageSize?: number = 20; // 每页数量

  @IsOptional()
  @IsEnum(ComplaintStatus)
  status?: ComplaintStatus; // 状态筛选

  @IsOptional()
  @IsEnum(Channel)
  channel?: Channel; // 渠道筛选

  @IsOptional()
  @IsEnum(Category)
  category?: Category; // 类别筛选

  @IsOptional()
  @IsString()
  keyword?: string; // 关键词搜索 (编号/姓名/内容)

  @IsOptional()
  @IsDateString()
  startDate?: string; // 开始日期

  @IsOptional()
  @IsDateString()
  endDate?: string; // 结束日期

  @IsOptional()
  @IsString()
  organizationId?: string; // 单位筛选 (市局可选,分县局自动注入)
}
```

**TransferComplaintDto:**
```typescript
export class TransferComplaintDto {
  @IsString()
  @IsNotEmpty()
  @IsUUID()
  transferredOrgId: string; // 移交部门ID

  @IsString()
  @IsNotEmpty()
  @MinLength(10)
  @MaxLength(500)
  reason: string; // 移交原因
}
```

#### API 响应格式

**成功响应:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "complaintNumber": "TS202512030001",
    "channel": "PHONE",
    "category": "TRAFFIC",
    "status": "REGISTERED",
    "complainantName": "张三",
    "complainantPhone": "13800138000",
    "content": "投诉内容...",
    "createdAt": "2025-12-03T10:00:00Z",
    "createdBy": {
      "id": "uuid",
      "name": "市局用户"
    }
  },
  "message": "投诉登记成功"
}
```

**分页列表响应:**
```json
{
  "success": true,
  "data": {
    "items": [/* Complaint[] */],
    "total": 100,
    "page": 1,
    "pageSize": 20,
    "totalPages": 5
  }
}
```

**错误响应:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "投诉内容不能少于10个字符",
    "details": {
      "field": "content",
      "constraint": "minLength"
    }
  }
}
```

### Workflows and Sequencing

#### 投诉登记流程

```
用户操作                 前端                    后端                    数据库
   |                     |                       |                       |
   |--点击"新建投诉"----->|                       |                       |
   |                     |--加载表单------------->|                       |
   |                     |                       |                       |
   |--填写表单数据------->|                       |                       |
   |                     |--自动保存草稿(30s)---->localStorage           |
   |                     |                       |                       |
   |--点击"保存并派发"---->|                       |                       |
   |                     |--POST /api/complaints-->|                     |
   |                     |                       |--DTO验证             |
   |                     |                       |--生成投诉编号        |
   |                     |                       |--查询当日最大序号--->|
   |                     |                       |<--返回序号----------|
   |                     |                       |--计算新编号          |
   |                     |                       |--创建Complaint----->|
   |                     |                       |--创建WorkflowLog--->|
   |                     |                       |<--事务提交----------|
   |                     |<--返回成功响应---------|                       |
   |<--显示成功提示-------|                       |                       |
   |<--跳转到列表页-------|                       |                       |
```

#### 投诉受理流程

```
用户操作                 前端                    后端                    数据库
   |                     |                       |                       |
   |--点击"受理"按钮----->|                       |                       |
   |<--弹出确认对话框-----|                       |                       |
   |--确认受理---------->|                       |                       |
   |                     |--PUT /complaints/:id/accept-->|               |
   |                     |                       |--验证当前状态=REGISTERED|
   |                     |                       |--状态机验证转换合法性|
   |                     |                       |--更新status=ACCEPTED->|
   |                     |                       |--记录WorkflowLog--->|
   |                     |                       |<--事务提交----------|
   |                     |<--返回成功响应---------|                       |
   |<--显示成功提示-------|                       |                       |
   |<--刷新详情页---------|                       |                       |
```

#### 投诉移交流程

```
用户操作                 前端                    后端                    数据库
   |                     |                       |                       |
   |--点击"移交"按钮----->|                       |                       |
   |<--弹出移交对话框-----|                       |                       |
   |--选择移交部门------->|                       |                       |
   |--填写移交原因------->|                       |                       |
   |--确认移交---------->|                       |                       |
   |                     |--PUT /complaints/:id/transfer-->|             |
   |                     |  {transferredOrgId, reason}    |              |
   |                     |                       |--验证当前状态=REGISTERED|
   |                     |                       |--验证部门存在且有效|
   |                     |                       |--更新status=TRANSFERRED->|
   |                     |                       |--更新transferredOrgId->|
   |                     |                       |--更新transferReason-->|
   |                     |                       |--记录WorkflowLog--->|
   |                     |                       |--调用NotificationService(Epic 8)|
   |                     |                       |<--事务提交----------|
   |                     |<--返回成功响应---------|                       |
   |<--显示成功提示-------|                       |                       |
   |<--关闭对话框---------|                       |                       |
   |<--刷新详情页---------|                       |                       |
```

#### 数据隔离流程

```
分县局用户请求           TenantInterceptor       ComplaintService       Prisma
   |                     |                       |                       |
   |--GET /complaints--->|                       |                       |
   |                     |--提取JWT中的user----->|                       |
   |                     |--检查user.role------->|                       |
   |                     | (非市局管理员)         |                       |
   |                     |--注入organizationId-->|                       |
   |                     |  到查询条件            |                       |
   |                     |                       |--执行查询----------->|
   |                     |                       |  WHERE organizationId=XX|
   |                     |                       |<--返回本单位数据-----|
   |<--返回筛选后的列表---|<----------------------|                       |
```

## Non-Functional Requirements

### Performance

根据 PRD 性能要求,本 Epic 需满足:

**NFR-P1: 响应时间**
- 投诉登记操作响应时间 < 2 秒 (90%请求)
  - 实现: 投诉编号生成优化,使用数据库序列或 Redis 计数器避免表锁
  - 实现: Prisma 批量查询优化,避免 N+1 问题
- 投诉列表查询响应时间 < 1 秒
  - 实现: 为 `complaintNumber`, `status`, `createdAt`, `organizationId` 字段添加索引
  - 实现: 分页查询,默认每页20条,避免一次加载过多数据

**NFR-P3: 数据库查询性能**
- 投诉列表查询 (带筛选条件) < 1 秒
  - 实现: 复合索引 `(organizationId, status, createdAt)` 支持常用筛选组合
  - 实现: 关键词搜索使用全文索引 (PostgreSQL `to_tsvector`)

**数据库索引策略:**
```sql
-- 投诉编号唯一索引 (已在 Prisma schema 中定义)
CREATE UNIQUE INDEX idx_complaint_number ON complaints(complaint_number);

-- 组织+状态+时间复合索引 (支持分县局常用查询)
CREATE INDEX idx_org_status_time ON complaints(organization_id, status, created_at DESC);

-- 派发单位索引 (Epic 4 查询优化)
CREATE INDEX idx_assigned_org ON complaints(assigned_org_id);

-- 移交部门索引
CREATE INDEX idx_transferred_org ON complaints(transferred_org_id);

-- 全文搜索索引 (关键词搜索优化)
CREATE INDEX idx_complaint_content_search ON complaints
  USING GIN (to_tsvector('chinese', complainant_name || ' ' || content));
```

### Security

**NFR-S2: 访问控制**
- 数据隔离严格执行,分县局用户无法访问其他单位数据
  - 实现: TenantInterceptor 在所有查询中自动注入 `organizationId` 过滤
  - 实现: Controller 层使用 `@UseGuards(JwtAuthGuard, RolesGuard)` 双重验证
  - 实现: 前端 API 调用不暴露 `organizationId` 参数,由后端自动从 JWT 提取

**NFR-S5: 安全审计**
- 所有关键操作记录 WorkflowLog
  - 实现: `ComplaintService.create()` 自动记录 "登记投诉" 日志
  - 实现: `ComplaintService.accept()` 自动记录 "受理投诉" 日志
  - 实现: `ComplaintService.transfer()` 自动记录 "移交投诉" 日志
  - 日志包含: 操作人、操作时间、操作内容、状态变化

**NFR-S6: 安全漏洞防护**
- 防止 SQL 注入: 使用 Prisma 参数化查询,不拼接 SQL 字符串
- 防止 XSS 攻击: 前端使用 React (自动转义),后端返回数据不包含 HTML 标签
- 输入验证: 使用 class-validator 严格验证所有 DTO 字段
  - 投诉内容长度限制 10-5000 字符
  - 手机号正则验证 `/^1[3-9]\d{9}$/`
  - 身份证号正则验证 `/^\d{15}|\d{18}$/`

### Reliability/Availability

**NFR-R3: 数据完整性**
- 投诉登记使用数据库事务,确保 Complaint 和 WorkflowLog 同时成功或同时回滚
  - 实现: Prisma 事务 API `prisma.$transaction()`
  - 实现: 投诉编号生成冲突时自动重试 (最多3次)

**NFR-R4: 错误处理**
- 系统错误友好提示用户,后台记录详细错误日志
  - 实现: NestJS 全局异常过滤器 `HttpExceptionFilter`
  - 实现: 前端统一错误处理,使用 Ant Design `Message.error` 显示用户友好提示
  - 实现: 后端使用 Winston Logger 记录详细错误堆栈

### Observability

**NFR-M3: 日志与监控**
- 应用日志分级记录
  - INFO: 投诉登记成功、受理成功、移交成功
  - WARN: 投诉编号生成重试、查询结果为空
  - ERROR: DTO 验证失败、数据库操作失败、状态机转换非法
- 关键指标监控
  - 登记投诉 API 调用次数/成功率
  - 投诉列表查询耗时 (P50/P95/P99)
  - 投诉编号生成失败次数

## Dependencies and Integrations

### 外部依赖

**后端依赖 (apps/api/package.json):**
```json
{
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/jwt": "^10.0.0",
    "@prisma/client": "^6.0.0",
    "class-validator": "^0.14.0",
    "class-transformer": "^0.5.1",
    "dayjs": "^1.11.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "prisma": "^6.0.0"
  }
}
```

**前端依赖 (apps/web/package.json):**
```json
{
  "dependencies": {
    "react": "^18.3.0",
    "antd": "^5.0.0",
    "@ant-design/icons": "^5.0.0",
    "zustand": "^5.0.0",
    "axios": "^1.0.0",
    "dayjs": "^1.11.0",
    "react-router-dom": "^6.0.0"
  },
  "devDependencies": {
    "@types/react": "^18.3.0",
    "vite": "^6.0.0",
    "typescript": "^5.0.0"
  }
}
```

### 内部集成点

| 集成模块 | 集成方式 | 用途 | 版本约束 |
|----------|----------|------|----------|
| **AuthModule** (Epic 1) | NestJS 依赖注入 | JWT 认证,提取当前用户信息 | 需已实现 JwtAuthGuard |
| **OrganizationModule** (Epic 2) | NestJS 依赖注入 | 查询组织架构,验证单位存在 | 需已实现 OrganizationService |
| **WorkflowModule** | NestJS 依赖注入 | 状态机管理,记录流转日志 | 需实现 WorkflowService.createLog() |
| **TenantInterceptor** (Epic 2) | NestJS 全局拦截器 | 多租户数据隔离 | 需已实现并注册为全局拦截器 |

### 数据库迁移

**Prisma Migration 计划:**
1. 创建 Complaint 表 (已在 Epic 1 基础设施中创建骨架)
2. 添加字段: `channel`, `category`, `complainantName`, `complainantPhone`, `complainantIdCard`, `location`, `content`
3. 添加字段: `transferredOrgId`, `transferReason` (移交功能)
4. 创建 WorkflowLog 表 (已在 Epic 1 基础设施中创建)
5. 添加索引: `idx_complaint_number`, `idx_org_status_time`, `idx_transferred_org`
6. 初始化测试数据 (Seed 脚本)

**Seed 数据示例:**
```typescript
// apps/api/prisma/seed.ts
async function seedComplaints() {
  const cityBureau = await prisma.organization.findFirst({
    where: { name: '鞍山市公安局' }
  });

  const user = await prisma.user.findFirst({
    where: { role: 'CITY_BUREAU_OPERATOR' }
  });

  await prisma.complaint.createMany({
    data: [
      {
        complaintNumber: 'TS202512030001',
        channel: 'PHONE',
        category: 'TRAFFIC',
        status: 'REGISTERED',
        complainantName: '测试投诉人1',
        complainantPhone: '13800138001',
        location: '铁东区胜利广场',
        content: '测试投诉内容1...',
        createdById: user.id,
        organizationId: cityBureau.id,
      },
      // ... 更多测试数据
    ],
  });
}
```

## Acceptance Criteria (Authoritative)

以下验收标准直接来源于 Epic 3 的 Story 定义,每个标准可追溯到具体 Story:

### AC-3.1: 投诉登记表单 (Story 3.1)

**AC-3.1.1:** 用户点击"新建投诉"后,显示登记表单,顶部有"来电、来信、来访、网络留言"四个 Tab,默认选中"来电"
- 测试: 点击"新建投诉"按钮,验证表单显示且默认 Tab 为"来电"

**AC-3.1.2:** 表单包含投诉人信息区(姓名、联系方式、身份证号)、投诉内容区(类别、事发地点、详情)、分类信息区(渠道、登记时间)
- 测试: 检查表单所有必填字段存在且标记红色星号

**AC-3.1.3:** 填写姓名和投诉内容后点击"保存",系统生成唯一编号 (TS + YYYYMMDD + 4位序号),状态设置为"已登记",显示成功提示并返回列表
- 测试: 提交表单,验证响应包含正确格式的 complaintNumber,状态为 REGISTERED
- 测试: 验证列表页新投诉高亮显示

### AC-3.2: 投诉查询与列表 (Story 3.2)

**AC-3.2.1:** 投诉列表包含编号、姓名、内容摘要(最多50字)、状态Tag、责任单位、剩余工作日、登记时间、操作按钮
- 测试: 加载列表页,验证所有列都正确显示

**AC-3.2.2:** 列表默认按登记时间倒序排列
- 测试: 检查 API 返回数据按 `createdAt DESC` 排序

**AC-3.2.3:** 高级筛选支持时间范围、单位、类别、状态、关键词搜索
- 测试: 分别测试各筛选条件,验证返回结果符合筛选条件

**AC-3.2.4:** 分县局用户只显示本单位相关投诉 (assignedOrgId 或 transferredOrgId 匹配)
- 测试: 使用分县局账号登录,验证只返回本单位投诉
- 测试: 使用市局账号登录,验证返回全局所有投诉

### AC-3.3: 投诉详情抽屉 (Story 3.3)

**AC-3.3.1:** 点击"查看"按钮,从右侧滑出 Drawer (宽度720px),显示基础信息卡片、投诉内容卡片、流转历史时间轴、附件列表
- 测试: 点击查看按钮,验证 Drawer 正确显示所有区块

**AC-3.3.2:** 流转历史使用 Timeline 组件,展示操作时间、操作人、操作内容
- 测试: 验证 WorkflowLog 按时间倒序显示,每条日志包含操作人姓名

**AC-3.3.3:** 点击关闭按钮或按 Esc 键,Drawer 关闭
- 测试: 测试关闭按钮和 Esc 键都能关闭 Drawer

### AC-3.4: 投诉受理功能 (Story 3.4)

**AC-3.4.1:** 投诉状态为"已登记"时,显示"受理"和"移交"按钮
- 测试: 创建 REGISTERED 状态投诉,验证按钮显示

**AC-3.4.2:** 点击"受理"确认后,状态更新为"已受理",记录 WorkflowLog,显示成功提示,详情页刷新
- 测试: 点击受理,验证状态更新为 ACCEPTED
- 测试: 验证 WorkflowLog 记录包含 fromStatus=REGISTERED, toStatus=ACCEPTED

**AC-3.4.3:** 投诉状态不是"已登记"时,不显示"受理"按钮
- 测试: 创建 ACCEPTED 状态投诉,验证受理按钮不显示

### AC-3.5: 投诉移交功能 (Story 3.5)

**AC-3.5.1:** 点击"移交"按钮,弹出对话框,包含移交部门下拉(督察、法制、纪检)和移交原因文本域(必填)
- 测试: 点击移交按钮,验证对话框显示且包含所有字段

**AC-3.5.2:** 确认移交后,状态更新为"已移交",transferredOrgId 设置,记录 WorkflowLog,向移交部门发送通知,显示成功提示
- 测试: 提交移交表单,验证状态更新为 TRANSFERRED
- 测试: 验证 transferredOrgId 和 transferReason 正确保存
- 测试: 验证 WorkflowLog 包含移交原因

## Traceability Mapping

| 验收标准 ID | 技术规格章节 | 组件/API | 测试用例 |
|-------------|-------------|---------|---------|
| AC-3.1.1 | Detailed Design > React Components | ComplaintForm.tsx | TC-3.1-001: 验证表单 Tab 默认选中 |
| AC-3.1.2 | Data Models > Complaint 表 | CreateComplaintDto | TC-3.1-002: 验证表单字段完整性 |
| AC-3.1.3 | APIs > POST /api/complaints | ComplaintService.create() | TC-3.1-003: 验证投诉编号生成唯一性 |
| AC-3.2.1 | APIs > GET /api/complaints | ComplaintList.tsx | TC-3.2-001: 验证列表列显示正确 |
| AC-3.2.4 | System Architecture > TenantInterceptor | TenantInterceptor | TC-3.2-004: 验证数据隔离 (分县局) |
| AC-3.3.1 | Detailed Design > React Components | ComplaintDetail.tsx | TC-3.3-001: 验证详情抽屉布局 |
| AC-3.4.2 | APIs > PUT /api/complaints/:id/accept | ComplaintService.accept() | TC-3.4-002: 验证受理状态转换 |
| AC-3.5.2 | APIs > PUT /api/complaints/:id/transfer | ComplaintService.transfer() | TC-3.5-002: 验证移交逻辑 |

## Risks, Assumptions, Open Questions

### Risks (风险)

**R-3.1: 投诉编号并发冲突**
- 描述: 高并发场景下,多个用户同时登记投诉,可能生成重复的投诉编号序号
- 影响: 数据库唯一约束冲突,投诉登记失败
- 缓解措施:
  1. 使用数据库事务 + 唯一索引,冲突时自动重试 (最多3次)
  2. (可选) 使用 Redis 原子计数器生成序号,避免数据库锁竞争
  3. 监控投诉编号生成失败次数,超过阈值时告警
- 责任人: 后端开发
- 状态: 已识别,待实施缓解措施

**R-3.2: 全文搜索性能问题**
- 描述: 投诉内容全文搜索在数据量增长后可能变慢 (> 10万条数据)
- 影响: 关键词搜索响应时间超过 1 秒
- 缓解措施:
  1. 使用 PostgreSQL 全文索引 (`to_tsvector`)
  2. (可选) 引入 Elasticsearch 专门处理全文搜索
  3. 前端搜索框增加防抖 (300ms),减少无效查询
- 责任人: 后端开发 + DBA
- 状态: 已识别,优先级中 (MVP 阶段使用 PostgreSQL,Post-MVP 考虑 Elasticsearch)

### Assumptions (假设)

**A-3.1: 投诉编号格式固定**
- 假设: 投诉编号格式 `TS + YYYYMMDD + 4位序号` 在整个系统生命周期内不会改变
- 验证: 与产品经理确认编号格式符合政务规范
- 影响: 如格式需变更,需数据库迁移脚本重新生成所有历史编号

**A-3.2: 移交部门固定为督察/法制/纪检**
- 假设: 移交部门仅限这三个部门,不会动态增加
- 验证: 与业务方确认移交流程规则
- 影响: 如需动态配置移交部门,需在 Epic 2 组织架构中增加"移交部门"类型标识

**A-3.3: 分县局用户仅能查看本单位投诉**
- 假设: 数据隔离策略严格执行,分县局之间不能互相查看投诉
- 验证: 符合 PRD FR17 要求
- 影响: 未来如需跨单位协作查看,需重新设计权限模型

### Open Questions (待确认问题)

**Q-3.1: 投诉草稿是否需要持久化到服务器?**
- 当前方案: 前端 localStorage 自动保存草稿,刷新页面后恢复
- 问题: 用户更换设备或浏览器后草稿丢失,是否需要服务端存储?
- 待确认人: 产品经理
- 优先级: 低 (MVP 阶段使用 localStorage,Post-MVP 评估需求)

**Q-3.2: 投诉详情是否支持在线编辑?**
- 当前方案: 投诉登记后仅支持查看,不支持编辑
- 问题: 如登记时信息有误,是否允许修改? 修改是否需要审批流程?
- 待确认人: 业务方
- 优先级: 中 (需在 Epic 3 开发前确认)

**Q-3.3: 移交后的投诉是否仍可再次派发?**
- 当前方案: 移交后状态为 TRANSFERRED,不再进入派发流程
- 问题: 如移交部门处理后发现仍需公安介入,是否支持"移交回退"?
- 待确认人: 业务方
- 优先级: 低 (Epic 6 移交流程设计时再详细确认)

## Post-Review Follow-ups

- Story 3.3 – **High**: 将 Complaint 的 `dispatchedAt/deadline/completedAt` 暴露给前端, 让 Drawer 中的 SLA 指示器展示真实剩余工作日 (`packages/shared/src/types/complaint.ts`, `apps/web/src/pages/complaint/components/ComplaintBasicInfo.tsx`)。✅ 2025-12-04
- Story 3.3 – **Medium**: 在 `ComplaintService.findOne` 返回 `workflowLogs.operator.organization.name` 且前端渲染“姓名 (单位) fromStatus → toStatus”与正确颜色 (`apps/api/src/modules/complaint/complaint.service.ts`, `apps/web/src/pages/complaint/components/ComplaintWorkflowTimeline.tsx`)。✅ 2025-12-04
- Story 3.3 – **High**: 附件接口需提供 `downloadUrl/uploadedAt`, 前端根据真实 URL 预览/下载, 满足 FR50 (`packages/shared/src/types/complaint.ts`, `apps/web/src/pages/complaint/components/ComplaintAttachmentList.tsx`)。✅ 2025-12-04
- Story 3.3 – **Medium**: 为 GET `/complaints/:id` 完成 e2e 测试 (市局、分县局、越权、404), 防止数据隔离回归 (`apps/api/test/complaint.e2e-spec.ts`)。✅ 2025-12-04
- Story 3.3 – **Medium**: 新增 ComplaintDetailDrawer 及子组件的 React Testing Library 用例, 并覆盖列表→抽屉流程 (`apps/web/src/pages/complaint/__tests__`)。✅ 2025-12-04

## Test Strategy Summary

### 测试层级

**单元测试 (Unit Tests):**
- **后端服务层**:
  - `ComplaintService.create()` - 测试投诉编号生成逻辑、DTO 验证、事务回滚
  - `ComplaintService.findAll()` - 测试分页、筛选条件组合、数据隔离逻辑
  - `ComplaintService.accept()` - 测试状态机验证、WorkflowLog 记录
  - `ComplaintService.transfer()` - 测试移交逻辑、部门验证
- **前端组件**:
  - `ComplaintStatusTag` - 测试不同状态渲染正确颜色和文字
  - `SLAIndicator` - 测试剩余天数计算和颜色逻辑
- 目标覆盖率: > 70%

**集成测试 (Integration Tests):**
- **API 端到端测试**:
  - 登记投诉 → 查询列表 → 查看详情 → 受理 → 验证状态更新
  - 登记投诉 → 移交 → 验证移交部门收到通知 (模拟 NotificationService)
- **数据库集成测试**:
  - 测试 TenantInterceptor 正确注入 organizationId 过滤条件
  - 测试并发投诉编号生成,验证唯一性和重试机制
- **前后端集成测试**:
  - 使用 Mock API 测试前端列表、表单、详情页交互

**E2E 测试 (End-to-End Tests):**
- **关键用户路径**:
  - 市局用户登录 → 登记来电投诉 → 受理 → 验证列表显示状态更新
  - 市局用户登录 → 登记投诉 → 移交至督察部门 → 验证移交成功
  - 分县局用户登录 → 查看投诉列表 → 验证仅显示本单位投诉
- 工具: Playwright 或 Cypress

### 测试数据策略

**Seed 数据:**
- 创建市局、分县局、移交部门组织架构 (已在 Epic 2 创建)
- 创建不同角色用户 (市局管理员、市局操作员、分县局经办人)
- 创建各种状态的测试投诉:
  - 10 条 REGISTERED 状态 (用于测试受理/移交)
  - 5 条 ACCEPTED 状态 (用于测试派发,Epic 4)
  - 3 条 TRANSFERRED 状态 (用于测试移交部门查看)

**边界测试:**
- 投诉内容长度: 9字符 (失败)、10字符 (成功)、5000字符 (成功)、5001字符 (失败)
- 手机号格式: 有效号码、无效号码、空值 (允许)
- 身份证号格式: 15位、18位、无效格式、空值 (允许)
- 并发投诉编号生成: 模拟 10 个并发请求,验证编号唯一性

### 验收测试用例示例

**TC-3.1-003: 验证投诉编号生成唯一性**
- 前置条件: 数据库已清空
- 步骤:
  1. 登录市局账号
  2. 登记第 1 条投诉,记录编号 (预期: TS202512030001)
  3. 登记第 2 条投诉,记录编号 (预期: TS202512030002)
  4. 查询数据库,验证编号无重复
- 预期结果: 两条投诉编号分别为 TS202512030001 和 TS202512030002

**TC-3.2-004: 验证数据隔离 (分县局)**
- 前置条件: 创建铁东分局投诉 3 条、铁西分局投诉 2 条
- 步骤:
  1. 登录铁东分局账号
  2. 访问投诉列表 API
  3. 验证返回结果仅包含铁东分局 3 条投诉
- 预期结果: 返回 3 条投诉,所有投诉的 assignedOrgId 或 transferredOrgId 为铁东分局 ID

**TC-3.4-002: 验证受理状态转换**
- 前置条件: 创建 REGISTERED 状态投诉 1 条
- 步骤:
  1. 登录市局账号
  2. 调用 PUT /api/complaints/:id/accept
  3. 查询数据库,验证状态更新为 ACCEPTED
  4. 查询 WorkflowLog,验证记录包含 fromStatus=REGISTERED, toStatus=ACCEPTED, action="受理投诉"
- 预期结果: 状态正确更新,WorkflowLog 正确记录

### 性能测试

**负载测试:**
- 模拟 50 个并发用户同时登记投诉,验证响应时间 < 2 秒
- 模拟 100 个并发查询列表请求,验证响应时间 < 1 秒

**压力测试:**
- 数据库插入 10 万条投诉记录,测试列表查询性能是否降级
- 测试全文搜索在大数据量下的性能表现

### 测试工具

- **单元测试**: Jest (后端 NestJS 默认), Vitest (前端 React)
- **集成测试**: Supertest (API 测试)
- **E2E 测试**: Playwright
- **性能测试**: Apache JMeter 或 k6
- **代码覆盖率**: Istanbul (Jest 内置)

---

**文档状态**: 初稿完成,待技术评审
**下一步**: 提交 PM 和 Architect 审核,确认无遗漏后进入 Story 实施阶段
