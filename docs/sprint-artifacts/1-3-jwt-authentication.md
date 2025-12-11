# Story 1.3: JWT认证系统实现

Status: done

## Story

作为系统用户，
我想使用账号密码登录系统并获得JWT令牌，
以便后续请求被系统识别和授权。

## Acceptance Criteria

1. **AC1**: 正确账号密码登录成功并返回JWT
   - 提供登录接口 `POST /api/auth/login`，请求体为 `{ username, password }`
   - 后端使用 Prisma 基于用户名查询用户（仅允许启用状态用户），并通过 `bcrypt.compare` 校验明文密码与数据库中加密密码
   - 登录成功后，使用 `JWT_SECRET` 和 `JWT_EXPIRES_IN=8h` 生成 JWT，负载至少包含：`userId`、`roles`、`organizationId`、`exp`
   - 接口返回 `200 OK`，响应格式为 `{ success: true, data: { accessToken, expiresIn } }`
   - `expiresIn` 与 JWT 实际过期时间保持一致（8小时）

2. **AC2**: 错误账号或密码不返回Token
   - 当用户名不存在或密码错误时，登录接口返回 4xx 错误（如 `401 Unauthorized`）
   - 响应中包含错误提示文案：`"用户名或密码错误"`
   - 失败场景中不生成、不返回任何 JWT Token
   - 前端停留在登录页面，不修改当前路由

3. **AC3**: JWT策略与守卫接入后端路由
   - 在 `apps/api` 中实现 `AuthModule`，包含 `AuthService`、`JwtStrategy`（使用 `@nestjs/passport` 和 `passport-jwt`）
   - `JwtStrategy` 使用 `ConfigService` 读取 `JWT_SECRET` 和过期配置，验证 Token 有效性，在 `validate()` 方法中将 `{ userId, roles, organizationId }` 映射为 `request.user`
   - 实现 `JwtAuthGuard`（继承 `AuthGuard('jwt')`），并将其应用到至少一个受保护接口（如 `/api/auth/profile` 或其它已规划业务接口）
   - 未携带或携带无效 Token 的请求，被守卫拒绝并返回 401

4. **AC4**: 前端登录页面与交互符合UX规范
   - 在 `apps/web` 中提供登录页面，包含用户名、密码、可选“记住我”复选框和主按钮“登录”
   - 登录页面采用居中卡片布局，按钮和配色符合 UX 设计规范中定义的警务深蓝主题（参考 `ux-design-specification.md`）
   - 用户输入正确账号密码并点击“登录”后，前端调用 `POST /api/auth/login`，在成功响应时将 `accessToken` 持久化到 `localStorage`，同时更新前端认证状态（如 Zustand store）
   - 登录成功后自动跳转到工作台首页（如 `/dashboard`），失败时在表单下方展示红色错误提示文案
   - 请求进行中时登录按钮显示 Loading 状态，并禁用重复提交

5. **AC5**: 登录流程具备基础自动化测试
   - 后端添加至少一个针对 `AuthService`/登录接口的测试，覆盖“密码正确登录成功”和“密码错误登录失败”两个场景
   - 测试验证响应状态码、返回结构（`success`、`accessToken`、`expiresIn`）以及失败时不返回 Token
   - 将登录相关测试纳入 `pnpm --filter api test` 流程，确保现有测试全部通过

## Tasks / Subtasks

- [x] **Task 1**: 后端认证模块与登录接口实现 (AC: #1, #2, #3)
  - [x] 1.1 在 `apps/api/src/modules/auth` 创建 `AuthModule`、`AuthService`、`AuthController`
  - [x] 1.2 定义 `LoginDto`（用户名、密码）并使用 `class-validator` 进行参数校验
  - [x] 1.3 在 `AuthService` 中通过 Prisma 查询用户、结合 `bcrypt.compare` 校验密码
  - [x] 1.4 在 `AuthController` 中实现 `POST /auth/login` 路由，并通过全局 `api` 前缀形成 `/api/auth/login`

- [x] **Task 2**: JWT 策略与守卫接入 (AC: #1, #3)
  - [x] 2.1 在 `apps/api` 中配置 `JwtModule.registerAsync`，从环境变量加载 `JWT_SECRET` 与 `JWT_EXPIRES_IN`
  - [x] 2.2 实现 `JwtStrategy`，解析 Authorization 头中的 Bearer Token 并验证签名与过期时间
  - [x] 2.3 实现 `JwtAuthGuard` 并在 `AppModule` 或业务模块中将其应用到受保护接口
  - [x] 2.4 为受保护接口编写示例（如获取当前用户信息），验证 `request.user` 正确注入

- [x] **Task 3**: 前端登录页面与表单交互实现 (AC: #1, #2, #4)
  - [x] 3.1 在 `apps/web/src/pages/auth` 下创建登录页面组件，使用 Ant Design Form/Input/Button 组合
  - [x] 3.2 根据 UX 文档配置居中卡片布局、主按钮样式、错误提示样式
  - [x] 3.3 在前端配置 API 实用函数（如 `apps/web/src/services/auth.ts`），封装 `login` 请求
  - [x] 3.4 处理登录成功/失败场景：成功时存储 Token + 跳转首页，失败时显示错误信息

- [x] **Task 4**: 前端认证状态与路由保护 (AC: #3, #4)
  - [x] 4.1 在 `apps/web/src/stores` 中创建认证状态 store（例如使用 Zustand），保存当前用户信息和 Token
  - [x] 4.2 配置 Axios 拦截器或 fetch 包装器，自动在请求头附加 `Authorization: Bearer {token}`
  - [x] 4.3 为需要登录访问的页面添加简单的路由守卫（如检查是否存在 Token，否则跳转登录页）
  - [x] 4.4 预留与后续 Story 1.4 会话管理/自动退出的集成扩展点（如记录最后活动时间）

- [x] **Task 5**: 测试与验证 (AC: #5)
  - [x] 5.1 在 `apps/api/test` 或 `apps/api/src/**/__tests__` 中新增登录流程测试用例
  - [x] 5.2 使用 Nest 测试工具对 `POST /auth/login` 进行集成测试，覆盖成功与失败场景
  - [x] 5.3 运行 `pnpm --filter api test` 确认所有测试通过

- [x] **Task 6**: 文档与配置对齐 (AC: #1, #3, #4, #5)
  - [x] 6.1 确认 `apps/api/.env.example` 中包含 `JWT_SECRET`、`JWT_EXPIRES_IN="8h"` 示例配置
  - [x] 6.2 确认 `apps/web/.env.example` 中 `VITE_API_BASE_URL` 指向 `http://localhost:3000/api`
  - [x] 6.3 如有差异，更新 `docs/architecture.md` 中的认证流程与配置示例，保持与实际实现一致

## Dev Notes

### 技术与架构要求

- ���端���用 NestJS 10.x + Prisma 7.x，实现无状态 JWT 认证与 RBAC 授权（参考 `docs/architecture.md` 决策表与 Security Architecture）
- 认证模块按模块化架构组织：`AuthModule` 负责登录/Token签发，后续 Story 将在此基础上扩展权限控制和会话管理
- 密码加密与存储已经在 Story 1.2 中通过 Prisma Schema 设计完成，本 Story 专注于登录校验与 Token 发放

### 认证与安全流程参考

- 登录流程参考 `docs/architecture.md` 中 Security Architecture 的“认证流程”：
  1. 用户调用 `POST /auth/login` 提交 `{ username, password }`
  2. 服务端通过 `bcrypt.compare` 校验密码
  3. 生成 JWT：`{ userId, roles, organizationId, exp }`
  4. 返回 `{ accessToken, expiresIn: '8h' }`
  5. 前端将 Token 存储到 `localStorage`
  6. 后续请求头添加 `Authorization: Bearer {token}`
  7. 服务端通过 `JwtAuthGuard` 验证 Token 并注入 `request.user`
- 环境变量配置参考 `docs/architecture.md` 环境配置章节：`JWT_SECRET`、`JWT_EXPIRES_IN="8h"` 必须在 `apps/api/.env` 中设置

### 与项目结构的对齐

- 后端模块路径遵循 `apps/api/src/modules/auth` 约定，后续将有 `user`、`organization` 等模块复用 `JwtAuthGuard`
- 前端页面放置在 `apps/web/src/pages/auth`，与 architecture.md 中的页面分层保持一致（auth/complaint/statistics/dashboard/system）
- 所有共享类型（例如 `Role` 枚举）应从 `@minyisuqiu/shared` 导入，避免重复定义

### 来自上一Story的经验与遗留事项

- Story 1.2 已完成数据库 Schema 与 Prisma 集成：
  - 用户、组织、投诉、审计日志等表结构已经落地，可直接复用 `User` 模型与 `PrismaService`
  - `packages/shared` 已导出与 Prisma 同步的枚举类型（包括角色、状态等）
- 上一Story的审查中提到：
  - 实际依赖版本（Prisma 7.x 等）高于 architecture.md 中记录的版本，需在合适时间更新文档
  - `packages/shared/src/utils/dates.ts` 的工作日算法仍缺少单元测试，虽与本 Story 关系有限，但对整体质量有影响
- 本 Story 在实现认证和会话相关逻辑时，应：
  - 复用已有 Prisma 基础设施，而非直接操作数据库连接
  - 按照已建立的命名规则与目录结构添加新文件，保持一致性

### 测试与质量要求

- 登录流程测试应覆盖：
  - 正常登录（正确凭证）→ 返回 Token，后续受保护接口可访问
  - 错误密码/禁用用户 → 返回错误，不发放 Token
  - 过期或非法 Token → 访问受保护接口时被拒绝
- 将登录相关测试纳入现有 Jest 测试套件，保持 `pnpm --filter api test` 的稳定通过

### References

- [Source: docs/epics.md#Story-1.3] - JWT认证 Story 定义与验收标准
- [Source: docs/architecture.md#环境配置] - JWT_SECRET / JWT_EXPIRES_IN 环境变量配置
- [Source: docs/architecture.md#Security-Architecture] - 认证流程与 JwtAuthGuard 使用
- [Source: docs/prd.md] - FR1（用户账号密码登录）、FR3（密码加密存储）业务需求
- [Source: docs/sprint-artifacts/1-2-database-design-prisma.md] - 前置数据库与枚举定义、Prisma 集成细节

## Changelog

| 日期 | 变更 | 作者 |
|------|------|------|
| 2025-11-27 | Story drafted | SM Agent |
| 2025-11-27 | 实现 JWT 登录（后端接口、守卫、前端登录页与测试）并提交至 review | Dev Agent |

## Dev Agent Record

### Completion Notes
**Completed:** 2025-11-28
**Definition of Done:** All acceptance criteria met, code reviewed, tests passing

### Context Reference

- [Story Context XML](./1-3-jwt-authentication.context.xml) - Generated 2025-11-27

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

- 2025-11-27 18:05 — 在 `apps/api` 中创建 `AuthModule/AuthService/AuthController`，实现 `POST /api/auth/login` 返回 `{ success, data: { accessToken, expiresIn } }` 并设置 Nest 全局 `api` 前缀。
- 2025-11-27 18:40 — 接入 `JwtModule.registerAsync`、`JwtStrategy`、`JwtAuthGuard` 及受保护的 `/api/auth/profile`，新增 `auth.service.spec.ts` 与 `auth.controller.spec.ts` 覆盖成功/失败场景并运行 `pnpm --filter api test`。
- 2025-11-27 19:15 — 完成前端登录页、Zustand 认证 store、Axios 拦截器与守卫路由，执行 `pnpm --filter web build` 验证 TypeScript/Vite 构建通过。

### Completion Notes List

- ✅ 后端完成无状态 JWT 认证闭环：登录 DTO 校验、Prisma 用户校验、Token 签发、JwtStrategy + JwtAuthGuard 受保护接口以及本地/测试环境的配置兜底。
- ✅ 针对登录流程新增单元与集成测试（AuthService + Supertest 覆盖登录和 profile），`pnpm --filter api test` 全绿并加入 `@minyisuqiu/shared` Jest mock 以保持路径别名兼容。
- ✅ 前端交付符合 UX 规范的深蓝登录页、认证 store、API 服务与路由守卫，登录成功后写入 localStorage 并跳转 Dashboard，构建 (`pnpm --filter web build`) 已验证。

### File List

- `apps/api/package.json`（新增 JWT/Passport 依赖与 Jest moduleNameMapper）
- `apps/api/src/app.module.ts`, `apps/api/src/main.ts`, `apps/api/src/prisma/prisma.service.ts`
- `apps/api/src/modules/auth/**/*`（controller、service、module、dto、interfaces、guard、strategy、spec）
- `apps/api/src/modules/auth/auth.controller.spec.ts`, `apps/api/src/modules/auth/auth.service.spec.ts`
- `apps/api/test/__mocks__/shared.ts`, `apps/api/test/app.e2e-spec.ts`
- `apps/web/package.json`, `apps/web/src/App.tsx`, `apps/web/src/App.css`, `apps/web/src/main.tsx`
- `apps/web/src/pages/auth/LoginPage.{tsx,css}`, `apps/web/src/pages/dashboard/DashboardPage.{tsx,css}`
- `apps/web/src/services/{auth.ts,http.ts}`, `apps/web/src/stores/auth.store.ts`
- `docs/sprint-artifacts/1-3-jwt-authentication.md`, `docs/sprint-artifacts/sprint-status.yaml`
