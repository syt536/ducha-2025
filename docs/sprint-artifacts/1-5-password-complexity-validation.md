# Story 1.5: 密码复杂度验证

Status: done

## Story

作为系统管理员，
我想强制要求用户密码满足复杂度要求，
以便提升系统安全性。

## Acceptance Criteria

1. **AC1**: 密码复杂度验证规则实现
   - 密码最少8位字符，最多32位字符
   - 必须包含至少一个大写字母（A-Z）
   - 必须包含至少一个小写字母（a-z）
   - 必须包含至少一个数字（0-9）
   - 使用正则表达式验证：`/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,32}$/`

2. **AC2**: 后端 DTO 验证
   - 在 `CreateUserDto` 和 `ChangePasswordDto` 中使用 `class-validator` 装饰器
   - 使用 `@Matches()` 装饰器验证密码复杂度
   - 使用 `@MinLength(8)` 和 `@MaxLength(32)` 验证长度
   - 验证失败时返回清晰的错误消息："密码必须至少8位，包含大小写字母和数字"

3. **AC3**: 前端表单验证
   - 在用户创建表单和密码修改表单中添加同步验证
   - 使用 Ant Design Form 的 `rules` 配置实时验证
   - 显示友好的错误提示（中文）
   - 密码输入框下方显示复杂度要求提示文字

4. **AC4**: 密码哈希存储
   - 使用 `bcrypt` 哈希算法，salt rounds = 10
   - 密码存储前先验证复杂度，通过后再哈希
   - 确保数据库中 `User.password` 字段永远存储哈希值，不可明文存储

5. **AC5**: 已有用户密码兼容性处理
   - 现有简单密码用户在下次登录时不强制立即修改（向后兼容）
   - 仅在用户主动修改密码或管理员重置密码时应用新规则
   - 系统管理员创建新用户时必须满足复杂度要求

## Tasks / Subtasks

- [x] **Task 1**: 后端密码验证服务实现 (AC: #1, #4)
  - [x] 1.1 在 `apps/api/src/modules/auth` 下创建 `password.service.ts`
  - [x] 1.2 实现 `validatePasswordStrength(password: string)` 方法，返回验证结果对象
  - [x] 1.3 实现 `hashPassword(password: string)` 方法，使用 bcrypt (salt rounds = 10)
  - [x] 1.4 实现 `verifyPassword(password: string, hash: string)` 方法

- [x] **Task 2**: DTO 验证装饰器配置 (AC: #2)
  - [x] 2.1 在 `apps/api/src/modules/user/dto/create-user.dto.ts` 中添加密码验证
  - [x] 2.2 在 `apps/api/src/modules/auth/dto/change-password.dto.ts` 中添加密码验证
  - [x] 2.3 使用 `@Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,32}$/)` 验证复杂度
  - [x] 2.4 自定义错误消息为中文："密码必须至少8位，包含大小写字母和数字"

- [x] **Task 3**: 前端密码复杂度验证 (AC: #3)
  - [x] 3.1 在 `apps/web/src/utils/validation.ts` 创建 `passwordComplexityRule` 验证规则
  - [x] 3.2 在用户创建表单 (`UserManagementPage.tsx`) 中应用该规则
  - [x] 3.3 在密码修改页面 (`ChangePasswordPage.tsx`) 中应用该规则
  - [x] 3.4 在密码输入框下方添加 `<Form.Item extra>` 提示文字

- [x] **Task 4**: 用户创建流程集成 (AC: #2, #5)
  - [x] 4.1 在 `UserService.create()` 方法中，创建用户前先验证密码复杂度
  - [x] 4.2 验证通过后调用 `passwordService.hashPassword()` 进行哈希
  - [x] 4.3 将哈希后的密码存储到数据库 `User.password` 字段

- [x] **Task 5**: 密码修改流程集成 (AC: #2, #5)
  - [x] 5.1 在 `AuthService.changePassword()` 方法中验证新密码复杂度
  - [x] 5.2 验证通过后哈希并更新数据库
  - [x] 5.3 记录审计日志（密码修改操作）- TODO 注释预留，将在 Epic 8 实现

- [x] **Task 6**: 测试与验证 (AC: #1-#5)
  - [x] 6.1 在 `apps/api` 中创建 `password.service.spec.ts` 单元测试
  - [x] 6.2 测试各种密码场景（过短、缺少大写、缺少小写、缺少数字、符合要求）
  - [x] 6.3 在 `apps/web` 中手动测试表单验证提示 (前端无测试框架)
  - [x] 6.4 确保 `pnpm run build` (前后端) 通过

## Dev Notes

### 技术与架构���求

- 后端使用 `bcrypt` (已在 Story 1.3 中集成) 进行密码哈希，salt rounds = 10
- 使用 `class-validator` 的 `@Matches()` 装饰器进行 DTO 级别验证
- 前端使用 Ant Design Form 的 `rules` 进行同步验证，提升用户体验
- 密码复杂度要求符合政务系统基本安全规范（GB/T 25069-2010 信息安全等级保护）

### 密码验证流程

```
用户提交密码
  → 前端验证 (即时反馈)
  → 后端 DTO 验证 (ValidationPipe)
  → PasswordService.validatePasswordStrength()
  → 通过后 hashPassword()
  → 存储哈希值到数据库
```

### 向后兼容性说明

- 本 Story 不强制要求现有用户立即修改简单密码
- 新用户注册和用户主动修改密码时才应用新规则
- 管理员重置密码时生成的临时密码需符合复杂度要求（Story 2.5 将实现）

### Project Structure Notes

- **新增文件**：
  - `apps/api/src/modules/auth/password.service.ts` - 密码验证与哈希服务
  - `apps/api/src/modules/auth/password.service.spec.ts` - 单元测试
  - `apps/web/src/utils/validation.ts` - 前端验证规则（如不存在则创建）
- **修改文件**：
  - `apps/api/src/modules/user/dto/create-user.dto.ts` - 添加密码验证装饰器
  - `apps/api/src/modules/auth/dto/change-password.dto.ts` - 添加密码验证装饰器
  - `apps/api/src/modules/user/user.service.ts` - 集成 PasswordService
  - `apps/api/src/modules/auth/auth.service.ts` - 集成密码验证到修改密码流程
  - `apps/web/src/pages/system/UserManagement.tsx` - 用户创建表单添加验证（若文件已存在）
  - `apps/web/src/pages/auth/ChangePasswordPage.tsx` - 密码修改表单添加验证（若文件已存在）
- **遵循约定**：所有服务注入使用 NestJS 依赖注入，前端组件遵循 React Hooks 模式

### Learnings from Previous Story

**From Story 1-4-session-management-auto-logout (Status: done)**

- **New Files Created**:
  - `apps/web/src/hooks/useActivityTracker.ts` - 活动跟踪 Hook，可复用其防抖实现模式
  - `apps/api/src/modules/auth/interfaces/session.interface.ts` - 会话接口定义，展示了如何定义清晰的 TypeScript 接口
- **Modified Files to be Aware of**:
  - `apps/web/src/stores/auth.store.ts` - 已扩展会话管理功能，本 Story 修改密码时需调用 `logout()` 清除会话
  - `apps/api/prisma/schema.prisma` - User 模型已添加 `lastActiveAt` 和 `sessionInvalidatedAt` 字段
- **Technical Debt**:
  - Prisma 迁移未执行（因 DATABASE_URL 未配置），本 Story 需继续推迟迁移到实际部署环境
- **Testing Pattern**:
  - 后端测试套件在 `apps/api/src/modules/auth/*.spec.ts`，本 Story 需为 `password.service` 创建类似测试
- **Prisma Version**:
  - 实际使用 Prisma 7.x（高于 architecture.md 的 6.x），需注意兼容性
- **Build Verification**:
  - Story 1.4 已验证 `pnpm --filter web build` 通过，本 Story 需确保前后端构建均通过
- **Session Management Integration**:
  - 修改密码后应触发 `logout()` 强制用户重新登录（安全最佳实践），需复用 Story 1.4 的会话清除逻辑

[Source: docs/sprint-artifacts/1-4-session-management-auto-logout.md#Dev-Agent-Record]

### References

- [Source: docs/epics.md#Story-1.5] - 密码复杂度验证 Story 定义与验收标准
- [Source: docs/architecture.md#密码管理与重置机制] - 密码安全策略详细说明（第 1807-2068 行）
- [Source: docs/architecture.md#Security-Architecture] - 安全措施章节，密码哈希策略
- [Source: docs/prd.md#FR2] - FR2: 用户密码必须符合复杂度要求（至少8位，包含大小写字母和数字）
- [Source: docs/sprint-artifacts/1-3-jwt-authentication.md] - JWT 认证实现，bcrypt 已集成
- [Source: docs/sprint-artifacts/1-4-session-management-auto-logout.md] - 前置会话管理实现，密码修改后需清除会话

## Changelog

| 日期 | 变更 | 作者 |
|------|------|------|
| 2025-11-28 | Story drafted | SM Agent (Claude Opus 4.5) |
| 2025-11-28 | Story implementation completed | Dev Agent (Claude Opus 4.5) |

## Dev Agent Record

### Context Reference

- docs/sprint-artifacts/1-5-password-complexity-validation.context.xml

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- 实现 PasswordService 密码验证服务，包含 validatePasswordStrength、hashPassword、verifyPassword 方法
- 创建 24 个单元测试覆盖各种密码场景
- 修复 Prisma 7.x 兼容性问题（移除 $on('beforeExit')，更新 main.ts 使用 enableShutdownHooks）
- 修复 @nestjs/jwt 11.x 类型变化（expiresIn 需要数字类型）
- 修复 JwtAuthGuard override 关键字要求
- 修复 User 模型字段名（name → realName）

### Completion Notes List

- ✅ Task 1: 创建 PasswordService 及完整的单元测试（24个测试全部通过）
- ✅ Task 2: CreateUserDto 和 ChangePasswordDto 添加 class-validator 装饰器
- ✅ Task 3: 前端 validation.ts 创建密码验证规则，ChangePasswordPage 和 UserManagementPage 应用规则
- ✅ Task 4: UserService.create() 集成密码验证和哈希
- ✅ Task 5: AuthService.changePassword() 实现密码修改流程
- ✅ Task 6: 所有测试通过（31个），前后端构建成功

### File List

**新增文件：**
- apps/api/src/modules/auth/password.service.ts
- apps/api/src/modules/auth/password.service.spec.ts
- apps/api/src/modules/auth/dto/change-password.dto.ts
- apps/api/src/modules/user/user.module.ts
- apps/api/src/modules/user/user.service.ts
- apps/api/src/modules/user/dto/create-user.dto.ts
- apps/web/src/utils/validation.ts
- apps/web/src/pages/auth/ChangePasswordPage.tsx
- apps/web/src/pages/system/UserManagementPage.tsx

**修改文件：**
- apps/api/src/modules/auth/auth.module.ts - 添加 PasswordService provider
- apps/api/src/modules/auth/auth.service.ts - 添加 changePassword 方法，使用 PasswordService
- apps/api/src/modules/auth/auth.service.spec.ts - 更新测试以包含 PasswordService
- apps/api/src/modules/auth/auth.controller.ts - 添加 change-password 端点
- apps/api/src/modules/auth/guards/jwt-auth.guard.ts - 添加 override 关键字修复 TS 错误
- apps/api/src/prisma/prisma.service.ts - 移除 enableShutdownHooks（Prisma 7.x 弃用）
- apps/api/src/main.ts - 使用 app.enableShutdownHooks() 替代
