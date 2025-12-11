# Epic 1: 基础设施与认证 - Technical Specification

**Epic ID:** epic-1
**Epic Name:** 基础设施与认证 (Infrastructure & Authentication)
**Generated:** 2025-11-30
**Version:** 1.0
**Status:** Contexted

---

## 1. Overview

### 1.1 Epic Summary

Epic 1 建立项目技术基础、数据库架构和用户认证体系，使系统能够安全运行并支持用户登录。这是整个民意感知中心平台的技术基石，为所有后续功能提供基础平台，确保系统安全可靠。

### 1.2 Business Value

- 为所有后续功能提供基础平台
- 确保系统安全可靠的认证体系
- 建立统一的开发规范和项目结构
- 实现用户身份验证和会话管理

### 1.3 Functional Requirements Coverage

本 Epic 覆盖 **FR1-FR7**（用户账号与身份认证）：

| FR ID | Description | Story Mapping |
|-------|-------------|---------------|
| FR1 | 用户可以使用账号和密码登录系统 | Story 1.3 |
| FR2 | 用户密码必须符合复杂度要求（至少8位，包含大小写字母和数字） | Story 1.5 |
| FR3 | 用户密码加密存储，不可明文查看 | Story 1.3 |
| FR4 | 用户可以通过管理员重置密码 | Story 1.3 (基础), Epic 2 扩展 |
| FR5 | 系统记录所有登录活动（成功/失败、IP地址、登录时间、设备信息） | Story 1.6 |
| FR6 | 用户在30分钟无操作后自动退出登录 | Story 1.4 |
| FR7 | 管理员可以强制指定用户下线 | Story 1.7 |

---

## 2. Objectives and Scope

### 2.1 Epic Objectives

1. **建立 Monorepo 项目结构** - 使用 pnpm workspaces 管理前后端代码和共享包
2. **设计完整的数据库架构** - 使用 Prisma ORM 定义所有核心数据模型
3. **实现 JWT 认证系统** - 支持安全的用户登录和令牌管理
4. **实现会话管理** - 30分钟无操作自动退出
5. **实现密码安全机制** - 复杂度验证和 bcrypt 加密存储
6. **实现登录日志记录** - 审计追溯能力
7. **实现强制下线功能** - 管理员安全控制能力

### 2.2 In Scope

- Monorepo 项目初始化（apps/web, apps/api, packages/shared）
- PostgreSQL 数据库设计和 Prisma Schema 定义
- JWT 认证流程（登录、令牌验证、刷新）
- 密码加密存储（bcrypt, cost factor 10）
- 密码复杂度验证（8位+大小写+数字）
- 会话超时管理（30分钟）
- 登录活动日志记录
- 强制用户下线功能
- 前端登录页面和认证状态管理

### 2.3 Out of Scope

- 用户账号创建和管理（Epic 2）
- 组织架构管理（Epic 2）
- RBAC 权限矩阵实现（Epic 2）
- 密码重置完整流程（Epic 2）
- 双因素认证（Post-MVP）
- 单点登录 SSO（Post-MVP）

### 2.4 Story Breakdown

| Story ID | Story Name | Status | Dependencies |
|----------|------------|--------|--------------|
| 1.1 | 项目初始化与Monorepo架构搭建 | Done | None |
| 1.2 | 数据库设计与Prisma初始化 | Done | 1.1 |
| 1.3 | JWT认证系统实现 | Done | 1.2 |
| 1.4 | 会话管理与自动退出 | Done | 1.3 |
| 1.5 | 密码复杂度验证 | Done | 1.3 |
| 1.6 | 登录日志记录 | Done | 1.3 |
| 1.7 | 管理员强制下线功能 | Done | 1.3, 1.6 |

---

## 3. System Architecture Alignment

### 3.1 Overall Architecture

本 Epic 遵循 Architecture 文档定义的前后端分离 Monorepo 架构：

```
minyisuqiu-platform/
├── apps/
│   ├── web/                          # React 19.x + Vite 7.x 前端
│   │   ├── src/
│   │   │   ├── pages/auth/           # 登录相关页面
│   │   │   ├── services/             # API 调用 (auth.ts)
│   │   │   ├── stores/               # Zustand (useAuthStore)
│   │   │   └── utils/http.ts         # Axios 拦截器
│   │   └── vite.config.ts
│   │
│   └── api/                          # NestJS 11.x 后端
│       ├── src/
│       │   ├── modules/
│       │   │   └── auth/             # 认证模块
│       │   ├── common/
│       │   │   ├── guards/           # JwtAuthGuard
│       │   │   ├── decorators/       # @CurrentUser
│       │   │   └── filters/          # GlobalExceptionFilter
│       │   └── prisma/
│       │       └── schema.prisma
│       └── test/
│
└── packages/
    └── shared/                       # 共享类型和常量
        └── src/
            ├── types/user.ts
            └── constants/roles.ts
```

### 3.2 Technology Stack (Epic 1 Specific)

| Layer | Technology | Version | Purpose |
|-------|------------|---------|---------|
| Frontend | React | 19.x | UI 框架 |
| Frontend | Vite | 7.x | 构建工具 |
| Frontend | Ant Design | 6.x | UI 组件库（登录表单） |
| Frontend | Zustand | 5.x | 认证状态管理 |
| Frontend | Axios | 1.x | HTTP 客户端 |
| Backend | Node.js | 22 LTS | 运行时 |
| Backend | NestJS | 11.x | 后端框架 |
| Backend | Prisma | 7.x | ORM |
| Database | PostgreSQL | 16.x | 数据库 |
| Security | bcrypt | 5.x | 密码加密 |
| Security | jsonwebtoken | 9.x | JWT 处理 |
| Validation | class-validator | 0.14.x | 请求验证 |

### 3.3 Integration Points

```
┌─────────────────┐     HTTP/REST      ┌─────────────────┐
│   Web Browser   │◄──────────────────►│   NestJS API    │
│   (React App)   │    Authorization:  │   (Port 3000)   │
│   Port 5173     │    Bearer {JWT}    └────────┬────────┘
└─────────────────┘                             │
                                                │ Prisma Client
                                                ▼
                                       ┌─────────────────┐
                                       │   PostgreSQL    │
                                       │   (Port 5432)   │
                                       └─────────────────┘
```

---

## 4. Services and Modules

### 4.1 Backend Modules

#### 4.1.1 Auth Module (`apps/api/src/modules/auth/`)

**Purpose:** 处理用户认证、JWT 令牌管理和会话控制

**Structure:**
```
modules/auth/
├── auth.module.ts           # 模块定义
├── auth.controller.ts       # 认证控制器
├── auth.service.ts          # 认证业务逻辑
├── password.service.ts      # 密码处理服务
├── jwt.strategy.ts          # JWT 策略
├── dto/
│   ├── login.dto.ts         # 登录请求 DTO
│   └── change-password.dto.ts
└── guards/
    └── jwt-auth.guard.ts    # JWT 认证守卫
```

**Key Services:**

**AuthService:**
```typescript
@Injectable()
export class AuthService {
  // 用户登录验证
  async login(dto: LoginDto): Promise<{ accessToken: string; expiresIn: string }>;

  // 令牌验证
  async validateToken(token: string): Promise<User | null>;

  // 强制用户下线
  async forceLogout(userId: string): Promise<void>;

  // 记录登录活动
  async recordLoginActivity(
    userId: string | null,
    success: boolean,
    ip: string,
    userAgent: string
  ): Promise<void>;
}
```

**PasswordService:**
```typescript
@Injectable()
export class PasswordService {
  private readonly SALT_ROUNDS = 10;
  private readonly MIN_LENGTH = 8;

  // 密码复杂度验证
  validatePasswordStrength(password: string): ValidationResult;

  // 密码哈希
  async hashPassword(password: string): Promise<string>;

  // 密码验证
  async verifyPassword(password: string, hash: string): Promise<boolean>;
}
```

#### 4.1.2 Audit Module (`apps/api/src/modules/audit/`)

**Purpose:** 记录系统关键操作日志

**Structure:**
```
modules/audit/
├── audit.module.ts
├── audit.service.ts
└── dto/
    └── create-audit-log.dto.ts
```

**Key Services:**

**AuditService:**
```typescript
@Injectable()
export class AuditService {
  // 记录审计日志
  async log(params: {
    action: string;
    resourceType: string;
    resourceId: string;
    userId: string;
    ipAddress?: string;
    userAgent?: string;
    details?: Record<string, any>;
  }): Promise<void>;

  // 查询审计日志
  async findMany(query: AuditLogQueryDto): Promise<PaginatedData<AuditLog>>;
}
```

### 4.2 Frontend Services

#### 4.2.1 Auth Service (`apps/web/src/services/auth.ts`)

```typescript
export const authService = {
  // 用户登录
  login: (data: LoginDto) =>
    http.post<ApiResponse<LoginResponse>>('/auth/login', data),

  // 用户登出
  logout: () =>
    http.post<ApiResponse<void>>('/auth/logout'),

  // 修改密码
  changePassword: (data: ChangePasswordDto) =>
    http.put<ApiResponse<void>>('/auth/change-password', data),

  // 获取当前用户信息
  getCurrentUser: () =>
    http.get<ApiResponse<User>>('/auth/me'),
};
```

#### 4.2.2 Auth Store (`apps/web/src/stores/useAuthStore.ts`)

```typescript
interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  lastActivity: number;

  // Actions
  login: (token: string, user: User) => void;
  logout: () => void;
  updateLastActivity: () => void;
  checkSessionTimeout: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      lastActivity: Date.now(),

      login: (token, user) => {
        localStorage.setItem('token', token);
        set({ token, user, isAuthenticated: true, lastActivity: Date.now() });
      },

      logout: () => {
        localStorage.removeItem('token');
        set({ token: null, user: null, isAuthenticated: false });
      },

      updateLastActivity: () => {
        set({ lastActivity: Date.now() });
      },

      checkSessionTimeout: () => {
        const { lastActivity } = get();
        const TIMEOUT = 30 * 60 * 1000; // 30 minutes
        return Date.now() - lastActivity > TIMEOUT;
      },
    }),
    { name: 'auth-storage' }
  )
);
```

### 4.3 Common Infrastructure

#### 4.3.1 JWT Auth Guard (`apps/api/src/common/guards/jwt-auth.guard.ts`)

```typescript
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokenBlacklistService: TokenBlacklistService
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // 检查是否为公开路由
    const isPublic = this.reflector.get<boolean>('isPublic', context.getHandler());
    if (isPublic) return true;

    // 验证 JWT
    const canActivate = await super.canActivate(context);
    if (!canActivate) return false;

    // 检查令牌黑名单（强制下线）
    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);
    if (await this.tokenBlacklistService.isBlacklisted(token)) {
      throw new UnauthorizedException('Token has been invalidated');
    }

    return true;
  }
}
```

#### 4.3.2 HTTP Interceptor (`apps/web/src/utils/http.ts`)

```typescript
const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
});

// 请求拦截器
http.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // 更新最后活动时间
  useAuthStore.getState().updateLastActivity();

  return config;
});

// 响应拦截器
http.interceptors.response.use(
  (response) => {
    const { data } = response;
    if (!data.success) {
      message.error(data.message || '操作失败');
      return Promise.reject(new Error(data.message));
    }
    return data;
  },
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
      message.warning('会话已过期，请重新登录');
    } else if (error.response?.status === 403) {
      message.error('没有权限执行此操作');
    } else {
      message.error(error.response?.data?.message || '网络错误');
    }
    return Promise.reject(error);
  }
);
```

---

## 5. Data Models

### 5.1 Core Entities

#### 5.1.1 User Model

```prisma
// apps/api/src/prisma/schema.prisma

model User {
  id             String        @id @default(uuid())
  username       String        @unique
  password       String        // bcrypt hashed
  realName       String        @map("real_name")
  phone          String?
  email          String?
  organizationId String        @map("organization_id")
  roles          Role[]
  status         UserStatus    @default(ACTIVE)

  // 密码管理字段
  mustChangePassword Boolean   @default(false) @map("must_change_password")
  passwordChangedAt  DateTime? @map("password_changed_at")
  passwordResetAt    DateTime? @map("password_reset_at")

  // 时间戳
  createdAt      DateTime      @default(now()) @map("created_at")
  updatedAt      DateTime      @updatedAt @map("updated_at")

  // 关联
  organization   Organization  @relation(fields: [organizationId], references: [id])
  complaints     Complaint[]   @relation("CreatedComplaints")

  @@map("users")
}

enum UserStatus {
  ACTIVE
  DISABLED
}

enum Role {
  SYSTEM_ADMIN
  CITY_ADMIN
  CITY_OPERATOR
  DISTRICT_ADMIN
  DISTRICT_OPERATOR
  TRANSFER_OPERATOR
}
```

#### 5.1.2 Audit Log Model

```prisma
model AuditLog {
  id          String   @id @default(uuid())
  action      String   // LOGIN_SUCCESS, LOGIN_FAILED, FORCE_LOGOUT, etc.
  resourceType String  @map("resource_type") // user, session, etc.
  resourceId  String   @map("resource_id")
  userId      String?  @map("user_id")
  ipAddress   String?  @map("ip_address")
  userAgent   String?  @map("user_agent")
  details     Json?
  createdAt   DateTime @default(now()) @map("created_at")

  @@index([resourceType, resourceId])
  @@index([userId])
  @@index([createdAt])
  @@index([action])
  @@map("audit_logs")
}
```

#### 5.1.3 Token Blacklist Model (强制下线支持)

```prisma
model TokenBlacklist {
  id        String   @id @default(uuid())
  token     String   @unique // JWT token hash
  userId    String   @map("user_id")
  reason    String?  // FORCE_LOGOUT, PASSWORD_CHANGED, etc.
  expiresAt DateTime @map("expires_at")
  createdAt DateTime @default(now()) @map("created_at")

  @@index([token])
  @@index([expiresAt])
  @@map("token_blacklist")
}
```

### 5.2 Entity Relationship Diagram

```
┌──────────────────────────────────────────────────────────────┐
│                          User                                 │
├──────────────────────────────────────────────────────────────┤
│ id: UUID (PK)                                                │
│ username: String (UNIQUE)                                    │
│ password: String (bcrypt hash)                               │
│ realName: String                                             │
│ phone: String?                                               │
│ email: String?                                               │
│ organizationId: UUID (FK → Organization)                     │
│ roles: Role[]                                                │
│ status: UserStatus (ACTIVE|DISABLED)                         │
│ mustChangePassword: Boolean                                  │
│ passwordChangedAt: DateTime?                                 │
│ passwordResetAt: DateTime?                                   │
│ createdAt: DateTime                                          │
│ updatedAt: DateTime                                          │
└──────────────────────────────────────────────────────────────┘
                              │
                              │ 1:N
                              ▼
┌──────────────────────────────────────────────────────────────┐
│                        AuditLog                              │
├──────────────────────────────────────────────────────────────┤
│ id: UUID (PK)                                                │
│ action: String                                               │
│ resourceType: String                                         │
│ resourceId: String                                           │
│ userId: UUID? (FK → User, nullable for failed logins)        │
│ ipAddress: String?                                           │
│ userAgent: String?                                           │
│ details: JSON?                                               │
│ createdAt: DateTime                                          │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│                      TokenBlacklist                          │
├──────────────────────────────────────────────────────────────┤
│ id: UUID (PK)                                                │
│ token: String (UNIQUE, JWT hash)                             │
│ userId: UUID                                                 │
│ reason: String?                                              │
│ expiresAt: DateTime                                          │
│ createdAt: DateTime                                          │
└──────────────────────────────────────────────────────────────┘
```

### 5.3 Data Dictionary

| Field | Type | Constraints | Description |
|-------|------|-------------|-------------|
| User.username | String | Unique, Required | 用户登录名 |
| User.password | String | Required | bcrypt 加密的密码哈希 |
| User.roles | Role[] | Required | 用户角色数组 |
| User.status | Enum | Default: ACTIVE | 账号状态 |
| User.mustChangePassword | Boolean | Default: false | 是否需要强制修改密码 |
| AuditLog.action | String | Required | 操作类型代码 |
| AuditLog.resourceType | String | Required | 资源类型 |
| AuditLog.ipAddress | String | Optional | 客户端 IP 地址 |
| TokenBlacklist.token | String | Unique | JWT 令牌哈希 |
| TokenBlacklist.expiresAt | DateTime | Required | 令牌原始过期时间 |

---

## 6. APIs and Interfaces

### 6.1 Authentication APIs

#### 6.1.1 POST /api/auth/login

**Description:** 用户登录，获取 JWT 令牌

**Request:**
```typescript
// LoginDto
{
  username: string;  // Required, 用户名
  password: string;  // Required, 密码
}
```

**Response (Success):**
```typescript
{
  success: true,
  data: {
    accessToken: string;  // JWT 令牌
    expiresIn: string;    // "8h"
    user: {
      id: string;
      username: string;
      realName: string;
      roles: Role[];
      organizationId: string;
      organization: {
        id: string;
        name: string;
        type: OrganizationType;
      };
    };
  },
  message: "登录成功"
}
```

**Response (Error):**
```typescript
{
  success: false,
  code: "AUTH_FAILED",
  message: "用户名或密码错误"
}
```

**Status Codes:**
- 200: 登录成功
- 400: 参数验证失败
- 401: 用户名或密码错误
- 403: 账号已禁用

#### 6.1.2 POST /api/auth/logout

**Description:** 用户登出

**Headers:**
```
Authorization: Bearer {token}
```

**Response:**
```typescript
{
  success: true,
  message: "登出成功"
}
```

#### 6.1.3 PUT /api/auth/change-password

**Description:** 用户修改密码

**Headers:**
```
Authorization: Bearer {token}
```

**Request:**
```typescript
{
  oldPassword: string;  // Required, 原密码
  newPassword: string;  // Required, 新密码 (需符合复杂度要求)
}
```

**Response (Success):**
```typescript
{
  success: true,
  message: "密码修改成功"
}
```

**Response (Error):**
```typescript
{
  success: false,
  code: "VALIDATION_ERROR",
  message: "密码必须至少8位，包含大小写字母和数字"
}
```

#### 6.1.4 GET /api/auth/me

**Description:** 获取当前登录用户信息

**Headers:**
```
Authorization: Bearer {token}
```

**Response:**
```typescript
{
  success: true,
  data: {
    id: string;
    username: string;
    realName: string;
    phone: string | null;
    email: string | null;
    roles: Role[];
    organization: {
      id: string;
      name: string;
      type: OrganizationType;
    };
    mustChangePassword: boolean;
  }
}
```

### 6.2 Admin APIs

#### 6.2.1 PUT /api/users/:id/force-logout

**Description:** 管理员强制用户下线

**Headers:**
```
Authorization: Bearer {token}
```

**Permission:** SYSTEM_ADMIN, CITY_ADMIN

**Response:**
```typescript
{
  success: true,
  message: "用户已强制下线"
}
```

### 6.3 API Summary Table

| Method | Endpoint | Description | Auth | Permission |
|--------|----------|-------------|------|------------|
| POST | /api/auth/login | 用户登录 | No | Public |
| POST | /api/auth/logout | 用户登出 | Yes | Any |
| PUT | /api/auth/change-password | 修改密码 | Yes | Any |
| GET | /api/auth/me | 获取当前用户 | Yes | Any |
| PUT | /api/users/:id/force-logout | 强制下线 | Yes | Admin |

---

## 7. Workflows and Sequencing

### 7.1 Login Flow

```
┌─────────┐    ┌─────────────┐    ┌──────────────┐    ┌────────────┐
│ Browser │    │ LoginPage   │    │ AuthService  │    │ Database   │
└────┬────┘    └──────┬──────┘    └──────┬───────┘    └─────┬──────┘
     │                │                   │                  │
     │ Enter username │                   │                  │
     │ and password   │                   │                  │
     │───────────────►│                   │                  │
     │                │                   │                  │
     │                │ POST /auth/login  │                  │
     │                │──────────────────►│                  │
     │                │                   │                  │
     │                │                   │ Find user by     │
     │                │                   │ username         │
     │                │                   │─────────────────►│
     │                │                   │                  │
     │                │                   │◄─────────────────│
     │                │                   │ User data        │
     │                │                   │                  │
     │                │                   │ Verify password  │
     │                │                   │ (bcrypt.compare) │
     │                │                   │                  │
     │                │                   │ Check user status│
     │                │                   │                  │
     │                │                   │ Generate JWT     │
     │                │                   │                  │
     │                │                   │ Log login        │
     │                │                   │ activity         │
     │                │                   │─────────────────►│
     │                │                   │                  │
     │                │ { accessToken,    │                  │
     │                │   user }          │                  │
     │                │◄──────────────────│                  │
     │                │                   │                  │
     │                │ Store token       │                  │
     │                │ (localStorage)    │                  │
     │                │                   │                  │
     │                │ Update AuthStore  │                  │
     │                │                   │                  │
     │ Redirect to    │                   │                  │
     │ Dashboard      │                   │                  │
     │◄───────────────│                   │                  │
     │                │                   │                  │
```

### 7.2 Session Timeout Flow

```
┌─────────┐    ┌─────────────┐    ┌──────────────┐
│ Browser │    │ AuthStore   │    │ HTTP Client  │
└────┬────┘    └──────┬──────┘    └──────┬───────┘
     │                │                   │
     │ Any user       │                   │
     │ interaction    │                   │
     │───────────────►│                   │
     │                │                   │
     │                │ updateLastActivity│
     │                │ ()                │
     │                │                   │
     │                │                   │
     │ 30 min no      │                   │
     │ activity       │                   │
     │                │                   │
     │                │ Request intercept │
     │                │◄──────────────────│
     │                │                   │
     │                │ checkSessionTimeout()
     │                │ returns true      │
     │                │                   │
     │                │ logout()          │
     │                │ Clear token       │
     │                │                   │
     │ Redirect to    │                   │
     │ /login with    │                   │
     │ message        │                   │
     │◄───────────────│                   │
     │                │                   │
```

### 7.3 Force Logout Flow

```
┌─────────┐    ┌─────────────┐    ┌──────────────┐    ┌────────────┐
│ Admin   │    │ UserMgmt    │    │ AuthService  │    │ Database   │
│ Browser │    │ Page        │    │              │    │            │
└────┬────┘    └──────┬──────┘    └──────┬───────┘    └─────┬──────┘
     │                │                   │                  │
     │ Click "Force   │                   │                  │
     │ Logout" button │                   │                  │
     │───────────────►│                   │                  │
     │                │                   │                  │
     │                │ PUT /users/:id/   │                  │
     │                │ force-logout      │                  │
     │                │──────────────────►│                  │
     │                │                   │                  │
     │                │                   │ Add token to     │
     │                │                   │ blacklist        │
     │                │                   │─────────────────►│
     │                │                   │                  │
     │                │                   │ Log force        │
     │                │                   │ logout action    │
     │                │                   │─────────────────►│
     │                │                   │                  │
     │                │ { success: true } │                  │
     │                │◄──────────────────│                  │
     │                │                   │                  │
     │ Show success   │                   │                  │
     │ message        │                   │                  │
     │◄───────────────│                   │                  │
     │                │                   │                  │

─────────────────────────────────────────────────────────────────────

┌─────────┐    ┌─────────────┐    ┌──────────────┐
│ Target  │    │ HTTP Client │    │ API Server   │
│ User    │    │             │    │              │
└────┬────┘    └──────┬──────┘    └──────┬───────┘
     │                │                   │
     │ Next API       │                   │
     │ request        │                   │
     │───────────────►│                   │
     │                │                   │
     │                │ GET /any/endpoint │
     │                │ Authorization:    │
     │                │ Bearer {token}    │
     │                │──────────────────►│
     │                │                   │
     │                │                   │ Check blacklist
     │                │                   │ Token found!
     │                │                   │
     │                │ 401 Unauthorized  │
     │                │◄──────────────────│
     │                │                   │
     │ Redirect to    │                   │
     │ /login         │                   │
     │◄───────────────│                   │
     │                │                   │
```

---

## 8. Non-Functional Requirements

### 8.1 Performance (NFR-P)

| ID | Requirement | Target | Measurement |
|----|-------------|--------|-------------|
| NFR-P1 | 登录响应时间 | < 1 秒 | P90 延迟 |
| NFR-P2 | Token 验证时间 | < 50ms | 每请求开销 |
| NFR-P3 | 黑名单检查时间 | < 10ms | 内存缓存 |
| NFR-P4 | 密码哈希时间 | ~100ms | bcrypt cost=10 |

### 8.2 Security (NFR-S)

| ID | Requirement | Implementation |
|----|-------------|----------------|
| NFR-S1 | 密码加密 | bcrypt, cost factor 10 |
| NFR-S2 | 密码复杂度 | 8位+, 大小写+数字 |
| NFR-S3 | JWT 签名 | HS256 算法 |
| NFR-S4 | Token 有效期 | 8小时 |
| NFR-S5 | 会话超时 | 30分钟无活动 |
| NFR-S6 | 传输加密 | HTTPS (TLS 1.2+) |
| NFR-S7 | 登录失败锁定 | 5次失败锁定15分钟 |
| NFR-S8 | 审计日志 | 保留6个月 |

### 8.3 Reliability (NFR-R)

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-R1 | 认证服务可用性 | 99.9% |
| NFR-R2 | 数据一致性 | 强一致性 (ACID) |
| NFR-R3 | 故障恢复 | < 5分钟 |

### 8.4 Usability (NFR-U)

| ID | Requirement | Implementation |
|----|-------------|----------------|
| NFR-U1 | 登录页响应 | 即时反馈，Loading 状态 |
| NFR-U2 | 错误提示 | 清晰明确，中文提示 |
| NFR-U3 | 密��显示 | 支持显示/隐藏切换 |
| NFR-U4 | 会话超时提示 | 弹窗提醒，自动跳转 |

---

## 9. Dependencies and Integrations

### 9.1 Internal Dependencies

| Dependency | Type | Description |
|------------|------|-------------|
| Prisma Client | Library | 数据库访问 |
| Shared Types | Package | 类型定义 (@minyisuqiu/shared) |

### 9.2 External Dependencies

| Dependency | Version | Purpose | License |
|------------|---------|---------|---------|
| bcrypt | ^5.x | 密码哈希 | MIT |
| jsonwebtoken | ^9.x | JWT 生成和验证 | MIT |
| class-validator | ^0.14.x | DTO 验证 | MIT |
| class-transformer | ^0.5.x | 对象转换 | MIT |
| @nestjs/passport | ^10.x | 认证策略 | MIT |
| passport-jwt | ^4.x | JWT 策略 | MIT |
| zustand | ^5.x | 前端状态管理 | MIT |
| axios | ^1.x | HTTP 客户端 | MIT |

### 9.3 Integration Points

| Integration | Type | Direction | Protocol |
|-------------|------|-----------|----------|
| PostgreSQL | Database | Bidirectional | TCP/5432 |
| Frontend App | REST API | Inbound | HTTP/3000 |

### 9.4 Environment Configuration

**Backend (.env):**
```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/minyisuqiu"

# JWT
JWT_SECRET="your-secure-jwt-secret-key-at-least-32-characters"
JWT_EXPIRES_IN="8h"

# Server
NODE_ENV="development"
PORT=3000
```

**Frontend (.env):**
```env
VITE_API_BASE_URL="http://localhost:3000/api"
```

---

## 10. Acceptance Criteria

### 10.1 Story 1.1: 项目初始化与Monorepo架构搭建

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1.1.1 | Monorepo 结构创建完成，包含 apps/web, apps/api, packages/shared | 目录结构检查 |
| AC-1.1.2 | pnpm workspaces 配置正确，依赖安装成功 | `pnpm install` 执行成功 |
| AC-1.1.3 | 前端开发服务器可正常启动 (localhost:5173) | `pnpm dev` 启动成功 |
| AC-1.1.4 | 后端开发服务器可正常启动 (localhost:3000) | `pnpm start:dev` 启动成功 |

### 10.2 Story 1.2: 数据库设计与Prisma初始化

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1.2.1 | Prisma Schema 定义完成，包含所有核心数据表 | Schema 文件审查 |
| AC-1.2.2 | 数据库迁移执行成功 | `prisma migrate dev` 成功 |
| AC-1.2.3 | Prisma Client 自动生成 TypeScript 类型 | 类型检查通过 |
| AC-1.2.4 | 数据库索引正确创建 | 数据库检查 |

### 10.3 Story 1.3: JWT认证系统实现

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1.3.1 | 用户输入正确用户名和密码，返回 JWT Token | API 测试 |
| AC-1.3.2 | Token 有效期为 8 小时 | Token 解码验证 |
| AC-1.3.3 | 错误密码返回 401 错误 | API 测试 |
| AC-1.3.4 | 禁用账号无法登录 | API 测试 |
| AC-1.3.5 | 密码使用 bcrypt 加密存储 | 数据库检查 |
| AC-1.3.6 | 登录成功后跳转到工作台首页 | E2E 测试 |

### 10.4 Story 1.4: 会话管理与自动退出

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1.4.1 | 30分钟无操作后前端自动清除 Token | 前端测试 |
| AC-1.4.2 | 超时后显示"会话已过期"提示 | UI 测试 |
| AC-1.4.3 | 超时后自动跳转到登录页 | E2E 测试 |
| AC-1.4.4 | 有操作时会话继续保持 | 功能测试 |

### 10.5 Story 1.5: 密码复杂度验证

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1.5.1 | 密码少于8位时拒绝保存 | API 测试 |
| AC-1.5.2 | 密码缺少大写字母时拒绝 | API 测试 |
| AC-1.5.3 | 密码缺少小写字母时拒绝 | API 测试 |
| AC-1.5.4 | 密码缺少数字时拒绝 | API 测试 |
| AC-1.5.5 | 符合要求的密码保存成功 | API 测试 |
| AC-1.5.6 | 前端同步验证，显示友好提示 | UI 测试 |

### 10.6 Story 1.6: 登录日志记录

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1.6.1 | 登录成功记录到 audit_logs 表 | 数据库检查 |
| AC-1.6.2 | 登录失败记录到 audit_logs 表 | 数据库检查 |
| AC-1.6.3 | 日志包含用户ID、时间、结果、IP、User-Agent | 数据检查 |
| AC-1.6.4 | 管理员可查询登录记录 | API 测试 |

### 10.7 Story 1.7: 管理员强制下线功能

| ID | Criterion | Verification |
|----|-----------|--------------|
| AC-1.7.1 | 管理员点击"强制下线"后目标用户 Token 失效 | API 测试 |
| AC-1.7.2 | 目标用户下一个请求返回 401 | API 测试 |
| AC-1.7.3 | 目标用户被重定向到登录页 | E2E 测试 |
| AC-1.7.4 | 被强制下线的用��可重新登录 | API 测试 |

---

## 11. Traceability Matrix

### 11.1 FR to Story Mapping

| FR ID | FR Description | Story ID | Story Name | Status |
|-------|----------------|----------|------------|--------|
| FR1 | 账号密码登录 | 1.3 | JWT认证系统实现 | Done |
| FR2 | 密码复杂度要求 | 1.5 | 密码复杂度验证 | Done |
| FR3 | 密码加密存储 | 1.3 | JWT认证系统实现 | Done |
| FR4 | 管理员重置密码 | 1.3 (基础) | JWT认证系统实现 | Partial |
| FR5 | 登录活动记录 | 1.6 | 登录日志记录 | Done |
| FR6 | 30分钟自动退出 | 1.4 | 会话管理与自动退出 | Done |
| FR7 | 强制下线 | 1.7 | 管理员强制下线功能 | Done |

### 11.2 NFR to Implementation Mapping

| NFR ID | Description | Implementation | Story |
|--------|-------------|----------------|-------|
| NFR-S1 | 密码加密 | bcrypt, SALT_ROUNDS=10 | 1.3 |
| NFR-S2 | 密码复杂度 | PasswordService.validatePasswordStrength() | 1.5 |
| NFR-S3 | JWT 签名 | JwtModule.register() | 1.3 |
| NFR-S4 | Token 有效期 | JWT_EXPIRES_IN="8h" | 1.3 |
| NFR-S5 | 会话超时 | useAuthStore.checkSessionTimeout() | 1.4 |
| NFR-S7 | 登录失败锁定 | AuthService.checkLoginAttempts() | 1.3 |
| NFR-S8 | 审计日志 | AuditService.log() | 1.6 |

### 11.3 Architecture Decision Mapping

| Decision | Description | Stories Affected |
|----------|-------------|------------------|
| ADR-001 | Monorepo 架构 | 1.1 |
| ADR-002 | Prisma ORM | 1.2 |
| ADR-003 | REST API | 1.3 |
| ADR-004 | JWT 认证 | 1.3, 1.4, 1.7 |

---

## 12. Risks and Assumptions

### 12.1 Technical Risks

| Risk ID | Description | Probability | Impact | Mitigation |
|---------|-------------|-------------|--------|------------|
| TR-1 | JWT 密钥泄露 | Low | High | 使用强密钥，定期轮换，环境变量存储 |
| TR-2 | Token 黑名单性能 | Medium | Medium | 使用内存缓存，定期清理过期条目 |
| TR-3 | 密码暴力破解 | Medium | High | 登录限流，账号锁定机制 |
| TR-4 | 会话劫持 | Low | High | HTTPS 强制，Token 绑定设备 |

### 12.2 Assumptions

| ID | Assumption | Validation |
|----|------------|------------|
| A-1 | PostgreSQL 16.x 已安装并可访问 | 数据库连接测试 |
| A-2 | Node.js 22 LTS 运行环境 | 版本检查 |
| A-3 | pnpm 9.x 已安装 | 包管理器检查 |
| A-4 | 内网部署，HTTPS 由反向代理提供 | 部署架构确认 |
| A-5 | 用户数 < 100，Token 黑名单可用内存管理 | 容量评估 |

### 12.3 Dependencies

| ID | Dependency | Type | Owner | Status |
|----|------------|------|-------|--------|
| D-1 | PostgreSQL 数据库 | Infrastructure | DevOps | Ready |
| D-2 | Organization 模块 | Code | Epic 2 | Pending |
| D-3 | User 种子数据 | Data | Epic 1 | Done |

---

## 13. Test Strategy

### 13.1 Unit Tests

**Coverage Target:** 80%+

**Key Test Cases:**

**PasswordService:**
```typescript
describe('PasswordService', () => {
  it('should hash password with bcrypt', async () => {
    const password = 'Test@123';
    const hash = await passwordService.hashPassword(password);
    expect(hash).not.toBe(password);
    expect(hash.startsWith('$2b$')).toBe(true);
  });

  it('should validate password complexity', () => {
    expect(passwordService.validatePasswordStrength('weak').isValid).toBe(false);
    expect(passwordService.validatePasswordStrength('Test@123').isValid).toBe(true);
  });

  it('should reject password without uppercase', () => {
    const result = passwordService.validatePasswordStrength('test1234');
    expect(result.isValid).toBe(false);
    expect(result.errors).toContain('密码必须包含至少一个大写字母');
  });
});
```

**AuthService:**
```typescript
describe('AuthService', () => {
  it('should return JWT token on successful login', async () => {
    const result = await authService.login({
      username: 'testuser',
      password: 'Test@123'
    });
    expect(result.accessToken).toBeDefined();
    expect(result.expiresIn).toBe('8h');
  });

  it('should throw UnauthorizedException for wrong password', async () => {
    await expect(
      authService.login({ username: 'testuser', password: 'wrong' })
    ).rejects.toThrow(UnauthorizedException);
  });

  it('should add token to blacklist on force logout', async () => {
    await authService.forceLogout('user-id');
    const isBlacklisted = await tokenBlacklistService.isBlacklisted(token);
    expect(isBlacklisted).toBe(true);
  });
});
```

### 13.2 Integration Tests

**AuthController Integration:**
```typescript
describe('AuthController (e2e)', () => {
  it('POST /auth/login should return token', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'admin', password: 'Test@123' })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.accessToken).toBeDefined();
  });

  it('GET /auth/me should return user info with valid token', async () => {
    const loginResponse = await login('admin', 'Test@123');
    const token = loginResponse.data.accessToken;

    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.username).toBe('admin');
  });

  it('should return 401 for blacklisted token', async () => {
    const loginResponse = await login('admin', 'Test@123');
    const token = loginResponse.data.accessToken;

    // Force logout
    await request(app.getHttpServer())
      .put('/users/admin-id/force-logout')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // Try to use blacklisted token
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });
});
```

### 13.3 E2E Tests

**Login Flow:**
```typescript
describe('Login Flow', () => {
  it('should complete full login flow', async () => {
    // Navigate to login page
    await page.goto('/login');

    // Fill form
    await page.fill('input[name="username"]', 'admin');
    await page.fill('input[name="password"]', 'Test@123');

    // Submit
    await page.click('button[type="submit"]');

    // Verify redirect to dashboard
    await expect(page).toHaveURL('/dashboard');

    // Verify user info displayed
    await expect(page.locator('.user-name')).toHaveText('管理员');
  });

  it('should show error for wrong credentials', async () => {
    await page.goto('/login');
    await page.fill('input[name="username"]', 'admin');
    await page.fill('input[name="password"]', 'wrong');
    await page.click('button[type="submit"]');

    await expect(page.locator('.ant-message-error')).toBeVisible();
    await expect(page).toHaveURL('/login');
  });
});
```

### 13.4 Security Tests

| Test Case | Description | Expected Result |
|-----------|-------------|-----------------|
| SEC-1 | SQL 注入测试 | 请求被拒绝或参数被转义 |
| SEC-2 | XSS 测试 | 脚本被转义，不执行 |
| SEC-3 | 暴力破解测试 | 5次失败后账号锁定 |
| SEC-4 | Token 伪造测试 | 返回 401 错误 |
| SEC-5 | 过期 Token 测试 | 返回 401 错�� |

---

## 14. Implementation Notes

### 14.1 Seed Data

初始化系统管理员账号用于测试：

```typescript
// apps/api/prisma/seed.ts
async function seedUsers() {
  const passwordService = new PasswordService();
  const hashedPassword = await passwordService.hashPassword('Admin@123');

  await prisma.user.create({
    data: {
      username: 'admin',
      password: hashedPassword,
      realName: '系统管理员',
      roles: ['SYSTEM_ADMIN'],
      organizationId: cityBureauId,
      status: 'ACTIVE',
    },
  });
}
```

### 14.2 Configuration Best Practices

1. **JWT Secret:** 至少 32 字符，使用强随机生成
2. **Token 有效期:** 生产环境建议 8 小时
3. **bcrypt Cost Factor:** 10（平衡安全性和性能）
4. **黑名单清理:** 每小时清理过期条目

### 14.3 Frontend Login Page Design

参考 UX Design Specification:
- 居中卡片布局
- 主按钮：警务深蓝 (#1E3A5F)
- 密码框支持显示/隐藏切换
- 错误提示显示在表单下方（红色文字）
- 加载状态显示 Loading 图标

---

## Appendix A: API Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| AUTH_FAILED | 401 | 用户名或密码错误 |
| ACCOUNT_DISABLED | 403 | 账号已禁用 |
| TOKEN_EXPIRED | 401 | Token 已过期 |
| TOKEN_INVALID | 401 | Token 无效 |
| TOKEN_BLACKLISTED | 401 | Token 已被撤销 |
| PASSWORD_TOO_WEAK | 400 | 密码复杂度不足 |
| PASSWORD_MISMATCH | 400 | 原密码错误 |
| ACCOUNT_LOCKED | 403 | 账号已锁定 |

---

## Appendix B: Audit Log Actions

| Action | Description | Resource Type |
|--------|-------------|---------------|
| LOGIN_SUCCESS | 登录成功 | session |
| LOGIN_FAILED | 登录失败 | session |
| LOGOUT | 用户登出 | session |
| FORCE_LOGOUT | 管理员强制下线 | session |
| PASSWORD_CHANGED | 密码修改 | user |
| PASSWORD_RESET | 密码重置 | user |

---

_Generated by BMad Method - Epic Tech Context Workflow_
_Last Updated: 2025-11-30_
