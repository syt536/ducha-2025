# Story 6.2: 市局审核移交反馈并办结

Status: done

## Story

作为市局用户，
我想审核移交部门的反馈并办结移交投诉，
以便完成移交流程闭环。

## Acceptance Criteria

1. **AC1: 移交反馈列表筛选 (FR64, AC-6.5)**
   - Given 市局用户登录系统
   - When 访问移交投诉列表并筛选状态为"移交已反馈"
   - Then 列表显示所有 status = TRANSFER_FEEDBACK 的投诉
   - And 列表显示字段：投诉编号、投诉内容摘要、移交部门、移交时间、反馈时间

2. **AC2: 移交反馈详情查看 (FR64, AC-6.5)**
   - Given 市局用户点击状态为 TRANSFER_FEEDBACK 的投诉
   - When 查看详情
   - Then 详情页显示完整投诉信息（基本信息、投诉内容、移交原因）
   - And 显示移交部门的处理结果（transferFeedbackContent 字段）
   - And 显示移交部门上传的附件（如有）
   - And 显示"办结"按钮

3. **AC3: 附件在线预览 (FR64, AC-6.5)**
   - Given 市局用户在移交投诉详情页
   - When 移交反馈包含附件
   - Then 支持在线预览图片附件（缩略图和大图）
   - And 支持在线预览 PDF 附件
   - And 支持在线播放音频附件
   - And 支持下载所有类型附件

4. **AC4: 办结移交投诉 (FR64, AC-6.6)**
   - Given 市局用户在移交投诉详情页
   - When 状态为 TRANSFER_FEEDBACK 且点击"办结"按钮
   - Then 弹出确认对话框（可选填审核意见）
   - And 确认后状态更新为 TRANSFER_COMPLETED
   - And 记录 completedAt 时间
   - And 记录操作日志（WorkflowLog: action = TRANSFER_COMPLETE）
   - And 记录审计日志（AuditLog）
   - And 显示成功提示"移交投诉已办结"

5. **AC5: 办结通知发送 (FR64, AC-6.6)**
   - Given 市局用户成功办结移交投诉
   - When 办结操作完成
   - Then 向移交部门发送站内消息通知（通知类型: TRANSFER_COMPLETED）
   - And 通知内容包含投诉编号和办结信息

6. **AC6: 状态校验 (Business Rule)**
   - Given 用户调用办结 API
   - When 投诉状态不是 TRANSFER_FEEDBACK
   - Then 返回 400 BadRequest
   - And 错误消息指明当前状态不允许办结操作

7. **AC7: API契约 - 办结移交端点**
   - PUT /api/complaints/:id/transfer-complete
   - 权限: CITY_ADMIN, CITY_OPERATOR
   - RequestBody: `{ comment?: string }` (可选审核意见)
   - 前置状态: TRANSFER_FEEDBACK
   - 目标状态: TRANSFER_COMPLETED
   - 响应: 200 OK + 更新后的投诉对象

8. **AC8: 已办结状态不可再操作 (FR60)**
   - Given 移交投诉已办结 (status = TRANSFER_COMPLETED)
   - When 尝试对该投诉执行任何状态变更操作
   - Then 返回 400 BadRequest
   - And 错误消息指明投诉已办结，不可修改

## Tasks / Subtasks

### Task 1: 后端服务 - 办结移交方法实现 (AC: 4, 5, 6, 8)

- [x] 1.1 在 `apps/api/src/modules/complaint/complaint-workflow.service.ts` 添加 `completeTransfer` 方法
  - 参数: tenant: TenantContext, complaintId: string, dto: TransferCompleteDto
  - 状态转换: TRANSFER_FEEDBACK → TRANSFER_COMPLETED
  - 记录 completedAt 时间
  - 记录 WorkflowLog (action: TRANSFER_COMPLETE)
  - 记录 AuditLog
- [x] 1.2 在方法中调用 NotificationService 向移交部门发送通知
  - 通知类型: TRANSFER_COMPLETED
  - 目标: transferredOrgId 对应的部门

### Task 2: 后端 DTO 和控制器 (AC: 7)

- [x] 2.1 创建 DTO: `apps/api/src/modules/complaint/dto/transfer-complete.dto.ts`
  - comment: 可选字符串，审核意见
- [x] 2.2 在 ComplaintController 添加办结端点
  - PUT /complaints/:id/transfer-complete
  - @Roles: CITY_ADMIN, CITY_OPERATOR
  - 调用 completeTransfer 方法

### Task 3: 后端状态机扩展 (AC: 4, 6, 8)

- [x] 3.1 验证 `apps/api/src/modules/workflow/state-machine.ts` 包含规则:
  - TRANSFER_FEEDBACK → TRANSFER_COMPLETED (action: TRANSFER_COMPLETE)
- [x] 3.2 规则已存在（line 29），无需添加
- [x] 3.3 确保 WorkflowAction 枚举包含 TRANSFER_COMPLETE

### Task 4: 后端通知类型扩展 (AC: 5)

- [x] 4.1 在 NotificationType 枚举中添加 TRANSFER_COMPLETED
- [x] 4.2 配置通知模板和消息内容

### Task 5: 后端单元测试 (AC: 4, 5, 6, 8)

- [x] 5.1 在 complaint-workflow.service.spec.ts 添加 completeTransfer 测试用例（10个测试）
  - 测试正常办结流程（TRANSFER_FEEDBACK → TRANSFER_COMPLETED）
  - 测试 completedAt 时间记录
  - 测试 WorkflowLog 记录
  - 测试非 TRANSFER_FEEDBACK 状态拒绝办结
  - 测试已办结投诉拒绝再次操作
  - 测试通知发送调用
  - 测试审计日志记录

### Task 6: 前端 API 服务扩展 (AC: 7)

- [x] 6.1 在 `apps/web/src/services/complaint.ts` 添加 `completeTransfer` 方法
  - PUT /complaints/:id/transfer-complete
  - 参数: complaintId, comment?

### Task 7: 前端移交反馈详情展示 (AC: 2, 3)

- [x] 7.1 创建 `TransferFeedbackCard.tsx` 组件展示移交反馈内容
  - 显示移交部门处理结果（transferFeedbackContent）
  - 在 ComplaintDetailDrawer 中集成
- [x] 7.2 确保附件预览功能正常（复用现有 AttachmentPreview 组件）

### Task 8: 前端办结操作组件 (AC: 4)

- [x] 8.1 创建 `apps/web/src/pages/complaint/components/modal/TransferCompleteModal.tsx`
  - 确认对话框
  - 可选填审核意见文本域
  - 显示移交反馈内容
  - 确认后调用 completeTransfer API
- [x] 8.2 在 ComplaintDetailDrawer 集成办结按钮
  - TRANSFER_FEEDBACK 状态显示"办结"按钮
  - 仅对 CITY_ADMIN, CITY_OPERATOR 角色显示
- [x] 8.3 在 modal/index.ts 导出新组件

### Task 9: 前端移交列表状态筛选 (AC: 1)

- [x] 9.1 在 ComplaintFilterPanel 状态筛选中添加移交相关状态:
  - TRANSFER_PROCESSING（移交办理中）
  - TRANSFER_FEEDBACK（移交待审核）
  - TRANSFER_COMPLETED（移交已办结）
  - EXTENSION_PENDING（延期待审批）
- [x] 9.2 市局用户可通过主投诉列表筛选查看所有移交投诉

### Task 10: 前端类型定义扩展

- [x] 10.1 在 `packages/shared/src/types/complaint.ts` Complaint 接口添加:
  - transferReason?: string（移交原因）
  - transferFeedbackContent?: string（移交反馈内容）
- [x] 10.2 ComplaintStatusTag 已支持所有状态显示

## Dev Notes

### 架构约束与技术要点

- **状态转换规则**:
  - 办结: TRANSFER_FEEDBACK → TRANSFER_COMPLETED（终态）
  - TRANSFER_COMPLETED 是移交流程的终态，不允许任何后续状态变更
  [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Workflows-and-Sequencing]

- **权限控制**:
  - 办结操作仅限 CITY_ADMIN 和 CITY_OPERATOR 角色
  - 市局用户可查看所有移交投诉，不受 transferredOrgId 限制
  [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Security]

- **复用组件**:
  - WorkflowService: 状态转换执行
  - NotificationService: 站内消息
  - AttachmentPanel/AttachmentPreview: 附件展示和预览
  - ComplaintDetailDrawer: 详情展示
  [Source: docs/sprint-artifacts/tech-spec-epic-6.md#System-Architecture-Alignment]

- **通知触发**:
  - 办结时向移交部门发送站内通知
  - 通知类型: TRANSFER_COMPLETED
  [Source: docs/epics/epic-6-移交流程.md#Story-6.2]

- **数据记录**:
  - 办结时记录 completedAt 时间戳
  - 审核意见存储位置待定（可用 WorkflowLog.note 或新增字段）

### Project Structure Notes

**后端文件位置:**
- `apps/api/src/modules/complaint/complaint-workflow.service.ts` - 添加 completeTransfer 方法
- `apps/api/src/modules/complaint/complaint.controller.ts` - 添加办结端点
- `apps/api/src/modules/complaint/dto/transfer-complete.dto.ts` - 办结 DTO（新建）
- `apps/api/src/modules/workflow/state-machine.ts` - 验证/添加状态转换规则

**前端文件位置:**
- `apps/web/src/services/complaint.ts` - 添加 completeTransfer API 方法
- `apps/web/src/pages/complaint/components/modal/TransferCompleteModal.tsx` - 办结弹窗（新建）
- `apps/web/src/pages/complaint/ComplaintDetailDrawer.tsx` - 集成办结按钮和反馈展示

### Learnings from Previous Story

**From Story 6-1-transfer-department-handling (Status: done)**

- **ComplaintWorkflowService 模式**: `startTransferProcessing` 和 `submitTransferFeedback` 方法的实现模式可直接复用于 `completeTransfer` 方法
  - 使用 Serializable 事务隔离级别确保数据一致性
  - 状态转换验证后再执行更新
  - 集成 NotificationService 和 WorkflowLog

- **DTO 结构参考**: `TransferFeedbackDto` 结构可参考创建 `TransferCompleteDto`
  - 可选的 comment 字段用于审核意见

- **新建文件参考**:
  - `apps/api/src/modules/complaint/dto/transfer-feedback.dto.ts` - DTO 结构参考
  - `apps/web/src/pages/complaint/components/modal/TransferFeedbackModal.tsx` - Modal 组件结构参考

- **移交列表页**: `TransferListPage.tsx` 已创建，支持移交投诉列表展示
  - 市局审核需确保可见所有移交投诉

- **数据字段**: `transferFeedbackContent` 字段已添加到 Prisma schema，用于存储移交反馈内容

- **通知类型**: `TRANSFER_FEEDBACK_SUBMITTED` 已添加，本 Story 需添加 `TRANSFER_COMPLETED`

[Source: docs/sprint-artifacts/6-1-transfer-department-handling.md#Dev-Agent-Record]

### References

- [Source: docs/epics/epic-6-移交流程.md#Story-6.2] (需求来源)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md] (技术规格)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md#APIs-and-Interfaces] (API设计)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Workflows-and-Sequencing] (状态机设计)
- [Source: docs/sprint-artifacts/tech-spec-epic-6.md#Acceptance-Criteria] (AC-6.5, AC-6.6)
- [Source: docs/prd/functional-requirements功能需求.md#FR64] (功能需求)
- [Source: docs/architecture/implementation-patterns.md] (实现模式)
- [Source: docs/sprint-artifacts/6-1-transfer-department-handling.md#Dev-Agent-Record] (前序Story经验)

## Dev Agent Record

### Context Reference

- docs/sprint-artifacts/6-2-city-review-transfer-completion.context.xml

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- 所有 280 个后端测试通过（包含 10 个新增 completeTransfer 测试）
- TypeScript 前端类型检查通过

### Completion Notes List

1. **后端实现**: 完成 `completeTransfer` 方法，支持 TRANSFER_FEEDBACK → TRANSFER_COMPLETED 状态转换
2. **状态机验证**: 确认状态转换规则已存在于 state-machine.ts (line 29)
3. **通知类型**: 在 Prisma schema NotificationType 枚举中添加 TRANSFER_COMPLETED
4. **测试覆盖**: 新增 10 个 completeTransfer 测试用例，覆盖正常流程、错误场景、通知发送等
5. **前端组件**: 创建 TransferCompleteModal 和 TransferFeedbackCard 组件
6. **类型扩展**: 在 shared 包 Complaint 接口添加 transferReason 和 transferFeedbackContent 字段
7. **状态筛选**: 在 ComplaintFilterPanel 添加移交相关状态选项

### File List

**新建文件:**
- `apps/api/src/modules/complaint/dto/transfer-complete.dto.ts` - 办结 DTO
- `apps/web/src/pages/complaint/components/modal/TransferCompleteModal.tsx` - 办结弹窗组件
- `apps/web/src/pages/complaint/components/detail/TransferFeedbackCard.tsx` - 移交反馈卡片组件

**修改文件:**
- `apps/api/src/modules/complaint/complaint-workflow.service.ts` - 添加 completeTransfer 方法
- `apps/api/src/modules/complaint/complaint.service.ts` - 添加代理方法
- `apps/api/src/modules/complaint/complaint.controller.ts` - 添加 PUT /transfer-complete 端点
- `apps/api/src/modules/complaint/complaint-workflow.service.spec.ts` - 添加 10 个测试用例
- `apps/api/prisma/schema.prisma` - NotificationType 枚举添加 TRANSFER_COMPLETED
- `apps/web/src/services/complaint.ts` - 添加 completeTransfer API 方法
- `apps/web/src/pages/complaint/ComplaintDetailDrawer.tsx` - 集成办结按钮和移交反馈卡片
- `apps/web/src/pages/complaint/components/modal/index.ts` - 导出 TransferCompleteModal
- `apps/web/src/pages/complaint/components/detail/index.ts` - 导出 TransferFeedbackCard
- `apps/web/src/pages/complaint/components/filter/ComplaintFilterPanel.tsx` - 添加移交状态筛选选项
- `packages/shared/src/types/complaint.ts` - Complaint 接口添加移交相关字段

## Change Log

| 日期 | 变更内容 | 操作者 |
|------|----------|--------|
| 2025-12-09 | 创建 Story 6.2 草稿，定义市局审核移交反馈并办结功能需求和任务分解 | Claude Opus 4.5 (SM Agent) |
| 2025-12-09 | 完成 Story 6.2 所有任务，包括后端 API、前端组件、测试用例 | Claude Opus 4.5 (DEV Agent) |
