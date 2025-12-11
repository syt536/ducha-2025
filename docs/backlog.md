# Engineering Backlog

This backlog collects cross-cutting or future action items that emerge from reviews and planning.

Routing guidance:

- Use this file for non-urgent optimizations, refactors, or follow-ups that span multiple stories/epics.
- Must-fix items to ship a story belong in that story’s `Tasks / Subtasks`.
- Same-epic improvements may also be captured under the epic Tech Spec `Post-Review Follow-ups` section.

| Date | Story | Epic | Type | Severity | Owner | Status | Notes |
| ---- | ----- | ---- | ---- | -------- | ----- | ------ | ----- |
| 2025-12-01 | 2.3 | 2 | Bug | High | TBD | Done | 校验 organizationId 并允许分县局选择本级及子部门 (`apps/api/src/modules/user/user.service.ts`) |
| 2025-12-01 | 2.3 | 2 | Bug | High | TBD | Done | 构建 Drawer 版 UserForm + UnitSelector，替换 Modal 表单 (`apps/web/src/pages/system/UserManagementPage.tsx`) |
| 2025-12-01 | 2.3 | 2 | Bug | Medium | TBD | Done | 统一用户名/邮箱校验并在前端显示字段级错误 (`apps/api/src/modules/user/dto/create-user.dto.ts`, `apps/web/src/utils/validation.ts`) |
| 2025-12-01 | 2.3 | 2 | Bug | High | TBD | Done | 为 GET /users 增加 DataScopeGuard + 分页参数，前端改为带参请求 (`apps/api/src/modules/user/user.controller.ts`, `apps/web/src/services/user.ts`) |
| 2025-12-01 | 2.3 | 2 | TechDebt | Medium | TBD | Done | 在 shared 包暴露密码复杂度常量，消除前后端重复 (`packages/shared/src/index.ts`) |
| 2025-12-01 | 2.3 | 2 | Testing | High | TBD | Done | 增补 UserService、/users API、UserForm/UnitSelector 的单测与 e2e (`apps/api/src/modules/user/user.service.spec.ts`, `apps/web/src/components/business`) |
| 2025-12-04 | 3.3 | 3 | Bug | High | TBD | Done | 将 `dispatchedAt/deadline/completedAt` 暴露给前端，修复 SLA 指示器长期显示 “-” (`packages/shared/src/types/complaint.ts`, `apps/web/src/pages/complaint/components/ComplaintBasicInfo.tsx`) |
| 2025-12-04 | 3.3 | 3 | Bug | Medium | TBD | Done | 让 Timeline 返回并渲染操作人单位与 from→to 描述，保证状态颜色依据真实状态 (`apps/api/src/modules/complaint/complaint.service.ts`, `apps/web/src/pages/complaint/components/ComplaintWorkflowTimeline.tsx`) |
| 2025-12-04 | 3.3 | 3 | Bug | High | TBD | Done | 为附件返回 `downloadUrl/uploadedAt`，前端使用真实 URL 进行预览与下载 (`packages/shared/src/types/complaint.ts`, `apps/web/src/pages/complaint/components/ComplaintAttachmentList.tsx`) |
| 2025-12-04 | 3.3 | 3 | Testing | Medium | TBD | Done | 补充 GET `/complaints/:id` e2e（任意/越权/404），落实 Task 1.5 (`apps/api/test/complaint.e2e-spec.ts`) |
| 2025-12-04 | 3.3 | 3 | Testing | Medium | TBD | Done | 为 ComplaintDetailDrawer 及四个子组件新增 RTL 测试与列表→抽屉流程验证 (`apps/web/src/pages/complaint/__tests__`) |
| 2025-12-06 | 4.3 | 4 | TechDebt | Medium | TBD | Open | 优化缓存加载位置 - 将loadHolidayCache移到while循环外,仅在年份切换时重新加载 (`apps/api/src/modules/workflow/sla.service.ts:21-38`) |
| 2025-12-06 | 4.3 | 4 | TechDebt | Medium | TBD | Open | 重构节假日数据结构 - 将HolidaySnapshot[]改为Map<string, HolidayType>,提升查找效率从O(n)到O(1) (`apps/api/src/modules/workflow/sla.service.ts:6-9,55-82,84-96`) |
| 2025-12-06 | 4.3 | 4 | Testing | Low | TBD | Open | 添加跨年场景测试 - 测试派发于12月31日,deadline在次年1月的场景 (`apps/api/src/modules/workflow/sla.service.spec.ts`) |
