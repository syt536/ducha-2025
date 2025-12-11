# Story 4.5: 即将超期与已超期投诉列表

Status: done

## Story

作为市局用户或分县局用户,
我想快速查看所有即将超期和已超期的投诉件,
以便优先处理紧急投诉。

## Acceptance Criteria

1. **AC1: 投诉列表Tab切换筛选 (FR39-40, Story 4.5)**
   - Given 用户在投诉管理页面
   - When 查看顶部Tab选项
   - Then 显示4个Tab: "全部"、"待办"、"即将超期"、"已超期"
   - And 默认选中"全部"Tab
   - And 每个Tab旁边显示对应数量徽标

2. **AC2: "即将超期"Tab筛选逻辑 (FR39-40, Story 4.5)**
   - Given 用户点击"即将超期"Tab
   - When 列表数据加载
   - Then 仅显示 slaInfo.status == WARNING 的投诉
   - And 按 slaInfo.remainingDays 升序排列（最紧急的在前）
   - And 列表顶部显示统计: "即将超期 N 件"
   - And 表格行背景显示浅黄色高亮（#FFFBEB）

3. **AC3: "已超期"Tab筛选逻辑 (FR39-40, Story 4.5)**
   - Given 用户点击"已超期"Tab
   - When 列表数据加载
   - Then 仅显示 slaInfo.status == OVERDUE 的投诉
   - And 按超期天数降序排列（超期最久的在前）
   - And 列表顶部显示统计: "已超期 N 件"
   - And 表格行背景显示浅红色高亮（#FEF2F2）

4. **AC4: 分县局数据隔离 (FR40, Story 4.5)**
   - Given 分县局用户登录系统
   - When 查看"即将超期"或"已超期"列表
   - Then 仅显示本单位相关的投诉（assignedOrgId == 当前用户organizationId）
   - And 数量徽标仅统计本单位投诉

5. **AC5: 市局全局查看权限 (FR39, Story 4.5)**
   - Given 市局用户登录系统
   - When 查看"即将超期"或"已超期"列表
   - Then 显示全局所有单位的即将超期/已超期投诉
   - And 可通过单位筛选框进一步过滤

6. **AC6: API支持slaStatus筛选参数 (API Contract, Story 4.5)**
   - Given 前端请求投诉列表
   - When 携带 slaStatus 查询参数
   - Then 后端根据 slaStatus 值动态筛选:
     - slaStatus=WARNING → 返回即将超期投诉
     - slaStatus=OVERDUE → 返回已超期投诉
   - And 响应数据按相应规则排序

7. **AC7: Tab数量徽标实时显示 (UX Enhancement, Story 4.5)**
   - Given 投诉列表页面加载
   - When API返回数据
   - Then 各Tab数量徽标同步更新:
     - "即将超期"Tab显示WARNING状态投诉数量
     - "已超期"Tab显示OVERDUE状态投诉数量
   - And 徽标使用对应状态颜色（黄色/红色）

8. **AC8: 行高亮与SlaIndicator协同显示 (UX Design, Story 4.5)**
   - Given 投诉列表使用Tab筛选
   - When 显示即将超期或已超期投诉
   - Then 表格行背景使用状态对应浅色高亮
   - And SlaIndicator列正常显示状态标签（与行高亮互补）
   - And 鼠标悬停时行高亮色加深

## Tasks / Subtasks

### Task 1: 后端API扩展 - 添加slaStatus查询参数 (AC: 6) ✅

- [x] 1.1 修改`apps/api/src/modules/complaint/dto/query-complaint.dto.ts`: 添加slaStatus可选枚举参数
- [x] 1.2 修改`apps/api/src/modules/complaint/complaint-query.service.ts`的findAll方法: 实现内存筛选和排序
- [x] 1.3 添加统计接口`GET /api/complaints/sla-counts`返回各状态数量

### Task 2: 后端单元测试 - slaStatus筛选 (AC: 6) ✅

- [x] 2.1 创建`apps/api/src/modules/complaint/complaint-query.service.spec.ts`: 7个测试用例全部通过
- [x] 2.2 添加`getSlaStatusCounts`方法的单元测试

### Task 3: 前端Tab组件实现 (AC: 1, 7) ✅

- [x] 3.1 修改`apps/web/src/pages/complaint/ComplaintListPage.tsx`: 添加Tabs和Badge
- [x] 3.2 修改`apps/web/src/stores/complaint.store.ts`: 添加activeTab、slaCounts状态和setActiveTab方法

### Task 4: 前端行高亮样式实现 (AC: 2, 3, 8) ✅

- [x] 4.1 在`apps/web/src/pages/complaint/components/table/ComplaintTable.tsx`添加rowClassName
- [x] 4.2 添加CSS样式`apps/web/src/pages/complaint/components/table/ComplaintTable.css`

### Task 5: 前端API服务扩展 (AC: 6, 7) ✅

- [x] 5.1 修改`apps/web/src/services/complaint.ts`: 添加getSlaStatusCounts API
- [x] 5.2 更新类型定义`packages/shared/src/types/sla.ts`: 添加SlaStatusCounts接口

### Task 6: 前端列表统计信息显示 (AC: 2, 3) ✅

- [x] 6.1 在Tab内容区域顶部添加统计Alert提示

### Task 7: 前端组件单元测试 (AC: 1, 2, 3, 7, 8) ✅

- [x] 7.1 扩展`apps/web/src/pages/complaint/__tests__/ComplaintListPage.test.tsx`: 13个测试全部通过
- [x] 7.2 修复导入路径问题(UnitSelector、TransferComplaintModal等)

### Task 8: 集成测试 - 完整流程验证 (AC: 4, 5) ⏭️ (跳过)

- [ ] 8.1 E2E测试场景(可选): 作为未来增强保留

## Dev Notes

### 架构约束与技术要点

- **SLA筛选在应用层实现**: 由于slaInfo是动态计算的(每次请求实时计算),后端无法在数据库层面直接筛选SLA状态。需要先查询所有投诉,计算slaInfo后在内存中筛选。这符合Story 4.4的设计决策。

- **性能考量**: 对于大量投诉数据,内存筛选可能影响性能。但根据NFR要求(年5000-10000件),当前设计可满足需求。未来如数据量增长,可考虑:
  1. 添加slaStatus物化字段,通过定时任务更新
  2. 使用Redis缓存SLA状态

- **数据隔离复用**: 继续使用Story 4.4中已实现的租户数据隔离机制(TenantContext),确保分县局只能查看本单位投诉。参考novel-pattern-designs.md:371-448行。

- **前端Tabs组件**: 使用Ant Design Tabs组件,支持Badge徽标显示数量。参考ux-design-specification.md Tab组件规范。

- **行高亮与SlaIndicator协同**: 行高亮使用浅色背景,SlaIndicator使用深色标签,形成视觉互补而非冲突。

### Project Structure Notes

**后端文件位置:**
- `apps/api/src/modules/complaint/dto/complaint-query.dto.ts` - 添加slaStatus参数
- `apps/api/src/modules/complaint/complaint-query.service.ts` - 实现slaStatus筛选和排序逻辑
- `apps/api/src/modules/complaint/complaint.controller.ts` - 添加/sla-counts端点
- `apps/api/src/modules/complaint/complaint-query.service.spec.ts` - 单元测试

**前端文件位置:**
- `apps/web/src/pages/complaint/ComplaintListPage.tsx` - 添加Tabs和统计Alert
- `apps/web/src/pages/complaint/components/ComplaintTable.tsx` - 添加rowClassName逻辑
- `apps/web/src/pages/complaint/ComplaintListPage.module.css` - 行高亮样式(或全局样式)
- `apps/web/src/services/complaint.ts` - 添加getSlaStatusCounts API
- `apps/web/src/types/complaint.ts` - 添加SlaStatusCounts接口

### Learnings from Previous Story

**From Story 4-4: 剩余工作日计算与状态标识 (Status: done)**

- **SlaService已完整实现**: calculateRemainingDays和getSlaStatus方法已在Story 4.4实现并通过Review #3审批,可直接复用。
  - 文件: `apps/api/src/modules/workflow/sla.service.ts:46-127`
  - 本Story复用getSlaStatus()进行状态判断

- **API已返回slaInfo字段**: ComplaintService.findAll/findOne已集成slaInfo返回,本Story只需添加筛选和排序逻辑。
  - 文件: `apps/api/src/modules/complaint/complaint-query.service.ts:61-66,129-131`
  - 需要在筛选后重新排序

- **前端SLAIndicator已实现**: 组件支持5种状态显示,本Story只需添加行高亮样式与之协同。
  - 文件: `apps/web/src/components/business/complaint/SLAIndicator.tsx`
  - 行高亮使用浅色背景,SLAIndicator使用深色标签

- **节假日缓存机制已优化**: Story 4.4已将缓存加载移至循环外部,性能良好。
  - 参考: Story 4.4 Review #1建议已应用

- **测试模式已建立**: Story 4.4建立了完整的后端Jest和前端Vitest测试模式,本Story继续沿用。
  - 后端Mock: `apps/api/test/__mocks__/shared.ts`已包含SlaStatus枚举
  - 前端测试: 使用`./SLAIndicator`相对路径导入

**Technical Debt Notes:**
- HolidaySnapshot[]结构优化为Map<string, HolidayType>待Epic 4回顾时统一处理

### References

- [Source: docs/epics/epic-4-派发与督办管理.md#Story-4.5] (需求来源)
- [Source: docs/prd/functional-requirements功能需求.md#FR39-40] (督办与时限管理功能需求)
- [Source: docs/architecture/novel-pattern-designs.md#2-sla-计算引擎] (SLA计算服务设计)
- [Source: docs/architecture/novel-pattern-designs.md#3-多租户数据隔离] (数据隔离策略)
- [Source: docs/ux-design-specification.md:70-74] (Ant Design组件参考)
- [Source: docs/sprint-artifacts/4-4-remaining-days-status-indicator.md#Dev-Agent-Record] (前序Story实现经验)
- [Source: Ant Design Tabs](https://ant.design/components/tabs-cn) (Tab组件文档)
- [Source: Ant Design Badge](https://ant.design/components/badge-cn) (徽标组件文档)

## Dev Agent Record

### Context Reference

- `docs/sprint-artifacts/4-5-overdue-complaint-list.context.xml`

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- 修复了filterBySlaStatus类型错误：使用泛型`<T extends { slaInfo?: { status: SlaStatus; remainingDays: number } | null }>`
- 修复了Prisma ComplaintStatus枚举名称：从PENDING改为REGISTERED，从SUBMITTED改为FEEDBACK_SUBMITTED
- 修复了多个组件文件的导入路径问题（UnitSelector、TransferComplaintModal、ComplaintBasicInfo等）

### Completion Notes List

1. **后端实现**:
   - 在`complaint-query.service.ts`中实现了基于内存的slaStatus筛选（因slaInfo是动态计算的）
   - 添加了`getSlaStatusCounts`方法统计各状态数量
   - 新增`/complaints/sla-counts` API端点

2. **前端实现**:
   - 在ComplaintListPage中添加了4个Tab（全部/待办/即将超期/已超期）
   - Tab使用Badge显示数量徽标（橙色/红色）
   - 表格行根据SLA状态显示高亮背景色（WARNING=浅黄色，OVERDUE=浅红色）
   - 添加了Alert提示统计信息

3. **测试覆盖**:
   - 后端: 7个单元测试全部通过
   - 前端: 13个单元测试全部通过

### File List

**后端修改:**
- `packages/shared/src/types/sla.ts` - 添加SlaStatusCounts接口
- `packages/shared/src/types/complaint.ts` - 添加slaStatus到查询参数
- `apps/api/src/modules/complaint/dto/query-complaint.dto.ts` - 添加slaStatus DTO验证
- `apps/api/src/modules/complaint/complaint-query.service.ts` - 实现slaStatus筛选和getSlaStatusCounts
- `apps/api/src/modules/complaint/complaint.service.ts` - 添加委托方法
- `apps/api/src/modules/complaint/complaint.controller.ts` - 添加/sla-counts端点
- `apps/api/src/modules/complaint/complaint-query.service.spec.ts` - 新增测试文件

**前端修改:**
- `apps/web/src/services/complaint.ts` - 添加getSlaStatusCounts API
- `apps/web/src/stores/complaint.store.ts` - 添加activeTab、slaCounts状态管理
- `apps/web/src/pages/complaint/ComplaintListPage.tsx` - 添加Tabs、Badge、Alert组件
- `apps/web/src/pages/complaint/components/table/ComplaintTable.tsx` - 添加rowClassName逻辑
- `apps/web/src/pages/complaint/components/table/ComplaintTable.css` - 添加SLA行高亮样式
- `apps/web/src/pages/complaint/__tests__/ComplaintListPage.test.tsx` - 扩展Tab测试

**导入路径修复:**
- `apps/web/src/pages/complaint/components/detail/ComplaintBasicInfo.tsx`
- `apps/web/src/pages/complaint/components/modal/DispatchModal.tsx`
- `apps/web/src/pages/complaint/components/modal/TransferComplaintModal.tsx`
- `apps/web/src/components/business/selector/UnitSelector.tsx`

## Change Log

| 日期 | 变更内容 | 操作者 |
|------|----------|--------|
| 2025-12-06 | 创建Story 4.5草稿,定义即将超期与已超期投诉列表需求 | Claude Opus 4.5 (SM Agent) |
| 2025-12-06 | 完成Story 4.5实现: 后端API、前端Tab/高亮、单元测试 | Claude Opus 4.5 (DEV Agent) |
