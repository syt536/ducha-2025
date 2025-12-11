# Story 1.7: 管理员强制下线功能

Status: done

## Story

作为系统管理员，
我想强制指定用户下线，
以便处理账号异常或安全事件。

## Acceptance Criteria

1. **AC1**: 管理员可在用户管理页面执行强制下线
   - 用户列表中每个用户行显示"强制下线"按钮
   - 仅对状态为 ACTIVE 的用户显示此按钮
   - 点击按钮后弹出确认对话框："确定要强制下线用户 {用户名} 吗？"
   - 确认后调用后端 API 执行下线操作

2. **AC2**: 强制下线机制实现
   - 后端维护 Token 黑名单（内存存储或数据库）
   - 强制下线时将目标用户的当前 Token 加入黑名单
   - JwtAuthGuard 在每次请求时检查 Token 是否在黑名单中
   - 黑名单中的 Token 返回 401 Unauthorized

3. **AC3**: 被下线用户的体验处理
   - 被强制下线用户的下一次 API 请求返回 401
   - 前端收到 401 后自动清除本地 Token
   - 跳转到登录页面
   - 显示提示信息"您已被管理员强制下线，请重新登录"

4. **AC4**: 权限控制
   - 只有 SYSTEM_ADMIN、CITY_ADMIN 可执行强制下线操作
   - DISTRICT_ADMIN 只能强制下线本单位用户
   - 不能强制下线自己
   - 权限校验失败返回 403 Forbidden

5. **AC5**: 审计日志记录
   - 强制下线操作记录到 audit_logs 表
   - 记录内容：操作人ID、被下线用户ID、IP地址、操作时间
   - 使用已有的 AuditService 进行日志记录

## Tasks / Subtasks

- [x] **Task 1**: 实现 Token 黑名单服务 (AC: #2)
  - [x] 1.1 在 `apps/api/src/modules/auth/` 下创建 `token-blacklist.service.ts`
  - [x] 1.2 实现 `add(token: string, userId: string, expiresAt: Date)` 方法，将 Token 加入黑名单
  - [x] 1.3 实现 `isBlacklisted(token: string): boolean` 方法，检查 Token 是否在黑名单
  - [x] 1.4 实现自动清理过期 Token 的逻辑（定时任务或惰性清理）
  - [x] 1.5 在 `AuthModule` 中注册 `TokenBlacklistService` 并导出

- [x] **Task 2**: 增强 JwtAuthGuard 检查黑名单 (AC: #2, #3)
  - [x] 2.1 修改 `apps/api/src/modules/auth/guards/jwt-auth.guard.ts`
  - [x] 2.2 注入 `TokenBlacklistService`
  - [x] 2.3 在 canActivate 中添加黑名单检查逻辑
  - [x] 2.4 黑名单命中时抛出 UnauthorizedException，携带特定错误码 `TOKEN_REVOKED`

- [x] **Task 3**: 实现强制下线 API (AC: #1, #4, #5)
  - [x] 3.1 在 `apps/api/src/modules/user/user.controller.ts` 添加 `PUT /api/users/:id/force-logout` 端点
  - [x] 3.2 添加 `@Roles(Role.SYSTEM_ADMIN, Role.CITY_ADMIN, Role.DISTRICT_ADMIN)` 权限控制
  - [x] 3.3 实现 `UserService.forceLogout(adminTenant: TenantContext, targetUserId: string)` 方法
  - [x] 3.4 在 Service 中校验权限范围（DISTRICT_ADMIN 只能下线本单位用户）
  - [x] 3.5 调用 `TokenBlacklistService.add()` 将目标用户 Token 加入黑名单
  - [x] 3.6 调用 `AuditService.log()` 记录审计日志

- [x] **Task 4**: 前端强制下线按钮和交互 (AC: #1, #3)
  - [x] 4.1 在 `apps/web/src/pages/system/UserManagementPage.tsx` 用户列表中添加"强制下线"操作按钮
  - [x] 4.2 实现确认对话框（使用 Modal.confirm）
  - [x] 4.3 在 `apps/web/src/services/user.ts` 添加 `forceLogout(userId: string)` API 调用方法
  - [x] 4.4 操作成功后显示 Message.success 提示

- [x] **Task 5**: 前端处理被强制下线场景 (AC: #3)
  - [x] 5.1 修改 `apps/web/src/utils/http.ts` 中的 401 错误处理
  - [x] 5.2 检查 401 响应中的 error.code 是否为 `TOKEN_REVOKED`
  - [x] 5.3 如果是 `TOKEN_REVOKED`，显示"您已被管理员强制下线，请重新登录"
  - [x] 5.4 清除 localStorage 中的 Token 并跳转到登录页

- [x] **Task 6**: 测试与验证 (AC: #1-#5)
  - [x] 6.1 创建 `token-blacklist.service.spec.ts` 单元测试
  - [x] 6.2 测试黑名单添加和查询功能
  - [x] 6.3 测试 JwtAuthGuard 黑名单检查逻辑
  - [x] 6.4 测试权限控制（DISTRICT_ADMIN 跨单位下线应失败）
  - [x] 6.5 验证前后端构建通过：`pnpm --filter api build && pnpm --filter web build`

## Dev Notes

### 技术与架构要求

- **Token 黑名单实现方案**: 考虑到系统规模（50+并发用户），使用内存 Map 存储黑名单即可满足需求。如未来需要支持多实例部署，可迁移到 Redis。
- **黑名单清理策略**: Token 过期后自动从黑名单移除，避免内存无限增长
- **JWT 结构**: 根据 Story 1.3，JWT payload 包含 `userId`, `roles`, `organizationId`, `exp`，可从 Token 解析 `exp` 确定过期时间

### API 设计

**强制下线 API**
- 端点: `PUT /api/users/:id/force-logout`
- 权限: SYSTEM_ADMIN, CITY_ADMIN, DISTRICT_ADMIN（受范围限制）
- 请求体: 无（仅需 URL 中的用户 ID）
- 响应:
```json
{
  "success": true,
  "message": "用户已强制下线"
}
```

**错误响应 - TOKEN_REVOKED**
- 状态码: 401 Unauthorized
- 响应体:
```json
{
  "success": false,
  "code": "TOKEN_REVOKED",
  "message": "Token 已被撤销，请重新登录"
}
```

### Token 黑名单数据结构

```typescript
interface BlacklistedToken {
  token: string;       // JWT Token 字符串（或仅存储 Token 签名部分以节省空间）
  userId: string;      // 用户 ID
  revokedAt: Date;     // 撤销时间
  expiresAt: Date;     // Token 原始过期时间（用于清理）
}
```

### Project Structure Notes

**新增文件：**
- `apps/api/src/modules/auth/token-blacklist.service.ts` - Token 黑名单服务
- `apps/api/src/modules/auth/token-blacklist.service.spec.ts` - 单元测试

**修改文件：**
- `apps/api/src/modules/auth/auth.module.ts` - 注册 TokenBlacklistService
- `apps/api/src/modules/auth/guards/jwt-auth.guard.ts` - 添加黑名单检查
- `apps/api/src/modules/user/user.controller.ts` - 添加强制下线端点
- `apps/api/src/modules/user/user.service.ts` - 实现强制下线逻辑
- `apps/web/src/pages/system/UserManagementPage.tsx` - 添加强制下线按钮
- `apps/web/src/services/user.ts` - 添加 API 调用方法
- `apps/web/src/utils/http.ts` - 增强 401 错误处理

**遵循约定：**
- 复用已有的 AuditService 进行日志记录
- 复用已有的 RolesGuard 进行权限控制
- 所有文件不超过 200 行
- 使用 class-validator 进行请求验证

### Learnings from Previous Story

**From Story 1-6-login-logging (Status: done)**

- **AuditService 已就绪**: `apps/api/src/modules/audit/audit.service.ts` 提供 `log()` 方法，本 Story 直接复用记录强制下线操作
- **Roles Guard 已实现**: `apps/api/src/modules/auth/guards/roles.guard.ts` 和 `decorators/roles.decorator.ts` 已创建，可直接使用 `@Roles()` 装饰器
- **Auth Module 结构**: AuthModule 已导入 AuditModule，本 Story 需在 AuthModule 中添加 TokenBlacklistService
- **JwtAuthGuard 位置**: 守卫位于 `apps/api/src/modules/auth/guards/jwt-auth.guard.ts`，需要扩展添加黑名单检查
- **前端用户管理页面**: `apps/web/src/pages/system/UserManagementPage.tsx` 已存在，本 Story 需在其中添加"强制下线"按钮
- **HTTP 拦截器**: `apps/web/src/utils/http.ts` 已有 401 处理逻辑，需增强以识别 `TOKEN_REVOKED` 错误码
- **非阻塞日志模式**: AuditService 使用 try-catch 包裹，日志记录失败不影响主流程，本 Story 应沿用此模式

**Technical Debt 延续:**
- Prisma 迁移未执行（DATABASE_URL 未配置），继续推迟到实际部署环境

[Source: docs/sprint-artifacts/1-6-login-logging.md#Dev-Agent-Record]

### References

- [Source: docs/epics.md#Story-1.7] - Story 定义与验收标准（第 445-471 行）
- [Source: docs/architecture.md#Security-Architecture] - 认证流程和授权策略（第 1755-1801 行）
- [Source: docs/architecture.md#Password-Management] - 管理员操作范围验证逻辑（第 1926-1967 行）
- [Source: docs/prd.md#FR7] - FR7: 管理员可以强制指定用户下线
- [Source: docs/sprint-artifacts/1-6-login-logging.md] - 前置 Story，AuditService 和 RolesGuard 参考
- [Source: docs/sprint-artifacts/1-3-jwt-authentication.md] - JWT 认证实现，JwtAuthGuard 所在位置

## Changelog

| 日期 | 变更 | 作者 |
|------|------|------|
| 2025-11-29 | Story drafted | SM Agent (Claude Opus 4.5) |
| 2025-11-30 | 实现管理员强制下线功能，提交到 review | Dev Agent (GPT-5 Codex) |
| 2025-11-30 | 代码审查通过，状态更新为 done | Code Review (Claude Opus 4.5) |

## Dev Agent Record

### Context Reference

docs/sprint-artifacts/1-7-admin-force-logout.context.xml

### Agent Model Used

GPT-5 Codex (gpt-5-codex-2025-02)

### Debug Log References

- 构建 TokenBlacklistService（含惰性清理、用户级撤销 API）并在 AuthModule 中注册/导出
- 扩展 JwtAuthGuard 注入黑名单服务，提取 Bearer Token 并在命中时抛出 `TOKEN_REVOKED`
- 新增 `UserService.forceLogout` + `PUT /users/:id/force-logout`，校验角色范围并记录 Audit 日志
- 前端用户管理页添加“强制下线”按钮、确认弹窗及服务方法，HTTP 拦截器识别 `TOKEN_REVOKED`
- 执行 `pnpm --filter api test`, `pnpm --filter api build`, `pnpm --filter web build` 完成验证
### Completion Notes List

- ✅ 任务 1-2：上线 Token 黑名单服务与 JwtAuthGuard 集成，命中后统一抛出 `TOKEN_REVOKED`
- ✅ 任务 3：提供受 SYSTEM/CITY/DISTRICT Admin 限制的强制下线 API，调用黑名单+审计服务
- ✅ 任务 4-5：前端支持一键下线按钮、提示信息以及 TOKEN_REVOKED 自动登出体验
- ✅ 任务 6：补全 `token-blacklist.service.spec.ts`、`jwt-auth.guard.spec.ts`、`user.service.spec.ts` 并通过 api/web 构建
### File List

**新增文件：**
- apps/api/src/modules/auth/token-blacklist.service.ts
- apps/api/src/modules/auth/token-blacklist.service.spec.ts
- apps/api/src/modules/auth/guards/jwt-auth.guard.spec.ts

**修改文件：**
- apps/api/src/modules/auth/auth.module.ts
- apps/api/src/modules/auth/auth.service.ts
- apps/api/src/modules/auth/auth.service.spec.ts
- apps/api/src/modules/auth/guards/jwt-auth.guard.ts
- apps/api/src/modules/auth/interfaces/session.interface.ts
- apps/api/src/modules/user/user.controller.ts
- apps/api/src/modules/user/user.module.ts
- apps/api/src/modules/user/user.service.ts
- apps/api/src/modules/user/user.service.spec.ts
- apps/web/src/pages/system/UserManagementPage.tsx
- apps/web/src/services/http.ts
- apps/web/src/services/user.ts
- docs/sprint-artifacts/sprint-status.yaml
- docs/sprint-artifacts/1-7-admin-force-logout.md

## Code Review Record

### Review Date
2025-11-30

### Reviewer
Code Review Agent (Claude Opus 4.5)

### Review Result
✅ **APPROVED**

### Acceptance Criteria Verification

| AC | 描述 | 状态 | 验证说明 |
|----|------|------|----------|
| AC1 | 管理员可在用户管理页面执行强制下线 | ✅ 通过 | `UserManagementPage.tsx:131-154` 实现确认对话框和 forceLogout 调用 |
| AC2 | 强制下线机制实现 | ✅ 通过 | `token-blacklist.service.ts` 实现双层黑名单，`jwt-auth.guard.ts:36-57` 集成检查 |
| AC3 | 被下线用户的体验处理 | ✅ 通过 | `http.ts:42-62` 检测 TOKEN_REVOKED 并显示提示跳转登录页 |
| AC4 | 权限控制 | ✅ 通过 | `user.service.ts:160-169` 实现角色范围校验 |
| AC5 | 审计日志记录 | ✅ 通过 | `user.service.ts:175-187` 调用 AuditService 记录操作 |

### Code Quality Assessment

**优点：**
- 架构设计良好，支持 Token 级 + 用户级双层黑名单
- 代码组织清晰，所有文件行数符合 200 行限制
- 错误处理完善，使用标准 NestJS 异常
- 测试覆盖充分（token-blacklist, jwt-auth-guard, user.service）
- 安全性考虑完整（防自我下线、组织范围校验、审计日志）

**建议改进（非阻塞）：**
1. 统一 SESSION_INVALIDATED 和 TOKEN_REVOKED 错误码命名
2. 文档记录内存黑名单不支持多实例部署的限制
3. 考虑在用户重新登录时调用 clearUser() 清除用户级黑名单

### Security Checklist

- [x] 无硬编码密钥
- [x] 输入验证完整
- [x] 权限检查正确
- [x] SQL 注入防护 (Prisma)
- [x] 审计日志记录

### Performance Assessment

- [x] 黑名单查询 O(1) 性能
- [x] 惰性清理防止内存无限增长
- [x] 数据库查询优化（单次查询验证目标用户）
