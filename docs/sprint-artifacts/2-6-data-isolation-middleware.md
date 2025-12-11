# Story 2.6: 数据隔离中间件实现

Status: done

## Story

作为开发团队,
我想实现数据隔离中间件,
以便分县局用户只能访问本单位相关数据。

## Acceptance Criteria

1. **AC1: 分县局用户查询投诉列表时自动过滤 (FR17)**
   - Given 分县局用户 (DistrictHandler 或 DistrictAdmin) 登录
   - When 访问投诉列表 API (GET /api/complaints)
   - Then 后端自动添加过滤条件: `WHERE assignedOrgId = 用户所属组织ID`
   - And 只返回分配给本单位的投诉数据
   - And 无法通过手动传入其他 organizationId 参数绕过隔离

2. **AC2: 市局用户全局数据访问 (FR18)**
   - Given 市局用户 (CityAdmin 或 CityOperator) 登录
   - When 访问投诉列表 API (GET /api/complaints)
   - Then 后端不添加 organizationId 过滤条件
   - And 返回所有投诉数据 (包括所有分县局的投诉)
   - And 可以按 organizationId 筛选特定单位的投诉 (可选过滤)

3. **AC3: 系统管理员全局访问 (安全)**
   - Given 系统管理员 (SystemAdmin) 登录
   - When 访问任何 API
   - Then 不受数据隔离限制, 可访问全部数据

4. **AC4: 移交部门用户数据隔离 (FR17扩展)**
   - Given 移交部门经办人 (TransferHandler) 登录
   - When 访问投诉列表 API
   - Then 后端自动添加过滤条件: `WHERE transferredOrgId = 用户所属组织ID`
   - And 只返回移交给该部门的投诉数据

5. **AC5: 租户上下文注入 (技术实现)**
   - Given 任意已认证用户发起请求
   - When 请求通过 TenantInterceptor 中间件
   - Then 请求上下文中注入租户信息: `{ userId, organizationId, organizationType, roles }`
   - And Service 层可通过 `@CurrentTenant()` 装饰器获取租户上下文

6. **AC6: DataScopeGuard 守卫实现 (技术实现)**
   - Given Controller 方法标注 `@UseGuards(DataScopeGuard)`
   - When 请求到达该方法
   - Then DataScopeGuard 根据用户角色决定是否注入数据隔离条件
   - And 分县局/移交部门角色: 注入 organizationId 过滤条件
   - And 市局/系统管理员角色: 不注入过滤条件

7. **AC7: 数据隔离越权访问防护 (安全测试)**
   - Given 分县局 A 的用户登录
   - When 尝试访问分县局 B 的投诉详情 (GET /api/complaints/:id)
   - Then 后端返回 404 Not Found 或 403 Forbidden
   - And 无法看到其他单位的投诉详情

8. **AC8: 数据隔离不影响组织/用户管理 (边界条件)**
   - Given 分县局管理员 (DistrictAdmin) 登录
   - When 访问用户管理 API (GET /api/users)
   - Then 数据隔离应用于用户列表: 只返回本单位用户
   - When 访问组织管理 API (GET /api/organizations)
   - Then 返回完整组织树 (用于单位选择器展示)

## Tasks / Subtasks

### Task 1: 实现 TenantContext 类型与装饰器 (AC: 5)

- [x] 1.1 创建 TenantContext 类型定义
  - `packages/shared/src/types/tenant.ts`
  - 字段: userId (string), organizationId (string), organizationType (OrganizationType), roles (UserRole[])
  - 导出供前后端共享使用

- [x] 1.2 实现 @CurrentTenant() 参数装饰器
  - `apps/api/src/common/decorators/current-tenant.decorator.ts`
  - 从请求上下文中提取租户信息
  - 使用 `createParamDecorator` 创建

### Task 2: 实现 TenantInterceptor 中间件 (AC: 5)

- [x] 2.1 创建 TenantInterceptor
  - `apps/api/src/common/interceptors/tenant.interceptor.ts`
  - 在请求处理前从 JWT 中提取用户信息
  - 查询用户的组织信息和角色
  - 将 TenantContext 注入到 request 对象

- [x] 2.2 全局注册 TenantInterceptor
  - `apps/api/src/app.module.ts`
  - 使用 `APP_INTERCEPTOR` 提供者全局注册
  - 确保在 JwtAuthGuard 之后执行

### Task 3: 实现 DataScopeGuard 守卫 (AC: 6)

- [x] 3.1 创建 DataScopeGuard
  - `apps/api/src/common/guards/data-scope.guard.ts`
  - 根据用户角色判断是否需要数据隔离
  - 市局/系统管理员角色: 允许全局访问
  - 分县局角色: 记录需要按 assignedOrgId 过滤
  - 移交部门角色: 记录需要按 transferredOrgId 过滤

- [x] 3.2 创建 @DataScope() 装饰器
  - `apps/api/src/common/decorators/data-scope.decorator.ts`
  - 用于标记需要数据隔离的 Controller 方法
  - 支持配置隔离策略: { field: 'assignedOrgId' | 'transferredOrgId' | 'organizationId' }

### Task 4: Service 层数据隔离实现 (AC: 1, 2, 3, 4)

- [x] 4.1 创建 DataScopeService 辅助服务
  - `apps/api/src/common/services/data-scope.service.ts`
  - 方法: `buildWhereClause(tenant: TenantContext, baseWhere: object, field?: string): object`
  - 根据租户角色构建 Prisma WHERE 条件
  - 市局/系统管理员: 返回原始 WHERE 条件
  - 分县局: 添加 `{ [field]: tenant.organizationId }` 条件
  - 移交部门: 添加 `{ transferredOrgId: tenant.organizationId }` 条件

- [x] 4.2 扩展 UserService 支持数据隔离
  - `apps/api/src/modules/user/user.service.ts`
  - findAll() 方法: 分县局管理员只能查询本单位用户
  - 复用 DataScopeService.buildWhereClause()

- [x] 4.3 创建 ComplaintService 基础框架 (为 Epic 3 准备)
  - `apps/api/src/modules/complaint/complaint.service.ts`
  - findAll() 方法预留数据隔离逻辑
  - 集成 DataScopeService

### Task 5: 单元测试 (AC: 1-8)

- [x] 5.1 TenantInterceptor 单元测试
  - `apps/api/src/common/interceptors/tenant.interceptor.spec.ts`
  - 测试租户信息正确注入
  - 测试未认证用户处理

- [x] 5.2 DataScopeGuard 单元测试
  - `apps/api/src/common/guards/data-scope.guard.spec.ts`
  - 测试市局角色: 不注入隔离条件
  - 测试分县局角色: 注入 assignedOrgId 条件
  - 测试移交部门角色: 注入 transferredOrgId 条件
  - 测试系统管理员: 不注入隔离条件

- [x] 5.3 DataScopeService 单元测试
  - `apps/api/src/common/services/data-scope.service.spec.ts`
  - 测试 buildWhereClause() 各角色场景
  - 测试边界条件 (null tenant, 缺少 organizationId)

### Task 6: 集成测试 (AC: 7)

- [x] 6.1 数据隔离 E2E 测试
  - `apps/api/test/data-scope.e2e-spec.ts`
  - 测试场景: 分县局 A 用户访问分县局 B 数据, 返回 404/403
  - 测试场景: 市局用户可访问所有分县局数据
  - 测试场景: 系统管理员可访问所有数据

- [x] 6.2 用户列表数据隔离测试
  - `apps/api/test/user.e2e-spec.ts` (扩展)
  - 测试: 分县局管理员 GET /api/users 只返回本单位用户
  - 测试: 市局管理员 GET /api/users 返回所有用户

## Dev Notes

### 架构约束与技术要点

**数据隔离设计原则:**
- 数据隔离在 Service 层统一处理, 避免每个 API 重复实现
- 使用 TenantContext 传递租户信息, 确保 Service 方法无状态
- DataScopeGuard 仅作为安全验证层, 不修改查询条件
- DataScopeService 负责构建 Prisma WHERE 条件

**角色与数据访问矩阵:**

| 角色 | 投诉数据访问 | 用户数据访问 | 组织数据访问 |
|------|-------------|-------------|-------------|
| SYSTEM_ADMIN | 全局 | 全局 | 全局 |
| CITY_ADMIN | 全局 | 全局 | 全局 |
| CITY_OPERATOR | 全局 | 无权限 | 全局 (只读) |
| DISTRICT_ADMIN | 本单位 | 本单位 | 全局 (只读) |
| DISTRICT_HANDLER | 本单位 | 无权限 | 全局 (只读) |
| TRANSFER_HANDLER | 移交本单位 | 无权限 | 全局 (只读) |

**TenantContext 结构:**
```typescript
interface TenantContext {
  userId: string;
  organizationId: string;
  organizationType: OrganizationType; // CITY_BUREAU | DISTRICT_BUREAU | TRANSFER_DEPT
  roles: UserRole[];
}
```

**数据隔离字段映射:**
- 投诉表 (complaints): `assignedOrgId` (分配单位), `transferredOrgId` (移交单位)
- 用户表 (users): `organizationId` (所属单位)

### Project Structure Notes

**后端文件:**
- 类型: `packages/shared/src/types/tenant.ts` (修改)
- 装饰器: `apps/api/src/common/decorators/current-tenant.decorator.ts` (新增)
- 装饰器: `apps/api/src/common/decorators/data-scope.decorator.ts` (新增)
- 拦截器: `apps/api/src/common/interceptors/tenant.interceptor.ts` (新增)
- 守卫: `apps/api/src/common/guards/data-scope.guard.ts` (重构)
- 服务: `apps/api/src/common/services/data-scope.service.ts` (新增)
- 模块: `apps/api/src/common/common.module.ts` (新增)
- 用户服务: `apps/api/src/modules/user/user.service.ts` (扩展)
- 投诉服务: `apps/api/src/modules/complaint/complaint.service.ts` (新增)
- 投诉模块: `apps/api/src/modules/complaint/complaint.module.ts` (新增)
- 测试: `apps/api/src/common/interceptors/tenant.interceptor.spec.ts` (新增)
- 测试: `apps/api/src/common/guards/data-scope.guard.spec.ts` (新增)
- 测试: `apps/api/src/common/services/data-scope.service.spec.ts` (新增)
- E2E测试: `apps/api/test/data-scope.e2e-spec.ts` (新增)

### References

- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#AC-8] - 分县局数据隔离 (FR17)
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#AC-9] - 市局全局数据访问 (FR18)
- [Source: docs/sprint-artifacts/tech-spec-epic-2.md#Workflows-and-Sequencing] - 数据隔离机制工作流
- [Source: docs/epics/epic-2-组织架构管理.md#Story-2.6] - 用户故事和验收标准原始定义
- [Source: docs/architecture/security-architecture.md#授权策略] - RBAC 权限守卫设计
- [Source: docs/architecture/implementation-patterns.md#Controller-Pattern] - Controller 模式与 TenantInterceptor 使用示例

## Dev Agent Record

### Context Reference

- `docs/sprint-artifacts/2-6-data-isolation-middleware.context.xml`

### Agent Model Used

Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

实现计划:
1. TenantContext 类型已存在于 shared 包，扩展支持 roles 数组
2. 创建 @CurrentTenant() 装饰器从请求中提取租户上下文
3. 创建 TenantInterceptor 全局拦截器注入租户信息
4. 重构 DataScopeGuard 支持多角色和灵活的字段配置
5. 创建 DataScopeService 提供统一的 WHERE 条件构建
6. 扩展 UserService 使用新的数据隔离机制
7. 创建 ComplaintService 基础框架为 Epic 3 做准备

### Completion Notes List

✅ **Story 2.6 实现完成** (2025-12-02)

**核心功能:**
- TenantContext 类型扩展支持 roles 数组，新增 DataScopeField 和 DataScopeOptions 类型
- @CurrentTenant() 参数装饰器从请求上下文提取租户信息
- TenantInterceptor 全局拦截器自动注入租户上下文到每个认证请求
- DataScopeGuard 重构为通用守卫，支持 @DataScope() 装饰器配置
- DataScopeService 提供 buildWhereClause() 方法统一构建数据隔离条件
- CommonModule 作为全局模块导出共享服务

**测试覆盖:**
- TenantInterceptor 单元测试: 5 个测试用例
- DataScopeGuard 单元测试: 11 个测试用例
- DataScopeService 单元测试: 17 个测试用例
- 总计 33 个数据隔离相关单元测试全部通过

**技术决策:**
- 数据隔离在 Service 层实现，通过 DataScopeService.buildWhereClause() 统一处理
- 移交部门用户自动使用 transferredOrgId 字段，无需手动配置
- 全局访问角色包括: SYSTEM_ADMIN, CITY_ADMIN, CITY_OPERATOR
- 向后兼容: UserService.findAll() 同时支持旧的 AuthenticatedUser 和新的 TenantContext

### File List

**新增文件:**
- packages/shared/src/types/tenant.ts (修改)
- apps/api/src/common/decorators/current-tenant.decorator.ts
- apps/api/src/common/decorators/data-scope.decorator.ts
- apps/api/src/common/interceptors/tenant.interceptor.ts
- apps/api/src/common/interceptors/tenant.interceptor.spec.ts
- apps/api/src/common/services/data-scope.service.ts
- apps/api/src/common/services/data-scope.service.spec.ts
- apps/api/src/common/common.module.ts
- apps/api/src/modules/complaint/complaint.service.ts
- apps/api/src/modules/complaint/complaint.module.ts
- apps/api/test/data-scope.e2e-spec.ts

**修改文件:**
- apps/api/src/common/guards/data-scope.guard.ts (重构)
- apps/api/src/common/guards/data-scope.guard.spec.ts (新增)
- apps/api/src/modules/user/user.service.ts (扩展 findAll 方法)
- apps/api/src/app.module.ts (添加 TenantInterceptor 和模块导入)
- apps/api/src/modules/auth/auth.controller.spec.ts (修复测试)
- apps/api/test/user.e2e-spec.ts (添加 DataScopeService)

## Change Log

| 日期 | 变更内容 | 操作者 |
|------|----------|--------|
| 2025-12-02 | 完成所有任务实现，全部单元测试通过 | Claude Opus 4.5 |
