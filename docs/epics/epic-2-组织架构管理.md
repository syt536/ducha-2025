# Epic 2: 组织架构管理

**Epic目标：** 实现多层级组织架构和基于角色的权限管理体系，支持数据隔离。

**业务价值：** 市局可管理所有单位和用户，分县局只能操作本单位数据，确保数据安全和权限合规。

**覆盖FR:** FR8-FR18

---

## Story 2.1: 组织架构数据模型与树形结构

**用户故事：**
作为系统管理员，
我想创建和管理多层级组织架构（市局→分县局/交警/支队/移交部门），
以便反映真实的公安组织结构。

**验收标准：**

**Given** 系统管理员登录系统
**When** 进入"组织管理"页面
**Then** 显示组织树形结构，市局为根节点
**And** 支持展开/折叠子节点
**And** 显示每个单位的名称、类型、状态

**Given** 点击"新建部门"按钮
**When** 填写部门名称、类型（分县局/交警/支队/移交部门）、上级部门
**Then** 创建成功并显示在组织树中
**And** 自动生成部门编码（code）

**Prerequisites:** Story 1.2

**技术细节：**
- organizations表自关联（parentId → id）
- 类型枚举：CITY, DISTRICT, TRAFFIC, SPECIAL_UNIT, TRANSFER
- 前端使用Ant Design Tree组件
- API: GET /api/organizations, POST /api/organizations

**UX交互细节：**
- 组织树采用左侧边栏展示（UX Design 第295-306行）
- 单位类型用不同图标区分
- 支持拖拽调整层级关系（可选功能）
- 新建部门弹窗使用Modal

---

## Story 2.2: RBAC角色定义与权限矩阵

**用户故事：**
作为系统管理员，
我想为用户分配角色并自动赋予对应权限，
以便不同岗位用户只能访问其权限范围的功能。

**验收标准：**

**Given** 系统预定义6种角色
**When** 创建用户时选择角色
**Then** 该用户自动获得对应权限：
- SYSTEM_ADMIN：全局所有功能
- CITY_ADMIN：市局所有业务功能 + 账号管理
- CITY_OPERATOR：投诉管理流程，无账号管理
- DISTRICT_ADMIN：本单位所有功能 + 本单位账号管理
- DISTRICT_OPERATOR：本单位投诉办理
- TRANSFER_OPERATOR：移交业务办理

**Given** DISTRICT_OPERATOR用户登录
**When** 尝试访问"账号管理"菜单
**Then** 菜单不显示（前端权限）
**And** 直接访问URL返回403（后端权限）

**Prerequisites:** Story 2.1

**技术细节：**
- User表包含roles字段（数组类型）
- 使用NestJS RolesGuard + @Roles装饰器
- 前端路由守卫检查权限
- 权限矩阵参考architecture.md第699-720行

---

## Story 2.3: 用户账号创建与管理

**用户故事：**
作为系统管理员或分县局管理员，
我想创建和管理用户账号，
以便让工作人员使用系统。

**验收标准：**

**Given** 系统管理员或分县局管理员登录
**When** 进入"账号管理"页面并点击"新建用户"
**Then** 显示用户创建表单，包含：
- 用户名（唯一）
- 真实姓名
- 所属部门（下拉选择）
- 角色（多选）
- 手机号（可选）
- 邮箱（可选）
- 初始密码（自动生成或手动输入）

**And** 提交后创建成功

**Given** 分县局管理员创建用户
**When** 选择所属部门
**Then** 只能选择本单位及其子部门
**And** 不能选择其他分县局或市局

**Prerequisites:** Story 2.2

**技术细节：**
- API: POST /api/users, GET /api/users, PUT /api/users/:id, DELETE /api/users/:id
- 密码自动生成使用uuid前8位
- 数据隔离：分县局管理员只能管理本单位用户

**UX交互细节：**
- 用户列表采用Table组件（支持搜索、筛选）
- 创建/编辑表单使用Drawer（右侧滑出）
- 初始密码显示并支持复制到剪贴板

---

## Story 2.4: 用户信息修改与禁用

**用户故事：**
作为管理员，
我想修改用户信息或禁用用户账号，
以便处理人员调动或离职。

**验收标准：**

**Given** 管理员在用户列表中
**When** 点击某用户的"编辑"按钮
**Then** 显示编辑表单（与创建表单类似）
**And** 可修改真实姓名、角色、手机号、邮箱
**And** 不可修改用户名、所属部门（如需修改需删除重建）

**Given** 点击"禁用"按钮
**When** 确认操作
**Then** 用户状态改为DISABLED
**And** 该用户无法登录
**And** 该用户的活跃会话被清除

**Given** 点击"启用"按钮
**Then** 用户状态改为ACTIVE
**And** 该用户可以正常登录

**Prerequisites:** Story 2.3

**技术细节：**
- User.status枚举：ACTIVE, DISABLED
- 禁用用户时调用强制下线逻辑（复用Story 1.7）
- 删除操作需二次确认

---

## Story 2.5: 密码重置功能

**用户故事：**
作为管理员，
我想重置用户密码，
以便帮助忘记密码的用户。

**验收标准：**

**Given** 管理员在用户列表中
**When** 点击某用户的"重置密码"按钮
**Then** 显示确认对话框
**And** 确认后生成新密码（随机8位）
**And** 显示新密码并支持复制
**And** 提示"请将新密码告知用户"

**Given** 用户使用新密码登录
**When** 首次登录成功
**Then** 提示"建议修改密码"（可选实现）

**Prerequisites:** Story 2.3

**技术细节：**
- API: PUT /api/users/:id/reset-password
- 返回明文密码（仅此一次，不存储）
- 记录审计日志

---

## Story 2.6: 数据隔离中间件实现

**用户故事：**
作为开发团队，
我想实现数据隔离中间件，
以便分县局用户只能访问本单位相关数据。

**验收标准：**

**Given** 分县局用户登录并访问投诉列表API
**When** 后端查询数据库
**Then** 自动添加过滤条件：
- assignedOrgId = 用户所属组织ID 或
- transferredOrgId = 用户所属组织ID

**And** 只返回本单位相关投诉

**Given** 市局用户访问相同API
**When** 后端查询数据库
**Then** 不添加组织过滤条件
**And** 返回全局所有投诉

**Prerequisites:** Story 2.2

**技术细节：**
- 实现TenantInterceptor（architecture.md第512-530行）
- 在请求上下文中注入租户信息（userId, organizationId, organizationType, roles）
- Service层查询时根据租户类型添加过滤条件
- 使用@CurrentTenant()装饰器获取租户上下文

---

## Story 2.7: 部门停用与数据保留

**用户故事：**
作为系统管理员，
我想停用部门但保留历史数据，
以便应对组织架构调整。

**验收标准：**

**Given** 系统管理员在组织管理页面
**When** 点击某部门的"停用"按钮
**Then** 该部门状态改为DISABLED
**And** 该部门不再出现在派发单位选择列表中
**And** 该部门的历史投诉数据仍可查看
**And** 该部门的用户无法登录

**Given** 停用的部门
**When** 点击"启用"按钮
**Then** 部门恢复ACTIVE状态
**And** 重新出现在派发列表中

**Prerequisites:** Story 2.1

**技术细节：**
- Organization.status枚举：ACTIVE, DISABLED
- 查询时过滤status=ACTIVE的部门
- 停用部门时同时禁用该部门的所有用户

---
