# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**鞍山市公安局民意感知中心** (Anshan Public Security Bureau Public Opinion Sensing Center) is a greenfield government digital transformation project for complaint management and data analysis. The system replaces manual Excel-based complaint processing with a full-featured digital platform serving Anshan city police bureau and 12 district/county sub-bureaus.

**Project Type:** SaaS B2B Government Internal Platform
**Tech Stack:** TypeScript full-stack (React + NestJS + PostgreSQL)
**Architecture:** Monorepo with pnpm workspaces
**Scale:** 50+ concurrent users, 5,000-10,000 complaints/year

## Development Methodology

This project uses **BMad Method v6** for AI-assisted development. Key workflow files:

- `docs/bmm-workflow-status.yaml` - Tracks Analysis/Planning/Solutioning phases
- `docs/sprint-artifacts/sprint-status.yaml` - Tracks Implementation phase (epics/stories)
- Planning documents: `docs/product-brief-*.md`, `docs/prd/`, `docs/ux-design-specification.md`, `docs/architecture/`, `docs/epics/`

**Agent workflow:** The project uses specialized AI agents (PM, Architect, SM, DEV) to guide development through workflow commands like `/bmad:bmm:workflows:sprint-planning`. Always check workflow status files for current phase.

## Project Structure

```
minyisuqiu/
├── apps/
│   ├── web/              # React + Vite frontend
│   │   ├── src/
│   │   │   ├── components/
│   │   │   │   ├── common/     # Basic reusable components
│   │   │   │   └── business/   # Domain-specific components
│   │   │   ├── pages/          # Route pages
│   │   │   │   ├── auth/       # Login
│   │   │   │   ├── complaint/  # Complaint management
│   │   │   │   ├── statistics/ # Statistics & charts
│   │   │   │   ├── dashboard/  # Dashboard/workbench
│   │   │   │   └── system/     # System admin
│   │   │   ├── services/       # API calls (Axios)
│   │   │   ├── stores/         # Zustand state management
│   │   │   ├── hooks/          # Custom React hooks
│   │   │   ├── layouts/        # Layout components
│   │   │   └── utils/          # Utility functions
│   │   └── vite.config.ts
│   │
│   └── api/              # NestJS backend
│       ├── src/
│       │   ├── modules/        # Business modules
│       │   │   ├── auth/       # Authentication (JWT)
│       │   │   ├── user/       # User management
│       │   │   ├── organization/  # Org hierarchy
│       │   │   ├── complaint/  # Complaint CRUD
│       │   │   ├── workflow/   # State machine & SLA
│       │   │   ├── statistics/ # Reports & analytics
│       │   │   ├── notification/  # In-app messages
│       │   │   ├── file/       # File uploads
│       │   │   └── audit/      # Audit logs
│       │   ├── common/         # Shared utilities
│       │   │   ├── decorators/
│       │   │   ├── guards/     # Auth guards
│       │   │   ├── interceptors/
│       │   │   └── pipes/      # Validation pipes
│       │   ├── config/         # Configuration
│       │   └── prisma/
│       │       └── schema.prisma
│       └── test/
│
├── packages/
│   └── shared/           # Shared types/constants/utils
│       ├── types/        # TypeScript interfaces
│       ├── constants/    # Complaint statuses, roles, etc.
│       └── utils/        # Date/time utilities
│
├── docs/                 # Planning artifacts (PRD, Architecture, Epics)
├── .bmad/                # BMad Method agents & workflows
└── pnpm-workspace.yaml
```

## Tech Stack

### Frontend
- **React 18.3** + **TypeScript 5.x** - UI framework
- **Vite 6.x** - Build tool
- **Ant Design 5.x** - UI components (Chinese locale)
- **AntV G2Plot 2.x** - Charts (30+ visualizations)
- **Zustand 5.x** - State management (lightweight)
- **React Router 6.x** - Routing
- **Axios 1.x** - HTTP client
- **Day.js 1.x** - Date manipulation

### Backend
- **Node.js 22 LTS** - Runtime
- **NestJS 10.x** - Framework (modular architecture)
- **TypeScript 5.x** - Type safety
- **Prisma 6.x** - ORM (type-safe database access)
- **PostgreSQL 16.x** - Database
- **JWT** - Authentication (8-hour sessions)
- **bcrypt** - Password hashing
- **class-validator** + **class-transformer** - DTO validation

### DevOps
- **pnpm 9.x** - Package manager (monorepo workspaces)

## Key Architecture Decisions

### Multi-Tenancy
- **Row-Level Security:** Data isolation via `organizationId` column
- **Role-Based Access Control (RBAC):** 6 roles with different permissions
  - System Admin: Full access
  - City Bureau Admin/Operator: All complaints
  - District Bureau Admin/Handler: Own unit only
  - Transfer Department Handler: Transferred complaints only

### Complaint State Machine
Statuses: `draft → pending → dispatched → processing → submitted → approved/rejected/transferred → completed`

Workflow engine (`apps/api/src/modules/workflow/`) manages transitions and logs.

### SLA Calculation
- **Business days only:** 5 working days from dispatch date
- **Automatic holiday skipping:** System references holiday calendar table
- **Warning thresholds:** Day 4 = yellow alert, Day 5+ = red (overdue)

### File Management
- **Supported formats:** Audio (mp3/wav), Images (jpg/png), Docs (pdf/doc/docx/xls/xlsx)
- **Limits:** 50MB per file, 10 files per submission
- **Storage:** Files stored in database as binary (Prisma `Bytes` type) or file system (TBD in implementation)

## Project Initialization

**Prerequisites:**
- Node.js 22 LTS
- PostgreSQL 16.x
- pnpm 9.x

```bash
# 1. Create monorepo structure
mkdir minyisuqiu && cd minyisuqiu
pnpm init

# 2. Configure pnpm workspaces
cat > pnpm-workspace.yaml << 'EOF'
packages:
  - 'apps/*'
  - 'packages/*'
EOF

# 3. Create directory structure
mkdir -p apps/web apps/api packages/shared

# 4. Initialize frontend (Vite + React)
cd apps/web
pnpm create vite . --template react-ts
pnpm add antd @ant-design/icons @ant-design/charts zustand axios dayjs
pnpm add react-router-dom
pnpm add -D @types/node

# 5. Initialize backend (NestJS)
cd ../api
npx @nestjs/cli new . --package-manager pnpm --skip-git
pnpm add @prisma/client class-validator class-transformer bcrypt jsonwebtoken uuid
pnpm add -D prisma @types/bcrypt @types/jsonwebtoken

# 6. Initialize shared package
cd ../../packages/shared
pnpm init
mkdir -p src/types src/constants src/utils

# 7. Install all dependencies
cd ../..
pnpm install
```

## Environment Configuration

**Backend (.env):**
```env
DATABASE_URL="postgresql://user:password@localhost:5432/minyisuqiu"
JWT_SECRET="your-jwt-secret-key-here"
JWT_EXPIRES_IN="8h"
NODE_ENV="development"
PORT=3000
```

**Frontend (.env):**
```env
VITE_API_BASE_URL="http://localhost:3000/api"
```

## Common Development Commands

### Database
```bash
# Generate Prisma client
cd apps/api
pnpm prisma generate

# Create migration
pnpm prisma migrate dev --name <migration_name>

# Apply migrations
pnpm prisma migrate deploy

# Seed database
pnpm prisma db seed

# Open Prisma Studio (database GUI)
pnpm prisma studio
```

### Backend
```bash
cd apps/api

# Development
pnpm run start:dev

# Build
pnpm run build

# Production
pnpm run start:prod

# Run tests
pnpm run test
pnpm run test:watch
pnpm run test:e2e
```

### Frontend
```bash
cd apps/web

# Development server
pnpm run dev

# Build for production
pnpm run build

# Preview production build
pnpm run preview

# Type checking
pnpm run tsc --noEmit
```

### Monorepo Root
```bash
# Install all dependencies
pnpm install

# Run workspace-specific command
pnpm --filter @minyisuqiu/api <command>
pnpm --filter @minyisuqiu/web <command>

# Run commands in all workspaces
pnpm -r <command>
```

## Code Architecture Guidelines

### File Size Limits
- **TypeScript/JavaScript:** Max 200 lines per file
- Break larger components/services into smaller modules
- Use composition over large monolithic files

### File Organization
- Max 8 files per folder - create subfolders if exceeded
- Group related functionality together
- Follow domain-driven design for backend modules

### Code Quality Standards
Avoid these code smells:
- **Rigidity:** Hard-coded dependencies, tight coupling
- **Redundancy:** Duplicated logic across multiple locations
- **Circular Dependencies:** Modules depending on each other
- **Fragility:** Changes breaking unrelated parts
- **Obscurity:** Unclear naming, missing documentation
- **Data Clumps:** Same parameters appearing together repeatedly
- **Needless Complexity:** Over-engineering simple problems

### Module Independence
Each NestJS module should be:
- Self-contained with clear boundaries
- Exported services properly defined
- Dependencies injected via constructors
- Testable in isolation

## Domain Model

### Core Entities

**Complaint (投诉件):**
- 4 channels: Phone, Letter, Visit, Online
- 7 categories: Law Enforcement, Traffic, Window Service, Noise, Pet, Fire, Other
- Lifecycle: Draft → Pending → Dispatched → Processing → Submitted → Reviewed → Completed
- SLA tracking: 5 working days from dispatch

**Organization (组织架构):**
- Hierarchical: City Bureau → District Bureaus / Traffic Police / Transfer Depts
- Multi-tenancy via `organizationId`

**User (用户):**
- 6 roles with different access levels
- JWT-based authentication (8-hour sessions)
- Auto-logout after 30 minutes inactivity

**Workflow Log (流转日志):**
- Tracks all state transitions
- Records operator, timestamp, action, and notes

## API Conventions

### REST Endpoints
- Use standard HTTP methods: GET, POST, PUT/PATCH, DELETE
- Versioning: `/api/v1/...`
- Resource naming: Plural nouns (`/complaints`, `/users`)
- Filtering: Query parameters (`?status=pending&organizationId=123`)

### Response Format
```typescript
// Success
{
  success: true,
  data: T,
  message?: string
}

// Error
{
  success: false,
  error: {
    code: string,
    message: string,
    details?: any
  }
}
```

### DTO Validation
- Use `class-validator` decorators on all DTOs
- Validate at controller level with `ValidationPipe`
- Transform payloads with `class-transformer`

## Frontend Patterns

### Component Structure
```tsx
// Component file structure
import React from 'react'
import { ComponentProps } from './types'
import styles from './Component.module.css'

interface Props extends ComponentProps {
  // ...
}

export const Component: React.FC<Props> = ({ prop1, prop2 }) => {
  // Hooks
  // Event handlers
  // Effects

  return (
    // JSX
  )
}
```

### State Management
- **Zustand stores:** One store per domain (`useAuthStore`, `useComplaintStore`)
- **React Query:** For server state (use if needed for caching)
- **Local state:** useState for UI-only state

### Routing
- Nested routes for hierarchical pages
- Protected routes with auth guards
- Lazy loading for code splitting

## Testing Strategy

### Backend
- **Unit tests:** Service layer logic
- **Integration tests:** Module interactions
- **E2E tests:** Critical user flows (login, complaint workflow)

### Frontend
- **Component tests:** User interactions
- **Integration tests:** Page-level flows
- **Visual regression:** Ant Design theming consistency

## Security Considerations

### Authentication & Authorization
- Password complexity: Min 8 chars, uppercase, lowercase, numbers
- Bcrypt hashing (cost factor 10)
- JWT with short expiration (8 hours)
- Role-based guards on all protected routes

### Data Protection
- Multi-tenant isolation via organization filtering
- Audit logs for all sensitive operations
- File upload validation (type, size)
- SQL injection prevention via Prisma (parameterized queries)

### Session Management
- Auto-logout after 30 minutes inactivity
- Admin can force logout users
- Login activity tracking (IP, device, timestamp)

## Statistics & Reporting

### Key Metrics
- **Volume:** Total complaints, by category, by organization
- **Trend:** Year-over-year (YoY), Month-over-month (MoM)
- **SLA:** Overdue rate, completion rate
- **Satisfaction:** Satisfaction rate by organization/time period
- **Status:** Distribution (Pending, Processing, Completed, etc.)

### Chart Types (30+ visualizations)
- Line charts: Trends over time
- Bar charts: Category/organization comparisons
- Pie charts: Distribution by category
- Stacked bars: Multi-dimensional breakdowns
- Tables: Detailed data exports

### Export Formats
- Excel (.xlsx)
- PDF reports

## Epic Overview

The project is divided into 8 epics (see `docs/epics.md` for details):

1. **Infrastructure & Auth** - Project setup, login, JWT, password management
2. **Organization Management** - Multi-level org hierarchy, user/role management
3. **Complaint Registration** - 4-channel complaint intake, category assignment
4. **Dispatch & SLA** - Smart routing, 5-day working day SLA, overdue alerts
5. **Handling & Review** - District bureau feedback, file uploads, city bureau approval
6. **Transfer Process** - Non-police business handoff to other departments
7. **Statistics & Visualization** - 30+ charts, 4 core reports
8. **Notifications & Audit** - In-app messages, audit logs, system config

Implementation follows epic sequence with story-by-story delivery (tracked in `docs/sprint-artifacts/sprint-status.yaml`).

## Important Context

### Chinese Government Project Specifics
- **Language:** All UI text in Simplified Chinese
- **Working days:** Monday-Friday (weekends/holidays excluded from SLA)
- **Hierarchy:** Respect organizational structure (city bureau → district bureaus)
- **Audit:** Full traceability required for government accountability

### UX Design
- Ant Design components configured with Chinese locale
- Desktop-first design (internal office use)
- Consistent color scheme (see `docs/ux-design-specification.md`)
- Accessibility for government workers (clear labels, tooltips)

## Troubleshooting

### Common Issues
1. **Prisma client out of sync:** Run `pnpm prisma generate` after schema changes
2. **Port conflicts:** Backend uses port 3000, frontend uses port 5173 (Vite default)
3. **CORS errors:** Configure NestJS CORS in `main.ts`
4. **Workspace resolution:** Ensure `pnpm-workspace.yaml` includes all packages
5. **TypeScript errors in shared package:** Verify `tsconfig.json` paths mapping

### BMad Method Workflow Commands
If unsure about next steps, load any BMad agent and run:
```
/bmad:bmm:workflows:workflow-status
```

This will show current phase and recommended next workflow.

## Learning Resources

- **Ant Design:** https://ant.design/
- **NestJS:** https://docs.nestjs.com/
- **Prisma:** https://www.prisma.io/docs
- **Zustand:** https://zustand-demo.pmnd.rs/
- **BMad Method:** `.bmad/bmm/docs/README.md` (project-specific methodology docs)

---

**Note:** This is a greenfield project currently in the Planning/Solutioning phase. Refer to `docs/bmm-workflow-status.yaml` for current phase status and `docs/sprint-artifacts/sprint-status.yaml` (when created) for implementation tracking.
