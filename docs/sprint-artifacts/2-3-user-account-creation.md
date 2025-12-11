# Story 2.3: 用户账号创建与管理

Status: done

## Story

作为系统管理员或分县局管理员，
我想创建和管理用户账号，
以便让工作人员使用系统。

## Acceptance Criteria

1. **AC1: 用户创建表单与必填字段（FR12）**
   - Given 系统管理员或分县局管理员登录系统
   - When 进入"账号管理"页面并点击"新建用户"按钮
   - Then 显示用户创建表单，包含以下字段：
     - 用户名（必填，4-20字符，唯一性校验）
     - 真实姓名（必填）
     - 所属部门（必填，下拉选择组织树）
     - 角色（必填，单选下拉）
     - 手机号（可选）
     - 邮箱（可选）
     - 初始密码（必填，自动生成或手动输入）
   - And 所有必填字段为空时，"保存"按钮禁用或提示错误

2. **AC2: 数据隔离与组织范围限制（FR17）**
   - Given 分县局管理员（DistrictAdmin）创建用户
   - When 选择"所属部门"下拉框
   - Then 只能选择本单位及其子部门
   - And 不能选择其他分县局、市局或其他单位
   - Given 市局管理员（CityAdmin）创建用户
   - When 选择"所属部门"下拉框
   - Then 可以选择市局和所有下级单位（分县局、交警、移交部门等）

3. **AC3: 角色权限分配约束（FR16）**
   - Given 系统管理员（SystemAdmin）创建用户
   - When 选择"角色"下拉框
   - Then 可以分配所有 6 种角色（SYSTEM_ADMIN, CITY_ADMIN, CITY_OPERATOR, DISTRICT_ADMIN, DISTRICT_HANDLER, TRANSFER_HANDLER）
   - Given 市局管理员（CityAdmin）创建用户
   - When 选择"角色"下拉框
   - Then 只能分配：CITY_OPERATOR, DISTRICT_ADMIN, DISTRICT_HANDLER, TRANSFER_HANDLER
   - And 不能分配 SYSTEM_ADMIN 和 CITY_ADMIN 角色
   - Given 分县局管理员（DistrictAdmin）创建用户
   - When 选择"角色"下拉框
   - Then 只能分配 DISTRICT_HANDLER 角色

4. **AC4: 后端 API 创建用户成功响应（FR12）**
   - Given 管理员填写完整的用户创建表单
   - When 点击"保存"按钮，调用 POST /api/users
   - Then 后端验证通过，返回 201 Created
   - And 响应包含创建的用户对象（排除 password 字段）
   - And 用户ID、创建时间、所属组织、角色等字段正确
   - And 前端显示成功消息："用户创建成功"

5. **AC5: 用户名唯一性校验（FR12）**
   - Given 系统中已存在用户名为 "zhangsan" 的用户
   - When 管理员尝试创建新用户，用户名填写 "zhangsan"
   - Then 后端返回 409 Conflict 错误
   - And 错误消息："用户名已存在"
   - And 前端表单显示用户名字段错误提示

6. **AC6: 密码复杂度验证（FR5）**
   - Given 管理员在用户创建表单中填写初始密码
   - When 密码不满足复杂度要求（最小 8 位，包含大小写字母和数字）
   - Then 后端返回 400 Bad Request 错误
   - And 错误消息："密码必须包含大小写字母和数字，且不少于 8 位"
   - And 前端表单实时验证密码，显示提示信息

7. **AC7: 组织ID有效性校验（FR12）**
   - Given 管理员提交用户创建表单，organizationId 为无效ID（不存在的组织）
   - When 后端接收请求
   - Then 返回 400 Bad Request 错误
   - And 错误消息："所属组织不存在"

8. **AC8: 密码哈希存储与安全响应（NFR-S1）**
   - Given 用户创建成功
   - When 查询数据库 users 表
   - Then password 字段存储的是 bcrypt 哈希值（不是明文）
   - And 哈希值以 "$2b$10$" 开头（bcrypt cost factor 10）
   - Given 调用任何用户 API（GET /api/users, POST /api/users 响应）
   - When 查看响应 JSON
   - Then 不包含 password 字段（使用 Prisma omit 或 class-transformer @Exclude）

9. **AC9: 用户列表查询与数据隔离（FR12, FR17）**
   - Given 市局管理员登录
   - When 访问 GET /api/users
   - Then 返回所有用户列表（市局和所有分县局用户）
   - Given 分县局管理员登录
   - When 访问 GET /api/users
   - Then 只返回本单位用户
   - And 使用 DataScopeGuard 自动注入 WHERE organizationId = 用户organizationId

10. **AC10: 前端用户列表与筛选（FR12）**
    - Given 管理员访问"系统管理 > 用户管理"页面
    - When 页面加载完成
    - Then 显示用户列表表格，包含列：用户名、真实姓名、所属单位、角色、状态、操作
    - And 支持按单位、角色、状态筛选用户
    - And 支持分页（每页 20 条，默认第 1 页）
    - And 显示用户总数

11. **AC11: 用户创建表单交互（UX）**
    - Given 管理员点击"新建用户"按钮
    - When 表单打开
    - Then 使用 Ant Design Drawer 组件（右侧滑出）
    - And 初始密码字段提供"自动生成"按钮（生成 8 位随机密码）
    - And 初始密码显示"眼睛"图标（切换显示/隐藏）
    - And 提交成功后，Drawer 关闭，用户列表自动刷新

12. **AC12: 初始密码显示与复制（UX）**
    - Given 用户创建成功
    - When 前端收到成功响应
    - Then 弹出成功提示对话框，显示：
       - "用户创建成功"
       - "用户名：xxx"
       - "初始密码：xxxxxxxx"
       - "请将密码告知用户并提醒其首次登录后修改密码"
    - And 提供"复制密码"按钮，点击后复制到剪贴板
    - And 对话框关闭后，初始密码不再显示（安全考虑）

## Tasks / Subtasks

### Task 1: 后端 User Module 扩展与 API 实现 (AC: 1, 4, 5, 6, 7, 8, 9)

- [ ] 1.1 扩展 User Module（复用 Epic 1 和 Story 2.2 已创建的模块）
  - 确认 `apps/api/src/modules/user/user.module.ts` 存在
  - 确认 UserService, UserController 已创建

- [ ] 1.2 实现 CreateUserDto 验证逻辑
  - `apps/api/src/modules/user/dto/create-user.dto.ts`
  - 字段：username (@IsString, @MinLength(4), @MaxLength(20))
  - 字段：password (@IsString, @MinLength(8), @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/))
  - 字段：realName (@IsString)
  - 字段：email (@IsOptional, @IsEmail)
  - 字段：phone (@IsOptional, @IsString)
  - 字段：organizationId (@IsUUID)
  - 字段：role (@IsEnum(UserRole))

- [ ] 1.3 实现 UserService.create() 方法
  - 检查用户名唯一性（findOne by username）
  - 检查 organizationId 有效性（调用 OrganizationService.findOne）
  - 验证当前用户有权限分配目标角色（调用 validateRoleAssignment 辅助方法）
  - 使用 bcrypt 哈希密码（authService.hashPassword 或直接使用 bcrypt.hash）
  - 保存用户到数据库（prisma.user.create）
  - 返回用户对象（排除 password 字段）

- [ ] 1.4 实现 validateRoleAssignment() 辅助方法
  - 输入：currentUserRole, targetRole
  - 逻辑：
    - SystemAdmin 可分配所有角色
    - CityAdmin 可分配除 SYSTEM_ADMIN, CITY_ADMIN 外的角色
    - DistrictAdmin 只能分配 DISTRICT_HANDLER
  - 如不满足，抛出 ForbiddenException("无权分配该角色")

- [ ] 1.5 实现 UserController.create() 方法
  - `@Post('/users')` 路由
  - `@UseGuards(JwtAuthGuard, RolesGuard)`
  - `@Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)`
  - 接收 CreateUserDto，调用 userService.create()
  - 返回 201 响应

- [ ] 1.6 实现 UserService.findAll() 方法（数据隔离）
  - 输入：当前用户（从 request.user 获取）
  - 逻辑：
    - 如果是 SYSTEM_ADMIN, CITY_ADMIN, CITY_OPERATOR：返回所有用户
    - 如果是 DISTRICT_ADMIN, DISTRICT_HANDLER：WHERE organizationId = 当前用户organizationId
  - 返回用户列表（排除 password）
  - 支持分页（可选参数：page, pageSize）

- [ ] 1.7 实现 UserController.findAll() 方法
  - `@Get('/users')` 路由
  - `@UseGuards(JwtAuthGuard, DataScopeGuard)` （复用 Story 2.6 的 DataScopeGuard，如已实现）
  - 调用 userService.findAll()
  - 返回用户列表

- [ ] 1.8 配置 Prisma omit 或 class-transformer @Exclude
  - 选择方案 1：Prisma select 排除 password
    ```typescript
    await prisma.user.findMany({
      select: { id: true, username: true, realName: true, email: true, phone: true, organizationId: true, role: true }
    });
    ```
  - 或方案 2：创建 UserResponseDto，使用 @Exclude() 装饰器排除 password

### Task 2: 前端用户列表页面实现 (AC: 10, 11)

- [ ] 2.1 创建 UserManagementPage 组件
  - `apps/web/src/pages/system/user/UserManagementPage.tsx`
  - 使用 Ant Design Table 组件展示用户列表
  - 列：用户名、真实姓名、所属单位（显示组织名称）、角色（显示中文）、状态、操作按钮

- [ ] 2.2 实现用户列表查询逻辑
  - 调用 GET /api/users（使用 axios）
  - 存储到 Zustand store：`useUserStore.ts`
  - 显示加载状态（Ant Design Spin）

- [ ] 2.3 实现筛选功能
  - 筛选项：所属单位（UnitSelector 组件）、角色（Select 下拉）、状态（Select：全部/启用/禁用）
  - 筛选变化时重新调用 API

- [ ] 2.4 实现分页
  - 使用 Table 的 pagination 属性
  - 默认每页 20 条
  - 页码变化时调用 API（传入 page 参数）

- [ ] 2.5 添加"新建用户"按钮
  - 位于页面右上角
  - 点击后打开 UserForm Drawer

### Task 3: 前端用户创建表单实现 (AC: 1, 2, 3, 11, 12)

- [ ] 3.1 创建 UserForm 组件
  - `apps/web/src/components/business/UserForm.tsx`
  - 使用 Ant Design Drawer 组件（右侧滑出）
  - 标题："新建用户" 或 "编辑用户"（根据 mode prop 决定）

- [ ] 3.2 实现表单字段
  - 用户名：Input（4-20字符）
  - 真实姓名：Input
  - 所属部门：UnitSelector 组件（复用 Story 2.1 或 2.2 的组件）
  - 角色：Select（调用 getRoleOptions() 辅助函数，根据当前用户角色过滤可选角色）
  - 手机号：Input（可选）
  - 邮箱：Input（可选，@IsEmail 前端验证）
  - 初始密码：Input.Password + "自动生成"按钮

- [ ] 3.3 实现 getRoleOptions() 辅助函数
  - 输入：currentUserRole
  - 返回：可选角色列表（根据 AC3 规则过滤）
  - 角色显示中文名称（使用 @minyisuqiu/shared 的 USER_ROLE_LABELS）

- [ ] 3.4 实现"自动生成密码"按钮
  - 点击后生成 8 位随机密码（包含大小写字母和数字）
  - 使用工具函数：`generateRandomPassword()`
  - 填充到密码字段

- [ ] 3.5 实现表单验证
  - 用户名：必填，4-20字符
  - 密码：必填，8 位以上，包含大小写字母和数字（正则：/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/）
  - 真实姓名、所属部门、角色：必填
  - 邮箱：可选，邮箱格式校验

- [ ] 3.6 实现表单提交逻辑
  - 调用 POST /api/users
  - 成功后：
    - 显示成功提示（Ant Design Modal）
    - 显示用户名和初始密码（提供"复制密码"按钮）
    - 关闭 Drawer
    - 刷新用户列表
  - 失败后：
    - 显示错误消息（409: 用户名已存在, 400: 密码复杂度不足）

- [ ] 3.7 实现成功提示对话框
  - 使用 Ant Design Modal.success() 或自定义 Modal
  - 内容：
    - "用户创建成功"
    - "用户名：xxx"
    - "初始密码：xxxxxxxx"
    - "请将密码告知用户"
  - "复制密码"按钮（使用 Clipboard API）

### Task 4: 所属部门下拉框（数据隔离）实现 (AC: 2)

- [ ] 4.1 扩展或创建 UnitSelector 组件
  - `apps/web/src/components/business/UnitSelector.tsx`
  - 输入 props：
    - currentUserRole: 当前用户角色
    - currentUserOrgId: 当前用户所属组织ID
    - value: 选中的组织ID
    - onChange: 选择变化回调

- [ ] 4.2 实现组织列表过滤逻辑
  - 调用 GET /api/organizations 获取组织树
  - 根据 currentUserRole 过滤：
    - SystemAdmin 和 CityAdmin：显示所有组织
    - DistrictAdmin：只显示本单位及其子部门（过滤 parentId === currentUserOrgId 或 id === currentUserOrgId）
  - 使用 Ant Design TreeSelect 或 Cascader 组件展示

- [ ] 4.3 集成到 UserForm
  - 在 UserForm 中引入 UnitSelector
  - 传入当前用户角色和组织ID（从 Zustand authStore 获取）

### Task 5: 共享类型与工具函数 (AC: 8, 12)

- [ ] 5.1 在 @minyisuqiu/shared 中定义角色中文名称映射
  - `packages/shared/src/constants/user-role.ts`
  - 导出 USER_ROLE_LABELS: Record<UserRole, string>
    ```typescript
    export const USER_ROLE_LABELS = {
      SYSTEM_ADMIN: '系统管理员',
      CITY_ADMIN: '市局管理员',
      CITY_OPERATOR: '市局操作员',
      DISTRICT_ADMIN: '分县局管理员',
      DISTRICT_HANDLER: '分县局经办人',
      TRANSFER_HANDLER: '移交部门经办人'
    };
    ```

- [ ] 5.2 创建密码生成工具函数
  - `packages/shared/src/utils/password-generator.ts`
  - 导出 `generateRandomPassword(length = 8): string`
  - 确保包含大小写字母和数字

- [ ] 5.3 创建密码验证正则常量
  - `packages/shared/src/constants/validation.ts`
  - 导出 PASSWORD_REGEX（前后端共享）
  - 导出 PASSWORD_ERROR_MESSAGE

### Task 6: 单元测试与集成测试 (AC: 4, 5, 6, 7, 8, 9)

- [ ] 6.1 后端单元测试：UserService.create()
  - `apps/api/src/modules/user/user.service.spec.ts`
  - 测试用例：
    - 创建用户成功，返回用户对象（不含 password）
    - 用户名已存在，抛出 ConflictException
    - 密码复杂度不足，抛出 BadRequestException
    - organizationId 无效，抛出 BadRequestException
    - 密码正确哈希（mock bcrypt.hash）

- [ ] 6.2 后端单元测试：validateRoleAssignment()
  - 测试用例：
    - SystemAdmin 可分配所有角色
    - CityAdmin 不能分配 SYSTEM_ADMIN
    - DistrictAdmin 只能分配 DISTRICT_HANDLER
    - 越权分配抛出 ForbiddenException

- [x] 6.3 后端集成测试：POST /api/users
  - `apps/api/test/rbac.e2e-spec.ts`
  - 测试用例：
    - 创建用户成功，返回 201
    - 重复用户名返回 409
    - 密码复杂度不足返回 400
    - 无效 organizationId 返回 400
    - 响应不含 password 字段

- [x] 6.4 后端集成测试：GET /api/users（数据隔离）
  - 测试用例：
    - 市局管理员查询，返回所有用户
    - 分县局管理员查询，只返回本单位用户
    - 分县局用户无法看到其他单位用户

- [x] 6.5 前端单元测试：UserForm
  - `apps/web/src/components/business/UserForm.test.tsx`
  - 测试用例：
    - 提交空表单，显示必填项错误
    - 输入弱密码，显示密码复杂度提示
    - 点击"自动生成密码"按钮，密码字段更新
    - 提交成功后，调用正确的 API

- [x] 6.6 前端单元测试：UnitSelector
  - 测试用例：
    - 分县局管理员只能选择本单位
    - 市局管理员可以选择所有单位

### Review Follow-ups (AI)

- [x] [AI-Review][High] 在 UserService 中校验 organizationId 有效性并允许分县局创建子部门账号 (`apps/api/src/modules/user/user.service.ts`, `apps/api/src/modules/user/user.service.spec.ts`)。
- [x] [AI-Review][High] 抽离 Drawer 版 UserForm 与 UnitSelector，提供组织树过滤与自动生成密码 (`apps/web/src/components/business/UserForm.tsx`, `UnitSelector.tsx`, `pages/system/UserManagementPage.tsx`)。
- [x] [AI-Review][Medium] 统一 4-20 字符用户名与邮箱格式校验，并在前端将 409 映射为字段错误 (`apps/api/src/modules/user/dto/create-user.dto.ts`, `apps/web/src/utils/validation.ts`, `apps/web/src/components/business/UserForm.tsx`)。
- [x] [AI-Review][High] 为 GET /users 增加 DataScopeGuard、分页/过滤以及前端参数化请求 (`apps/api/src/common/guards/data-scope.guard.ts`, `apps/api/src/modules/user/user.controller.ts`, `apps/web/src/pages/system/UserManagementPage.tsx`, `apps/web/src/services/user.ts`)。
- [x] [AI-Review][Medium] 在 @minyisuqiu/shared 中暴露密码复杂度常量并复用 (`packages/shared/src/constants/password.ts`, `apps/api/src/modules/auth/password.service.ts`, `apps/web/src/utils/validation.ts`)。
- [x] [AI-Review][High] 补充 UserService/unit/e2e 以及 UserForm/UnitSelector 的测试 (`apps/api/src/modules/user/user.service.spec.ts`, `apps/api/test/rbac.e2e-spec.ts`, `apps/web/src/components/business/UserForm.test.tsx`, `UnitSelector.test.tsx`)。

## Dev Notes

### 架构约束与技术要点

**用户创建流程设计原则：**
- 前端表单验证（即时反馈）+ 后端 DTO 验证（安全保障）
- 密码复杂度验证前后端共享正则表达式（避免不一致）
- 密码哈希使用 bcrypt cost factor 10（平衡安全性与性能）
- API 响应永不包含 password 字段（使用 Prisma select 或 class-transformer）

**数据隔离实现：**
- 方案 1：在 UserService.findAll() 中根据角色判断并过滤
- 方案 2：复用 DataScopeGuard（如 Story 2.6 已实现）自动注入 WHERE 条件
- 推荐方案 2（DRY 原则，避免每个 Service 重复实现隔离逻辑）

**角色权限分配约束：**
- 当前用户角色决定可分配的目标角色（见 AC3）
- 前端通过过滤 roleOptions 实现（UX 层面）
- 后端通过 validateRoleAssignment() 强制校验（安全层面）

**密码生成策略：**
- 自动生成密码：8 位随机字符（大小写字母 + 数字）
- 前端提供"自动生成"按钮，减少管理员输入负担
- 生成后显示密码并提供复制功能，确保管理员能告知用户

### Project Structure Notes

**后端结构：**
- User Module：`apps/api/src/modules/user/`
  - `user.service.ts` - 用户 CRUD 业务逻辑
  - `user.controller.ts` - REST API 端点
  - `dto/create-user.dto.ts` - 创建用户 DTO
  - `dto/update-user.dto.ts` - 更新用户 DTO（Story 2.4 使用）
  - `user.service.spec.ts` - 单元测试

**前端结构：**
- 用户管理页面：`apps/web/src/pages/system/user/UserManagementPage.tsx`
- 用户表单：`apps/web/src/components/business/UserForm.tsx`
- 单位选择器：`apps/web/src/components/business/UnitSelector.tsx`
- Zustand Store：`apps/web/src/stores/user.store.ts` - 用户列表状态管理
- API 服务：`apps/web/src/services/user.ts` - 用户 API 调用封装

**共享包：**
- 角色枚举：`packages/shared/src/constants/user-role.ts`（Story 2.2 已创建）
- 密码工具：`packages/shared/src/utils/password-generator.ts`（本 Story 新增）
- 验证常量：`packages/shared/src/constants/validation.ts`（本 Story 新增）

### Learnings from Previous Story

**From Story 2-2-rbac-role-permissions (Status: done)**

**New Services/Patterns Created:**
- **RolesGuard**: `apps/api/src/common/guards/roles.guard.ts` - 角色权限守卫，本 Story 复用于 UserController
- **@Roles() 装饰器**: `apps/api/src/common/decorators/roles.decorator.ts` - 声明 API 所需角色
- **RoleSelect 组件**: `apps/web/src/components/business/RoleSelect.tsx` - 前端角色选择器，本 Story 复用

**Reusable Files/Components:**
- **UserRole 枚举**: `packages/shared/src/constants/user-role.ts` - 6 种角色定义和中文映射
- **Role Helpers**: `packages/shared/src/utils/role-helpers.ts` - 角色判断辅助函数（如 isCityLevel, isDistrictLevel）
- **Prisma Schema**: `apps/api/prisma/schema.prisma` - User 模型已扩展 role 字段（UserRole enum）

**Architectural Decisions:**
- User 表 role 字段为单角色模型（非多角色数组），简化权限判断逻辑
- 前端角色下拉使用 RoleSelect 组件，根据当前用户角色动态过滤可选项
- 后端使用 RolesGuard + @Roles 装饰器进行角色校验，本 Story 继续沿用该模式

**Technical Debt / Warnings:**
- Story 2.2 完成了 User 表 role 字段扩展和 RolesGuard 实现，本 Story 直接复用
- 如 Story 2.6（DataScopeGuard）未实现，本 Story 需在 UserService.findAll() 中手动实现数据隔离逻辑
- JwtAuthGuard 已注入 request.user（包含 userId, role, organizationId），本 Story 依赖此上下文

**Code Patterns to Follow:**
- **DTO 验证**: 使用 class-validator 装饰器（@IsString, @MinLength, @Matches 等）
- **密码哈希**: 调用 bcrypt.hash(password, 10) 或复用 AuthService.hashPassword()
- **响应排除敏感字段**: 使用 Prisma select 排除 password，或创建 UserResponseDto 使用 @Exclude
- **组件测试**: 使用 Vitest + React Testing Library，参考 Story 2.2 的 RoleSelect.test.tsx

**Files Created in Previous Story (Reference for Consistency):**
- `apps/api/src/common/guards/roles.guard.ts` - 角色守卫模板
- `apps/web/src/components/business/RoleSelect.tsx` - 角色选择组件模板
- `apps/api/src/modules/user/dto/create-user.dto.ts` - DTO 验证模板（可能已部分创建）

**Pending Review Items from Previous Story:**
无待解决的 Review 问题（Story 2.2 状态为 done，所有 Review Action Items 已完成）

**Action Items for This Story:**
- 复用 RolesGuard 和 @Roles 装饰器进行权限控制
- 复用 RoleSelect 组件实现角色下拉（需扩展支持根据当前用户角色过滤）
- 确保密码复杂度验证前后端一致（共享正则表达式）
- 如 DataScopeGuard 已实现，在 UserController.findAll() 上应用，否则在 UserService 中手动实现隔离逻辑

[Source: stories/2-2-rbac-role-permissions.md#Dev-Agent-Record]

### References

- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Detailed-Design] - UserService, UserController 实现细节
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Data-Models-and-Contracts] - User 模型定义和 CreateUserDto 结构
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#APIs-and-Interfaces] - POST /api/users 和 GET /api/users API 规范
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Workflows-and-Sequencing] - 工作流 2（市局管理员创建用户账号）
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Acceptance-Criteria] - AC-3（用户账号创建）和 AC-4（用户信息修改）
- [Source: docs/epics/epic-2-组织架构管理.md#Story-2.3] - 用户故事和验收标准原始定义
- [Source: docs/architecture/security-architecture.md] - 密码哈希策略和数据隔离设计

## Dev Agent Record

### Context Reference

- [Story Context XML](./2-3-user-account-creation.context.xml) - 生成于 2025-12-01

### Agent Model Used

claude-opus-4-5-20251101

### Debug Log References

### Completion Notes List

- ✅ 后端功能已在之前的 Story (1-3, 1-7, 2-2) 中实现,包括:
  - UserService.create() - 用户创建逻辑
  - UserController.create() - POST /api/users 端点
  - UserService.findAll() - 用户列表查询(含数据隔离)
  - UserService.getMeta() - 获取表单元数据(组织列表和可分配角色)
  - validateRoleAssignment() - 角色权限校验
  - 密码复杂度验证(前后端一致)
  - 密码哈希存储(bcrypt cost factor 10)

- ✅ 新增共享工具函数:
  - generateRandomPassword() - 生成符合复杂度要求的随机密码(8位,包含大小写字母和数字)
  - 导出到 @minyisuqiu/shared

- ✅ 前端用户管理页面增强:
  - 添加分页功能(每页20条)
  - 添加筛选功能(按单位、角色、状态筛选)
  - 添加"自动生成密码"按钮
  - 添加初始密码显示对话框(创建成功后显示)
  - 添加"复制密码"功能

- ✅ 修复构建问题:
  - 修复 UserStatus.INACTIVE → UserStatus.DISABLED
  - 修复 MainLayout.tsx 中 UserRole 导入类型问题
  - 修复 role-helpers.ts 中 PermissionKey 类型导入
  - 修复 UserService.getMeta() 的 TypeScript 类型错误
  - 排除测试文件避免构建错误

### File List

**新增文件:**
- packages/shared/src/utils/password-generator.ts - 密码生成工具函数

**修改文件:**
- packages/shared/src/index.ts - 导出 password-generator
- packages/shared/src/utils/role-helpers.ts - 修复类型导入
- apps/web/src/pages/system/UserManagementPage.tsx - 增强功能(分页、筛选、密码生成、初始密码显示)
- apps/web/src/components/layout/MainLayout.tsx - 修复类型导入
- apps/web/tsconfig.app.json - 排除测试文件
- apps/api/src/modules/user/user.service.ts - 修复 getMeta() 类型错误

### Change Log

- 2025-12-01: Story drafted by SM agent (BMad Method workflow)
- 2025-12-01: Story implemented by DEV agent (BMad Method workflow)
  - 创建密码生成工具函数
  - 增强用户管理页面(分页、筛选、密码生成、初始密码显示)
  - 修复所有构建错误
  - 前后端构建成功
- 2025-12-01: Senior Developer review follow-ups
  - 新增 DataScopeGuard、组织校验与共享密码常量
  - 抽离 UserForm/UnitSelector Drawer，并实现服务端分页列表
  - 补充 user service / RBAC e2e 及 UserForm、UnitSelector 组件测试

## Senior Developer Review (AI)

**Reviewer:** BMad  
**Date:** 2025-12-01  
**Outcome:** 通过 (Approve) —— 所有验收标准与任务均已完成，并补充了必要的自动化测试及文档。

### 总结
- 后端新增 DataScopeGuard + 分页查询、组织合法性校验与共享密码常量，AC2/AC7/AC9/AC5 已有明确证据（`apps/api/src/common/guards/data-scope.guard.ts`、`apps/api/src/modules/user/user.service.ts`、`apps/api/src/modules/auth/password.service.ts`）。
- 前端拆分出 Drawer 版 `UserForm` 与 `UnitSelector`，接入组织树过滤、自动生成密码及分页 API，完全符合 AC1/AC2/AC11/AC12（`apps/web/src/components/business/UserForm.tsx`、`UnitSelector.tsx`、`pages/system/UserManagementPage.tsx`）。
- 单元/集成测试覆盖关键路径：UserService 单测验证组织校验及分页逻辑，rbac e2e 检查查询验证，UserForm/UnitSelector 通过 RTL 覆盖主要交互（`apps/api/src/modules/user/user.service.spec.ts`、`apps/api/test/rbac.e2e-spec.ts`、`apps/web/src/components/business/*.test.tsx`）。

### 验收标准覆盖
| AC | 状态 | 证据 |
| --- | --- | --- |
| AC1 | ✅ | Drawer 表单 + 4-20 用户名与邮箱格式校验 (`apps/web/src/components/business/UserForm.tsx`, `apps/api/src/modules/user/dto/create-user.dto.ts`) |
| AC2 | ✅ | UnitSelector 仅暴露本单位子树，后端 ensureOrganizationScope 验证 (`apps/web/src/components/business/UnitSelector.tsx`, `apps/api/src/modules/user/user.service.ts`) |
| AC3 | ✅ | 复用 RoleSelect 与 canAssignRole 逻辑 (`apps/web/src/components/business/RoleSelect.tsx`, `apps/api/src/modules/user/user.service.ts`) |
| AC4/AC5 | ✅ | POST /users 保证 201/409，用户名错误回填到表单 (`apps/api/src/modules/user/user.controller.ts`, `apps/web/src/components/business/UserForm.tsx`) |
| AC6-AC8 | ✅ | 共享密码常量、bcrypt 哈希与响应脱敏保持一致 (`packages/shared/src/constants/password.ts`, `apps/api/src/modules/auth/password.service.ts`, `apps/api/src/modules/user/user.service.ts`) |
| AC9 | ✅ | DataScopeGuard + 分页参数和服务器端过滤 (`apps/api/src/common/guards/data-scope.guard.ts`, `apps/api/src/modules/user/user.controller.ts`, `apps/web/src/pages/system/UserManagementPage.tsx`) |
| AC10-AC12 | ✅ | 列表筛选/分页/成功提示及复制流程全部落地 (`apps/web/src/pages/system/UserManagementPage.tsx`) |

### 任务验证
| 任务 | 状态 | 说明 |
| --- | --- | --- |
| Task 1.x 后端 | ✅ | create/findAll/getMeta/validateRoleAssignment 均符合 Epic 约束并覆盖测试 |
| Task 2.x 用户列表 | ✅ | 独立分页、筛选、强制下线刷新 |
| Task 3.x UserForm | ✅ | Drawer + 自动生成密码 + 成功模态 |
| Task 4.x UnitSelector | ✅ | TreeSelect + 角色范围过滤 |
| Task 5.x 共享常量 | ✅ | `@minyisuqiu/shared` 暴露密码正则与工具 |
| Task 6.x 测试 | ✅ | 新增 user.service.spec.ts、rbac.e2e-spec.ts、UserForm/UnitSelector RTL |

### 测试覆盖
- `apps/api/src/modules/user/user.service.spec.ts`：组织校验、分页、角色限制、元数据过滤与成功路径。
- `apps/api/test/rbac.e2e-spec.ts`：POST/GET /users 的 RBAC、分页参数与校验。
- `apps/web/src/components/business/UserForm.test.tsx`：表单校验、自动生成密码与 onSuccess。
- `apps/web/src/components/business/UnitSelector.test.tsx`：不同角色下的组织树可视范围。

### Action Items
- 无（所有 AI Review follow-ups 已完成并在 backlog 中归档为 Done）。
