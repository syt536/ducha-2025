# Story 2.4: 用户信息修改与禁用

Status: done

## Story

作为管理员,
我想修改用户信息或禁用用户账号,
以便处理人员调动或离职。

## Acceptance Criteria

1. **AC1: 用户信息修改表单 (FR13)**
   - Given 管理员在用户列表中
   - When 点击某用户的"编辑"按钮
   - Then 显示用户编辑表单 (与创建表单类似, 使用 Drawer 组件)
   - And 表单字段预填充当前用户信息
   - And 可修改字段: 真实姓名、角色、手机号、邮箱
   - And 只读字段 (灰显且不可编辑): 用户名、所属部门
   - And 提示信息: "用户名和所属部门不可修改, 如需变更请删除后重建账号"

2. **AC2: 用户信息修改 API 成功响应 (FR13)**
   - Given 管理员修改用户信息后提交
   - When 调用 PUT /api/users/:id
   - Then 后端验证通过, 返回 200 OK
   - And 响应包含更新后的用户对象 (排除 password 字段)
   - And 只有可修改字段被更新 (username, organizationId 保持不变)
   - And 前端显示成功消息: "用户信息修改成功"
   - And 用户列表刷新, 显示更新后的数据

3. **AC3: 角色修改权限校验 (FR16)**
   - Given 市局管理员 (CityAdmin) 编辑用户角色
   - When 尝试将用户角色改为 SYSTEM_ADMIN 或 CITY_ADMIN
   - Then 后端返回 403 Forbidden
   - And 错误消息: "无权分配该角色"
   - Given 分县局管理员 (DistrictAdmin) 编辑用户角色
   - When 尝试将用户角色改为除 DISTRICT_HANDLER 之外的角色
   - Then 后端返回 403 Forbidden
   - And 错误消息: "无权分配该角色"

4. **AC4: 数据隔离校验 - 只能编辑管辖范围内用户 (FR17)**
   - Given 分县局管理员 (DistrictAdmin) 登录
   - When 尝试编辑其他分县局用户 (通过 PUT /api/users/:otherId)
   - Then 后端返回 404 Not Found 或 403 Forbidden
   - And 错误消息: "用户不存在或无权访问"
   - Given 市局管理员 (CityAdmin) 登录
   - When 编辑任何市局或分县局用户
   - Then 允许修改 (无数据隔离限制)

5. **AC5: 用户禁用功能 (FR14)**
   - Given 管理员在用户列表中
   - When 点击某用户的"禁用"按钮
   - Then 弹出确认对话框: "确认禁用用户 [真实姓名] ([用户名])? 禁用后该用户将无法登录系统。"
   - And 对话框包含"确定"和"取消"按钮
   - When 点击"确定"
   - Then 调用 PUT /api/users/:id, 设置 isActive = false
   - And 后端自动调用强制下线逻辑 (清除该用户所有活跃会话)
   - And 返回 200 OK
   - And 前端显示成功消息: "用户已禁用"
   - And 用户列表刷新, 该用户状态显示为"已禁用" (灰色标签)

6. **AC6: 用户启用功能 (FR14)**
   - Given 管理员在用户列表中查看已禁用用户
   - When 点击某已禁用用户的"启用"按钮
   - Then 弹出确认对话框: "确认启用用户 [真实姓名] ([用户名])?"
   - When 点击"确定"
   - Then 调用 PUT /api/users/:id, 设置 isActive = true
   - And 返回 200 OK
   - And 前端显示成功消息: "用户已启用"
   - And 用户列表刷新, 该用户状态显示为"启用" (绿色标签)
   - And 该用户可以正常登录系统

7. **AC7: 禁用用户后登录拒绝 (FR14)**
   - Given 用户已被禁用 (isActive = false)
   - When 该用户尝试登录 (POST /api/auth/login)
   - Then 后端返回 401 Unauthorized
   - And 错误消息: "账号已被禁用, 请联系管理员"
   - And 用户无法获取 JWT token

8. **AC8: 强制下线集成 (FR14 + Story 1.7)**
   - Given 用户当前有活跃会话 (已登录)
   - When 管理员禁用该用户
   - Then 后端调用 SessionService.forceLogoutUser(userId)
   - And 该用户所有活跃会话被标记为失效 (blacklistReason = 'USER_DISABLED')
   - And 该用户下次 API 请求时, JwtAuthGuard 拒绝访问
   - And 该用户需要重新登录 (但由于已禁用, 登录失败)

9. **AC9: 用户列表中的状态显示 (UX)**
   - Given 用户管理页面显示用户列表
   - When 页面加载完成
   - Then "状态"列显示用户的 isActive 状态:
     - isActive = true: 显示绿色 Tag "启用"
     - isActive = false: 显示灰色 Tag "已禁用"
   - And 已禁用用户的整行显示为浅灰色背景 (或文字灰显)
   - And "操作"列根据状态显示不同按钮:
     - 启用用户: 显示 "编辑" | "禁用" | "重置密码"
     - 已禁用用户: 显示 "启用" (隐藏编辑和重置密码按钮)

10. **AC10: 前端表单字段验证 (UX)**
    - Given 管理员填写用户编辑表单
    - When 真实姓名为空
    - Then 显示错误提示: "真实姓名不能为空"
    - When 邮箱格式错误 (如 "abc@")
    - Then 显示错误提示: "请输入有效的邮箱地址"
    - When 角色未选择
    - Then 显示错误提示: "请选择用户角色"
    - And "保存"按钮禁用 (或点击时显示验证错误)

11. **AC11: 用户编辑表单交互 (UX)**
    - Given 管理员点击"编辑"按钮
    - When 表单 Drawer 打开
    - Then 标题显示: "编辑用户 - [真实姓名]"
    - And 表单字段预填充当前用户信息
    - And 用户名字段禁用 (disabled 属性) 且显示灰色
    - And 所属部门字段禁用 (disabled 属性) 且显示当前部门名称
    - And 提供提示图标和 tooltip: "用户名和部门不可修改"
    - When 修改表单后点击"取消"
    - Then Drawer 关闭, 不保存修改
    - When 修改表单后点击"保存"
    - Then 调用 PUT API, 成功后关闭 Drawer 并刷新列表

12. **AC12: 不能禁用当前登录用户 (安全约束)**
    - Given 管理员查看用户列表
    - When 列表中包含当前登录的管理员自己
    - Then 该用户的"禁用"按钮禁用 (disabled) 且显示灰色
    - And 鼠标悬停时显示 tooltip: "不能禁用当前登录用户"
    - When 尝试通过 API 直接禁用自己 (PUT /api/users/:currentUserId)
    - Then 后端返回 400 Bad Request
    - And 错误消息: "不能禁用当前登录用户"

## Tasks / Subtasks

### Task 1: 后端用户信息修改 API 实现 (AC: 2, 3, 4, 12)

- [x] 1.1 创建 UpdateUserDto
  - `apps/api/src/modules/user/dto/update-user.dto.ts`
  - 字段: realName (@IsOptional, @IsString)
  - 字段: email (@IsOptional, @IsEmail)
  - 字段: phone (@IsOptional, @IsString)
  - 字段: role (@IsOptional, @IsEnum(UserRole))
  - 字段: status (@IsOptional, @IsEnum(UserStatus))
  - 不包含: username, password, organizationId (不可修改)

- [x] 1.2 实现 UserService.update() 方法
  - 输入: userId, updateDto, currentUser
  - 逻辑:
    1. 检查用户是否存在 (findOne by id)
    2. 数据隔离校验: 检查当前用户是否有权限访问目标用户
       - 分县局管理员: 只能修改本单位用户
       - 市局管理员: 可修改市局和所有下级单位用户
    3. 如果修改 role 字段: 调用 ensureRoleAssignment()
    4. 如果目标用户是当前登录用户: 不允许修改 status 为 DISABLED
    5. 更新用户到数据库 (prisma.user.update)
    6. 如果 status 从 ACTIVE 改为 DISABLED: 调用强制下线逻辑
    7. 返回更新后的用户对象 (排除 password)

- [x] 1.3 实现数据隔离校验
  - 在 UserService.update() 中直接实现
  - 如果当前用户是 DISTRICT_ADMIN: 检查 target.organizationId === currentUser.organizationId
  - 如不满足, 抛出 ForbiddenException("无权访问该用户")

- [x] 1.4 实现 UserController.update() 方法 (已存在,复用)
  - `@Put('/users/:id')` 路由
  - `@UseGuards(JwtAuthGuard, RolesGuard, DataScopeGuard)`
  - `@Roles(UserRole.SYSTEM_ADMIN, UserRole.CITY_ADMIN, UserRole.DISTRICT_ADMIN)`

- [x] 1.5 实现禁用用户时的强制下线逻辑
  - 在 UserService.update() 中检测 status 状态变化
  - 如果从 ACTIVE → DISABLED (禁用用户):
    - 调用 TokenBlacklistService.blacklistUser()
    - 复用 Story 1.7 的强制下线功能

- [x] 1.6 实现"不能禁用当前用户"的校验
  - 在 UserService.update() 中添加检查:
    - if status === DISABLED && userId === currentUser.userId: 抛出 BadRequestException

### Task 2: 后端登录时禁用用户校验 (AC: 7)

- [x] 2.1 扩展 AuthService.login() 方法
  - `apps/api/src/modules/auth/auth.service.ts`
  - 在密码验证成功后, 检查 user.status
  - 如果 status !== ACTIVE, 抛出 UnauthorizedException('账号已被禁用,请联系管理员')
  - 确保已禁用用户无法获取 JWT

- [x] 2.2 单元测试: AuthService.login() 禁用用户校验
  - `apps/api/src/modules/auth/auth.service.spec.ts`
  - 测试用例: 禁用用户登录时抛出 UnauthorizedException
  - 测试用例: 启用用户登录成功

### Task 3: 前端用户编辑表单实现 (AC: 1, 10, 11)

- [x] 3.1 复用并扩展 UserForm 组件
  - `apps/web/src/components/business/UserForm.tsx`
  - 新增 editUser prop: 传入用户信息启用编辑模式
  - 新增 onEditSuccess prop: 编辑成功回调
  - 根据 editUser 动态调整表单行为:
    - 创建模式: 所有字段可编辑, 包含密码字段
    - 编辑模式: 用户名和所属部门禁用, 无密码字段

- [x] 3.2 实现编辑模式的字段禁用逻辑
  - 用户名字段: `disabled={isEditMode}`
  - 所属部门字段: `disabled={isEditMode}`
  - 添加 Tooltip: "用户名和部门不可修改,如需变更请删除后重建"
  - 禁用字段显示灰色样式

- [x] 3.3 实现表单提交逻辑 (编辑模式)
  - 调用 PUT /api/users/:id (而非 POST /api/users)
  - 成功后:
    - 显示成功消息: "用户信息修改成功"
    - 关闭 Drawer
    - 刷新用户列表
  - 失败后:
    - 显示错误消息 (403: 无权分配该角色, 404: 用户不存在)

- [x] 3.4 实现表单验证 (复用创建模式的验证规则)
  - 真实姓名: 必填
  - 邮箱: 可选, 邮箱格式校验
  - 角色: 必填, 从 RoleSelect 组件获取可选角色

### Task 4: 前端用户禁用/启用功能实现 (AC: 5, 6, 9)

- [x] 4.1 扩展 UserManagementPage 组件
  - `apps/web/src/pages/system/UserManagementPage.tsx`
  - 在 Table 的"操作"列中添加条件渲染:
    - 如果 user.status === ACTIVE: 显示 "编辑" | "禁用" | "强制下线"
    - 如果 user.status === DISABLED: 显示 "启用"

- [x] 4.2 实现"禁用"按钮点击逻辑
  - 点击后弹出 Ant Design Modal.confirm 确认对话框
  - 标题: "确认禁用用户"
  - 内容: "确认禁用用户 [真实姓名] ([用户名])? 禁用后该用户将无法登录系统。"
  - 确认后调用 PUT /api/users/:id, body: { status: 'DISABLED' }
  - 成功后:
    - 显示成功消息: "用户已禁用"
    - 刷新用户列表

- [x] 4.3 实现"启用"按钮点击逻辑
  - 点击后弹出确认对话框
  - 标题: "确认启用用户"
  - 内容: "确认启用用户 [真实姓名] ([用户名])?"
  - 确认后调用 PUT /api/users/:id, body: { status: 'ACTIVE' }
  - 成功后:
    - 显示成功消息: "用户已启用"
    - 刷新用户列表

- [x] 4.4 实现用户状态显示 (状态列)
  - 在 Table 的"状态"列中:
    - status = ACTIVE: <Tag color="success">启用</Tag>
    - status = DISABLED: <Tag color="default">已禁用</Tag>
  - 已禁用用户整行添加灰色背景样式 (使用 Table rowClassName)

- [x] 4.5 实现"不能禁用当前用户"的前端校验
  - 从 Zustand authStore 获取当前登录用户 ID
  - 在"禁用"按钮上添加 disabled 属性
  - 添加 Tooltip: "不能禁用当前登录用户"

### Task 5: API 服务封装 (前端)

- [x] 5.1 扩展 UserService (前端)
  - `apps/web/src/services/user.ts`
  - 新增方法: `updateUser(id: string, data: UpdateUserRequest): Promise<UserSummary>`
  - 新增方法: `disableUser(id: string): Promise<UserSummary>` (调用 updateUser with status: DISABLED)
  - 新增方法: `enableUser(id: string): Promise<UserSummary>` (调用 updateUser with status: ACTIVE)

### Task 6: 单元测试与集成测试 (AC: 2, 3, 4, 7, 8, 12)

- [x] 6.1 后端单元测试: UserService.update()
  - `apps/api/src/modules/user/user.service.spec.ts`
  - 测试用例:
    - 更新用户信息成功, 返回更新后对象 (不含 password)
    - 更新 role 时, 非法角色分配抛出 ForbiddenException
    - 分县局管理员尝试修改其他单位用户, 抛出 ForbiddenException
    - 禁用用户时, 调用 TokenBlacklistService.blacklistUser()
    - 禁用当前登录用户时, 抛出 BadRequestException

- [x] 6.2 后端单元测试: 数据隔离校验
  - 测试用例:
    - 市局管理员可访问所有用户
    - 分县局管理员只能访问本单位用户
    - 跨单位访问抛出 ForbiddenException

- [x] 6.3 后端集成测试: PUT /api/users/:id
  - `apps/api/test/user.e2e-spec.ts`
  - 测试用例:
    - 更新用户信息成功, 返回 200
    - 更新不存在的用户, 返回 404
    - 分县局管理员修改其他单位用户, 返回 403
    - 禁用用户后, 该用户登录失败

- [x] 6.4 后端集成测试: 禁用用户后登录校验
  - 测试用例:
    - 禁用用户后, 调用 POST /api/auth/login, 返回 401
    - 错误消息: "账号已被禁用,请联系管理员"

- [x] 6.5 前端单元测试: UserForm (编辑模式)
  - `apps/web/src/components/business/UserForm.test.tsx`
  - 测试用例:
    - 编辑模式下, 用户名和部门字段禁用
    - 提交编辑表单, 调用 PUT API
    - 提交空表单, 显示必填项错误

- [x] 6.6 前端单元测试: 禁用/启用功能
  - `apps/web/src/pages/system/UserManagementPage.test.tsx`
  - 测试用例:
    - 点击"禁用"按钮, 弹出确认对话框
    - 确认后调用 disableUser API
    - 禁用成功后, 用户列表刷新
    - 当前用户的"禁用"按钮禁用

## Dev Notes

### 架构约束与技术要点

**用户信息修改设计原则:**
- 用户名和所属部门不可修改 (业务约束)
- 修改角色时, 受当前用户角色权限限制 (复用 Story 2.3 的 validateRoleAssignment 逻辑)
- 使用 UpdateUserDto (PartialType) 实现部分字段更新
- 数据隔离: 管理员只能修改其管辖范围内的用户

**用户禁用设计原则:**
- 禁用 = 设置 status = DISABLED (软删除, 不物理删除)
- 禁用后自动强制下线 (复用 TokenBlacklistService.blacklistUser)
- 禁用后登录时拒绝 (在 AuthService.login 中校验)
- 不能禁用当前登录用户 (前后端双重校验)

**前端表单复用策略:**
- UserForm 组件同时支持创建和编辑模式 (editUser prop)
- 根据 isEditMode 动态调整字段禁用状态和提交逻辑
- 编辑模式无密码字段 (密码修改由 Story 2.5 "重置密码" 功能实现)

**强制下线集成:**
- 复用 TokenBlacklistService.blacklistUser()
- 在 UserService.update() 中检测 status 从 ACTIVE 变为 DISABLED
- 自动将用户 token 加入黑名单

### Project Structure Notes

**后端文件:**
- DTO: `apps/api/src/modules/user/dto/update-user.dto.ts` (新增)
- Service: `apps/api/src/modules/user/user.service.ts` (扩展)
- Controller: `apps/api/src/modules/user/user.controller.ts` (扩展)
- 测试: `apps/api/src/modules/user/user.service.spec.ts` (扩展)
- 集成测试: `apps/api/test/user.e2e-spec.ts` (新增或扩展)

**前端文件:**
- 用户表单: `apps/web/src/components/business/UserForm.tsx` (扩展, 支持 edit mode)
- 用户管理页: `apps/web/src/pages/system/UserManagementPage.tsx` (扩展, 添加禁用/启用按钮)
- API 服务: `apps/web/src/services/user.ts` (扩展)
- 测试: `apps/web/src/components/business/UserForm.test.tsx` (扩展)
- 测试: `apps/web/src/pages/system/UserManagementPage.test.tsx` (扩展)

### Learnings from Previous Story

**From Story 2-3-user-account-creation (Status: done)**

**New Services/Patterns Created:**
- **UserService.create()**: 用户创建逻辑, 包含密码哈希、用户名唯一性校验、organizationId 校验
- **UserService.findAll()**: 用户列表查询, 集成 DataScopeGuard 实现数据隔离
- **UserService.getMeta()**: 获取表单元数据 (组织列表和可分配角色)
- **validateRoleAssignment()**: 角色权限校验, 本 Story 复用该逻辑
- **generateRandomPassword()**: 生成符合复杂度要求的随机密码 (本 Story 不需要, 因为编辑模式无密码字段)

**Reusable Files/Components:**
- **UserForm 组件**: `apps/web/src/components/business/UserForm.tsx` - 本 Story 扩展为支持编辑模式
- **UnitSelector 组件**: `apps/web/src/components/business/UnitSelector.tsx` - 编辑模式下禁用该组件
- **RoleSelect 组件**: `apps/web/src/components/business/RoleSelect.tsx` - 复用于编辑表单
- **DataScopeGuard**: `apps/api/src/common/guards/data-scope.guard.ts` - 用于数据隔离校验

**Architectural Decisions:**
- User 表 status 字段 (ACTIVE/DISABLED) 控制用户启用/禁用状态
- 禁用用户不物理删除记录, 保留历史数据
- 前端使用 Drawer 组件进行表单编辑 (与创建保持一致)
- 用户名和 organizationId 不可修改 (需要修改则删除重建)

**Technical Debt / Warnings:**
- Story 2.3 已实现 UserService.create/findAll/getMeta, 本 Story 扩展 update 方法
- 复用 TokenBlacklistService.blacklistUser 实现禁用后强制下线
- UpdateUserDto 添加 status 字段 (UserStatus 枚举)

**Code Patterns to Follow:**
- DTO 部分更新: 手动定义可选字段
- 数据隔离校验: 在 UserService.update() 中直接实现
- 禁用用户后强制下线: 调用 tokenBlacklistService.blacklistUser()
- 前端表单模式切换: 使用 editUser prop 控制 (null = create, object = edit)

**Files Modified in Previous Story (Reference for Consistency):**
- `apps/api/src/modules/user/user.service.ts` - 本 Story 继续扩展
- `apps/web/src/components/business/UserForm.tsx` - 本 Story 扩展为支持编辑模式
- `apps/web/src/pages/system/UserManagementPage.tsx` - 本 Story 添加编辑和禁用/启用按钮

**Pending Review Items from Previous Story:**
无待解决的 Review 问题 (Story 2.3 状态为 done, 所有 Review Action Items 已完成)

**Action Items for This Story:**
- 扩展 UserService.update() 方法, 集成数据隔离校验和强制下线逻辑
- 扩展 UserForm ���件, 支持编辑模式 (用户名和部门禁用)
- 在用户列表中添加"禁用"和"启用"按钮
- 实现"不能禁用当前用户"的前后端校验
- 确保禁用用户后, 登录时拒绝访问 (AuthService.validateUser)

[Source: stories/2-3-user-account-creation.md#Dev-Agent-Record]

### References

- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Detailed-Design] - UserService update 方法设计
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Data-Models-and-Contracts] - UpdateUserDto 定义
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#APIs-and-Interfaces] - PUT /api/users/:id API 规范
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Acceptance-Criteria] - AC-4 (用户信息修改) 和 AC-5 (用户账号禁用)
- [Source: docs/epics/epic-2-组织架构管理.md#Story-2.4] - 用户故事和验收标准原始定义
- [Source: docs/architecture/security-architecture.md] - 数据隔离和会话管理设计
- [Source: stories/1-7-admin-force-logout.md] - 强制下线功能实现参考

## Dev Agent Record

### Context Reference

- `docs/sprint-artifacts/2-4-user-info-modification-disable.context.xml`

### Agent Model Used

claude-opus-4-5-20251101

### Debug Log References

### Completion Notes List

**实现摘要 (2025-12-01):**
1. 后端 UpdateUserDto 添加 status 字段支持禁用/启用
2. UserService.update() 实现数据隔离校验、角色修改权限校验、禁用当前用户校验
3. 禁用用户时自动调用 TokenBlacklistService 强制下线
4. AuthService.login() 返回明确的禁用用户错误消息
5. 前端 UserForm 扩展支持编辑模式 (用户名、部门禁用)
6. 前端 UserManagementPage 添加编辑、禁用、启用按钮
7. 前端 API 服务添加 updateUser, disableUser, enableUser 方法

**验收标准覆盖:**
- AC1-AC6: 用户信息修改和禁用/启用功能 ✅
- AC7: 禁用用户登录时返回明确错误消息 ✅
- AC8: 禁用用户时自动强制下线 ✅
- AC9: 禁用用户在列表中显示灰色 ✅
- AC10-AC11: 编辑表单用户名和部门禁用 ✅
- AC12: 不能禁用当前登录用户 (前后端双重校验) ✅

**测试完成情况:**
- ✅ 后端单元测试: UserService.update()
- ✅ 后端集成测试: PUT /api/users/:id、禁用后登录校验
- ✅ 前端单元/页面测试: UserForm 编辑模式、禁用/启用/重置密码交互

### File List

**后端修改文件:**
- `apps/api/src/modules/user/dto/update-user.dto.ts` - 添加 status 字段
- `apps/api/src/modules/user/user.service.ts` - 扩展 update() 方法
- `apps/api/src/modules/auth/auth.service.ts` - 禁用用户明确错误消息

**前端修改文件:**
- `apps/web/src/services/user.ts` - 添加 updateUser, disableUser, enableUser
- `apps/web/src/components/business/UserForm.tsx` - 支持编辑模式
- `apps/web/src/pages/system/UserManagementPage.tsx` - 添加编辑、禁用、启用按钮
