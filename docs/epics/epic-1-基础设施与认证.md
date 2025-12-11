# Epic 1: 基础设施与认证

**Epic目标：** 建立项目技术基础、数据库架构和用户认证体系，使系统能够安全运行并支持用户登录。

**业务价值：** 为所有后续功能提供基础平台，确保系统安全可靠。

**覆盖FR：** FR1-FR7

---

## Story 1.1: 项目初始化与Monorepo架构搭建

**用户故事：**
作为开发团队，
我想建立Monorepo项目结构和开发环境，
以便前后端代码统一管理、类型共享。

**验收标准：**

**Given** 空白项目环境
**When** 执行项目初始化脚本
**Then** 创建完整的Monorepo结构，包含：
- apps/web（React + Vite前端）
- apps/api（NestJS后端）
- packages/shared（共享类型和工具）

**And** pnpm workspaces配置正确，依赖安装成功

**And** 前后端开发服务器可正常启动（web:5173, api:3000）

**Prerequisites:** 无

**技术细节：**
- 按照 architecture.md 第28-66行的初始化命令执行
- 使用 pnpm 9.x 作为包管理器
- TypeScript 5.x 配置共享
- 前端：Vite 6.x + React 18.3
- 后端：NestJS 10.x + Node.js 22 LTS

---

## Story 1.2: 数据库设计与Prisma初始化

**用户故事：**
作为开发团队，
我想设计完整的数据库Schema并初始化Prisma ORM，
以便支持所有业务数据的存储和查询。

**验收标准：**

**Given** PostgreSQL 16.x数据库服务运行
**When** 创建Prisma Schema并执行migrate
**Then** 生成以下核心数据表：
- users（用户表）
- organizations（组织架构表）
- complaints（投诉表）
- workflow_logs（工作流日志表）
- attachments（附件表）
- notifications（通知表）
- audit_logs（审计日志表）
- holidays（节假日表）

**And** Prisma Client自动生成TypeScript类型

**And** 数据库索引正确创建（按architecture.md第1360-1370行）

**Prerequisites:** Story 1.1

**技术细节：**
- 使用 architecture.md 第989-1242行定义的完整Schema
- 枚举类型：ComplaintStatus, Role, OrganizationType等
- 关系定义：一对多、多对多关系正确配置
- 字段映射：snake_case（数据库）↔ camelCase（Prisma）

---

## Story 1.3: JWT认证系统实现

**用户故事：**
作为系统用户，
我想使用账号密码登录系统并获得JWT令牌，
以便后续请求被系统识别和授权。

**验收标准：**

**Given** 用户在登录页面输入正确的用户名和密码
**When** 点击"登录"按钮
**Then** 系统验证密码（bcrypt.compare）
**And** 返回JWT Token（包含userId, roles, organizationId, exp）
**And** Token有效期为8小时
**And** 前端将Token存储到localStorage
**And** 自动跳转到工作台首页

**Given** 用户输入错误的密码
**When** 点击"登录"按钮
**Then** 返回错误提示"用户名或密码错误"
**And** 不返回Token
**And** 停留在登录页面

**Prerequisites:** Story 1.2

**技术细节：**
- 后端：NestJS JwtAuthGuard + JwtStrategy
- 密码加密：bcrypt（salt rounds = 10）
- JWT Secret从环境变量读取
- 登录API: POST /api/auth/login
- 响应格式：{ success: true, data: { accessToken, expiresIn } }

**UX交互细节：**
- 登录页面采用居中卡片布局（UX Design 第154行）
- 表单字段：用户名、密码、记住我（可选）
- 密码框支持显示/隐藏切换
- 登录按钮为主按钮（警务深蓝 #1E3A5F）
- 错误提示显示在表单下方（红色文字）
- 加载状态显示Loading图标

---

## Story 1.4: 会话管理与自动退出

**用户故事：**
作为系统用户，
我希望30分钟无操作后自动退出登录，
以便保护账号安全。

**验收标准：**

**Given** 用户已登录系统
**When** 30分钟内没有任何操作
**Then** 前端自动清除Token
**And** 跳转到登录页面
**And** 显示提示"会话已过期，请重新登录"

**Given** 用户在30分钟内有操作
**When** 执行任意API请求
**Then** 会话继续保持
**And** 不触发自动退出

**Prerequisites:** Story 1.3

**技术细节：**
- 前端使用Axios拦截器监听401响应
- 使用防抖技术避免频繁刷新计时器
- localStorage存储最后活动时间
- 页面加载时检查Token有效性

---

## Story 1.5: 密码复杂度验证

**用户故事：**
作为系统管理员，
我想强制要求用户密码满足复杂度要求，
以便提升系统安全性。

**验收标准：**

**Given** 管理员创建新用户或用户修改密码
**When** 输入的密码不符合复杂度要求（少于8位或缺少大小写字母/数字）
**Then** 系统拒绝保存
**And** 显示错误提示"密码必须至少8位，包含大小写字母和数字"

**Given** 输入的密码符合要求
**When** 提交表单
**Then** 密码加密存储（bcrypt hash）
**And** 保存成功

**Prerequisites:** Story 1.3

**技术细节：**
- 后端：class-validator装饰器验证
- 正则表达式：/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/
- 前端同步验证，减少无效请求

---

## Story 1.6: 登录日志记录

**用户故事：**
作为系统管理员，
我想查看所有用户的登录历史（成功/失败），
以便追溯异常登录行为。

**验收标准：**

**Given** 用户尝试登录（成功或失败）
**When** 登录请求完成
**Then** 系统记录以下信息到audit_logs表：
- 操作人（userId或username）
- 操作时间（timestamp）
- 操作结果（成功/失败）
- IP地址
- User-Agent

**And** 管理员可以在审计日志页面查询登录记录

**Prerequisites:** Story 1.3

**技术细节：**
- 使用AuditService统一记录
- IP地址从request.ip获取
- User-Agent从request.headers获取
- 日志保留6个月（按FR91要求）

---

## Story 1.7: 管理员强制下线功能

**用户故事：**
作为系统管理员，
我想强制指定用户下线，
以便处理账号异常或安全事件。

**验收标准：**

**Given** 管理员在用户管理页面
**When** 点击某用户的"强制下线"按钮
**Then** 系统清除该用户的所有活跃会话
**And** 该用户的下一个API请求返回401
**And** 该用户被自动跳转到登录页面

**Given** 被强制下线的用户
**When** 尝试重新登录
**Then** 可以正常登录（如果账号未被禁用）

**Prerequisites:** Story 1.3, Story 1.6

**技术细节：**
- 后端维护活跃Token列表（Redis或内存）
- 强制下线时将Token加入黑名单
- JwtAuthGuard检查黑名单
- API: PUT /api/users/:id/force-logout

---
