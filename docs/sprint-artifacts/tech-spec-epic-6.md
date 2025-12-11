# Epic Technical Specification: 移交流程

Date: 2025-12-08
Author: BMad
Epic ID: 6
Status: Draft

---

## Overview

本技术规格文档定义了 Epic 6 "移交流程" 的完整技术实现方案。移交流程是鞍山市公安局民意感知中心系统的重要组成部分，用于处理非公安业务范围的投诉件。当市局判定某投诉件不属于公安职责范围时，可将其移交至督察、法制或纪检部门进行专项处理。

该流程覆盖功能需求 FR61-FR64，实现从移交创建到移交办结的完整闭环。移交流程是主流程的分支路径，与主投诉处理流程共享底层数据模型，但具有独立的状态机和权限控制。

## Objectives and Scope

### 目标

1. **实现移交部门独立办理能力** - 督察/法制/纪检部门用户能够查看、办理移交过来的投诉
2. **完成移交流程闭环** - 从移交创建到反馈审核再到办结的完整生命周期管理
3. **保证数据隔离** - 移交部门仅能查看与本部门相关的移交投诉
4. **与主流程无缝衔接** - 移交操作从主流程的"已登记"状态触发，不影响主流程其他状态转换

### 范围内（In Scope）

- 移交部门待办列表和详情查看
- 移交部门"开始办理"功能（状态：TRANSFERRED → TRANSFER_PROCESSING）
- 移交部门"提交反馈"功能（状态：TRANSFER_PROCESSING → TRANSFER_FEEDBACK）
- 市局审核移交反馈功能
- 市局办结移交投诉功能（状态：TRANSFER_FEEDBACK → TRANSFER_COMPLETED）
- 移交相关的站内消息通知
- 工作台移交待办卡片

### 范围外（Out of Scope）

- 移交投诉的 SLA 计算（移交流程无时限要求）
- 移交投诉的统计报表（属于 Epic 7）
- 移交部门的延期申请（移交流程不支持延期）
- 移交后的二次移交（一次移交后必须办结）

## System Architecture Alignment

### 架构对齐

本 Epic 实现严格遵循已有架构设计：

1. **状态机架构** - 复用 `apps/api/src/modules/workflow/` 下的状态机引擎，扩展移交状态转换规则
2. **多租户隔离** - 复用 `TenantInterceptor` 和 `CurrentTenant` 装饰器，移交部门按 `transferredOrgId` 过滤数据
3. **模块化设计** - 在现有 `complaint` 模块中扩展移交相关接口，不新建独立模块
4. **前端组件** - 复用 `ComplaintStatusTag`、`AttachmentPanel` 等业务组件

### 引用组件

| 组件 | 路径 | 用途 |
|------|------|------|
| WorkflowService | `apps/api/src/modules/workflow/workflow.service.ts` | 状态转换执行 |
| StateMachine | `apps/api/src/modules/workflow/state-machine.ts` | 状态转换规则 |
| TenantInterceptor | `apps/api/src/common/interceptors/tenant.interceptor.ts` | 数据隔离 |
| NotificationService | `apps/api/src/modules/notification/notification.service.ts` | 站内消息 |

## Detailed Design

### Services and Modules

| 服务/模块 | 职责 | 输入 | 输出 |
|----------|------|------|------|
| ComplaintService (扩展) | 移交投诉查询、状态更新 | 查询参数、状态转换请求 | 投诉数据、操作结果 |
| WorkflowService (扩展) | 执行移交状态转换 | 投诉ID、目标状态、操作者 | 转换结果、日志记录 |
| NotificationService | 发送移交相关通知 | 通知类型、目标用户/部门 | 通知创建结果 |
| TransferController (新增) | 处理移交相关 API 请求 | HTTP 请求 | API 响应 |

### Data Models and Contracts

移交流程复用现有 `Complaint` 数据模型，关键字段：

```prisma
model Complaint {
  // ... 现有字段 ...

  // 移交相关字段
  transferredOrgId String?        @map("transferred_org_id")
  transferredOrg   Organization?  @relation("TransferredComplaints", fields: [transferredOrgId], references: [id])

  // 状态枚举包含移交状态
  status          ComplaintStatus
}

enum ComplaintStatus {
  // ... 主流程状态 ...

  // 移交流程状态
  TRANSFERRED           // 已移交（市局移交后）
  TRANSFER_PROCESSING   // 移交办理中（移交部门开始办理后）
  TRANSFER_FEEDBACK     // 移交已反馈（移交部门提交反馈后）
  TRANSFER_COMPLETED    // 移交已办结（市局审核后办结）
}
```

**DTO 定义：**

```typescript
// 移交反馈 DTO
export class TransferFeedbackDto {
  @IsString()
  @IsNotEmpty()
  feedbackContent: string;  // 处理结果描述

  @IsOptional()
  @IsArray()
  attachmentIds?: string[]; // 附件ID列表
}

// 移交办结 DTO
export class TransferCompleteDto {
  @IsOptional()
  @IsString()
  comment?: string;  // 审核意见
}
```

### APIs and Interfaces

| 方法 | 路径 | 描述 | 权限 | 请求体 | 响应 |
|------|------|------|------|--------|------|
| GET | /api/complaints/transfer | 移交投诉列表 | TRANSFER_OPERATOR | - | ComplaintListResponse |
| GET | /api/complaints/:id | 投诉详情（含移交信息） | 已认证 | - | ComplaintDetailResponse |
| PUT | /api/complaints/:id/transfer-start | 开始移交办理 | TRANSFER_OPERATOR | - | SuccessResponse |
| PUT | /api/complaints/:id/transfer-feedback | 提交移交反馈 | TRANSFER_OPERATOR | TransferFeedbackDto | SuccessResponse |
| PUT | /api/complaints/:id/transfer-complete | 办结移交投诉 | CITY_ADMIN, CITY_OPERATOR | TransferCompleteDto | SuccessResponse |

**错误码：**

| 错误码 | 描述 |
|--------|------|
| TRANSFER_NOT_FOUND | 移交投诉不存在或无权限访问 |
| INVALID_TRANSFER_STATUS | 当前状态不允许此操作 |
| TRANSFER_NOT_AUTHORIZED | 无权限操作此移交投诉 |

### Workflows and Sequencing

**移交流程状态机：**

```
REGISTERED ─────────────────────────────────────────────────────────────┐
     │                                                                   │
     ├─(市局移交)──► TRANSFERRED ──(移交部门开始办理)──► TRANSFER_PROCESSING
     │                                                          │
     │                                                          ▼
     │                                              TRANSFER_FEEDBACK
     │                                                          │
     │                                       (市局审核并办结)    │
     │                                                          ▼
     │                                              TRANSFER_COMPLETED (终态)
     │
     └─(市局受理)──► ACCEPTED ──► (主流程继续...)
```

**时序图 - 移交部门办理流程：**

```
移交部门用户          前端           ComplaintController    WorkflowService    NotificationService
    │                 │                    │                    │                    │
    │──访问待办列表──►│                    │                    │                    │
    │                 │──GET /complaints/transfer──►           │                    │
    │                 │◄────投诉列表────────│                    │                    │
    │◄──显示列表──────│                    │                    │                    │
    │                 │                    │                    │                    │
    │──点击开始办理──►│                    │                    │                    │
    │                 │──PUT /:id/transfer-start──►            │                    │
    │                 │                    │──transition()────►│                    │
    │                 │                    │◄───success────────│                    │
    │                 │◄────成功响应───────│                    │                    │
    │◄──状态更新──────│                    │                    │                    │
    │                 │                    │                    │                    │
    │──提交反馈──────►│                    │                    │                    │
    │                 │──PUT /:id/transfer-feedback──►         │                    │
    │                 │                    │──transition()────►│                    │
    │                 │                    │◄───success────────│                    │
    │                 │                    │                    │──notify(市局)────►│
    │                 │◄────成功响应───────│                    │                    │
    │◄──反馈已提交────│                    │                    │                    │
```

## Non-Functional Requirements

### Performance

| 指标 | 目标值 | 来源 |
|------|--------|------|
| 移交列表查询响应时间 | < 1 秒 | NFR-P3 |
| 状态转换操作响应时间 | < 2 秒 | NFR-P1 |
| 反馈提交（含附件）响应时间 | < 3 秒 | NFR-P1 |

### Security

- **权限控制** - 移交部门用户（TRANSFER_OPERATOR）仅能操作 `transferredOrgId = 本部门` 的投诉
- **数据隔离** - 查询时强制过滤，防止越权访问（复用 TenantInterceptor）
- **操作审计** - 所有移交状态变更记录到 WorkflowLog 和 AuditLog

### Reliability/Availability

- **事务保证** - 状态转换、日志记录、通知发送在同一事务中执行
- **幂等设计** - 重复提交相同操作返回相同结果，不产生副作用
- **错误处理** - 网络异常时前端重试，后端返回明确错误码

### Observability

- **日志记录** - 关键操作记录 INFO 级别日志，异常记录 ERROR 级别
- **审计追踪** - WorkflowLog 记录完整状态转换历史
- **监控指标** - 移交投诉处理数量、平均处理时长（可选）

## Dependencies and Integrations

### 内部依赖

| 模块 | 版本/状态 | 用途 |
|------|----------|------|
| @minyisuqiu/api (complaint module) | 已实现 | 投诉基础 CRUD |
| @minyisuqiu/api (workflow module) | 已实现 | 状态机引擎 |
| @minyisuqiu/api (notification module) | 已实现 | 站内消息 |
| @minyisuqiu/api (file module) | 已实现 | 附件上传 |
| @minyisuqiu/shared | 已实现 | 共享类型、常量 |

### 外部依赖

| 依赖 | 版本 | 用途 |
|------|------|------|
| @nestjs/common | ^10.x | 框架核心 |
| @prisma/client | ^6.x | 数据库访问 |
| class-validator | ^0.14.x | DTO 验证 |

### 前置 Story 依赖

- **Story 3.5: 投诉移交** - 提供从 REGISTERED 到 TRANSFERRED 的状态转换能力（已完成）

## Acceptance Criteria (Authoritative)

以下验收标准为 Epic 6 的权威定义，所有 Story 实现必须满足：

### AC-6.1: 移交部门工作台待办卡片

1. 移交部门用户登录后，工作台显示"移交待办"卡片
2. 卡片显示本部门未办结的移交投诉数量（状态为 TRANSFERRED 或 TRANSFER_PROCESSING）
3. 点击卡片跳转到移交投诉列表

### AC-6.2: 移交投诉列表

1. 移交投诉列表仅显示 `transferredOrgId = 当前用户所属部门` 的投诉
2. 列表支持按状态筛选：已移交、移交办理中、移交已反馈、移交已办结
3. 列表显示字段：投诉编号、投诉内容摘要、移交时间、当前状态

### AC-6.3: 开始移交办理

1. 状态为 TRANSFERRED 的投诉显示"开始办理"按钮
2. 点击后状态更新为 TRANSFER_PROCESSING
3. 记录操作日志（操作人、时间、动作）

### AC-6.4: 提交移交反馈

1. 状态为 TRANSFER_PROCESSING 的投诉显示"提交反馈"按钮
2. 反馈表单包含：处理结果（必填，文本）、附件上传（可选）
3. 提交后状态更新为 TRANSFER_FEEDBACK
4. 向市局发送站内消息通知

### AC-6.5: 市局审核移交反馈

1. 市局用户可在移交投诉列表中查看状态为 TRANSFER_FEEDBACK 的投诉
2. 详情页显示移交部门的处理结果和附件
3. 支持在线预览图片和 PDF 附件

### AC-6.6: 办结移交投诉

1. 市局用户点击"办结"按钮
2. 状态更新为 TRANSFER_COMPLETED
3. 记录 completedAt 时间
4. 向移交部门发送站内消息通知

## Traceability Mapping

| 验收标准 | 技术规格章节 | 组件/API | 测试思路 |
|----------|--------------|----------|----------|
| AC-6.1 | Workflows and Sequencing | DashboardService, GET /api/dashboard/stats | 验证工作台卡片数据正确性 |
| AC-6.2 | APIs and Interfaces | GET /api/complaints/transfer | 验证列表过滤和数据隔离 |
| AC-6.3 | State Machine, APIs | PUT /api/complaints/:id/transfer-start | 验证状态转换和日志记录 |
| AC-6.4 | APIs, DTOs, Notifications | PUT /api/complaints/:id/transfer-feedback | 验证反馈提交和通知发送 |
| AC-6.5 | APIs, Data Models | GET /api/complaints/:id | 验证详情展示和附件预览 |
| AC-6.6 | APIs, State Machine | PUT /api/complaints/:id/transfer-complete | 验证办结和完成时间记录 |

## Risks, Assumptions, Open Questions

### 风险 (Risk)

| ID | 风险描述 | 影响 | 缓解措施 |
|----|----------|------|----------|
| R1 | 移交部门用户不熟悉系统操作 | 中 | 提供操作指引和帮助文档 |
| R2 | 移交反馈质量参差不齐 | 低 | 市局审核时可要求补充 |

### 假设 (Assumption)

| ID | 假设描述 |
|----|----------|
| A1 | 移交部门已在组织架构中配置完成（OrganizationType = TRANSFER） |
| A2 | 移交部门用户已分配 TRANSFER_OPERATOR 角色 |
| A3 | Story 3.5 已完成，移交功能入口可用 |

### 开放问题 (Question)

| ID | 问题 | 状态 | 决策 |
|----|------|------|------|
| Q1 | 移交投诉是否需要 SLA 时限？ | 已确认 | 否，移交流程无时限要求 |
| Q2 | 移交后能否退回给市局重新分配？ | 已确认 | 否，移交后只能办结 |

## Test Strategy Summary

### 测试级别

1. **单元测试** - 覆盖 WorkflowService 中移交状态转换逻辑
2. **集成测试** - 验证 API 端点、数据库交互、通知发送
3. **E2E 测试** - 完整移交流程从开始办理到办结

### 测试框架

- 后端：Jest + Supertest
- 前端：Vitest + React Testing Library

### 关键测试场景

| 场景 | 测试类型 | 描述 |
|------|----------|------|
| 数据隔离 | 集成测试 | 验证移交部门 A 无法查看移交部门 B 的投诉 |
| 状态转换 | 单元测试 | 验证非法状态转换被拒绝（如 TRANSFERRED 直接到 TRANSFER_FEEDBACK） |
| 通知发送 | 集成测试 | 验证反馈提交后市局收到通知 |
| 并发处理 | 集成测试 | 验证同一投诉不能被多次开始办理 |

### 测试覆盖目标

- 核心业务逻辑单元测试覆盖率 > 80%
- 所有 API 端点有集成测试覆盖
- E2E 测试覆盖完整移交流程

