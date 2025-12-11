# Epic 4: 派发与督办管理

**Epic目标：** 实现智能派发推荐、批量派发、SLA自动计算和超期预警功能。

**业务价值：** 市局能够快速将投诉派发到正确的责任单位，系统自动计算办理时限并在即将超期时预警，确保投诉件及时处理。

**覆盖FR:** FR30-FR40

---

## Story 4.1: 智能派发推荐引擎

**用户故事：**
作为市局用户，
我想在派发投诉时系统根据事发地点自动推荐责任单位，
以便减少人工判断，提高派发准确性。

**验收标准：**

**Given** 投诉登记时填写了事发地点
**When** 市局用户在列表中勾选投诉并点击"派发"按钮
**Then** 弹出派发对话框
**And** 系统根据地点关键词推荐责任单位：
- 地点包含"海城" → 推荐"海城市局"
- 地点包含"台安" → 推荐"台安县局"
- 地点包含"铁东" → 推荐"铁东分局"
- ...（其他匹配规则）

**And** 推荐单位在下拉列表中标记"推荐"图标并置顶
**And** 用户可手动选择其他单位

**Given** 无法识别地点或地点为空
**When** 打开派发对话框
**Then** 不显示推荐，用户手动选择单位

**Prerequisites:** Story 3.4

**技术细节：**
- 实现 DispatchRecommendationService
- 使用简单关键词匹配算法（可后续升级为机器学习模型）
- 匹配规则配置化（存储在数据库或配置文件）
- API: GET /api/complaints/:id/recommend-org

**UX交互细节：**
- UnitSelector 组件（UX Design 第469-473行）
- 推荐单位显示"⭐ 推荐"标签
- 下拉列表按组织类型分组（分县局、交警、支队）

---

## Story 4.2: 单个派发与批量派发

**用户故事：**
作为市局用户，
我想支持单个派发和批量派发投诉至责任单位，
以便提高工作效率。

**验收标准：**

**Given** 市局用户在投诉列表页
**When** 勾选单个或多个状态为"已受理"的投诉
**Then** 顶部操作栏显示"派发"按钮

**Given** 用户点击"派发"按钮
**When** 选择的投诉件属于同一推荐单位
**Then** 派发对话框默认选中推荐单位
**And** 显示"将 N 件投诉派发至 {单位名称}"

**Given** 选择的投诉件推荐单位不同
**When** 打开派发对话框
**Then** 提示"所选投诉推荐单位不一致，请手动选择"
**And** 不预选单位

**Given** 用户确认派发
**When** 点击"确认派发"按钮
**Then** 对所有选中投诉执行以下操作：
- 状态更新为"已派发"
- 设置 assignedOrgId
- 记录 dispatchedAt 时间
- 调用 SlaService 计算 deadline（派发次日起算，第5工作日24:00）
- 记录 WorkflowLog
- 向责任单位发送通知

**And** 显示成功提示"成功派发 N 件投诉"

**Prerequisites:** Story 4.1

**技术细节：**
- API: PUT /api/complaints/batch-dispatch
- RequestBody: { complaintIds: string[], organizationId: string }
- 使用事务确保批量操作原子性
- 调用 SlaService.calculateDeadline()

**UX交互细节：**
- 勾选框在表格第一列
- 批量操作栏固定在表格上方
- 派发对话框宽度560px
- 确认按钮为主按钮（警务深蓝）

---

## Story 4.3: SLA时限自动计算（工作日算法）

**用户故事：**
作为系统，
我需要在派发投诉时自动计算办理截止时间（派发次日起算，第5个工作日24:00），并跳过周末和节假日，
以便为督办管理提供准确的时间基准。

**验收标准：**

**Given** 系统管理员已配置2025年的节假日数据
**When** 市局用户派发投诉（dispatchedAt = 2025-11-27 14:00）
**Then** 系统计算 deadline：
- 起算日：2025-11-28（派发次日）
- 第1工作日：2025-11-28（周五）
- 第2工作日：2025-12-01（周一，跳过周末）
- 第3工作日：2025-12-02（周二）
- 第4工作日：2025-12-03（周三）
- 第5工作日：2025-12-04（周四）
- **deadline = 2025-12-04 23:59:59**

**Given** 节假日表中标记某日为休息日（type=HOLIDAY）
**When** 计算工作日时遇到该日期
**Then** 跳过该日，不计入工作日

**Given** 节假日表中标记某日为调休工作日（type=WORKDAY，如周六上班）
**When** 计算工作日时遇到该日期
**Then** 计入工作日

**Prerequisites:** Story 4.2, 节假日配置功能（Epic 8）

**技术细节：**
- 实现 SlaService.calculateDeadline(dispatchDate: Date): Promise<Date>
- 使用 date-fns 库处理日期计算（addDays, isWeekend, endOfDay）
- 从 holidays 表查询当年节假日数据并缓存
- 工作日判断逻辑：
  1. 如在 holidays 表中且 type=HOLIDAY → 非工作日
  2. 如在 holidays 表中且 type=WORKDAY → 工作日
  3. 否则：周一至周五为工作日，周六日为非工作日

**Architecture参考：**
- Architecture.md 第382-464行：SLA计算引擎完整实现
- Prisma Schema: Holiday 表定义（Architecture.md 第360-378行）

---

## Story 4.4: 剩余工作日计算与状态标识

**用户故事：**
作为系统，
我需要实时计算每件投诉的剩余工作日，并根据剩余时间标识状态（正常/即将超期/已超期），
以便在界面上提供视觉预警。

**验收标准：**

**Given** 投诉已派发且设置了 deadline
**When** 系统计算剩余工作日（remainingDays）
**Then** 根据 remainingDays 和当前时间判断 SLA 状态：
- remainingDays > 2 → SlaStatus.NORMAL（正常，绿色）
- remainingDays == 1 或 2 → SlaStatus.WARNING（即将超期，黄色）
- remainingDays == 0 且当前时间 < deadline → SlaStatus.WARNING
- 当前时间 >= deadline 且状态未办结 → SlaStatus.OVERDUE（已超期，红色）
- 状态已办结且办结时间 < deadline → SlaStatus.COMPLETED（正常办结，绿色）
- 状态已办结且办结时间 >= deadline → SlaStatus.OVERDUE_COMPLETED（超期办结，橙色）

**Given** 投诉列表加载
**When** 前端调用 GET /api/complaints
**Then** 后端返回每个投诉的 slaInfo:
```json
{
  "deadline": "2025-12-04T23:59:59Z",
  "remainingDays": 3,
  "status": "NORMAL"
}
```

**Prerequisites:** Story 4.3

**技术细节：**
- 实现 SlaService.calculateRemainingDays(deadline: Date): Promise<number>
- 实现 SlaService.getSlaStatus(complaint: Complaint): Promise<SlaInfo>
- 前端使用 SlaIndicator 组件展示（数字 + 颜色 + 图标）

**UX交互细节：**
- SlaIndicator 组件（UX Design 第461-465行）
- 显示格式："剩余 3 工作日"（绿色）/ "剩余 1 工作日"（黄色）/ "已超期 2 工作日"（红色）
- 在列表、详情页、工作台都显示该指示器

---

## Story 4.5: 即将超期与已超期投诉列表

**用户故事：**
作为市局用户或分县局用户，
我想快速查看所有即将超期和已超期的投诉件，
以便优先处理紧急投诉。

**验收标准：**

**Given** 用户在投诉管理页面
**When** 点击"即将超期"Tab
**Then** 列表仅显示 SlaStatus == WARNING 的投诉
**And** 按 remainingDays 升序排列（最紧急的在前）

**Given** 用户在投诉管理页面
**When** 点击"已超期"Tab
**Then** 列表仅显示 SlaStatus == OVERDUE 的投诉
**And** 按超期天数降序排列（超期最久的在前）

**Given** 分县局用户查看"即将超期"或"已超期"列表
**When** 加载数据
**Then** 仅显示本单位相关的投诉（数据隔离）

**Given** 市局用户查看
**When** 加载数据
**Then** 显示全局所有单位的即将超期/已超期投诉

**Prerequisites:** Story 4.4

**技术细节：**
- API: GET /api/complaints?slaStatus=WARNING
- API: GET /api/complaints?slaStatus=OVERDUE
- 后端根据 deadline 和当前时间动态计算过滤

**UX交互细节：**
- 使用 Tabs 组件切换：全部、待办、即将超期、已超期
- 列表顶部显示统计数字："即将超期 12 件"
- 即将超期投诉行背景浅黄色高亮
- 已超期投诉行背景浅红色高亮

---
