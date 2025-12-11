# Story 2.1: 组织架构数据模型与树形结构

Status: done

## Story

作为系统管理员，
我想创建和管理多层级组织架构（市局→分县局/交警/支队/移交部门），
以便反映真实的公安组织结构。

## 验收标准

1. **AC1: 组织树形结构展示**
   - Given 系统管理员登录系统
   - When 进入"组织管理"页面
   - Then 显示组织树形结构，市局为根节点
   - And 支持展开/折叠子节点
   - And 显示每个单位的名称、类型、状态

2. **AC2: 创建部门功能**
   - Given 系统管理员点击"新建部门"按钮
   - When 填写部门名称、类型（分县局/交警/支队/移交部门）、上级部门
   - Then 创建成功并显示在组织树中
   - And 自动生成部门编码（code）

3. **AC3: 编辑部门功能**
   - Given 系统管理员选中某个部门
   - When 点击"编辑"按钮并修改部门名称
   - Then 修改成功并在树形结构中更新显示

4. **AC4: 组织类型支持**
   - Given 系统支持以下组织类型：
     - CITY: 市局（根节点）
     - DISTRICT: 分县局
     - TRAFFIC: 交警单位
     - SPECIAL_UNIT: 警种支队
     - TRANSFER: 移交部门（督察/法制/纪检）
   - When 创建部门时选择类型
   - Then 系统正确保存并以不同图标区分显示

5. **AC5: 数据完整性约束**
   - Given 组织架构数据自关联（parentId → id）
   - When 删除/停用部门时存在子部门
   - Then 系统阻止操作并提示"请先处理子部门"

## Tasks / Subtasks

### Task 1: Organization 后端模块 (AC: 1-5)

- [x] 1.1 创建 Organization Prisma Schema
  - Organization 模型：id, name, code, type, parentId, status, sortOrder, createdAt, updatedAt
  - 组织类型枚举：OrganizationType (CITY, DISTRICT, TRAFFIC, SPECIAL_UNIT, TRANSFER)
  - 组织状态枚举：OrganizationStatus (ACTIVE, DISABLED)
  - 自关联关系：parent (Organization), children (Organization[])

- [x] 1.2 创建 Organization NestJS 模块
  - organization.module.ts
  - organization.controller.ts
  - organization.service.ts
  - DTOs: create-organization.dto.ts, update-organization.dto.ts, organization-query.dto.ts

- [x] 1.3 实现 OrganizationService 核心方法
  - `findAll()`: 获取所有组织（扁平列表）
  - `findTree()`: 获取树形结构数据
  - `findOne(id)`: 获取单个组织详情
  - `create(dto)`: 创建组织（含 code 自动生成逻辑）
  - `update(id, dto)`: 更新组织信息
  - `hasChildren(id)`: 检查是否有子部门

- [x] 1.4 实现 OrganizationController REST API
  - GET /api/organizations - 获取组织列表
  - GET /api/organizations/tree - 获取树形结构
  - GET /api/organizations/:id - 获取单个组织
  - POST /api/organizations - 创建组织
  - PUT /api/organizations/:id - 更新组织
  - @Roles(Role.SYSTEM_ADMIN) 权限控制

### Task 2: Organization 前端页面 (AC: 1-4)

- [x] 2.1 创建 OrganizationManagement 页面组件
  - 路由：/system/organizations
  - 页面布局：左侧树形结构 + 右侧详情/表单区域

- [x] 2.2 实现 OrgTree 组件
  - 使用 Ant Design Tree 组件
  - 支持展开/折叠子节点
  - 不同类型用不同图标区分（TeamOutlined, BankOutlined 等）
  - 单位状态用颜色区分（正常/禁用）

- [x] 2.3 实现 OrganizationForm 组件
  - 表单字段：名称、类型（下拉选择）、上级部门（树选择）、排序号
  - 创建模式 / 编辑模式复用同一表单
  - 使用 Modal 展示

- [x] 2.4 实现 organizationService API 调用
  - services/organization.ts
  - 封装所有组织相关 API 调用

- [x] 2.5 实现 useOrganizationStore 状态管理
  - stores/organizationStore.ts
  - 缓存组织树数据
  - 提供 refreshTree() 方法

### Task 3: 数据库迁移与种子数据 (AC: 1, 4)

- [x] 3.1 生成 Prisma 迁移
  - `pnpm prisma migrate dev --name add_organizations`

- [x] 3.2 创建种子数据脚本
  - 创建市局根节点
  - 创建 12 个分县局（铁东区、铁西区、立山区、千山区、海城市、台安县、岫岩县、高新区、经开区、千山景区、交���支队、特警支队）
  - 创建移交部门（督察部门、法制部门、纪检部门）

### Task 4: 测试 (AC: 1-5)

- [x] 4.1 后端单元测试
  - organization.service.spec.ts
  - 测试树形结构构建逻辑
  - 测试 code 自动生成逻辑
  - 测试子部门检查逻辑

- [x] 4.2 后端集成测试
  - organization.e2e-spec.ts
  - 测试完整 CRUD 流程
  - 测试权限控制

- [x] 4.3 前端组件测试
  - OrgTree.test.tsx
  - OrganizationForm.test.tsx
  - 测试展开/折叠交互
  - 测试表单验证

## Dev Notes

### 架构约束

- **自关联模型**: Organization 表通过 parentId 实现自关联，支持无限层级（但实际业务最多3层：市局→分县局→无）
- **唯一性约束**: code 字段全局唯一，用于跨系统对接
- **软删除策略**: 使用 status 字段标记禁用状态，不物理删除数据

### 技术实现要点

1. **Code 自动生成规则**:
   - 市局: `AS001`（鞍山首字母 + 序号）
   - 分县局: `AS001-TD01`（市局code + 区县简码 + 序号）
   - 示例：铁东区 → `AS001-TD01`，铁西区 → `AS001-TX01`

2. **树形结构构建**:
   ```typescript
   // 递归构建树形结构
   buildTree(orgs: Organization[], parentId: string | null): TreeNode[] {
     return orgs
       .filter(org => org.parentId === parentId)
       .map(org => ({
         ...org,
         children: this.buildTree(orgs, org.id)
       }))
       .sort((a, b) => a.sortOrder - b.sortOrder);
   }
   ```

3. **前端图标映射**:
   | 组织类型 | 图标 |
   |---------|------|
   | CITY | BankOutlined |
   | DISTRICT | HomeOutlined |
   | TRAFFIC | CarOutlined |
   | SPECIAL_UNIT | TeamOutlined |
   | TRANSFER | SwapOutlined |

### Project Structure Notes

- 后端模块路径: `apps/api/src/modules/organization/`
- 前端页面路径: `apps/web/src/pages/system/organizations/`
- 共享类型路径: `packages/shared/src/types/organization.ts`
- 共享常量路径: `packages/shared/src/constants/organization-type.ts`

### Detected Conflicts or Variances

无已知冲突。本 Story 为 Epic 2 首个故事，需确保 Epic 1 的基础设施（认证、数据库连接）已就绪。

### References

- [Source: docs/epics.md#Story-2.1] - 用户故事和验收标准原始定义
- [Source: docs/architecture.md#Project-Structure] - 项目目录结构约定
- [Source: docs/architecture.md#Multi-Tenant-Data-Isolation] - 组织类型枚举和租户上下文定义
- [Source: docs/prd.md#Project-Classification] - 多租户架构说明（市局→分县局数据隔离）
- [Source: docs/ux-design-specification.md#导航组件] - 侧边栏导航组件规范

### Learnings from Previous Epic

**From Epic 1 (Status: contexted/done)**

由于 Epic 1 尚未产出实际代码（项目为 greenfield 状态），暂无前序 Story 的具体实现学习记录。

**前置依赖确认：**
- Story 1.2 (Database Design) 应提供基础 Prisma 配置
- Story 1.3 (JWT Authentication) 应提供 @Roles 装饰器和 RolesGuard

**本 Story 需建立的基础模式：**
- NestJS 模块标准结构（将被后续 Story 复用）
- Prisma 模型自关联模式
- Ant Design Tree 组件封装模式
- Zustand Store 模式

## Dev Agent Record

### Context Reference

- [Story Context XML](./2-1-organization-tree-structure.context.xml) - Generated: 2025-12-01

### Agent Model Used

Claude Code Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References

- DTO TypeScript strict mode fix: Added `!` assertions to required properties
- Test mocks: Added OrganizationType and OrgStatus to shared.ts mock
- Vitest setup: Added window.matchMedia mock for Ant Design compatibility
- Build config: Separated vite.config.ts and vitest.config.ts to fix type errors

### Completion Notes List

**Implementation Summary:**
- All 14 tasks completed successfully
- Backend: 64 tests passing
- Frontend: 8 tests passing
- Build: Both backend and frontend build successfully

**Key Implementation Decisions:**
1. Auto-generated organization codes follow pattern: City=AS001, Districts=AS001-XX01
2. Tree building uses recursive filtering and sorting by sortOrder
3. OrgTree component uses icon mapping per organization type
4. OrganizationForm supports both create and edit modes with TreeSelect for parent selection

### File List

**Backend Files:**
- `apps/api/prisma/schema.prisma` - Updated with sortOrder field
- `apps/api/src/modules/organization/organization.module.ts` - NestJS module
- `apps/api/src/modules/organization/organization.service.ts` - Business logic
- `apps/api/src/modules/organization/organization.controller.ts` - REST API
- `apps/api/src/modules/organization/dto/create-organization.dto.ts` - Create DTO
- `apps/api/src/modules/organization/dto/update-organization.dto.ts` - Update DTO
- `apps/api/prisma/seed.ts` - Seed data with 17 organizations
- `apps/api/src/modules/organization/organization.service.spec.ts` - Unit tests
- `apps/api/test/organization.e2e-spec.ts` - E2E tests
- `apps/api/test/__mocks__/shared.ts` - Updated test mocks

**Frontend Files:**
- `apps/web/src/components/business/OrgTree.tsx` - Tree display component
- `apps/web/src/components/business/OrganizationForm.tsx` - Modal form component
- `apps/web/src/pages/system/organizations/OrganizationManagementPage.tsx` - Main page
- `apps/web/src/services/organization.ts` - API service
- `apps/web/src/stores/organization.store.ts` - Zustand store
- `apps/web/src/components/business/OrgTree.test.tsx` - Tree tests
- `apps/web/src/components/business/OrganizationForm.test.tsx` - Form tests
- `apps/web/src/test/setup.ts` - Updated test setup
- `apps/web/vite.config.ts` - Build config (removed test block)
- `apps/web/vitest.config.ts` - Test config

### Completion Notes
**Completed:** 2025-11-30
**Definition of Done:** All acceptance criteria met, code reviewed, tests passing
