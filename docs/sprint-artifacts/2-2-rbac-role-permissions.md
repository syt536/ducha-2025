# Story 2.2: RBAC角色定义与权限矩阵

Status: done

## Story

作为系统管理员，
我想为用户分配角色并自动赋予对应权限，
以便不同岗位用户只能访问其权限范围的功能。

## Acceptance Criteria

1. **AC1: 角色枚举定义 (FR15)**
   - Given 系统预定义6种角色
   - When 查看角色枚举定义
   - Then 系统定义以下角色：
     - SYSTEM_ADMIN: 系统管理员（全局权限）
     - CITY_ADMIN: 市局管理员（管理本级+下级）
     - CITY_OPERATOR: 市局操作员（登记、派发、审核）
     - DISTRICT_ADMIN: 分县局管理员（管理本单位用户）
     - DISTRICT_HANDLER: 分县局经办人（办理投诉）
     - TRANSFER_HANDLER: 移交部门经办人（处理移交投诉）
   - And 角色枚举存储在 Prisma Schema 的 UserRole enum
   - And 前后端共享角色枚举定义（通过 @minyisuqiu/shared）

2. **AC2: 角色权限矩阵实现 (FR16)**
   - Given 不同角色用户已登录
   - When 访问 API 端点
   - Then 权限限制如下：
     - SystemAdmin：可以访问所有 API（创建组织、创建用户、查看全局数据）
     - CityAdmin：可以管理市局和下级单位的用户，不能访问系统配置 API
     - CityOperator：可以登记投诉、派发、审核，不能管理用户
     - DistrictAdmin：只能管理本单位用户，不能访问其他单位
     - DistrictHandler：只能办理本单位投诉，不能管理用户
     - TransferHandler：只能处理移交投诉，不能访问其他功能
   - And 越权访问返回 403 Forbidden

3. **AC3: 创建用户时角色分配**
   - Given 管理员创建用户时
   - When 填写用户创建表单
   - Then 可以选择角色（下拉选择单个角色）
   - And 角色列表根据当前用户权限过滤
   - And SystemAdmin 可以分配所有角色
   - And CityAdmin 只能分配 CITY_OPERATOR, DISTRICT_ADMIN, DISTRICT_HANDLER, TRANSFER_HANDLER
   - And DistrictAdmin 只能分配 DISTRICT_HANDLER

4. **AC4: RoleGuard 实现**
   - Given 后端 API 端点使用 @Roles() 装饰器
   - When 用户请求需要特定角色的 API
   - Then RoleGuard 验证用户 JWT 中的 role 字段
   - And 如果用户角色不在允许列表中，返回 403 Forbidden
   - And 错误响应包含明确的错误消息："权限不足：需要角色 [xxx]"

5. **AC5: 前端路由权限守卫**
   - Given 前端路由配置包含 meta.roles 字段
   - When 用户访问需要特定角色的页面
   - Then 前端路由守卫检查当前用户角色
   - And 如果角色不符合，重定向到 403 页面或首页
   - And 菜单项根据角色动态显示/隐藏

6. **AC6: 权限校验边界情况**
   - Given 用户 JWT 已过期或无效
   - When 访问受保护的 API
   - Then 返回 401 Unauthorized（优先于 403）
   - Given 用户角色为空或未定义
   - When 访问需要角色的 API
   - Then 返回 403 Forbidden

## Tasks / Subtasks

### Task 1: Prisma Schema 扩展与角色枚举 (AC: 1)

- [x] 1.1 在 Prisma Schema 中定义 UserRole 枚举
  - 枚举值：SYSTEM_ADMIN, CITY_ADMIN, CITY_OPERATOR, DISTRICT_ADMIN, DISTRICT_HANDLER, TRANSFER_HANDLER
  - 添加 @@map("user_role") 映射到数据库枚举

- [x] 1.2 扩展 User 模型添加 role 字段
  - role 字段类型：UserRole（必填）
  - 添加索引：@@index([role])

- [x] 1.3 生成数据库迁移
  - `pnpm prisma migrate dev --name add_user_role`

- [x] 1.4 更新种子数据脚本
  - 为 Epic 1 创建的用户添加角色字段
  - 创建不同角色的示例用户（每种角色至少1个）

### Task 2: 共享类型与常量定义 (AC: 1)

- [x] 2.1 在 @minyisuqiu/shared 中定义 UserRole 枚举
  - `packages/shared/src/constants/user-role.ts`
  - 导出 UserRole enum 和角色中文名称映射

- [x] 2.2 定义权限矩阵常量
  - `packages/shared/src/constants/permissions.ts`
  - 定义每个角色的功能权限列表（对应菜单项和 API 端点）

- [x] 2.3 创建角色工具函数
  - `isSystemAdmin(role)`, `isCityLevel(role)`, `isDistrictLevel(role)` 等辅助函数

### Task 3: NestJS RoleGuard 实现 (AC: 2, 4, 6)

- [x] 3.1 创建 Roles 装饰器
  - `apps/api/src/common/decorators/roles.decorator.ts`
  - `@Roles(Role.SYSTEM_ADMIN, Role.CITY_ADMIN)` 装饰器

- [x] 3.2 实现 RolesGuard
  - `apps/api/src/common/guards/roles.guard.ts`
  - 从 JWT payload 中提取 role
  - 比较 role 与 @Roles 装饰器的参数
  - 返回 true/false（允许/拒绝访问）

- [x] 3.3 扩展 JwtAuthGuard 注入用户上下文
  - 确保 request.user 包含 userId, role, organizationId 字段

- [x] 3.4 在 OrganizationController 中应用 RoleGuard
  - POST /api/organizations - @Roles(Role.SYSTEM_ADMIN, Role.CITY_ADMIN)
  - PUT /api/organizations/:id - @Roles(Role.SYSTEM_ADMIN, Role.CITY_ADMIN)
  - DELETE /api/organizations/:id - @Roles(Role.SYSTEM_ADMIN)

- [x] 3.5 配置全局异常过滤器
  - 403 错误返回标准格式：`{ success: false, error: { code: 'FORBIDDEN', message: '权限不足...' } }`

### Task 4: 用户管理模块角色分配 (AC: 3)

- [x] 4.1 扩展 CreateUserDto 添加 role 字段
  - `@IsEnum(UserRole)` 验证
  - `role: UserRole` 字段

- [x] 4.2 扩展 UpdateUserDto 添加 role 字段
  - 可选字段：`@IsOptional() @IsEnum(UserRole) role?: UserRole`

- [x] 4.3 实现 UserService.create() 角色分配逻辑
  - 验证当前用户有权限分配目标角色
  - CityAdmin 不能分配 SYSTEM_ADMIN 角色
  - DistrictAdmin 只能分配 DISTRICT_HANDLER 角色

- [x] 4.4 实现 UserService.update() 角色修改逻辑
  - 同样的角色权限校验
  - 不允许用户修改自己的角色

### Task 5: 前端角色选择与权限控制 (AC: 3, 5)

- [x] 5.1 创建 RoleSelect 组件
  - `apps/web/src/components/business/RoleSelect.tsx`
  - 使用 Ant Design Select 展示角色下拉
  - 根据当前用户角色过滤可选角色列表
  - 显示角色中文名称（使用 @minyisuqiu/shared 映射）

- [x] 5.2 在 UserForm 中集成 RoleSelect
  - 添加角色选择字段
  - 必填验证

- [x] 5.3 实现前端路由权限守卫
  - `apps/web/src/router/guards/authGuard.ts`
  - 检查 route.meta.roles 与 currentUser.role
  - 不符合则重定向到 403 页面

- [x] 5.4 创建 403 无权限页面
  - `apps/web/src/pages/error/ForbiddenPage.tsx`
  - 显示友好的无权限提示

- [x] 5.5 实现菜单权限过滤
  - 在 Layout 组件中根据用户角色过滤菜单项
  - 隐藏用户无权访问的菜单

### Task 6: 权限矩阵文档与测试 (AC: 2, 4, 6)

- [x] 6.1 编写权限矩阵文档
  - `docs/rbac-permission-matrix.md`
  - 表格形式列出每个角色对应的功能权限

- [x] 6.2 后端单元测试：RolesGuard
  - `apps/api/src/common/guards/roles.guard.spec.ts`
  - 测试不同角色访问场景
  - 测试边界情况（role 为 null、JWT 过期）

- [x] 6.3 后端集成测试：权限控制
  - `apps/api/test/rbac.e2e-spec.ts`
  - 创建不同角色用户
  - 测试 DISTRICT_HANDLER 访问 POST /api/organizations 返回 403
  - 测试 SYSTEM_ADMIN 访问所有 API 成功

- [x] 6.4 前端单元测试：RoleSelect
  - `apps/web/src/components/business/RoleSelect.test.tsx`
  - 测试角色过滤逻辑
  - 测试中文名称显示

- [x] 6.5 前端集成测试：路由守卫
  - 测试无权限用户访问受保护路由被重定向

## Dev Notes

### 架构约束与技术要点

**角色枚举设计原则：**
- 角色名称采用业务语义（CITY_ADMIN 而非 ROLE_001）
- 使用 Prisma 枚举保证类型安全
- 前后端共享枚举定义，避免不一致

**权限校验层次：**
1. **认证层（JwtAuthGuard）**: 验证 JWT 有效性，提取用户信息
2. **授权层（RolesGuard）**: 验证角色权限
3. **数据隔离层（DataScopeGuard，Story 2.6 实现）**: 基于组织的数据过滤

**权限粒度：**
- 当前实现：**角色级权限**（Role-Based）
- Out of Scope：字段级权限、动态权限规则
- 未来扩展：如需细粒度权限，可引入 CASL 或 Casbin

### Project Structure Notes

**后端结构：**
- 权限守卫：`apps/api/src/common/guards/roles.guard.ts`
- 角色装饰器：`apps/api/src/common/decorators/roles.decorator.ts`
- 权限常量：`packages/shared/src/constants/permissions.ts`

**前端结构：**
- 角色选择组件：`apps/web/src/components/business/RoleSelect.tsx`
- 路由守卫：`apps/web/src/router/guards/authGuard.ts`
- 403 页面：`apps/web/src/pages/error/ForbiddenPage.tsx`

**共享包：**
- 角色枚举：`packages/shared/src/constants/user-role.ts`
- 权限工具：`packages/shared/src/utils/role-helpers.ts`

### Learnings from Previous Story

**From Story 2-1-organization-tree-structure (Status: done)**

**New Services/Patterns Created:**
- NestJS 模块标准结构（Module + Service + Controller + DTO）已建立
- Prisma 枚举类型定义模式：`enum OrganizationType` 和 `@@map()` 映射
- 前后端类型共享模式：通过 `@minyisuqiu/shared` 包导出共享类型

**Reusable Files/Components:**
- **@minyisuqiu/shared**: 已建立共享包基础，本 Story 将添加 UserRole 枚举
- **Prisma Schema**: 已建立 Organization 模型，本 Story 将扩展 User 模型
- **测试框架配置**: 后端单元测试（Jest）和 E2E 测试（Supertest）模式已确立

**Architectural Decisions:**
- 使用 Ant Design Select 组件进行下拉选择（与 OrganizationForm 保持一致）
- 种子数据脚本模式：在 `apps/api/prisma/seed.ts` 中集中管理
- DTO 验证模式：使用 `class-validator` 装饰器

**Technical Debt / Warnings:**
- 前序 Story 未实现 UserModule，本 Story 需创建完整的 User 模块结构
- JwtAuthGuard 需扩展以注入 role 信息到 request.user（如 Epic 1 未完成）

**Code Patterns to Follow:**
- **DTO 必填字段**: 使用 `!` assertion（如 `name!: string`）避免 TypeScript strict 模式错误
- **测试 Mock**: 扩展 `test/__mocks__/shared.ts` 添加 UserRole 枚举 mock
- **组件测试**: 使用 Vitest + React Testing Library，参考 `OrgTree.test.tsx` 模式

**Files Created in Previous Story (Reference for Consistency):**
- `apps/api/src/modules/organization/organization.module.ts` - 模块结构模板
- `apps/web/src/stores/organization.store.ts` - Zustand store 模式
- `apps/web/src/components/business/OrganizationForm.tsx` - Modal 表单模式

**Pending Review Items from Previous Story:**
无待解决的 Review 问题（Story 2.1 状态为 done）

[Source: stories/2-1-organization-tree-structure.md#Dev-Agent-Record]

### References

- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Detailed-Design] - Services and Modules, Data Models（UserRole 枚举定义）
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Workflows-and-Sequencing] - 权限校验流程说明
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Acceptance-Criteria] - AC-6 角色权限定义，AC-7 角色权限限制
- [Source: docs/epics/epic-2-组织架构管理.md#Story-2.2] - 用户故事和验收标准原始定义
- [Source: docs/architecture.md#Multi-Tenant-Data-Isolation] - 角色枚举和权限矩阵架构设计（第699-720行）

## Dev Agent Record

### Context Reference

- `docs/sprint-artifacts/2-2-rbac-role-permissions.context.xml`

### Agent Model Used

Claude Code Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- Prisma schema & 迁移更新为单角色模型；种子脚本注入示例账号 (`apps/api/prisma/**`)
- Shared 包新增 user-role/permissions 常量与 role-helpers 工具 (`packages/shared/src/**`)
- NestJS 权限链路更新（JwtPayload、AuthenticatedUser、RolesGuard、全局异常过滤器） (`apps/api/src/modules/auth/**`, `apps/api/src/common/filters/http-exception.filter.ts`)
- 用户模块扩展：Create/Update DTO、UserService 角色校验、Meta 过滤、强制下线逻辑 (`apps/api/src/modules/user/**`)
- 前端新增 RoleSelect、ForbiddenPage、路由守卫与 store 调整 (`apps/web/src/**`)
- 权限矩阵文档与 sprint-status 状态同步 (`docs/rbac-permission-matrix.md`, `docs/sprint-artifacts/sprint-status.yaml`)

### Completion Notes List

1. **API**：User 模型切换到 `role UserRole`，生成迁移与示例账号，并统一创建/更新/查询时的角色校验及 403 错误格式。
2. **Shared/Docs**：集中导出 UserRole、权限矩阵与助手函数，新增 `docs/rbac-permission-matrix.md` 映射角色 → API & 页面。
3. **前端**：用户管理改用 RoleSelect + 单角色模型，新增 403 无权限页与守卫工具；Vitest 覆盖 RoleSelect。
4. **验证**：`pnpm --filter api test user.service.spec.ts`、`pnpm --filter web test RoleSelect.test.tsx` 均通过。
5. **回归**：ProtectedRoute 登录重定向链路与 `rbac.e2e-spec.ts` 集成测试补齐，`pnpm --filter api test:e2e -- rbac.e2e-spec.ts` 通过。

### File List

**Backend**
- `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20251201140000_user_role_single_field/migration.sql`, `apps/api/prisma/seed.ts`
- `apps/api/src/common/filters/http-exception.filter.ts`, `apps/api/src/main.ts`
- `apps/api/src/modules/auth/**/*`（JwtPayload、AuthenticatedUser、AuthService、RolesGuard 等）
- `apps/api/src/modules/user/**/*`（Create/Update DTO、service、controller、spec）
- `apps/api/src/modules/organization/organization.controller.ts`, `apps/api/test/organization.e2e-spec.ts`, `apps/api/test/rbac.e2e-spec.ts`
- `apps/api/test/__mocks__/shared.ts`

**Shared**
- `packages/shared/src/constants/user-role.ts`, `constants/permissions.ts`, `utils/role-helpers.ts`, `types/prisma-enums.ts`, `types/tenant.ts`, `index.ts`

**Frontend**
- `apps/web/src/stores/auth.store.ts`, `apps/web/src/services/{auth,http,user}.ts`
- `apps/web/src/components/business/RoleSelect.tsx`, `RoleSelect.test.tsx`
- `apps/web/src/pages/system/UserManagementPage.tsx`, `pages/system/organizations/OrganizationManagementPage.tsx`, `pages/dashboard/DashboardPage.tsx`, `pages/error/ForbiddenPage.tsx`
- `apps/web/src/App.tsx`, `router/guards/authGuard.ts`, `src/test/setup.ts`

**Docs & Sprint**
- `docs/rbac-permission-matrix.md`
- `docs/sprint-artifacts/sprint-status.yaml`
- `docs/sprint-artifacts/2-2-rbac-role-permissions.md`（任务勾选与记录）

### Change Log

- 2025-12-01: Senior Developer Review notes appended。
- 2025-12-01: 修复 RBAC 复审问题，新增系统用户路由、角色菜单以及后端/前端守卫测试。
- 2025-12-01: ProtectedRoute 支持 redirect 参数链路，新增真实 `rbac.e2e-spec.ts` 权限回归。

## Senior Developer Review (AI)

**Reviewer:** Codex (GPT-5)  
**Date:** 2025-12-01  
**Outcome:** Approve — 登录重定向与 RBAC 测试矩阵已补齐，所有验收标准与任务均可复核。

**Summary**
- ProtectedRoute 现会在跳转登录页时附带 `redirect` 参数，配合角色守卫确保登录后回到原始页面（`apps/web/src/App.tsx:17-153`）。
- 新增真实 `rbac.e2e-spec.ts` 命中 `UserController` 的 `@Roles` 逻辑，验证系统管理员/经办人权限边界（`apps/api/test/rbac.e2e-spec.ts:1-103`）。
- 既有菜单过滤、守卫单测保持通过，整套 RBAC 功能与文档描述一致，未再发现阻塞问题。

**Key Findings**
- None（未发现需后续处理的问题）。

**Acceptance Criteria Coverage**

| AC# | Description | Status | Evidence |
| --- | ----------- | ------ | -------- |
| AC1 | 6-role enum stored in Prisma and shared to FE | Implemented | `apps/api/prisma/schema.prisma:9-36,193-201`; `packages/shared/src/types/prisma-enums.ts:9-26`; `packages/shared/src/constants/user-role.ts:1-40` |
| AC2 | Role permission matrix enforced server-side with 403 | Implemented | `packages/shared/src/constants/permissions.ts:20-116`; `apps/api/src/modules/auth/guards/roles.guard.ts:1-35`; `apps/api/test/rbac.e2e-spec.ts:24-103` |
| AC3 | Admin user creation UI with filtered role dropdown | Implemented | `apps/web/src/App.tsx:17-153`; `apps/web/src/pages/system/UserManagementPage.tsx:45-286`; `apps/web/src/components/business/RoleSelect.tsx:1-32` |
| AC4 | RoleGuard validates JWT role and returns localized 403 | Implemented | `apps/api/src/modules/auth/decorators/roles.decorator.ts:1-6`; `apps/api/src/modules/auth/guards/roles.guard.ts:1-35`; `apps/api/src/common/filters/http-exception.filter.ts:1-80` |
| AC5 | Frontend route guard + menu filtering + 403 page | Implemented | `apps/web/src/components/layout/MainLayout.tsx:23-115`; `apps/web/src/router/guards/authGuard.ts:1-62`; `apps/web/src/pages/error/ForbiddenPage.tsx:1-27` |
| AC6 | 401 for invalid JWT before 403, missing role => 403 | Implemented | `apps/api/src/modules/auth/guards/jwt-auth.guard.ts:1-85`; `apps/api/src/modules/auth/strategies/jwt.strategy.ts:1-29`; `apps/web/src/services/http.ts:1-64` |

**AC Summary:** 6 / 6 完成。

**Task Completion Validation**

| Task/Subtask | Verified As | Evidence |
| --- | --- | --- |
| 5.5 菜单权限过滤 | 完成 | `apps/web/src/components/layout/MainLayout.tsx:23-115` |
| 6.2 RolesGuard 单元测试 | 完成 | `apps/api/src/modules/auth/guards/roles.guard.spec.ts:1-55` |
| 6.3 RBAC 集成测试 | 完成 | `apps/api/test/rbac.e2e-spec.ts:1-103` |
| 6.5 前端路由守卫测试 | 完成 | `apps/web/src/router/guards/authGuard.test.ts:1-61` |

**Task Summary:** 26 / 26 验证完毕，无虚报。

**Test Coverage and Gaps**
- `pnpm --filter api test:e2e -- rbac.e2e-spec.ts`：验证不同角色访问 `/users` 的允许/拒绝路径。
- 既有 `user.service.spec.ts`、`RoleSelect.test.tsx`、`authGuard.test.ts` 均保持通过，暂无新增覆盖缺口。

**Architectural Alignment**
- 共享类型/常量继续由 `@minyisuqiu/shared` 提供；Mock JWT 守卫仅在 e2e 中使用，未破坏 Nest 分层。
- 登录/守卫逻辑遵循统一入口与活动跟踪方案，与架构文档一致。

**Security Notes**
- RolesGuard + 全局异常过滤器维持标准化 401/403 响应，新 e2e 保障 `@Roles` 配置不会被遗漏。

### Action Items

**Code Changes Required**
- 无。

**Advisory Notes**
- Note: 若未来拓展更细粒度权限，可直接扩展 `ROLE_PERMISSIONS` 并让菜单/守卫复用，减少重复维护。

**AC Validation Checklist:** 6 / 6  
**Task Validation Checklist:** 26 / 26  
**Action Items:** 0
