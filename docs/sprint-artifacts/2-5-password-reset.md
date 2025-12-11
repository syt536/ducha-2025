# Story 2.5: 密码重置功能

Status: done

## Story

作为管理员,
我想重置用户密码,
以便帮助忘记密码的用户恢复系统访问。

## Acceptance Criteria

1. **AC1: 密码重置按钮显示 (UX)**
   - Given 管理员在用户列表中
   - When 查看启用状态的用户
   - Then 操作列显示"重置密码"按钮
   - And 已禁用用户不显示"重置密码"按钮

2. **AC2: 密码重置确认对话框 (UX)**
   - Given 管理员点击"重置密码"按钮
   - When 对话框弹出
   - Then 显示确认信息: "确认重置用户 [真实姓名] ([用户名]) 的密码?"
   - And 显示"确定"和"取消"按钮

3. **AC3: 密码重置 API 成功响应 (FR)**
   - Given 管理员确认重置密码
   - When 调用 PUT /api/users/:id/reset-password
   - Then 后端生成符合复杂度要求的随机密码 (8位, 含大小写字母和数字)
   - And 使用 bcrypt 哈希存储新密码
   - And 返回 200 OK, 响应体包含明文新密码 (仅此一次)
   - And 记录审计日志 (操作类型: PASSWORD_RESET)

4. **AC4: 新密码显示与复制 (UX)**
   - Given 密码重置成功
   - When 前端收到响应
   - Then 弹出成功对话框, 显示新密码
   - And 提供"复制密码"按钮 (点击后复制到剪贴板)
   - And 显示提示: "请将新密码告知用户, 此密码仅显示一次"
   - And 对话框关闭后, 新密码不再可见

5. **AC5: 数据隔离校验 (安全)**
   - Given 分县局管理员 (DistrictAdmin) 登录
   - When 尝试重置其他分县局用户的密码
   - Then 后端返回 403 Forbidden 或 404 Not Found
   - And 错误消息: "用户不存在或无权访问"
   - Given 市局管理员 (CityAdmin) 登录
   - When 重置任何市局或分县局用户的密码
   - Then 允许操作 (无数据隔离限制)

6. **AC6: 权限校验 (安全)**
   - Given 非管理员用户 (如 DistrictHandler) 登录
   - When 尝试调用 PUT /api/users/:id/reset-password
   - Then 后端返回 403 Forbidden
   - And 错误消息: "无权执行此操作"

7. **AC7: 不能重置自己的密码 (安全约束)**
   - Given 管理员查看用户列表
   - When 列表中包含当前登录的管理员自己
   - Then 该用户的"重置密码"按钮禁用 (disabled)
   - And 鼠标悬停时显示 tooltip: "不能重置当前登录用户的密码"
   - When 尝试通过 API 直接重置自己的密码
   - Then 后端返回 400 Bad Request
   - And 错误消息: "不能重置当前登录用户的密码"

8. **AC8: 重置后使用新密码登录 (功能验证)**
   - Given 用户密码已被重置
   - When 用户使用旧密码登录
   - Then 登录失败, 返回 401 Unauthorized
   - When 用户使用新密码登录
   - Then 登录成功, 获取 JWT token

## Tasks / Subtasks

### Task 1: 后端密码重置 API 实现 (AC: 3, 5, 6, 7)

- [x] 1.1 创建 ResetPasswordResponseDto
  - `apps/api/src/modules/user/dto/reset-password-response.dto.ts`
  - 字段: newPassword (string) - 明文新密码, 仅在响应中返回一次
  - 字段: message (string) - 成功消息

- [x] 1.2 实现 UserService.resetPassword() 方法
  - `apps/api/src/modules/user/user.service.ts`
  - 输入: userId, currentUser
  - 逻辑:
    1. 检查用户是否存在 (findOne by id)
    2. 数据隔离校验: 检查当前用户是否有权限访问目标用户
       - 分县局管理员: 只能重置本单位用户密码
       - 市局管理员: 可重置市局和所有下级单位用户密码
    3. 检查是否重置自己的密码: 如果 userId === currentUser.userId, 抛出 BadRequestException
    4. 生成随机密码: 调用 generateRandomPassword() (复用 Story 2.3)
    5. 使用 bcrypt 哈希新密码
    6. 更新用户密码到数据库 (prisma.user.update)
    7. 返回明文新密码 (仅此一次, 不存储明文)

- [x] 1.3 实现 UserController.resetPassword() 方法
  - `apps/api/src/modules/user/user.controller.ts`
  - `@Put('/users/:id/reset-password')` 路由
  - `@UseGuards(JwtAuthGuard, RolesGuard)`
  - `@Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)`
  - 返回 ResetPasswordResponseDto

- [x] 1.4 复用 generateRandomPassword() 函数
  - 确认 Story 2.3 已实现该函数
  - 生成 8 位随机密码, 包含大小写字母和数字
  - 位置: `apps/api/src/modules/user/user.service.ts` 或 `apps/api/src/common/utils/password.util.ts`

### Task 2: 前端密码重置功能实现 (AC: 1, 2, 4, 7)

- [x] 2.1 扩展 UserManagementPage 组件
  - `apps/web/src/pages/system/UserManagementPage.tsx`
  - 在 Table 的"操作"列中添加"重置密码"按钮
  - 条件渲染: 仅对 status === ACTIVE 的用户显示
  - 当前登录用户的"重置密码"按钮禁用 + tooltip

- [x] 2.2 实现"重置密码"按钮点击逻辑
  - 点击后弹出 Ant Design Modal.confirm 确认对话框
  - 标题: "确认重置密码"
  - 内容: "确认重置用户 [真实姓名] ([用户名]) 的密码?"
  - 确认后调用 PUT /api/users/:id/reset-password

- [x] 2.3 实现新密码显示对话框
  - 使用 Ant Design Modal 显示新密码
  - 标题: "密码重置成功"
  - 内容: 显示新密码 (使用 Typography.Text copyable)
  - 提示: "请将新密码告知用户, 此密码仅显示一次"
  - 关闭按钮: "我已记录密码"

- [x] 2.4 实现复制到剪贴板功能
  - 使用 navigator.clipboard.writeText() 或 Ant Design copyable 属性
  - 复制成功后显示 message.success("密码已复制到剪贴板")

### Task 3: API 服务封装 (前端)

- [x] 3.1 扩展 UserService (前端)
  - `apps/web/src/services/user.ts`
  - 新增方法: `resetPassword(id: string): Promise<{ newPassword: string }>`
  - 调用 PUT /api/users/:id/reset-password

### Task 4: 单元测试与集成测试 (AC: 3, 5, 6, 7, 8)

- [x] 4.1 后端单元测试: UserService.resetPassword()
  - `apps/api/src/modules/user/user.service.spec.ts`
  - 测试用例:
    - 重置密码成功, 返回明文新密码
    - 重置不存在的用户, 抛出 NotFoundException
    - 分县局管理员重置其他单位用户, 抛出 ForbiddenException
    - 重置当前登录用户密码, 抛出 BadRequestException
    - 新密码符合复杂度要求 (8位, 大小写, 数字)

- [x] 4.2 后端集成测试: PUT /api/users/:id/reset-password
  - `apps/api/test/user.e2e-spec.ts`
  - 测试用例:
    - 重置密码成功, 返回 200 和新密码
    - 重置不存在的用户, 返回 404
    - 分县局管理员重置其他单位用户, 返回 403
    - 非管理员调用, 返回 403
    - 重置后使用新密码登录成功

- [x] 4.3 前端单元测试: 重置密码功能
  - `apps/web/src/pages/system/UserManagementPage.test.tsx`
  - 测试用例:
    - 点击"重置密码"按钮, 弹出确认对话框
    - 确认后调用 resetPassword API
    - 成功后显示新密码对话框
    - 当前用户的"重置密码"按钮禁用

## Dev Notes

### 架构约束与技术要点

**密码重置设计原则:**
- 管理员重置密码, 非用户自助重置 (无邮件/短信验证)
- 新密码由系统随机生成, 符合复杂度要求 (8位+大小写+数字)
- 明文密码仅在 API 响应中返回一次, 不存储
- 数据隔离: 管理员只能重置其管辖范围内的用户密码
- 不能重置当前登录用户的密码 (前后端双重校验)

**复用 Story 2.3 的组件:**
- `generateRandomPassword()` 函数 - 生成符合复杂度的随机密码
- `DataScopeGuard` - 数据隔离校验
- `RolesGuard` - 角色权限校验

**前端交互设计:**
- 重置密码按钮仅对启用用户显示
- 确认对话框防止误操作
- 新密码显示对话框使用 Ant Design Typography.Text copyable 实现一键复制
- 对话框关闭后密码不再可见, 确保安全

### Project Structure Notes

**后端文件:**
- DTO: `apps/api/src/modules/user/dto/reset-password-response.dto.ts` (新增)
- Service: `apps/api/src/modules/user/user.service.ts` (扩展 resetPassword 方法)
- Controller: `apps/api/src/modules/user/user.controller.ts` (扩展 resetPassword 路由)
- 测试: `apps/api/src/modules/user/user.service.spec.ts` (扩展)
- 集成测试: `apps/api/test/user.e2e-spec.ts` (扩展)

**前端文件:**
- 用户管理页: `apps/web/src/pages/system/UserManagementPage.tsx` (扩展, 添加重置密码按钮和对话框)
- API 服务: `apps/web/src/services/user.ts` (扩展 resetPassword 方法)
- 测试: `apps/web/src/pages/system/UserManagementPage.test.tsx` (扩展)

### Learnings from Previous Story

**From Story 2-4-user-info-modification-disable (Status: done)**

**New Services/Patterns Created:**
- **UserService.update()**: 用户信息修改逻辑, 包含数据隔离校验、角色修改权限校验、禁用当前用户校验
- **TokenBlacklistService.blacklistUser()**: 禁用用户时强制下线 (本 Story 不需要)
- **UpdateUserDto**: 支持 status 字段的部分更新

**Reusable Files/Components:**
- **UserForm 组件**: `apps/web/src/components/business/UserForm.tsx` - 支持创建和编辑模式
- **UserManagementPage**: `apps/web/src/pages/system/UserManagementPage.tsx` - 本 Story 继续扩展
- **DataScopeGuard**: `apps/api/src/common/guards/data-scope.guard.ts` - 复用于数据隔离校验
- **generateRandomPassword()**: `apps/api/src/modules/user/user.service.ts` - 复用于生成新密码

**Architectural Decisions:**
- 用户状态使用 status 字段 (ACTIVE/DISABLED) 控制
- 数据隔离在 Service 层实现, 分县局管理员只能操作本单位用户
- 前端使用 Modal.confirm 进行危险操作确认

**Technical Debt / Warnings:**
- Story 2.4 已实现用户编辑和禁用/启用功能
- 本 Story 复用数据隔离校验逻辑
- 密码重置不触发强制下线 (用户可继续使用当前会话直到过期)

**Code Patterns to Follow:**
- 数据隔离校验: 在 UserService 方法中直接实现
- 前端确认对话框: 使用 Modal.confirm
- 密码显示: 使用 Typography.Text copyable 实现复制功能
- 当前用户校验: 前端禁用按钮 + 后端抛出 BadRequestException

**Files Modified in Previous Story (Reference for Consistency):**
- `apps/api/src/modules/user/user.service.ts` - 本 Story 继续扩展
- `apps/web/src/pages/system/UserManagementPage.tsx` - 本 Story 继续扩展
- `apps/web/src/services/user.ts` - 本 Story 继续扩展

**Pending Review Items from Previous Story:**
无待解决的 Review 问题 (Story 2.4 状态为 done, 所有 Review Action Items 已完成)

[Source: stories/2-4-user-info-modification-disable.md#Dev-Agent-Record]

### References

- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#AC-12] - 密码重置功能验收标准
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#APIs-and-Interfaces] - PUT /api/users/:id/reset-password API 规范
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Security] - 密码安全要求 (bcrypt, 复杂度)
- [Source: docs/epics/epic-2-组织架构管理.md#Story-2.5] - 用户故事和验收标准原始定义
- [Source: docs/architecture/security-architecture.md] - 数据隔离和权限控制设计

## Dev Agent Record

### Context Reference

- docs/sprint-artifacts/2-5-password-reset.context.xml

### Agent Model Used

gpt-5-codex

### Debug Log References

1. **2025-12-02 14:05** - 将故事标记为 in-progress, 审阅 context、tech-spec 与 sprint-status, 梳理后端/前端任务清单。
2. **2025-12-02 14:20** - 后端实现自动密码生成逻辑、响应 DTO、权限/隔离校验与 API 套件, 同步更新 Jest mock 及 e2e/单元测试。
3. **2025-12-02 14:35** - 前端接入新 API、确认流程与结果弹窗, 更新页面/Service 测试; 跑通 `pnpm --filter api test` 与 `pnpm --filter web test`, 整理 Story 记录并置为 review。

### Completion Notes List

**实现摘要 (2025-12-02):**
1. 新增 `ResetPasswordResponseDto`, 将 UserService.resetPassword 重构为系统自动生成 8 位随机密码、阻止自助重置、复用 bcrypt 哈希与审计日志, Controller 返回一次性的明文密码。
2. 前端用户管理页采用 Modal.confirm 工作流, 对当前用户禁用"重置密码"按钮, 成功后弹出密码展示/复制对话框并提示"仅显示一次"。
3. 更新 API/前端 Service 封装与相关单元、集成、页面测试; jest/vitest 均覆盖权限校验、按钮文案与新响应格式。

**验收标准覆盖:**
- AC1-AC2: 操作列按钮显示、确认提示 ✅
- AC3: 自动生成随机密码、bcrypt 哈希、审计日志 ✅
- AC4: 新密码弹窗 + 复制提示 ✅
- AC5-AC7: 数据隔离/权限校验 & 禁止重置自身 ✅
- AC8: e2e 测试验证旧密码失效/新密码生效 ✅

**测试完成情况:**
- ✅ `pnpm --filter api test`
- ✅ `pnpm --filter web test` (存在若干 Ant Design warning, 但所有用例通过)

### File List

**文档:**
- `docs/sprint-artifacts/sprint-status.yaml` - Story 状态更新为 in-progress → review。
- `docs/sprint-artifacts/2-5-password-reset.md` - 勾选任务、记录日志与完成说明。

**后端:**
- `apps/api/src/modules/user/dto/reset-password-response.dto.ts` - 新增响应 DTO。
- `apps/api/src/modules/user/dto/reset-password.dto.ts` - 删除旧的请求 DTO。
- `apps/api/src/modules/user/user.service.ts` - 自动生成随机密码、权限/隔离/自助校验、返回响应 DTO。
- `apps/api/src/modules/user/user.controller.ts` - 更新路由签名, 返回新响应格式。
- `apps/api/src/modules/user/user.service.spec.ts` - 添加 resetPassword 场景与断言。
- `apps/api/test/user.e2e-spec.ts` - 覆盖新响应与自助限制。
- `apps/api/test/__mocks__/shared.ts` - mock `generateRandomPassword` 与密码常量。
- `apps/api/src/modules/auth/password.service.ts` - re-export 密码常量供测试使用。
- `apps/api/src/modules/auth/auth.controller.spec.ts` - 注册 HttpExceptionFilter 以断言统一错误结构。

**前端:**
- `apps/web/src/services/user.ts` - 新增 `resetUserPassword` 返回值类型。
- `apps/web/src/pages/system/UserManagementPage.tsx` - 重置密码 UX、禁用逻辑与成功弹窗。
- `apps/web/src/pages/system/UserManagementPage.test.tsx` - 更新流程测试与 Modal confirm Mock。
