# Epic 6: 移交流程

**Epic目标：** 实现非公安业务投诉移交至督察/法制/纪检部门的完整流程。

**业务价值：** 对于不属于公安职责范围的投诉，能够快速移交给正确的部门处理，避免推诿扯皮。

**覆盖FR:** FR61-FR64

---

## Story 6.1: 移交部门办理流程

**用户故事：**
作为移交部门用户（督察/法制/纪检），
我想查看移交给我的投诉并提交处理反馈，
以便完成移交业务处理。

**验收标准：**

**Given** 移交部门用户登录
**When** 进入工作台
**Then** 显示"移交待办"卡片，统计本部门未办结的移交投诉数量

**Given** 用户点击"移交待办"
**When** 进入移交投诉列表
**Then** 仅显示 transferredOrgId = 本部门 且状态为"已移交"或"移交办理中"的投诉

**Given** 用户点击某条移交投诉
**When** 查看详情
**Then** 显示完整投诉信息和"开始办理"按钮

**Given** 用户点击"开始办理"
**When** 确认
**Then** 状态更新为"移交办理中"（TRANSFER_PROCESSING）

**Given** 移交部门办理完成
**When** 点击"提交反馈"并填写处理结果（文本+附件）
**Then** 状态更新为"移交已反馈"（TRANSFER_FEEDBACK）
**And** 向市局发送通知

**Prerequisites:** Story 3.5

**技术细节：**
- 移交流程状态：TRANSFERRED → TRANSFER_PROCESSING → TRANSFER_FEEDBACK → TRANSFER_COMPLETED
- 移交部门用户权限：Role.TRANSFER_OPERATOR
- 数据隔离：只能查看 transferredOrgId = 本部门的投诉

---

## Story 6.2: 市局审核移交反馈并办结

**用户故事：**
作为市局用户，
我想审核移交部门的反馈并办结移交投诉，
以便完成移交流程闭环。

**验收标准：**

**Given** 市局用户在移交投诉列表中
**When** 点击状态为"移交已反馈"的投诉
**Then** 详情页显示移交部门的处理结果和附件

**Given** 用户审核移交反馈
**When** 点击"办结"按钮
**Then** 状态更新为"移交已办结"（TRANSFER_COMPLETED）
**And** 记录 completedAt 时间
**And** 向移交部门发送通知
**And** 显示成功提示

**Prerequisites:** Story 6.1

**技术细节：**
- API: PUT /api/complaints/:id/transfer-complete
- 状态转换：TRANSFER_FEEDBACK → TRANSFER_COMPLETED（终态）

---
