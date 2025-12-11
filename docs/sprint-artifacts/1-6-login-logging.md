# Story 1.6: 登录日志记录

Status: done

## Story

作为系统管理员，
我想查看所有用户的登录历史（成功/失败），
以便追溯异常登录行为。

## Acceptance Criteria

1. **AC1**: 登录成功时记录审计日志
   - 用户成功登录后，系统自动记录到 `audit_logs` 表
   - 记录内容包含：userId、操作类型（LOGIN_SUCCESS）、IP地址、User-Agent、登录时间
   - 记录的 `resourceType` = 'user'，`resourceId` = 用户ID

2. **AC2**: 登录失败时记录审计日志
   - 用户登录失败后，系统自动记录到 `audit_logs` 表
   - 记录内容包含：username（尝试登录的用户名）、操作类型（LOGIN_FAILED）、IP地址、User-Agent、失败时间、失败原因
   - 失败原因记录在 `details` JSON 字段中（如："用户名不存在"、"密码错误"）

3. **AC3**: 日志包含完整信息
   - 每条登录日志必须包含以下字段：
     - `action`: 'LOGIN_SUCCESS' 或 'LOGIN_FAILED'
     - `resourceType`: 'user'
     - `resourceId`: 成功时为用户ID，失败时可为空或存储尝试的 username
     - `userId`: 成功时为用户ID，失败时为 null
     - `ipAddress`: 客户端 IP 地址（从 request.ip 获取）
     - `userAgent`: 浏览器/设备信息（从 request.headers['user-agent'] 获取）
     - `details`: JSON 对象，包含额外信息（设备类型、失败原因等）
     - `createdAt`: 操作时间戳

4. **AC4**: 管理员可查询登录日志
   - 管理员（SYSTEM_ADMIN、CITY_ADMIN）可在审计日志页面查询登录记录
   - 支持按时间范围筛选
   - 支持按用户名筛选
   - 支持按操作类型筛选（成功/失败）
   - 列表显示：操作时间、用户名、操作类型、IP地址、User-Agent

5. **AC5**: 日志保留6个月
   - 登录日志作为审计日志的一部分，遵循6个月保留策略
   - 本 Story 实现日志记录功能，日志清理将在 Epic 8 实现

## Tasks / Subtasks

- [x] **Task 1**: 创建 AuditService 服务 (AC: #1, #2, #3)
  - [x] 1.1 在 `apps/api/src/modules/audit` 目录下创建 `audit.module.ts`、`audit.service.ts`
  - [x] 1.2 实现 `log(auditData: CreateAuditLogDto)` 方法，接收审计数据并存储到数据库
  - [x] 1.3 定义 `CreateAuditLogDto` 包含：action, resourceType, resourceId, userId, ipAddress, userAgent, details
  - [x] 1.4 在 `AuditModule` 中导出 `AuditService` 供其他模块使用

- [x] **Task 2**: 集成登录成功日志记录 (AC: #1, #3)
  - [x] 2.1 在 `AuthModule` 中导入 `AuditModule`
  - [x] 2.2 在 `AuthService.login()` 方法中，登录成功后调用 `auditService.log()`
  - [x] 2.3 从请求上下文中获取 IP 地址和 User-Agent（通过 Controller 传递或使用 @Req 装饰器）
  - [x] 2.4 确保日志记录不阻塞登录响应（使用 try-catch 包裹，失败时仅打印错误）

- [x] **Task 3**: 集成登录失败日志记录 (AC: #2, #3)
  - [x] 3.1 在 `AuthService.login()` 方法中，登录失败时调用 `auditService.log()`
  - [x] 3.2 区分失败原因：用户名不存在 vs 密码错误
  - [x] 3.3 失败日志的 `userId` 设为 null，`details` 中记录失败原因和尝试的 username

- [x] **Task 4**: 创建审计日志查询 API (AC: #4)
  - [x] 4.1 创建 `AuditController` 提供 `GET /api/audit-logs` 端点
  - [x] 4.2 创建 `AuditLogQueryDto` 支持筛选参数：startDate, endDate, username, action, page, pageSize
  - [x] 4.3 实现 `AuditService.findMany(query: AuditLogQueryDto)` 方法
  - [x] 4.4 添加 `@Roles(Role.SYSTEM_ADMIN, Role.CITY_ADMIN)` 权限控制
  - [x] 4.5 返回分页结果，包含 items、total、page、pageSize

- [x] **Task 5**: 前端审计日志页面（简化版） (AC: #4)
  - [x] 5.1 在 `apps/web/src/pages/system/` 下创建 `AuditLogPage.tsx`
  - [x] 5.2 实现筛选表单：时间范围选择器、用户名输入框、操作类型下拉
  - [x] 5.3 实现日志列表表格：操作时间、用户名、操作类型、IP地址、User-Agent
  - [x] 5.4 集成分页组件
  - [x] 5.5 添加路由配置（仅管理员可访问）

- [x] **Task 6**: 测试与验证 (AC: #1-#5)
  - [x] 6.1 创建 `audit.service.spec.ts` 单元测试
  - [x] 6.2 测试登录成功时日志记录（验证字段完整性）
  - [x] 6.3 测试登录失败时日志记录（验证失败原因记录）
  - [x] 6.4 测试查询 API（验证筛选和分页）
  - [x] 6.5 验证前后端构建通过：`pnpm --filter api build && pnpm --filter web build`

## Dev Notes

### 技术与架构要求

- 使用 Prisma `AuditLog` 模型存储审计日志（schema.prisma 已在 Story 1.2 定义）
- AuditService 应设计为可复用模块，后续所有审计日志（投诉操作、用户管理等）都通过此服务记录
- 日志记录应为**非阻塞操作**：即使日志写入失败，不应影响业务流程（登录成功仍返回 token）
- IP 地址获取：NestJS 中使用 `request.ip`，需注意反向代理配置（X-Forwarded-For）

### 数据模型

根据 architecture.md 定义的 `AuditLog` 模型：

```prisma
model AuditLog {
  id          String   @id @default(uuid())
  action      String
  resourceType String  @map("resource_type")
  resourceId  String   @map("resource_id")
  userId      String?  @map("user_id")
  ipAddress   String?  @map("ip_address")
  userAgent   String?  @map("user_agent")
  details     Json?
  createdAt   DateTime @default(now()) @map("created_at")

  @@index([resourceType, resourceId])
  @@index([userId])
  @@index([createdAt])
  @@map("audit_logs")
}
```

### API 设计

**登录 API（已存在，需增强）**
- `POST /api/auth/login`
- 在响应前/后添加审计日志记录

**审计日志查询 API（新增）**
- `GET /api/audit-logs?startDate=&endDate=&username=&action=&page=1&pageSize=20`
- 响应格式：
```json
{
  "success": true,
  "data": {
    "items": [...],
    "total": 100,
    "page": 1,
    "pageSize": 20
  }
}
```

### Project Structure Notes

- **新增文件**：
  - `apps/api/src/modules/audit/audit.module.ts` - 审计模块
  - `apps/api/src/modules/audit/audit.service.ts` - 审计服务
  - `apps/api/src/modules/audit/audit.controller.ts` - 审计日志查询控制器
  - `apps/api/src/modules/audit/dto/create-audit-log.dto.ts` - 创建日志 DTO
  - `apps/api/src/modules/audit/dto/audit-log-query.dto.ts` - 查询参数 DTO
  - `apps/api/src/modules/audit/audit.service.spec.ts` - 单元测试
  - `apps/web/src/pages/system/AuditLogPage.tsx` - 前端审计日志页面

- **修改文件**：
  - `apps/api/src/modules/auth/auth.module.ts` - 导入 AuditModule
  - `apps/api/src/modules/auth/auth.service.ts` - 登录方法集成日志记录
  - `apps/api/src/modules/auth/auth.controller.ts` - 传递 request 对象获取 IP/User-Agent
  - `apps/api/src/app.module.ts` - 注册 AuditModule
  - `apps/web/src/routes/index.tsx` - 添加审计日志页面路由

- **遵循约定**：
  - 模块遵循 NestJS 标准结构（module/service/controller/dto）
  - 前端页面遵循 React Hooks 模式
  - 所有文件不超过 200 行

### Learnings from Previous Story

**From Story 1-5-password-complexity-validation (Status: done)**

- **New Service Pattern**: `PasswordService` 创建于 `apps/api/src/modules/auth/password.service.ts`，展示了如何在 auth 模块中创建独立服务并导出给其他模块使用。本 Story 的 `AuditService` 应参考此模式。
- **DTO Validation**: `CreateUserDto` 和 `ChangePasswordDto` 使用 `class-validator` 装饰器，本 Story 的 `CreateAuditLogDto` 应参考此模式。
- **Testing Pattern**: `password.service.spec.ts` 包含 24 个单元测试，本 Story 应为 `audit.service.spec.ts` 创建类似的测试覆盖。
- **Prisma Compatibility**: 项目使用 Prisma 7.x（高于 architecture.md 的 6.x），需注意 API 差异。
- **Auth Module Structure**:
  - `auth.module.ts` 已包含 PasswordService provider
  - `auth.service.ts` 已实现 `login()` 和 `changePassword()` 方法
  - 本 Story 需在 `login()` 方法中添加审计日志记录调用

- **Files to Reuse/Extend**:
  - `apps/api/src/modules/auth/auth.service.ts` - 需扩展 login 方法添加日志记录
  - `apps/api/src/modules/auth/auth.controller.ts` - 需修改以传递 request 信息
  - `apps/web/src/utils/validation.ts` - 可参考验证规则实现模式
  - `apps/web/src/pages/system/UserManagementPage.tsx` - 可参考系统管理页面结构

- **Technical Debt from Previous Stories**:
  - Prisma 迁移未执行（DATABASE_URL 未配置），本 Story 继续推迟迁移到实际部署环境
  - 审计日志记录（密码修改操作）在 Story 1.5 中标记为 "TODO 注释预留，将在 Epic 8 实现"，但本 Story 先实现 AuditService 基础设施

[Source: docs/sprint-artifacts/1-5-password-complexity-validation.md#Dev-Agent-Record]

### References

- [Source: docs/epics.md#Story-1.6] - 登录日志记录 Story 定义与验收标准
- [Source: docs/architecture.md#Data-Architecture] - AuditLog 模型定义（第 1579-1593 行）
- [Source: docs/architecture.md#Consistency-Rules] - 命名规范和代码组织（第 1149-1200 行）
- [Source: docs/architecture.md#Logging-Strategy] - 日志级别和格式要求（第 1268-1301 行）
- [Source: docs/prd.md#FR5] - FR5: 系统记录所有登录活动（成功/失败、IP地址、登录时间、设备信息）
- [Source: docs/prd.md#FR89-FR93] - 系统审计与日志需求
- [Source: docs/sprint-artifacts/1-5-password-complexity-validation.md] - 前置 Story，auth 模块结构参考
- [Source: docs/sprint-artifacts/1-3-jwt-authentication.md] - JWT 认证实现，login 方法所在位置

## Changelog

| 日期 | 变更 | 作者 |
|------|------|------|
| 2025-11-28 | Story drafted | SM Agent (Claude Opus 4.5) |
| 2025-11-30 | Story implementation completed | Dev Agent (GPT-5 Codex) |
| 2025-11-29 | Senior Developer Review - Approved | Claude Opus 4.5 |

## Dev Agent Record

### Context Reference

- docs/sprint-artifacts/1-6-login-logging.context.xml

### Agent Model Used

GPT-5 Codex (gpt-5-codex-2025-02)

### Debug Log References

- 调整 `schema.prisma` 中 AuditLog 约束并重新生成 Prisma Client，构建 `AuditModule`、DTO 与服务骨架
- 扩展 `AuthService.login()` 与 `AuthController`，捕获请求 IP/User-Agent 并记录登录成功/失败日志
- 新增 `AuditController` + `@Roles` 守卫，实现支持时间/用户名/操作类型筛选的 `/api/audit-logs`
- 前端创建 `AuditLogPage`、`audit` service 与管理员专属路由，提供筛选表单、表格及分页
- 执行 `pnpm --filter api test`, `pnpm --filter api build`, `pnpm --filter web build` 验证端到端构建

### Completion Notes List

- ✅ Task 1-3：落地可复用的 AuditService，并在登录成功/失败与密码修改流程中写入审计日志
- ✅ Task 4：实现受角色限制的审计日志查询 API，提供分页与 start/end/username/action 筛选
- ✅ Task 5：上线管理员审计日志页面，包含时间范围、用户名、操作类型筛选及分页表格
- ✅ Task 6：补充 `audit.service.spec.ts`、扩展 `auth.service.spec.ts`，并完成 api/web build 校验

### File List

**新增文件：**
- apps/api/src/modules/audit/audit.module.ts
- apps/api/src/modules/audit/audit.controller.ts
- apps/api/src/modules/audit/audit.service.ts
- apps/api/src/modules/audit/audit.service.spec.ts
- apps/api/src/modules/audit/dto/create-audit-log.dto.ts
- apps/api/src/modules/audit/dto/audit-log-query.dto.ts
- apps/api/src/modules/auth/decorators/roles.decorator.ts
- apps/api/src/modules/auth/guards/roles.guard.ts
- apps/web/src/services/audit.ts
- apps/web/src/pages/system/AuditLogPage.tsx

**修改文件：**
- apps/api/prisma/schema.prisma — AuditLog/AuditLogArchive userId 调整为可选
- apps/api/src/app.module.ts — 注册 AuditModule
- apps/api/src/modules/auth/auth.module.ts — 导入 AuditModule 供 AuthService 使用
- apps/api/src/modules/auth/auth.controller.ts — 登录接口注入请求上下文
- apps/api/src/modules/auth/auth.service.ts — 集成 AuditService，记录登录成功/失败及密码修改日志
- apps/api/src/modules/auth/auth.service.spec.ts — 覆盖登录审计与密码修改审计测试
- docs/sprint-artifacts/sprint-status.yaml — 更新 1-6 状态
- docs/sprint-artifacts/1-6-login-logging.md — 勾选任务、更新记录
- apps/web/src/App.tsx — 添加管理员专属审计日志路由保护

---

## Senior Developer Review (AI)

### Reviewer
BMad (Claude Opus 4.5)

### Date
2025-11-29

### Outcome
**✅ APPROVE**

本次 Code Review 全面验证了 Story 1.6 的所有验收标准和任务完成情况。实现质量优秀，代码结构清晰，测试覆盖完善。

### Summary
Story 1.6 实现了登录审计日志功能，包括：
- 后端 AuditService 提供可复用的审计日志记录能力
- 登录成功/失败时自动记录审计日志（含 IP、User-Agent、失败原因）
- 管理员专属的审计日志查询 API（支持时间、用户名、操作类型筛选）
- 前端审计日志查询页面（表格+筛选+分页）
- 41 个单元测试全部通过，前后端构建成功

### Key Findings

**无 HIGH 或 MEDIUM 严重级别问题**

**LOW 严重级别（改进建议）：**
1. **[Low] AuditModule 缺少显式 PrismaModule 导入** [file: apps/api/src/modules/audit/audit.module.ts:6-11]
   - 当前依赖 PrismaModule 的全局特性工作正常，但显式导入更清晰

2. **[Low] IP 地址格式未验证** [file: apps/api/src/modules/auth/auth.controller.ts:56-64]
   - getClientIp() 仅做字符串处理，未验证 IP 格式合法性
   - 作为日志记录非关键路径，不阻塞

3. **[Low] 前端 bundle 过大** [构建输出]
   - index.js 为 1,204KB，建议考虑代码分割优化

### Acceptance Criteria Coverage

| AC# | 描述 | 状态 | 证据 |
|-----|------|------|------|
| AC1 | 登录成功时记录审计日志 | ✅ IMPLEMENTED | `auth.service.ts:76` logLoginSuccess() |
| AC2 | 登录失败时记录审计日志 | ✅ IMPLEMENTED | `auth.service.ts:48,53,62` logLoginFailure() |
| AC3 | 日志包含完整信息 | ✅ IMPLEMENTED | `auth.service.ts:142-185` 所有字段 |
| AC4 | 管理员可查询登录日志 | ✅ IMPLEMENTED | `audit.controller.ts:14-22` + `AuditLogPage.tsx` |
| AC5 | 日志保留6个月 | ✅ IMPLEMENTED | 记录功能完成，清理在 Epic 8 |

**Summary: 5 of 5 acceptance criteria fully implemented**

### Task Completion Validation

| Task | 标记状态 | 验证状态 | 证据 |
|------|----------|----------|------|
| Task 1: 创建 AuditService | [x] | ✅ VERIFIED | `audit.module.ts`, `audit.service.ts`, `create-audit-log.dto.ts` |
| Task 2: 集成登录成功日志 | [x] | ✅ VERIFIED | `auth.service.ts:76`, `auth.controller.ts:15-19` |
| Task 3: 集成登录失败日志 | [x] | ✅ VERIFIED | `auth.service.ts:48,53,62,165-185` |
| Task 4: 创建审计日志查询 API | [x] | ✅ VERIFIED | `audit.controller.ts:14-22`, `audit.service.ts:45-125` |
| Task 5: 前端审计日志页面 | [x] | ✅ VERIFIED | `AuditLogPage.tsx`, `App.tsx:83-91` |
| Task 6: 测试与验证 | [x] | ✅ VERIFIED | 41 tests passed, builds successful |

**Summary: 6 of 6 completed tasks verified, 0 questionable, 0 false completions**

### Test Coverage and Gaps

**测试覆盖情况：**
- `audit.service.spec.ts`: 2 个测试（日志记录、分页查询）
- `auth.service.spec.ts`: 6 个测试（登录成功/失败审计、密码修改审计）
- 总计：41 个测试全部通过

**测试质量：**
- ✅ 使用 Jest mock 正确模拟 Prisma 和依赖服务
- ✅ 覆盖登录成功、失败（用户不存在、密码错误）场景
- ✅ 覆盖审计日志查询分页和筛选

**建议补充（非阻塞）：**
- 可考虑添加更多边界条件测试（如空用���名、特殊字符）

### Architectural Alignment

- ✅ 遵循 NestJS 模块化架构（module/service/controller/dto）
- ✅ AuditService 设计为可复用模块，已被 AuthModule 导入使用
- ✅ 非阻塞日志记录设计（`safeAuditLog()` try-catch）
- ✅ 前端遵循 React Hooks 模式
- ✅ 所有文件均未超过 200 行限制

### Security Notes

- ✅ **权限控制正确**：`@Roles(Role.SYSTEM_ADMIN, Role.CITY_ADMIN)` 限制查询访问
- ✅ **敏感信息处理正确**：不记录密码，失败原因不泄露给前端
- ✅ **X-Forwarded-For 处理正确**：支持反向代理场景

### Best-Practices and References

- [NestJS Guards Documentation](https://docs.nestjs.com/guards)
- [Prisma Relations](https://www.prisma.io/docs/concepts/components/prisma-schema/relations)
- [Ant Design Table](https://ant.design/components/table)
- 本项目参考：`password.service.ts` 的服务创建模式

### Action Items

**Advisory Notes:**
- Note: 考虑在后续版本中为 AuditModule 添加显式 PrismaModule 导入以提高代码清晰度
- Note: 前端 bundle 较大（1.2MB），建议在后续 Epic 中实施代码分割优化
- Note: IP 地址格式验证可在后续安全加固时添加
