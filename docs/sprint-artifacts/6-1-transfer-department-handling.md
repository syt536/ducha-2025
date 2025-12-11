# Story 6.1: 移交部门办理流程

Status: done

## Story

作为移交部门用户（督察/法制/纪检），
我想查看移交给我的投诉并提交处理反馈，
以便完成移交业务处理。

## Acceptance Criteria

1. **AC1: 工作台移交待办卡片 (FR61, AC-6.1)**
   - Given 移交部门用户登录
   - When 进入工作台
   - Then 显示"移交待办"卡片
   - And 卡片显示本部门未办结的移交投诉数量（状态为 TRANSFERRED 或 TRANSFER_PROCESSING）
   - And 点击卡片跳转到移交投诉列表

2. **AC2: 移交投诉列表 (FR61, AC-6.2)**
   - Given 移交部门用户点击"移交待办"或导航到移交投诉列表
   - When 进入移交投诉列表页面
   - Then 仅显示 `transferredOrgId = 当前用户所属部门` 的投诉
   - And 列表支持按状态筛选：已移交、移交办理中、移交已反馈、移交已办结
   - And 列表显示字段：投诉编号、投诉内容摘要、移交时间、当前状态

3. **AC3: 移交投诉详情查看 (FR62)**
   - Given 移交部门用户点击某条移交投诉
   - When 查看详情
   - Then 显示完整投诉信息（基本信息、投诉内容、移交原因）
   - And 状态为 TRANSFERRED 时显示"开始办理"按钮
   - And 状态为 TRANSFER_PROCESSING 时显示"提交反馈"按钮

4. **AC4: 开始移交办理 (FR62, AC-6.3)**
   - Given 移交部门用户在移交投诉详情页
   - When 状态为 TRANSFERRED 且点击"开始办理"
   - Then 弹出确认对话框
   - And 确认后状态更新为 TRANSFER_PROCESSING
   - And 记录操作日志（WorkflowLog）
   - And 显示成功提示"已开始办理"

5. **AC5: 提交移交反馈 (FR63, AC-6.4)**
   - Given 移交部门用户在移交投诉详情页
   - When 状态为 TRANSFER_PROCESSING 且点击"提交反馈"
   - Then 弹出反馈提交对话框
   - And 表单包含：
     - 处理结果（必填，文本域，最多2000字）
     - 附件上传（可选，复用现有上传组件）
   - And 确认后状态更新为 TRANSFER_FEEDBACK
   - And 记录 WorkflowLog
   - And 向市局发送站内消息通知
   - And 显示成功提示"反馈已提交"

6. **AC6: 数据隔离验证 (Security)**
   - Given 移交部门 A 的用户
   - When 尝试访问移交部门 B 的投诉
   - Then 返回 404 或空列表
   - And 不显示任何非本部门的移交投诉数据

7. **AC7: API契约 - 移交列表端点**
   - GET /api/complaints/transfer
   - 权限: TRANSFER_OPERATOR
   - 响应: ComplaintListResponse（仅返回 transferredOrgId = 当前用户部门的投诉）

8. **AC8: API契约 - 开始办理端点**
   - PUT /api/complaints/:id/transfer-start
   - 权限: TRANSFER_OPERATOR
   - 前置状态: TRANSFERRED
   - 目标状态: TRANSFER_PROCESSING
   - 响应: 200 OK + 更新后的投诉对象

9. **AC9: API契约 - 提交反馈端点**
   - PUT /api/complaints/:id/transfer-feedback
   - 权限: TRANSFER_OPERATOR
   - RequestBody: `{ feedbackContent: string, attachmentIds?: string[] }`
   - 前置状态: TRANSFER_PROCESSING
   - 目标状态: TRANSFER_FEEDBACK
   - 响应: 200 OK + 更新后的投诉对象

10. **AC10: 状态校验 (Business Rule)**
    - Given 用户调用开始办理或提交反馈 API
    - When 投诉状态不符合前置条件
    - Then 返回 400 BadRequest
    - And 错误消息指明当前状态不允许此操作

## Tasks / Subtasks

### Task 1: 后端服务 - 移交办理方法实现 (AC: 4, 5, 8, 9, 10) ✅

- [x] 1.1 在 `apps/api/src/modules/complaint/complaint-workflow.service.ts` 添加移交相关方法
  - startTransferProcessing(tenant, complaintId): 开始移交办理
  - submitTransferFeedback(tenant, complaintId, dto): 提交移交反馈
- [x] 1.2 实现 startTransferProcessing 逻辑
  - 状态转换: TRANSFERRED → TRANSFER_PROCESSING
  - 记录 WorkflowLog (action: TRANSFER_START)
  - 记录 AuditLog
- [x] 1.3 实现 submitTransferFeedback 逻辑
  - 状态转换: TRANSFER_PROCESSING → TRANSFER_FEEDBACK
  - 保存 feedbackContent (transferFeedbackContent 字段)
  - 记录 WorkflowLog (action: TRANSFER_FEEDBACK)
  - 调用 NotificationService 向市局发送通知
  - 记录 AuditLog

### Task 2: 后端 DTO 和控制器 (AC: 7, 8, 9) ✅

- [x] 2.1 创建 DTO: `apps/api/src/modules/complaint/dto/transfer-feedback.dto.ts`
- [x] 2.2 在 ComplaintController 添加移交相关端点
  - GET /complaints/transfer (@Roles: TRANSFER_HANDLER)
  - GET /complaints/transfer-count (@Roles: TRANSFER_HANDLER)
  - PUT /complaints/:id/transfer-start (@Roles: TRANSFER_HANDLER)
  - PUT /complaints/:id/transfer-feedback (@Roles: TRANSFER_HANDLER)
- [x] 2.3 实现移交列表查询逻辑 (findTransferComplaints, getTransferPendingCount)
  - 强制过滤 transferredOrgId = 当前用户部门
  - 支持状态筛选：TRANSFERRED, TRANSFER_PROCESSING, TRANSFER_FEEDBACK

### Task 3: 后端数据隔离实现 (AC: 6) ✅

- [x] 3.1 在移交查询中强制过滤 transferredOrgId = 当前用户部门
- [x] 3.2 在操作时验证投诉的 transferredOrgId 匹配当前用户部门
- [x] 3.3 TRANSFER_HANDLER 角色只能访问移交相关功能 (通过 @Roles 装饰器)

### Task 4: 后端状态机扩展 (AC: 4, 5, 10) ✅

- [x] 4.1 状态转换规则已存在于 `apps/api/src/modules/workflow/state-machine.ts`
  - TRANSFERRED → TRANSFER_PROCESSING (action: TRANSFER_START)
  - TRANSFER_PROCESSING → TRANSFER_FEEDBACK (action: TRANSFER_FEEDBACK)
- [x] 4.2 WorkflowAction 枚举值已存在: TRANSFER_START, TRANSFER_FEEDBACK

### Task 5: 后端单元测试 (AC: 4, 5, 6, 10) ✅

- [x] 5.1 在 complaint-workflow.service.spec.ts 添加移交办理测试用例
  - 测试 startTransferProcessing 成功（正常情况）
  - 测试 submitTransferFeedback 成功（正常情况）
  - 测试非 TRANSFERRED 状态拒绝开始办理
  - 测试非 TRANSFER_PROCESSING 状态拒绝提交反馈
  - 测试数据隔离（其他部门无法访问）

### Task 6: 前端 API 服务扩展 (AC: 7, 8, 9) ✅

- [x] 6.1 在 `apps/web/src/services/complaint.ts` 添加移交相关方法
  - fetchTransferComplaints(): 获取移交投诉列表
  - getTransferPendingCount(): 获取移交待办数量
  - startTransferProcessing(): 开始移交办理
  - submitTransferFeedback(): 提交移交反馈

### Task 7: 前端工作台移交待办卡片 (AC: 1) ✅

- [x] 7.1 卡片已存在于 DashboardPage (复用现有 getTransferPendingCount API)
- [x] 7.2 卡片点击跳转到 /complaints/transfer

### Task 8: 前端移交投诉列表页面 (AC: 2) ✅

- [x] 8.1 创建 `apps/web/src/pages/complaint/TransferListPage.tsx`
  - 使用 Tabs 区分状态：待办理、办理中、已反馈
  - 复用 ComplaintTable 组件 (isTransferMode=true)
  - 调用 fetchTransferComplaints API
- [x] 8.2 添加路由配置
  - 路由路径: /complaints/transfer
  - 权限: TRANSFER_HANDLER

### Task 9: 前端移交办理操作组件 (AC: 3, 4, 5) ✅

- [x] 9.1 开始办理使用内联 Modal 确认对话框 (在 ComplaintDetailDrawer)
- [x] 9.2 创建 `apps/web/src/pages/complaint/components/modal/TransferFeedbackModal.tsx`
  - 处理结果文本域（必填，maxLength: 2000）
  - 确认后调用 submitTransferFeedback API
- [x] 9.3 在 ComplaintDetailDrawer 集成移交操作按钮
  - TRANSFERRED 状态显示"开始办理"按钮
  - TRANSFER_PROCESSING 状态显示"提交反馈"按钮
  - 仅对 TRANSFER_HANDLER 角色显示
- [x] 9.4 在 ComplaintTable 添加开始办理按钮 (isTransferMode + onStartTransferProcessing)

### Task 10: 前端类型定义扩展 ✅

- [x] 10.1 ComplaintStatus 枚举已包含移交状态 (TRANSFERRED, TRANSFER_PROCESSING, TRANSFER_FEEDBACK)
- [x] 10.2 TransferFeedbackParams 接口已添加
- [x] 10.3 ComplaintStatusTag 组件已支持移交状态显示

## Dev Notes

### 架构约束与技术要点

- **状态转换规则**:
  - 开始办理: TRANSFERRED → TRANSFER_PROCESSING
  - 提交反馈: TRANSFER_PROCESSING → TRANSFER_FEEDBACK
  - 移交流程与主流程分离，但共享投诉数据模型
  [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Workflows-and-Sequencing]

- **权限控制**:
  - 移交操作仅限 TRANSFER_OPERATOR 角色
  - 数据隔离：查询时强制过滤 transferredOrgId = 当前用户部门
  [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Security]

- **复用组件**:
  - WorkflowService: 状态转换执行
  - NotificationService: 站内消息
  - TenantInterceptor: 数据隔离（需扩展支持 transferredOrgId）
  - AttachmentUploader: 附件上传组件
  [Source: docs/sprint-artifacts/tech-spec-epic-6.md#System-Architecture-Alignment]

- **前置条件**:
  - Story 3.5 已完成，移交功能入口可用
  - 移交部门已在组织架构中配置（OrganizationType = TRANSFER）
  - 移交部门用户已分配 TRANSFER_OPERATOR 角色
  [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Dependencies-and-Integrations]

- **通知触发**:
  - 提交反馈时向市局发送站内通知
  - 通知类型: TRANSFER_FEEDBACK_SUBMITTED
  [Source: docs/epics/epic-6-移交流程.md#Story-6.1]

### Project Structure Notes

**后端文件位置:**
- `apps/api/src/modules/complaint/complaint-workflow.service.ts` - 添加移交办理方法
- `apps/api/src/modules/complaint/complaint.controller.ts` - 添加移交端点
- `apps/api/src/modules/complaint/dto/transfer-feedback.dto.ts` - 反馈 DTO（新建）
- `apps/api/src/modules/workflow/state-machine.ts` - 扩展状态转换规则

**前端文件位置:**
- `apps/web/src/services/complaint.ts` - 添加移交 API 方法
- `apps/web/src/pages/complaint/TransferComplaintList.tsx` - 移交列表页（新建）
- `apps/web/src/components/business/complaint/TransferStartModal.tsx` - 开始办理弹窗（新建）
- `apps/web/src/components/business/complaint/TransferFeedbackModal.tsx` - 提交反馈弹窗（新建）
- `apps/web/src/pages/dashboard/` - 工作台添加移交待办卡片

### Learnings from Previous Story

**From Story 5-6-complaint-completion-satisfaction (Status: done)**

- **ComplaintWorkflowService 模式**: 办结方法的实现模式可复用于移交办理方法
  - 使用 Serializable 事务隔离级别确保数据一致性
  - 状态转换验证后再执行更新
  - 集成 NotificationService 和 WorkflowLog
  [Source: docs/sprint-artifacts/5-6-complaint-completion-satisfaction.md#Dev-Agent-Record]

- **新建文件参考**:
  - `apps/api/src/modules/complaint/dto/complete-complaint.dto.ts` - DTO 结构参考
  - `apps/web/src/components/business/complaint/CompleteModal.tsx` - Modal 组件结构参考

- **DTO 验证模式**:
  - 使用 @IsString + @IsNotEmpty + @MaxLength 验证必填文本
  - @IsOptional + @IsArray + @IsUUID 组合验证可选附件ID列表

- **后端测试覆盖**: 10个测试用例全部通过，本 Story 应参照此覆盖级别

- **技术债务注意**:
  - 前端 Vitest 环境仍有问题，可创建骨架测试文件

### References

- [Source: docs/epics/epic-6-移交流程.md#Story-6.1] (需求来源)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md] (技术规格)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md#APIs-and-Interfaces] (API设计)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Workflows-and-Sequencing] (状态机设计)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Security] (安全架构)
- [Source: docs/architecture/novel-pattern-designs.md#3-多租户数据隔离] (数据隔离模式)
- [Source: docs/sprint-artifacts/5-6-complaint-completion-satisfaction.md#Dev-Agent-Record] (前序Story经验)

## Dev Agent Record

### Context Reference

- docs/sprint-artifacts/6-1-transfer-department-handling.context.xml

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

无

### Completion Notes List

1. **后端实现完成**:
   - 添加 `startTransferProcessing` 和 `submitTransferFeedback` 方法到 `ComplaintWorkflowService`
   - 创建 `TransferFeedbackDto` DTO 类
   - 添加 `findTransferComplaints` 和 `getTransferPendingCount` 查询方法到 `ComplaintQueryService`
   - 在 `ComplaintController` 添加四个移交相关端点
   - 添加 `transferFeedbackContent` 字段到 Prisma schema
   - 添加 `TRANSFER_FEEDBACK_SUBMITTED` 通知类型

2. **前端实现完成**:
   - 创建 `TransferListPage.tsx` 移交投诉列表页面
   - 创建 `TransferFeedbackModal.tsx` 反馈提交模态框
   - 扩展 `ComplaintTable` 支持移交模式
   - 在 `ComplaintDetailDrawer` 添加移交部门操作按钮
   - 添加路由 `/complaints/transfer`
   - 添加 API 服务函数

3. **数据隔离**:
   - 所有移交查询强制过滤 `transferredOrgId = 当前用户部门`
   - 操作时验证投诉的 `transferredOrgId` 匹配当前用户部门

4. **单元测试**:
   - 添加 `startTransferProcessing` 和 `submitTransferFeedback` 测试用例

### File List

**后端新建/修改文件:**
- `apps/api/src/modules/complaint/dto/transfer-feedback.dto.ts` (新建)
- `apps/api/src/modules/complaint/complaint-workflow.service.ts` (修改)
- `apps/api/src/modules/complaint/complaint-query.service.ts` (修改)
- `apps/api/src/modules/complaint/complaint.service.ts` (修改)
- `apps/api/src/modules/complaint/complaint.controller.ts` (修改)
- `apps/api/src/modules/complaint/complaint-workflow.service.spec.ts` (修改)
- `apps/api/prisma/schema.prisma` (修改)

**前端新建/修改文件:**
- `apps/web/src/pages/complaint/TransferListPage.tsx` (新建)
- `apps/web/src/pages/complaint/components/modal/TransferFeedbackModal.tsx` (新建)
- `apps/web/src/pages/complaint/components/modal/index.ts` (修改)
- `apps/web/src/pages/complaint/components/table/ComplaintTable.tsx` (修改)
- `apps/web/src/pages/complaint/ComplaintDetailDrawer.tsx` (修改)
- `apps/web/src/services/complaint.ts` (修改)
- `apps/web/src/App.tsx` (修改)

## Change Log

| 日期 | 变更内容 | 操作者 |
|------|----------|--------|
| 2025-12-09 | 创建 Story 6.1 草稿，定义移交部门办理流程功能需求和任务分解 | Claude Opus 4.5 (SM Agent) |
| 2025-12-09 | 完成 Story 6.1 实现：后端服务、DTO、控制器、数据隔离、单元测试、前端页面、组件、路由 | Claude Opus 4.5 (DEV Agent) |
