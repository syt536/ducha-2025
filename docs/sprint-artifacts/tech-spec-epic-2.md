# Epic Technical Specification: 组织架构管理

Date: 2025-12-01
Author: BMad
Epic ID: epic-2
Status: Draft

---

## Overview

Epic 2 实现鞍山市公安局民意感知中心的多层级组织架构管理和基于角色的权限体系（RBAC）。本 Epic 构建在 Epic 1（基础设施与认证）之上，为后续投诉业务流程提供核心的用户、组织和权限管理能力。

系统需支持"市局 → 分县局/交警/警种支队/移交部门"的多层级组织结构，实现数据隔离策略：市局可查看全局所有数据，分县局仅能访问本单位相关投诉。通过 RBAC 模型，系统预定义 6 种角色（系统管理员、市局管理员、市局操作员、分县局管理员、分县局经办人、移交部门经办人），每个角色具有明确的功能权限和数据访问范围。

本 Epic 覆盖组织架构的 CRUD 操作、用户账号全生命周期管理、密码重置、账号禁用/删除，以及前后端的数据隔离中间件实现。

## Objectives and Scope

### 核心目标

1. **建立多层级组织架构模型** - 支持市局、分县局、交警、移交部门等多种组织类型的灵活配置
2. **实现 RBAC 权限体系** - 6 种角色与权限矩阵，确保不同角色访问范围清晰可控
3. **保障数据隔离与安全** - 行级安全（Row-Level Security）确保分县局无法越权访问其他单位数据
4. **提供组织与用户管理界面** - 管理员可通过 Web 界面完成组织、用户的增删改查
5. **支持组织架构灵活调整** - 为未来组织架构变更（新增警种支队、单位重组）预留扩展能力

### In-Scope（范围内）

- ✅ Organization 实体的数据模型设计（Prisma Schema）
- ✅ Organization CRUD API（创建、查询、修改、停用部门）
- ✅ User 实体扩展（关联 organizationId 和 roleId）
- ✅ User 账号管理 API（创建、修改、禁用、删除、密码重置）
- ✅ RBAC 角色与权限枚举定义
- ✅ 数据隔离中间件（DataScopeGuard）实现
- ✅ 前端组织架构树形展示组件
- ✅ 前端用户管理列表与表单页面
- ✅ 单元测试覆盖（Organization Service、User Service、DataScopeGuard）

### Out-of-Scope（范围外）

- ❌ 细粒度权限（如字段级权限、动态权限规则） - 当前仅支持角色级权限
- ❌ 组织架构历史版本追踪 - 暂不记录组织架构变更历史
- ❌ 移动端组织管理界面 - 仅支持 PC Web 端
- ❌ 与第三方政务系统的组织同步 - 未来扩展功能
- ❌ 组织架构可视化图形编辑器 - 当前使用表单方式管理

## System Architecture Alignment

### 与整体架构的对齐

本 Epic 严格遵循项目整体架构设计（见 `docs/architecture.md`）：

**后端模块：**
- `apps/api/src/modules/organization/` - 组织架构模块
  - `organization.service.ts` - 组织 CRUD 业务逻辑
  - `organization.controller.ts` - REST API 端点
  - `dto/` - 创建/更新组织的 DTO 类
- `apps/api/src/modules/user/` - 用户管理模块（扩展）
  - `user.service.ts` - 用户 CRUD、密码重置逻辑
  - `user.controller.ts` - 用户管理 API
- `apps/api/src/common/guards/data-scope.guard.ts` - 数据隔离守卫（新增）
- `apps/api/src/common/decorators/data-scope.decorator.ts` - 数据隔离装饰器（新增）

**数据库表（Prisma Schema）：**
- `Organization` 表 - 存储组织架构信息
  - 字段：id, name, type (enum), parentId (自关联), level, sortOrder, isActive, createdAt, updatedAt
- `User` 表扩展 - 新增字段
  - organizationId (关联 Organization)
  - role (enum: SystemAdmin, CityAdmin, CityOperator, DistrictAdmin, DistrictHandler, TransferHandler)

**前端页面与组件：**
- `apps/web/src/pages/system/organization/` - 组织架构管理页面
  - `OrganizationTree.tsx` - 树形展示组件
  - `OrganizationForm.tsx` - 创建/编辑表单
- `apps/web/src/pages/system/user/` - 用户管理页面
  - `UserList.tsx` - 用户列表
  - `UserForm.tsx` - 用户创建/编辑表单
- `apps/web/src/components/business/UnitSelector.tsx` - 单位选择器（复用组件）

**技术约束：**
- 遵循 NestJS 模块化架构（Module + Service + Controller + DTO）
- 使用 Prisma ORM 的类型安全查询
- 前端使用 Ant Design Tree 组件展示组织树
- 权限守卫基于 `@nestjs/common` 的 Guard 机制
- 数据隔离在 Service 层统一处理，避免每个 API 重复实现

**依赖关系：**
- ✅ 依赖 Epic 1：JWT 认证、Session 管理、User 基础模型
- ✅ 被 Epic 3-8 依赖：所有业务模块需要组织和用户数据

## Detailed Design

### Services and Modules

本 Epic 涉及以下后端模块与服务：

| 模块/服务 | 职责 | 输入 | 输出 | Owner |
|----------|------|------|------|-------|
| **OrganizationModule** | 组织架构管理 | - | - | Backend Team |
| `OrganizationService` | 组织 CRUD 业务逻辑 | CreateOrgDto, UpdateOrgDto | Organization 实体 | Backend Dev |
| `OrganizationController` | 组织 REST API | HTTP 请求 | JSON 响应 | Backend Dev |
| **UserModule（扩展）** | 用户管理 | - | - | Backend Team |
| `UserService` | 用户 CRUD、密码重置 | CreateUserDto, UpdateUserDto | User 实体 | Backend Dev |
| `UserController` | 用户管理 API | HTTP 请求 | JSON 响应 | Backend Dev |
| **DataScopeGuard** | 数据隔离守卫 | 当前用户、请求参数 | 修改后的查询条件 | Backend Dev |
| **RoleGuard** | 角色权限守卫 | 当前用户、所需角色 | 允许/拒绝 | Backend Dev（Epic 1 已实现） |

**前端模块：**

| 模块/组件 | 职责 | 输入 | 输出 | Owner |
|----------|------|------|------|-------|
| **OrganizationTree** | 组织架构树形展示 | 组织列表 API | 可交互树形UI | Frontend Dev |
| **OrganizationForm** | 组织创建/编辑表单 | 表单数据 | 创建/更新 API 调用 | Frontend Dev |
| **UserList** | 用户列表与筛选 | 用户列表 API | 可筛选的用户表格 | Frontend Dev |
| **UserForm** | 用户创建/编辑表单 | 表单数据 | 创建/更新 API 调用 | Frontend Dev |
| **UnitSelector** | 单位选择器（复用） | 组织列表 | 选中的组织 ID | Frontend Dev |

**服务间协作：**
- OrganizationService 为 UserService 提供组织验证（创建用户时验证 organizationId 是否有效）
- DataScopeGuard 依赖 AuthModule 提供的当前用户信息
- 前端所有业务模块（投诉、统计等）复用 UnitSelector 组件

### Data Models and Contracts

#### Prisma Schema 定义

**Organization 模型：**

```prisma
model Organization {
  id          String               @id @default(uuid())
  name        String               // 组织名称（如"铁东分局"）
  code        String?              @unique // 组织编码（可选，用于外部系统对接）
  type        OrganizationType     // 组织类型枚举
  parentId    String?              // 父组织ID（自关联，市局的parentId为null）
  parent      Organization?        @relation("OrgHierarchy", fields: [parentId], references: [id])
  children    Organization[]       @relation("OrgHierarchy")
  level       Int                  // 层级（1=市局, 2=分县局, 3=科室）
  sortOrder   Int                  @default(0) // 排序顺序
  isActive    Boolean              @default(true) // 是否启用
  description String?              // 描述

  users       User[]               // 该组织下的用户
  complaints  Complaint[]          // 分配给该组织的投诉

  createdAt   DateTime             @default(now())
  updatedAt   DateTime             @updatedAt

  @@map("organizations")
  @@index([parentId])
  @@index([type])
}

enum OrganizationType {
  CITY_BUREAU        // 市局
  DISTRICT_BUREAU    // 分县局
  TRAFFIC_POLICE     // 交警
  TRANSFER_DEPT      // 移交部门
  OTHER              // 其他

  @@map("organization_type")
}
```

**User 模型扩展：**

```prisma
model User {
  id             String        @id @default(uuid())
  username       String        @unique
  password       String        // bcrypt 哈希
  realName       String        // 真实姓名
  email          String?
  phone          String?

  // Epic 2 新增字段
  organizationId String        // 所属组织ID（必填）
  organization   Organization  @relation(fields: [organizationId], references: [id])
  role           UserRole      // 用户角色枚举

  isActive       Boolean       @default(true)
  lastLoginAt    DateTime?
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt

  sessions       Session[]
  auditLogs      AuditLog[]

  @@map("users")
  @@index([organizationId])
  @@index([role])
}

enum UserRole {
  SYSTEM_ADMIN       // 系统管理员（全局权限）
  CITY_ADMIN         // 市局管理员（管理本级+下级）
  CITY_OPERATOR      // 市局操作员（登记、派发、审核）
  DISTRICT_ADMIN     // 分县局管理员（管理本单位用户）
  DISTRICT_HANDLER   // 分县局经办人（办理投诉）
  TRANSFER_HANDLER   // 移交部门经办人（处理移交投诉）

  @@map("user_role")
}
```

#### DTO 类定义

**CreateOrganizationDto:**

```typescript
import { IsString, IsEnum, IsOptional, IsInt, IsBoolean, IsUUID } from 'class-validator';

export class CreateOrganizationDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsEnum(OrganizationType)
  type: OrganizationType;

  @IsOptional()
  @IsUUID()
  parentId?: string;

  @IsInt()
  level: number;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsString()
  description?: string;
}
```

**CreateUserDto:**

```typescript
import { IsString, IsEmail, IsOptional, IsEnum, IsUUID, MinLength, Matches } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @MinLength(4)
  username: string;

  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: '密码必须包含大小写字母和数字',
  })
  password: string;

  @IsString()
  realName: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsUUID()
  organizationId: string;

  @IsEnum(UserRole)
  role: UserRole;
}
```

**UpdateUserDto:**

```typescript
export class UpdateUserDto {
  @IsOptional()
  @IsString()
  realName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
```

### APIs and Interfaces

#### Organization API

| 方法 | 路径 | 请求体 | 响应 | 权限 | 说明 |
|------|------|--------|------|------|------|
| GET | `/api/organizations` | - | `Organization[]` | 已认证 | 获取组织列表（树形结构） |
| GET | `/api/organizations/:id` | - | `Organization` | 已认证 | 获取单个组织详情 |
| POST | `/api/organizations` | `CreateOrganizationDto` | `Organization` | SystemAdmin, CityAdmin | 创建组织 |
| PUT | `/api/organizations/:id` | `UpdateOrganizationDto` | `Organization` | SystemAdmin, CityAdmin | 更新组织信息 |
| DELETE | `/api/organizations/:id` | - | `{ success: boolean }` | SystemAdmin | 删除组织（软删除，设置 isActive=false） |

**示例请求：创建分县局**

```http
POST /api/organizations
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "name": "铁东分局",
  "type": "DISTRICT_BUREAU",
  "parentId": "市局UUID",
  "level": 2,
  "sortOrder": 1,
  "description": "鞍山市公安局铁东分局"
}
```

**示例响应：**

```json
{
  "success": true,
  "data": {
    "id": "uuid-xxx",
    "name": "铁东分局",
    "type": "DISTRICT_BUREAU",
    "parentId": "市局UUID",
    "level": 2,
    "sortOrder": 1,
    "isActive": true,
    "createdAt": "2025-12-01T10:00:00Z",
    "updatedAt": "2025-12-01T10:00:00Z"
  }
}
```

#### User API

| 方法 | 路径 | 请求体 | 响应 | 权限 | 说明 |
|------|------|--------|------|------|------|
| GET | `/api/users` | Query: `organizationId?, role?, isActive?` | `User[]` | SystemAdmin, CityAdmin, DistrictAdmin | 获取用户列表（数据隔离） |
| GET | `/api/users/:id` | - | `User` | 已认证 | 获取用户详情 |
| POST | `/api/users` | `CreateUserDto` | `User` | SystemAdmin, CityAdmin, DistrictAdmin | 创建用户 |
| PUT | `/api/users/:id` | `UpdateUserDto` | `User` | SystemAdmin, CityAdmin, DistrictAdmin | 更新用户信息 |
| PUT | `/api/users/:id/reset-password` | `{ newPassword: string }` | `{ success: boolean }` | SystemAdmin, CityAdmin, DistrictAdmin | 重置密码 |
| DELETE | `/api/users/:id` | - | `{ success: boolean }` | SystemAdmin, CityAdmin | 删除用户（软删除） |

**错误码：**

| 错误码 | HTTP 状态码 | 说明 |
|--------|------------|------|
| `ORG_NOT_FOUND` | 404 | 组织不存在 |
| `ORG_HAS_USERS` | 400 | 组织下存在用户，无法删除 |
| `USER_NOT_FOUND` | 404 | 用户不存在 |
| `USERNAME_EXISTS` | 409 | 用户名已存在 |
| `INVALID_PARENT_ORG` | 400 | 父组织无效 |
| `UNAUTHORIZED_ORG_ACCESS` | 403 | 无权访问该组织 |

### Workflows and Sequencing

#### 工作流 1：系统管理员创建组织架构

```
参与者：系统管理员（SystemAdmin）
前置条件：已登录系统

1. 管理员访问"系统管理 > 组织架构"页面
2. 点击"新建组织"按钮
3. 系统展示组织创建表单
4. 管理员填写：
   - 组织名称（必填）
   - 组织类型（下拉选择：市局/分县局/交警/移交部门）
   - 上级组织（树形选择器，市局可为空）
   - 层级（自动根据父组织计算）
   - 排序顺序（可选，默认0）
   - 描述（可选）
5. 点击"保存"
6. 前端调用 POST /api/organizations
7. 后端验证：
   - 名称不为空
   - 父组织存在（如果提供了 parentId）
   - 层级合理（不超过3级）
8. 后端保存到数据库
9. 返回创建的组织对象
10. 前端刷新组织树，新组织出现在树中
11. 显示成功消息："组织创建成功"

后置条件：新组织可见于组织树，可用于创建下级组织或分配用户
```

#### 工作流 2：市局管理员创建用户账号

```
参与者：市局管理员（CityAdmin）
前置条件：已登录系统，目标组织已创建

1. 管理员访问"系统管理 > 用户管理"页面
2. 点击"新建用户"按钮
3. 系统展示用户创建表单
4. 管理员填写：
   - 用户名（必填，4-20字符）
   - 真实姓名（必填）
   - 初始密码（必填，8位以上含大小写数字）
   - 所属单位（下拉选择，显示当前管理员可管理的组织）
   - 角色（下拉选择：市局操作员/分县局管理员/分县局经办人等）
   - 邮箱（可选）
   - 手机号（可选）
5. 点击"保存"
6. 前端调用 POST /api/users
7. 后端验证：
   - 用户名唯一性检查
   - 密码复杂度检查（FR5要求）
   - organizationId 有效性检查
   - 权限检查：管理员只能在其管辖范围内创建用户
8. 后端使用 bcrypt 加密密码
9. 后端保存用户到数据库
10. 返回创建的用户对象（密码字段排除）
11. 前端刷新用户列表，新用户出现
12. 显示成功消息："用户创建成功，初始密码已设置"

后置条件：新用户可使用用户名和初始密码登录系统
```

#### 工作流 3：数据隔离机制（DataScopeGuard）

```
场景：分县局用户查询投诉列表
参与者：分县局经办人（DistrictHandler）

1. 用户登录后，JWT 包含 userId、organizationId、role
2. 用户访问 GET /api/complaints
3. ComplaintController 方法标注 @UseGuards(JwtAuthGuard, DataScopeGuard)
4. JwtAuthGuard 先执行，验证 JWT，提取用户信息存入 request.user
5. DataScopeGuard 执行：
   a. 读取 request.user.role
   b. 判断角色类型：
      - 如果是 SYSTEM_ADMIN 或 CITY_ADMIN 或 CITY_OPERATOR：允许访问全局数据
      - 如果是 DISTRICT_ADMIN 或 DISTRICT_HANDLER 或 TRANSFER_HANDLER：
        * 获取 request.user.organizationId
        * 修改查询条件，自动添加 WHERE assignedOrgId = organizationId
6. ComplaintService.findAll() 接收到已过滤的查询条件
7. Prisma 查询数据库，只返回该组织的投诉
8. 返回结果给前端

数据流：
用户请求 → JwtAuthGuard（认证） → DataScopeGuard（注入隔离条件） → Service（执行查询） → 返回隔离后的数据
```

#### 序列图：创建用户流程

```
前端(UserForm)  →  后端(UserController)  →  UserService  →  OrganizationService  →  Database
     |                      |                     |                |
     | POST /api/users      |                     |                |
     |--------------------->|                     |                |
     |                      | createUser(dto)     |                |
     |                      |-------------------->|                |
     |                      |                     | checkOrgExists(orgId)
     |                      |                     |--------------->|
     |                      |                     |<---------------|
     |                      |                     | 组织存在       |
     |                      |                     |                |
     |                      |                     | checkUsername  |
     |                      |                     |--------------->|
     |                      |                     |<---------------|
     |                      |                     | 用户名可用     |
     |                      |                     |                |
     |                      |                     | hash password  |
     |                      |                     |                |
     |                      |                     | save user      |
     |                      |                     |--------------->|
     |                      |                     |<---------------|
     |                      |<--------------------|                |
     |<---------------------|                     |                |
     | { success, data }    |                     |                |
```

## Non-Functional Requirements

### Performance

**NFR-P1: 组织列表查询性能**
- **目标延迟**: < 500ms（包含树形结构构建）
- **数据规模**: 支持最多 100 个组织节点（市局 + 12 个分县局 + 下级科室）
- **优化措施**:
  - 数据库索引：`parentId`, `type` 字段建立索引
  - 一次性查询所有组织，前端内存中构建树形结构（避免 N+1 查询）
  - 使用 Prisma `include` 预加载子组织关系

**NFR-P2: 用户列表查询性能**
- **目标延迟**: < 1s（包含分页、筛选）
- **数据规模**: 支持最多 500 个用户（50 并发用户，预留扩展空间）
- **优化措施**:
  - 分页查询（默认每页 20 条）
  - 数据库索引：`organizationId`, `role`, `isActive` 字段建立索引
  - 查询时排除 `password` 字段（使用 Prisma `select` 或 `omit`）

**NFR-P3: 数据隔离性能开销**
- **目标**: DataScopeGuard 执行时间 < 10ms
- **优化措施**:
  - 守卫逻辑仅修改查询条件，不执行数据库查询
  - 角色判断使用枚举比较（O(1) 时间复杂度）
  - 避免在守卫中调用外部服务

### Security

**NFR-S1: 密码安全**
- **复杂度要求**: 最小 8 位，包含大小写字母和数字（符合 FR5）
- **存储安全**: 使用 bcrypt 哈希（cost factor = 10）
- **传输安全**: 密码仅通过 HTTPS POST 传输，永不在 URL 或 GET 参数中出现
- **响应安全**: 所有 API 响应中排除 `password` 字段

**NFR-S2: 数据隔离安全**
- **行级安全**: DataScopeGuard 强制执行，分县局用户无法绕过访问其他单位数据
- **防御深度**:
  - 应用层：DataScopeGuard 自动注入 `WHERE organizationId = xxx`
  - 服务层：UserService 和 ComplaintService 双重校验
  - 测试覆盖：集成测试验证越权访问被拒绝（返回 403 或空结果）

**NFR-S3: 权限控制**
- **最小权限原则**:
  - DistrictAdmin 只能管理本单位用户，无法创建市局用户
  - CityAdmin 可管理市局和所有下级单位用户
  - SystemAdmin 拥有全局权限
- **权限验证**: 所有 CUD 操作（Create/Update/Delete）前验证操作者权限
- **审计**: 所有用户创建、修改、删除操作记录到 AuditLog 表（Epic 8 实现）

**NFR-S4: 防止枚举攻击**
- 用户名存在性检查仅在创建用户时返回 409 错误
- 登录失败不区分"用户名不存在"和"密码错误"（统一返回"用户名或密码错误"）

### Reliability/Availability

**NFR-R1: 数据一致性**
- **组织删除约束**:
  - 组织下存在用户时无法删除（返回 400 错误："该组织下存在用户，无法删除"）
  - 使用 Prisma 外键约束确保引用完整性
- **软删除策略**:
  - 组织停用时设置 `isActive = false`，不物理删除
  - 用户禁用时设置 `isActive = false`，保留历史数据

**NFR-R2: 事务保证**
- **用户创建**: 使用 Prisma 事务确保密码哈希和用户记录原子性写入
- **组织层级更新**: 批量更新子组织层级时使用事务，确保全部成功或全部回滚

**NFR-R3: 可用性目标**
- **目标可用性**: 99.5%（政务内网环境，允许月度 3.6 小时计划维护）
- **故障恢复**:
  - 数据库连接失败时返回 503 错误，不崩溃
  - Prisma 连接池配置：最大连接数 20，超时 30s

### Observability

**NFR-O1: 日志记录**
- **关键操作日志**:
  - 组织创建/修改/删除：记录操作者、操作时间、操作内容、IP 地址
  - 用户创建/修改/禁用/密码重置：同上
  - 数据隔离拒绝访问：记录被拒绝的用户、尝试访问的资源
- **日志级别**:
  - INFO：正常操作（创建用户成功）
  - WARN：异常但可处理（用户名已存在）
  - ERROR：系统错误（数据库连接失败）
- **日志格式**: 结构化 JSON 日志（便于 ELK 或政务日志系统采集）

**NFR-O2: 监控指标**
- **业务指标**:
  - 组织总数、各类型组织数量
  - 用户总数、各角色用户数量、活跃用户数
- **技术指标**:
  - API 响应时间（P50, P95, P99）
  - 数据库查询耗时
  - DataScopeGuard 执行耗时

**NFR-O3: 错误追踪**
- 所有 API 错误响应包含 `requestId`（便于关联日志查询）
- 关键错误（数据库连接失败、权限拒绝）触发告警（集成政务监控平台）

## Dependencies and Integrations

### 后端依赖

**核心框架依赖（package.json）：**

| 依赖包 | 版本 | 用途 | 说明 |
|--------|------|------|------|
| `@nestjs/common` | ^11.0.1 | NestJS 核心 | 提供模块、控制器、服务、守卫等核心功能 |
| `@nestjs/jwt` | ^11.0.0 | JWT 认证 | 依赖 Epic 1，提供 JWT 签发和验证（用于 JwtAuthGuard） |
| `@prisma/client` | ^7.0.1 | ORM 客户端 | 类型安全的数据库访问，生成 Organization 和 User 模型 |
| `bcrypt` | ^6.0.0 | 密码哈希 | 用户密码加密存储（cost factor 10） |
| `class-validator` | ^0.14.3 | DTO 验证 | 验证 CreateUserDto、CreateOrganizationDto 字段合法性 |
| `class-transformer` | ^0.5.1 | DTO 转换 | 排除响应中的敏感字段（如 password） |
| `uuid` | ^13.0.0 | UUID 生成 | 生成组织和用户的唯一标识符 |

**开发依赖：**

| 依赖包 | 版本 | 用途 |
|--------|------|------|
| `prisma` | ^7.0.1 | Prisma CLI，用于生成迁移和 Prisma Client |
| `@types/bcrypt` | ^6.0.0 | bcrypt 的 TypeScript 类型定义 |
| `jest` | ^30.0.0 | 单元测试框架 |
| `supertest` | ^7.0.0 | API 集成测试工具 |

**Monorepo 内部依赖：**
- `@minyisuqiu/shared` (workspace) - 共享类型、常量、工具函数
  - 复用 `UserRole` 枚举定义
  - 复用 `OrganizationType` 枚举定义

### 前端依赖

**核心框架依赖（package.json）：**

| 依赖包 | 版本 | 用途 | 说明 |
|--------|------|------|------|
| `react` | ^19.2.0 | UI 框架 | 构建组件化界面 |
| `antd` | ^6.0.0 | UI 组件库 | 使用 Tree、Form、Table、Modal 等组件 |
| `@ant-design/icons` | ^6.1.0 | 图标库 | 组织树图标、操作按钮图标 |
| `axios` | ^1.13.2 | HTTP 客户端 | 调用后端 API（/api/organizations, /api/users） |
| `zustand` | ^5.0.8 | 状态管理 | 管理当前用户信息、组织列表缓存 |
| `react-router-dom` | ^7.0.2 | 路由管理 | 系统管理页面路由 |

**Monorepo 内部依赖：**
- `@minyisuqiu/shared` (workspace) - 共享类型定义
  - 复用 `User` 接口
  - 复用 `Organization` 接口
  - 复用枚举类型

### 模块间集成

**Epic 1 依赖（已实现）：**

| Epic 1 模块 | 本 Epic 使用方式 | 集成点 |
|-------------|------------------|--------|
| `AuthModule` | 提供 JwtAuthGuard | 所有 API 端点使用 `@UseGuards(JwtAuthGuard)` |
| `AuthService` | 提供密码加密工具 | UserService 调用 `authService.hashPassword()` |
| `User` 模型 | 扩展字段 | 新增 `organizationId`, `role` 字段 |
| JWT Payload | 包含用户信息 | DataScopeGuard 读取 `request.user` 获取 organizationId 和 role |

**为后续 Epic 提供的集成点：**

| 后续 Epic | 本 Epic 提供内容 | 使用方式 |
|-----------|------------------|----------|
| Epic 3-8（所有业务模块） | DataScopeGuard | 投诉、统计等模块在 Controller 上添加 `@UseGuards(DataScopeGuard)` 实现数据隔离 |
| Epic 3（投诉登记） | Organization 模型 | 投诉派发时关联 `assignedOrgId` 外键 |
| Epic 4（派发督办） | UnitSelector 组件 | 前端复用单位选择器组件 |
| Epic 7（统计分析） | 组织层级关系 | 按组织统计时使用 `organization.parent` 关系聚合数据 |
| Epic 8（审计日志） | User 和 Organization 关联 | 审计日志记录操作人所属组织 |

### 数据库集成

**Prisma Schema 迁移：**
- 本 Epic 创建 2 个数据库迁移：
  1. `20xx-xx-xx-create-organizations.sql` - 创建 organizations 表
  2. `20xx-xx-xx-add-user-org-role.sql` - 扩展 users 表（新增 organizationId, role）

**外键约束：**
```sql
-- users 表的外键
ALTER TABLE users
ADD CONSTRAINT fk_users_organization
FOREIGN KEY (organizationId) REFERENCES organizations(id);

-- organizations 表的自关联外键
ALTER TABLE organizations
ADD CONSTRAINT fk_organizations_parent
FOREIGN KEY (parentId) REFERENCES organizations(id);
```

**索引策略：**
```sql
-- 组织表索引
CREATE INDEX idx_organizations_parent ON organizations(parentId);
CREATE INDEX idx_organizations_type ON organizations(type);

-- 用户表索引
CREATE INDEX idx_users_organization ON users(organizationId);
CREATE INDEX idx_users_role ON users(role);
```

### 外部系统集成（未来扩展）

**当前版本不涉及外部集成，但预留扩展点：**

| 外部系统 | 集成目的 | 扩展方式 |
|----------|----------|----------|
| 政务统一认证平台 | 单点登录（SSO） | 扩展 AuthModule，支持 OAuth2/SAML |
| 上级公安机关组织同步 | 自动同步组织架构 | 新增 OrganizationSyncService 定时任务 |
| 内网 LDAP/AD | 用户信息同步 | 新增 LdapSyncService，映射 LDAP 组织到本地 Organization |

**说明**：上述外部集成均为可选功能，不影响本 Epic 核心功能交付。

## Acceptance Criteria (Authoritative)

以下验收标准（AC）源自 PRD 的 FR8-FR18，是本 Epic 完成的权威判定依据。

### AC-1: 多层级组织架构支持（FR8）
**Given** 系统已部署，数据库已初始化
**When** 系统管理员创建组织架构
**Then**
- ✅ 可以创建市局作为顶级组织（parentId = null）
- ✅ 可以创建分县局作为市局的子组织（parentId = 市局ID）
- ✅ 可以创建交警单位、移交部门等不同类型组织
- ✅ 组织树最多支持 3 级层级（市局 → 分县局 → 科室）
- ✅ 组织列表 API 返回完整的树形结构数据

### AC-2: 组织 CRUD 操作（FR9, FR10, FR11）
**Given** 系统管理员已登录
**When** 管理组织架构
**Then**
- ✅ **FR9**: 可以通过 POST /api/organizations 创建新组织，返回 201 状态码
- ✅ **FR10**: 可以通过 PUT /api/organizations/:id 修改组织名称、类型、层级关系
- ✅ **FR11**: 可以通过 DELETE /api/organizations/:id 停用组织（设置 isActive=false）
- ✅ 停用的组织在组织树中灰显或标记"已停用"
- ✅ 组织下存在用户时，删除操作返回 400 错误："该组织下存在用户，无法删除"

### AC-3: 用户账号创建（FR12）
**Given** 市局管理员已登录，目标组织已创建
**When** 创建新用户账号
**Then**
- ✅ 可以通过 POST /api/users 创建用户，必填字段：username, password, realName, organizationId, role
- ✅ 用户名唯一性校验：重复用户名返回 409 错误
- ✅ 密码复杂度校验：不满足 8 位+大小写+数字要求时返回 400 错误
- ✅ organizationId 有效性校验：不存在的组织 ID 返回 400 错误
- ✅ 密码使用 bcrypt 哈希存储（cost factor 10）
- ✅ API 响应中不包含 password 字段

### AC-4: 用户信息修改（FR13）
**Given** 管理员已登录，目标用户已存在
**When** 修改用户信息
**Then**
- ✅ 可以通过 PUT /api/users/:id 修改用户的 realName, email, phone, role
- ✅ 不能修改 username（用户名不可变）
- ✅ 修改 role 时，新角色必须在枚举范围内
- ✅ 修改后返回更新后的用户对象（排除 password）

### AC-5: 用户账号禁用与删除（FR14）
**Given** 管理员已登录
**When** 禁用或删除用户
**Then**
- ✅ 可以通过 PUT /api/users/:id 设置 isActive=false 禁用用户
- ✅ 可以通过 DELETE /api/users/:id 软删除用户（设置 isActive=false）
- ✅ 禁用后的用户无法登录（JWT 认证拒绝）
- ✅ 禁用的用户在用户列表中可见但标记"已禁用"

### AC-6: RBAC 角色定义（FR15）
**Given** 系统已部署
**When** 查看角色枚举定义
**Then**
- ✅ 系统定义 6 种角色：SYSTEM_ADMIN, CITY_ADMIN, CITY_OPERATOR, DISTRICT_ADMIN, DISTRICT_HANDLER, TRANSFER_HANDLER
- ✅ 角色枚举存储在 Prisma Schema 的 UserRole enum
- ✅ 前端和后端共享角色枚举定义（通过 @minyisuqiu/shared）

### AC-7: 角色权限限制（FR16）
**Given** 不同角色用户已登录
**When** 访问 API 端点
**Then**
- ✅ SystemAdmin：可以访问所有 API（创建组织、创建用户、查看全局数据）
- ✅ CityAdmin：可以管理市局和下级单位的用户，不能访问系统配置 API
- ✅ CityOperator：可以登记投诉、派发、审核，不能管理用户
- ✅ DistrictAdmin：只能管理本单位用户，不能访问其他单位
- ✅ DistrictHandler：只能办理本单位投诉，不能管理用户
- ✅ TransferHandler：只能处理移交投诉，不能访问其他功能
- ✅ 越权访问返回 403 Forbidden

### AC-8: 分县局数据隔离（FR17）
**Given** 分县局用户（DistrictHandler）已登录
**When** 查询投诉列表（GET /api/complaints）
**Then**
- ✅ DataScopeGuard 自动注入查询条件 `WHERE assignedOrgId = 用户organizationId`
- ✅ 只返回分配给该分县局的投诉数据
- ✅ 无法通过修改查询参数绕过隔离（如手动传入其他 organizationId）
- ✅ 集成测试验证：分县局 A 的用户无法查询到分县局 B 的投诉

### AC-9: 市局全局数据访问（FR18）
**Given** 市局用户（CityAdmin 或 CityOperator）已登录
**When** 查询投诉列表（GET /api/complaints）
**Then**
- ✅ DataScopeGuard 识别市局角色，不注入 organizationId 过滤条件
- ✅ 返回所有投诉数据（包括所有分县局的投诉）
- ✅ 可以按 organizationId 筛选特定单位的投诉
- ✅ 集成测试验证：市局用户可以看到所有单位的投诉

### AC-10: 前端组织树展示
**Given** 用户已登录系统
**When** 访问"系统管理 > 组织架构"页面
**Then**
- ✅ 使用 Ant Design Tree 组件展示组织树
- ✅ 树节点显示组织名称、类型图标
- ✅ 支持展开/折叠子组织
- ✅ 点击组织节点显示详情信息
- ✅ 停用的组织节点灰显

### AC-11: 前端用户管理界面
**Given** 管理员已登录
**When** 访问"系统管理 > 用户管理"页面
**Then**
- ✅ 显示用户列表（表格），包含：用户名、真实姓名、所属单位、角色、状态
- ✅ 支持按单位、角色、状态筛选用户
- ✅ 支持分页（每页 20 条）
- ✅ 点击"新建用户"打开创建表单
- ✅ 点击"编辑"打开编辑表单
- ✅ 点击"重置密码"弹出密码重置对话框
- ✅ 点击"禁用"后用户状态更新为"已禁用"

### AC-12: 密码重置功能
**Given** 管理员已登录
**When** 重置用户密码
**Then**
- ✅ 可以通过 PUT /api/users/:id/reset-password 重置密码
- ✅ 新密码必须满足复杂度要求（8 位+大小写+数字）
- ✅ 密码使用 bcrypt 重新哈希
- ✅ 重置成功后返回 { success: true }
- ✅ 被重置密码的用户下次登录时使用新密码

## Traceability Mapping

本表格将功能需求（FR）映射到技术规格章节、具体组件/API 和测试思路。

| FR | 需求描述 | 技术规格章节 | 实现组件/API | 测试思路 |
|----|----------|-------------|-------------|----------|
| **FR8** | 多层级组织架构 | §数据模型：Organization Schema<br>§API：GET /api/organizations | Organization 模型（parentId 自关联）<br>OrganizationService.findAll() | **单元测试**：验证树形结构构建逻辑<br>**集成测试**：创建 3 级组织，查询返回正确树形结构 |
| **FR9** | 创建部门 | §API：POST /api/organizations<br>§DTO：CreateOrganizationDto | OrganizationController.create()<br>OrganizationService.create() | **单元测试**：验证创建逻辑<br>**E2E测试**：POST 请求创建组织，返回 201 |
| **FR10** | 修改部门信息 | §API：PUT /api/organizations/:id<br>§DTO：UpdateOrganizationDto | OrganizationController.update()<br>OrganizationService.update() | **单元测试**：验证更新逻辑<br>**E2E测试**：PUT 请求修改组织名称，返回更新后对象 |
| **FR11** | 停用部门 | §API：DELETE /api/organizations/:id<br>§数据模型：isActive 字段 | OrganizationController.delete()<br>OrganizationService.softDelete() | **单元测试**：验证软删除逻辑<br>**E2E测试**：DELETE 组织，isActive=false，组织下有用户时返回 400 |
| **FR12** | 创建用户账号 | §API：POST /api/users<br>§DTO：CreateUserDto | UserController.create()<br>UserService.create() | **单元测试**：验证密码哈希、用户名唯一性<br>**E2E测试**：POST 创建用户，验证响应不含 password |
| **FR13** | 修改用户信息 | §API：PUT /api/users/:id<br>§DTO：UpdateUserDto | UserController.update()<br>UserService.update() | **单元测试**：验证字段更新逻辑<br>**E2E测试**：PUT 修改 realName，验证更新成功 |
| **FR14** | 禁用/删除用户 | §API：DELETE /api/users/:id<br>§数据模型：isActive 字段 | UserController.delete()<br>UserService.softDelete() | **单元测试**：验证软删除逻辑<br>**E2E测试**：DELETE 用户，isActive=false，禁用用户无法登录 |
| **FR15** | RBAC 角色 | §数据模型：UserRole 枚举<br>§Shared：枚举定义 | UserRole enum (Prisma)<br>@minyisuqiu/shared | **单元测试**：验证枚举值定义<br>**集成测试**：创建不同角色用户，验证角色正确存储 |
| **FR16** | 角色权限限制 | §Guards：RoleGuard<br>§装饰器：@Roles() | RoleGuard<br>Controller 装饰器 | **单元测试**：验证 RoleGuard 逻辑<br>**E2E测试**：非管理员调用管理 API，返回 403 |
| **FR17** | 分县局数据隔离 | §Guards：DataScopeGuard<br>§工作流：数据隔离机制 | DataScopeGuard<br>Service 查询条件过滤 | **单元测试**：验证 Guard 注入 WHERE 条件<br>**集成测试**：分县局用户查询投诉，只返回本单位数据 |
| **FR18** | 市局全局访问 | §Guards：DataScopeGuard<br>§工作流：数据隔离机制 | DataScopeGuard（市局角色跳过过滤） | **集成测试**：市局用户查询投诉，返回所有数据 |

**测试覆盖率目标：**
- 单元测试覆盖率：≥ 80%（Service、Guard、DTO 验证逻辑）
- 集成测试：覆盖所有 AC 场景
- E2E 测试：覆盖关键用户路径（创建组织、创建用户、数据隔离）

## Risks, Assumptions, Open Questions

### 风险（Risks）

**R1: 数据隔离实现缺陷导致越权访问**
- **风险等级**: 高
- **影响**: 分县局用户可能访问其他单位的敏感投诉数据，违反政务数据安全要求
- **缓解措施**:
  - DataScopeGuard 实现双重校验（Guard 层 + Service 层）
  - 编写专门的安全测试用例（尝试绕过隔离）
  - 代码审查重点检查所有涉及数据查询的 API
  - 部署前进行渗透测试
- **应急预案**: 发现越权访问立即回滚，修复后重新部署

**R2: 组织架构变更影响历史数据**
- **风险等级**: 中
- **影响**: 组织停用或删除后，历史投诉数据的组织关联可能失效
- **缓解措施**:
  - 使用软删除（isActive=false），保留组织记录
  - 外键约束防止误删除有关联数据的组织
  - 组织下存在用户时拒绝删除操作
- **应急预案**: 数据库备份，误删除可恢复

**R3: 密码复杂度验证不一致**
- **风险等级**: 低
- **影响**: 前端和后端密码验证规则不一致，导致用户体验问题
- **缓解措施**:
  - 前后端共享密码验证正则表达式（通过 @minyisuqiu/shared）
  - E2E 测试覆盖密码复杂度边界情况
  - 前端使用 Ant Design Form 验证规则，与后端 DTO 保持一致
- **应急预案**: 快速修复前端验证规则，发布补丁

**R4: 组织树层级过深影响性能**
- **风险等级**: 低
- **影响**: 如果组织层级超过 3 层，树形查询性能可能下降
- **缓解措施**:
  - 数据库层面限制最大层级（level ≤ 3）
  - 使用 Prisma include 一次性加载所有关系，避免 N+1 查询
  - 前端对树形数据做缓存（Zustand store）
- **应急预案**: 如性能问题出现，优化为懒加载子组织

### 假设（Assumptions）

**A1: 组织架构相对稳定**
- **假设内容**: 鞍山市公安局的组织架构（12 个分县局 + 市局）在短期内不会大规模调整
- **验证方式**: 与用户（民意感知中心）确认近期是否有组织架构调整计划
- **如果假设失效**: 系统支持组织创建/修改/停用，可适应小规模调整；大规模调整需要数据迁移脚本

**A2: 单个组织下用户数不超过 50 人**
- **假设内容**: 每个分县局最多 3-4 名经办人，市局最多 10 人，单个组织下用户数不超过 50
- **验证方式**: 查看 Epic 1 实现的用户列表分页逻辑（每页 20 条）是否足够
- **如果假设失效**: 优化用户列表查询性能（增加索引、调整分页大小）

**A3: 所有用户必须归属某个组织**
- **假设内容**: 不存在"无组织"用户，所有用户创建时必须指定 organizationId
- **验证方式**: Prisma Schema 中 organizationId 为必填字段（非 nullable）
- **如果假设失效**: 需求变更，需修改 Schema 允许 organizationId 为 null

**A4: 角色枚举在 MVP 阶段固定不变**
- **假设内容**: 6 种角色（SystemAdmin, CityAdmin, CityOperator, DistrictAdmin, DistrictHandler, TransferHandler）足够覆盖所有用户类型
- **验证方式**: 与用户确认是否有特殊岗位需要新增角色
- **如果假设失效**: 扩展 UserRole 枚举，新增数据库迁移，前端更新角色下拉选项

### 待确认问题（Open Questions）

**Q1: 是否需要组织架构变更历史追踪？**
- **问题**: 当前设计仅记录组织当前状态，是否需要记录组织名称、层级关系的历史变更？
- **影响范围**: 数据库设计（是否需要 OrganizationHistory 表）、审计日志范围
- **建议**: 先不实现，使用审计日志（Epic 8）记录操作即可；如需完整历史追踪，Epic 8 实施时再补充
- **决策者**: 产品经理 + 用户

**Q2: 分县局管理员能否跨单位创建用户？**
- **问题**: DistrictAdmin 是否只能在本单位创建用户，还是可以为其他分县局创建用户？
- **当前设计**: 假设只能管理本单位用户（数据隔离）
- **影响范围**: UserController 的权限校验逻辑
- **建议**: 与用户确认实际业务流程，确定权限边界
- **决策者**: 用户（民意感知中心负责人）

**Q3: 用户禁用后是否需要强制下线？**
- **问题**: 当管理员禁用用户时，是否需要立即使该用户的所有会话失效（强制下线）？
- **当前设计**: 禁用后 JWT 仍有效（直到过期），下次登录时被拒绝
- **影响范围**: 需集成 Epic 1 的会话黑名单机制（Story 1.7 的强制下线功能）
- **建议**: 为安全性，禁用时调用强制下线 API，立即使会话失效
- **决策者**: 安全负责人 + 产品经理

**Q4: 组织编码（code）字段的使用场景？**
- **问题**: Organization.code 字段标记为可选，是否有具体使用场景（如与上级公安系统对接时使用统一编码）？
- **当前设计**: 暂时作为可选字段保留，不强制填写
- **影响范围**: 如需对接外部系统，可能需要补充编码规则和唯一性校验
- **建议**: 先保留字段，Epic 8 实施时根据实际对接需求再明确
- **决策者**: 技术负责人 + 用户

## Test Strategy Summary

### 测试层级与范围

本 Epic 采用金字塔测试策略，从底层到上层依次为：单元测试 → 集成测试 → E2E 测试。

#### 1. 单元测试（Unit Tests）

**测试框架**: Jest + TypeScript
**覆盖目标**: ≥ 80%

**测试范围：**

| 模块 | 测试重点 | 示例测试用例 |
|------|----------|-------------|
| **OrganizationService** | CRUD 业务逻辑 | - `create()`: 验证父组织存在性检查<br>- `softDelete()`: 验证组织下有用户时抛出异常<br>- `findAll()`: 验证树形结构构建正确性 |
| **UserService** | 用户 CRUD、密码处理 | - `create()`: 验证用户名唯一性检查<br>- `create()`: 验证密码 bcrypt 哈希<br>- `resetPassword()`: 验证新密码复杂度校验 |
| **DataScopeGuard** | 数据隔离逻辑 | - 市局角色：验证不注入过滤条件<br>- 分县局角色：验证注入 `WHERE organizationId = xxx`<br>- 边界情况：未登录用户、缺少角色信息 |
| **DTO 验证** | class-validator 规则 | - `CreateUserDto`: 验证密码正则匹配<br>- `CreateOrganizationDto`: 验证必填字段、枚举值有效性 |

**运行方式**:
```bash
cd apps/api
pnpm test
pnpm test:cov  # 生成覆盖率报告
```

#### 2. 集成测试（Integration Tests）

**测试框架**: Jest + Supertest + 测试数据库
**覆盖目标**: 所有 API 端点

**测试范围：**

| API 分组 | 测试重点 | 示例测试用例 |
|----------|----------|-------------|
| **Organization API** | 端到端 API 流程 | - 创建市局 → 创建分县局 → 查询组织树（验证层级关系）<br>- 停用组织（有用户时返回 400，无用户时返回 200） |
| **User API** | 用户生命周期 | - 创建用户 → 修改用户 → 禁用用户 → 验证无法登录<br>- 重复用户名返回 409<br>- 密码复杂度不足返回 400 |
| **数据隔离** | 跨角色访问控制 | - 分县局 A 用户查询投诉，验证只返回 A 的数据<br>- 市局用户查询投诉，验证返回所有数据<br>- 尝试绕过隔离（手动传入其他 organizationId），验证被拒绝 |

**测试数据库配置**:
```typescript
// test/setup.ts
beforeAll(async () => {
  // 使用独立的测试数据库
  process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/minyisuqiu_test';
  await prisma.$connect();
});

afterAll(async () => {
  await prisma.$executeRaw`TRUNCATE TABLE users, organizations CASCADE`;
  await prisma.$disconnect();
});
```

**运行方式**:
```bash
cd apps/api
pnpm test:e2e
```

#### 3. E2E 测试（End-to-End Tests）

**测试框架**: Supertest（后端 API）
**覆盖目标**: 关键用户路径

**测试场景：**

| 场景 | 测试步骤 | 验证点 |
|------|----------|--------|
| **管理员创建组织和用户** | 1. 登录系统管理员<br>2. 创建市局组织<br>3. 创建分县局组织<br>4. 在分县局下创建用户<br>5. 验证用户可登录 | - 所有 API 返回 2xx<br>- 用户可使用初始密码登录<br>- 用户所属组织正确 |
| **数据隔离端到端验证** | 1. 创建分县局 A、B<br>2. 创建 A、B 各自的经办人<br>3. 创建投诉并分配给 A、B<br>4. 经办人 A 登录查询投诉<br>5. 验证只看到 A 的投诉 | - A 看不到 B 的投诉<br>- 市局可看到所有投诉 |
| **权限控制端到端验证** | 1. 创建分县局经办人<br>2. 经办人登录<br>3. 尝试调用创建组织 API<br>4. 验证返回 403 | - 非管理员无法创建组织<br>- 错误消息明确 |

**运行方式**:
```bash
cd apps/api
pnpm test:e2e -- organization.e2e-spec.ts
pnpm test:e2e -- user.e2e-spec.ts
```

### 前端测试策略

**测试框架**: Vitest + React Testing Library

**测试范围：**

| 组件 | 测试重点 | 示例测试用例 |
|------|----------|-------------|
| **OrganizationTree** | 树形渲染、交互 | - 渲染组织树，验证节点正确展示<br>- 点击展开/折叠，验证子节点显示/隐藏<br>- 停用组织显示灰色样式 |
| **UserForm** | 表单验证、提交 | - 提交空表单，验证必填项错误提示<br>- 输入弱密码，验证密码复杂度提示<br>- 提交成功后验证调用正确的 API |
| **UserList** | 列表筛选、分页 | - 按角色筛选，验证列表更新<br>- 点击���页，验证请求正确的页码<br>- 点击"禁用"按钮，验证状态更新 |

**运行方式**:
```bash
cd apps/web
pnpm test
pnpm test:coverage
```

### 测试数据准备

**种子数据脚本**:
```typescript
// apps/api/prisma/seed.ts
async function seedOrganizations() {
  const cityBureau = await prisma.organization.create({
    data: { name: '鞍山市局', type: 'CITY_BUREAU', level: 1 }
  });

  const districts = ['铁东分局', '铁西分局', '立山分局'].map((name, i) => ({
    name,
    type: 'DISTRICT_BUREAU',
    parentId: cityBureau.id,
    level: 2,
    sortOrder: i
  }));

  await prisma.organization.createMany({ data: districts });
}
```

### 测试环境

| 环境 | 用途 | 数据库 |
|------|------|--------|
| **本地开发** | 开发者编写代码和运行单元测试 | PostgreSQL (localhost) |
| **CI/CD** | 自动化测试（GitHub Actions / GitLab CI） | Docker PostgreSQL 容器 |
| **测试环境** | 用户验收测试（UAT） | 专用测试数据库（隔离生产） |

### 测试通过标准

**Epic 2 测试通过标准：**
- ✅ 所有单元测试通过，覆盖率 ≥ 80%
- ✅ 所有集成测试通过（10+ 个 API 端点测试）
- ✅ 所有 E2E 测试通过（3 个关键场景）
- ✅ 前端组件测试通过（OrganizationTree, UserForm, UserList）
- ✅ 所有 AC（AC-1 到 AC-12）手工验证通过
- ✅ 代码审查无高危安全漏洞
- ✅ 数据隔离安全测试通过（无越权访问）

**阻塞问题（Blockers）：**
- ❌ 数据隔离测试失败 → 立即修复，不允许合并代码
- ❌ 密码哈希未实现 → 安全风险，不允许部署
- ❌ 组织删除约束失效 → 数据一致性风险，立即修复

## Post-Review Follow-ups

- **Story 2.3（已完成）**：在 UserService 中校验 organizationId 并允许分县局管理员为本单位及子部门创建账号；getMeta/UnitSelector 现已呈现完整组织树。
- **Story 2.3（已完成）**：GET /users 集成 DataScopeGuard + 分页/过滤参数，并返回 total/pageSize 供前端分页。
- **Story 2.3（已完成）**：抽离 Drawer 版 UserForm 与 UnitSelector，统一密码校验常量并补齐后端/前端测试，确保 Epic 2 的 UI 与安全约束落地。
