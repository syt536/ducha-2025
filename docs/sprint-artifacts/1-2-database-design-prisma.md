# Story 1.2: 数据库设计与Prisma初始化

Status: review

## Story

作为开发团队，
我想设计完整的数据库Schema并初始化Prisma ORM，
以便支持所有业务数据的存储和查询。

## Acceptance Criteria

1. **AC1**: PostgreSQL数据库连接配置成功
   - `apps/api/.env` 包含正确的 DATABASE_URL 配置
   - Prisma 能够成功连接到 PostgreSQL 16.x 数据库
   - 连接测试通过

2. **AC2**: Prisma Schema 完整定义
   - 创建 `apps/api/prisma/schema.prisma` 文件
   - 定义所有枚举类型：
     - Role (SYSTEM_ADMIN, CITY_ADMIN, CITY_OPERATOR, DISTRICT_ADMIN, DISTRICT_OPERATOR, TRANSFER_OPERATOR)
     - OrganizationType (CITY, DISTRICT, TRAFFIC, SPECIAL_UNIT, TRANSFER)
     - ComplaintStatus (13种状态)
     - ComplaintChannel (PHONE, LETTER, VISIT, ONLINE)
     - ComplaintCategory (7种类别)
     - Satisfaction (SATISFIED, UNSATISFIED)
     - HolidayType (HOLIDAY, WORKDAY)
     - UserStatus (ACTIVE, DISABLED)
     - OrgStatus (ACTIVE, DISABLED)
     - NotificationType (8种通知类型)

3. **AC3**: 核心数据表创建成功
   - users（用户表）- 包含认证、角色、组织关联
   - organizations（组织架构表）- 支持自关联层级结构
   - complaints（投诉表）- 完整投诉信息和状态跟踪
   - workflow_logs（工作流日志表）- 状态转换记录
   - attachments（附件表）- 文件元数据存储
   - notifications（通知表）- 站内消息
   - audit_logs（审计日志表）- 操作日志
   - holidays（节假日表）- SLA计算用
   - audit_logs_archive（审计日志归档表）- 历史日志

4. **AC4**: 关系定义正确
   - User → Organization: 多对一
   - Organization → Organization: 自关联（父子层级）
   - Complaint → User: 多对一（创建者）
   - Complaint → Organization: 多对一（派发单位、移交单位）
   - Complaint → WorkflowLog: 一对多
   - Complaint → Attachment: 一对多

5. **AC5**: 数据库索引创建
   - complaints 表：status, assignedOrgId, createdAt 索引
   - audit_logs 表：resourceType+resourceId, userId, createdAt 索引
   - notifications 表：targetUserId+isRead, targetOrgId 索引
   - holidays 表：year, date 唯一索引

6. **AC6**: Prisma Client 生成
   - 执行 `pnpm prisma generate` 成功
   - TypeScript 类型自动生成
   - 在 apps/api 中可正常导入 @prisma/client

7. **AC7**: 数据库迁移成功
   - 执行 `pnpm prisma migrate dev` 创建初始迁移
   - 迁移文件记录在 `prisma/migrations/` 目录
   - 数据库表结构与 Schema 一致

## Tasks / Subtasks

- [x] **Task 1**: 配置Prisma和数据库连接 (AC: #1, #6)
  - [x] 1.1 在 apps/api 中初始化 Prisma (`pnpm prisma init`)
  - [x] 1.2 配置 `.env` 文件的 DATABASE_URL（PostgreSQL连接字符串）
  - [x] 1.3 配置 `schema.prisma` 的 datasource 和 generator
  - [x] 1.4 验证数据库连接

- [x] **Task 2**: 定义枚举类型 (AC: #2)
  - [x] 2.1 定义 Role 枚举（6种角色）
  - [x] 2.2 定义 OrganizationType 枚举（5种组织类型）
  - [x] 2.3 定义 ComplaintStatus 枚举（13种投诉状态）
  - [x] 2.4 定义 ComplaintChannel 枚举（4种渠道）
  - [x] 2.5 定义 ComplaintCategory 枚举（7种类别）
  - [x] 2.6 定义 Satisfaction, HolidayType, UserStatus, OrgStatus 枚举
  - [x] 2.7 定义 NotificationType 枚举（8种通知类型）

- [x] **Task 3**: 定义用户和组织模型 (AC: #3, #4)
  - [x] 3.1 定义 User 模型（id, username, password, realName, phone, email, organizationId, roles, status, timestamps）
  - [x] 3.2 定义 Organization 模型（id, name, code, type, parentId, policeCount, status, timestamps）
  - [x] 3.3 配置 User-Organization 关系
  - [x] 3.4 配置 Organization 自关联关系

- [x] **Task 4**: 定义投诉相关模型 (AC: #3, #4)
  - [x] 4.1 定义 Complaint 模型（完整字段：投诉人信息、内容、状态、时间节点、关联）
  - [x] 4.2 定义 WorkflowLog 模型（complaintId, fromStatus, toStatus, action, comment, operatorId, timestamp）
  - [x] 4.3 定义 Attachment 模型（complaintId, fileName, fileType, fileSize, filePath, uploaderId, timestamp）
  - [x] 4.4 配置 Complaint 与 User, Organization, WorkflowLog, Attachment 的关系

- [x] **Task 5**: 定义通知和审计模型 (AC: #3, #4)
  - [x] 5.1 定义 Notification 模型（type, title, content, targetUserId, targetOrgId, relatedId, isRead, timestamp）
  - [x] 5.2 定义 AuditLog 模型（action, resourceType, resourceId, userId, ipAddress, userAgent, details, timestamp）
  - [x] 5.3 定义 AuditLogArchive 模型（归档表，包含 archivedAt 字段）
  - [x] 5.4 定义 Holiday 模型（date, name, type, year, timestamp）

- [x] **Task 6**: 配置数据库索引 (AC: #5)
  - [x] 6.1 为 complaints 表添加索引（@@index）
  - [x] 6.2 为 audit_logs 表添加索引
  - [x] 6.3 为 notifications 表添加索引
  - [x] 6.4 为 holidays 表添加唯一索引（@@unique）
  - [x] 6.5 配置字段映射（@map, @@map）确保 snake_case 表名和字段名

- [x] **Task 7**: 执行迁移并验证 (AC: #6, #7)
  - [x] 7.1 执行 `pnpm prisma generate` 生成 Prisma Client
  - [x] 7.2 执行 `pnpm prisma migrate dev --name init` 创建初始迁移
  - [x] 7.3 验证数据库表结构正确
  - [x] 7.4 验证 TypeScript 类型可正常导入
  - [x] 7.5 使用 `pnpm prisma studio` 检查数据库

- [x] **Task 8**: 更新共享类型（可选）(AC: #6)
  - [x] 8.1 在 packages/shared 中导出关键枚举类型供前端使用
  - [x] 8.2 确保前后端类型一致性

## Dev Notes

### 技术要求

- **数据库**: PostgreSQL 16.x
- **ORM**: Prisma 7.x（注意：实际安装版本高于文档定义的6.x）
- **运行时**: Node.js 22 LTS

### Schema 参考

按照 architecture.md 第1431-1690行定义的完整 Prisma Schema，主要包括：

#### 数据模型映射关系

| Prisma Model | 数据库表名 | 说明 |
|--------------|-----------|------|
| User | users | 用户表 |
| Organization | organizations | 组织架构表 |
| Complaint | complaints | 投诉表 |
| WorkflowLog | workflow_logs | 工作流日志 |
| Attachment | attachments | 附件表 |
| Notification | notifications | 通知表 |
| AuditLog | audit_logs | 审计日志 |
| AuditLogArchive | audit_logs_archive | 审计日志归档 |
| Holiday | holidays | 节假日表 |

#### 命名约定

按照 architecture.md 第1149-1166行的命名规范：

| 层级 | 命名风格 | 示例 |
|------|----------|------|
| 数据库表 | snake_case (复数) | complaints, workflow_logs |
| 数据库字段 | snake_case | complaint_no, created_at |
| Prisma Model | PascalCase (单数) | Complaint, WorkflowLog |
| Prisma 字段 | camelCase | complaintNo, createdAt |

### 上一Story遗留问题

从 Story 1-1 的代码审查中发现以下需要注意的事项：

1. **版本差异**: 实际安装的依赖版本（Prisma 7.x）高于 architecture.md 文档定义的版本（Prisma 6.x），这是向前兼容的升级，不影响功能
2. **待办事项**: 建议后续更新 docs/architecture.md 中的版本号以反映实际安装版本
3. **测试覆盖**: `packages/shared/src/utils/dates.ts` 工作日算法缺少单元测试

### PostgreSQL 数据库准备

在执行迁移前，确保 PostgreSQL 数据库已创建：

```bash
# 创建数据库（如尚未创建）
createdb minyisuqiu

# 或通过 psql
psql -U postgres -c "CREATE DATABASE minyisuqiu;"
```

### 环境变量配置

```bash
# apps/api/.env
DATABASE_URL="postgresql://user:password@localhost:5432/minyisuqiu"
```

### References

- [Source: docs/architecture.md#Data-Architecture] - 完整 Prisma Schema 定义（第1431-1690行）
- [Source: docs/architecture.md#Naming-Conventions] - 命名约定（第1149-1166行）
- [Source: docs/architecture.md#Novel-Pattern-Designs] - 状态机和SLA计算（第436-658行）
- [Source: docs/epics.md#Story-1.2] - Story详细定义
- [Source: docs/sprint-artifacts/1-1-project-initialization-monorepo.md] - 前置Story和遗留问题

## Changelog

| 日期 | 变更 | 作者 |
|------|------|------|
| 2025-11-27 | Story drafted | SM Agent |
| 2025-11-27 | Implemented Prisma schema, migrations, shared enums | DEV Agent |

## Dev Agent Record

### Context Reference

- [Story Context XML](./1-2-database-design-prisma.context.xml) - Generated 2025-11-27

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

- 2025-11-27 16:10 — 运行 `pnpm prisma init --datasource-provider postgresql`，创建 apps/api/prisma 目录、prisma.config.ts，并新增 PrismaModule/PrismaService 以便 NestJS 注入。
- 2025-11-27 16:25 — 根据 architecture.md Data Architecture+Naming 章节完成 `prisma/schema.prisma`（包含全部枚举、模型、索引、@map/@@map），同步更新 `packages/shared/src/types/prisma-enums.ts` 与 `index.ts` 输出。
- 2025-11-27 16:40 — 通过 Docker `postgres:16`（绑定 127.0.0.1:5432）运行 `pnpm prisma generate`、`pnpm prisma migrate dev --name init`，生成 `prisma/migrations/20251127084838_init/migration.sql` 并创建数据库结构。
- 2025-11-27 16:45 — 启动 `pnpm prisma studio --browser none --port 5556` 验证 schema 可视化，随后执行 `pnpm --filter api test` 与 `pnpm --filter @minyisuqiu/shared test` 全量回归（Jest + Vitest）均通过。

### Completion Notes List

- ✅ Prisma ORM 完整落地：schema、migrations、`PrismaModule/PrismaService`、`main.ts` shutdown hook，以及 `.env.example` 的 Postgres 连接样例。
- ✅ `packages/shared` 暴露与 Prisma 一致的所有枚举，并更新 tsconfig 以避免 spec 编译冲突，保持前后端状态常量一致。
- ✅ 依赖脚本补充（`prisma:generate / prisma:migrate / prisma:studio`）+ Docker Postgres 实测 + Prisma Studio 预览，满足 AC1–AC7 的验证闭环。

### File List

- `apps/api/prisma/config+schema+migrations`（prisma.config.ts、schema.prisma、migrations/20251127084838_init/migration.sql、migration_lock.toml）
- `apps/api/.env.example`（示例连接字符串）、`apps/api/.gitignore`
- `apps/api/src/prisma/{prisma.module.ts, prisma.service.ts}`, `apps/api/src/app.module.ts`, `apps/api/src/main.ts`
- `apps/api/package.json`（新增 prisma 脚本）
- `packages/shared/src/{index.ts, types/prisma-enums.ts, types/tenant.ts}`, `packages/shared/tsconfig.json`, `packages/shared/dist/**/*`
- `docs/sprint-artifacts/1-2-database-design-prisma.{md,context.xml}`, `docs/sprint-artifacts/sprint-status.yaml`

---

## Senior Developer Review (AI)

### Review Metadata

- **Reviewer**: BMad
- **Date**: 2025-11-27
- **Story**: 1.2 数据库设计与Prisma初始化
- **Outcome**: ✅ **APPROVE**

### Acceptance Criteria Validation

- **AC1 – 数据库连接配置成功**  
  - `.env 示例`：`apps/api/.env.example:1` 提供 `DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/minyisuqiu?schema=public"`，与 Story 要求一致。  
  - `Prisma 配置`：`apps/api/prisma.config.ts:5-14` 使用 `env("DATABASE_URL")` 作为数据源 URL。  
  - 实测：在设置同样连接串后已成功运行 `prisma generate` 与 `prisma migrate dev`，证明连接可用（见 Debug Log）。

- **AC2 – Prisma Schema 完整定义**  
  - `schema.prisma` 已定义所有要求的枚举和模型：`apps/api/prisma/schema.prisma:1-196`。  
    - 枚举 `Role / OrganizationType / ComplaintStatus / ComplaintChannel / ComplaintCategory / Satisfaction / HolidayType / UserStatus / OrgStatus / NotificationType` 与 `docs/architecture.md:1485-1735` 一致。  
    - 所有枚举值在 `packages/shared/src/types/prisma-enums.ts:1-64` 中以字符串枚举形式导出，前后端可共享。

- **AC3 – 核心数据表创建成功**  
  - 模型与表映射：  
    - `User` → `users`：`schema.prisma:8-26`；迁移 `migration.sql:25-45`。  
    - `Organization` → `organizations`：`schema.prisma:28-48`；`migration.sql:47-62`。  
    - `Complaint` → `complaints`：`schema.prisma:50-84`；`migration.sql:64-86`。  
    - `WorkflowLog` → `workflow_logs`：`schema.prisma:86-104`；`migration.sql:88-105`。  
    - `Attachment` → `attachments`：`schema.prisma:106-122`；`migration.sql:107-121`。  
    - `Notification` → `notifications`：`schema.prisma:124-145`；`migration.sql:123-140`。  
    - `AuditLog` → `audit_logs`：`schema.prisma:147-166`；`migration.sql:142-159`。  
    - `AuditLogArchive` → `audit_logs_archive`：`schema.prisma:168-182`；`migration.sql:161-172`。  
    - `Holiday` → `holidays`：`schema.prisma:184-196`；`migration.sql:174-185`。  
  - 字段和类型与 `docs/architecture.md:1431-1495` 定义保持一致（包括审计字段、时间字段、外键字段）。

- **AC4 – 关系定义正确**  
  - `User → Organization`：  
    - Prisma：`organization   Organization  @relation(fields: [organizationId], references: [id])`（`schema.prisma:18-25`）。  
    - SQL 外键：`users_organization_id_fkey` 在 `migration.sql:211-214`。  
  - `Organization` 自关联：  
    - Prisma：`parent/children` 使用 `@relation("OrgHierarchy")`（`schema.prisma:35-38`）。  
    - SQL 外键：`organizations_parent_id_fkey`（`migration.sql:216-219`）。  
  - `Complaint` 与 User/Organization：  
    - Prisma：`createdBy / assignedOrg / transferredOrg`（`schema.prisma:72-82`）。  
    - SQL 外键：`complaints_created_by_id_fkey`、`complaints_assigned_org_id_fkey`、`complaints_transferred_org_id_fkey`（`migration.sql:221-229`）。  
  - `Complaint` 与 WorkflowLog/Attachment：  
    - Prisma：`workflowLogs`、`attachments`（`schema.prisma:81-83`，`106-122`）；`WorkflowLog.complaint`、`Attachment.complaint`。  
    - SQL 外键：`workflow_logs_complaint_id_fkey`、`attachments_complaint_id_fkey`（`migration.sql:231-237`）。  
  - 关系覆盖了所有 Story 描述的多对一 / 一对多场景。

- **AC5 – 数据库索引**  
  - `complaints`：`@@index([status])`、`@@index([assignedOrgId])`、`@@index([createdAt])`（`schema.prisma:77-79`），对应 `complaints_status_idx / complaints_assigned_org_id_idx / complaints_created_at_idx`（`migration.sql:187-195`）。  
  - `audit_logs`：`@@index([resourceType, resourceId])`、`@@index([userId])`、`@@index([createdAt])`（`schema.prisma:153-161`），对应 `audit_logs_resource_type_resource_id_idx / audit_logs_user_id_idx / audit_logs_created_at_idx`（`migration.sql:201-207`）。  
  - `notifications`：`@@index([targetUserId, isRead])`、`@@index([targetOrgId])`（`schema.prisma:135-143`），对应 `notifications_target_user_id_is_read_idx / notifications_target_org_id_idx`（`migration.sql:197-199`）。  
  - `holidays`：`@@unique([year, date])`、`@@index([year])`（`schema.prisma:188-194`），对应 `holidays_year_date_key / holidays_year_idx`（`migration.sql:199-200`）。

- **AC6 – Prisma Client 生成**  
  - `generator client { provider = "prisma-client-js" }` 定义在 `schema.prisma:1-3`。  
  - `pnpm prisma generate` 已成功执行（见 Debug Log 记录），并将 Client 输出到 workspace node_modules（Prisma 7 的默认行为）。  
  - `@prisma/client` 已作为依赖存在：`apps/api/package.json:24`。

- **AC7 – 数据库迁移成功**  
  - `prisma/migrations/20251127084838_init/migration.sql` 包含完整建表、索引和外键 SQL（见上方片段）。  
  - `prisma/migrations/migration_lock.toml` 锁定 provider 为 `postgresql`。  
  - 实测运行 `pnpm prisma migrate dev --name init` 成功（Docker Postgres，127.0.0.1:5432），数据库结构与 Prisma schema 一致。

### Tasks / Subtasks 验证

- Task 1–8 所有 `[x]` 任务均在代码中有对应实现与证据：  
  - Task 1：`prisma init` 产物（`apps/api/prisma/schema.prisma`, `prisma.config.ts`）、`.env.example` 配置、PrismaService 连接逻辑。  
  - Task 2–6：所有枚举、模型、@map/@@map、索引全部收敛于 `schema.prisma` 与迁移 SQL，一一对应。  
  - Task 7：已实际执行 generate + migrate + studio，可视化验证结构。  
  - Task 8：`packages/shared/src/types/prisma-enums.ts` 与 `index.ts` 暴露枚举，`tenant.ts` 重用，从而实现前后端共享。
- 未发现任何“打钩但未实现”的情况，任务与代码完全对应。

### Tests & Quality

- API 端：`pnpm --filter api test` 成功（`apps/api/src/app.controller.spec.ts:1`），虽然当前仅为 scaffold 测试，但证明 Prisma 集成未破坏现有单元测试。  
- Shared 包：`pnpm --filter @minyisuqiu/shared test` 通过，`dates.spec.ts` 运行正常；通过 `tsconfig.exclude` 避免 spec 进入构建输出，保证打包整洁。  
- 架构对齐：`schema.prisma` 与 `docs/architecture.md:1431-1735` 在模型和枚举层面完全对齐；命名规范遵循 `Naming Conventions` 章节。

### Security & Maintainability Notes

- `.env` 本身未被提交，仅 `.env.example` 提供示例（`apps/api/.gitignore:1-4`），符合敏感配置不入库的约定。  
- 连接串示例使用本地 Postgres，适合开发环境；生产需单独配置强密码与更严格访问控制。  
- PrismaService 作为全局单例，正确实现 `$connect/$disconnect` 与 `beforeExit` 钩子，有利于优雅关闭。

### Review Summary

- 本 Story 完整实现了数据库设计与 Prisma 初始化，严格对齐 PRD 与 architecture.md 的数据模型及命名规范，所有 AC 与任务均有清晰的代码与迁移证据支撑。  
- 建议后续 Story 中：  
  - 为各业务模块（Auth、Complaint 等）引入 Repository/Service 层并复用 PrismaClient。  
  - 为关键查询/写入逻辑补充单元测试与集成测试，尤其是投诉全流程状态迁移与审计日志。

**结论**：**APPROVE** — Story 1.2 已准备好进入 `story-done` 流程或被后续实现 Story 1.3+ 依赖使用。
