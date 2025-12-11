# Decision Summary

| Category | Decision | Version | Affects | Rationale |
|----------|----------|---------|---------|-----------|
| Language | TypeScript | 5.x | 全部 | 类型安全，前后端统一 |
| Runtime | Node.js | 22 LTS | 后端 | 长期支持，性能优异 |
| Frontend Framework | React | 19.x | 前端 | 生态成熟，与 Ant Design 兼容 |
| Build Tool | Vite | 7.x | 前端 | 快速构建，HMR 优秀 |
| UI Library | Ant Design | 6.x | 前端 | 企业级组件，中文文档完善 |
| Backend Framework | NestJS | 11.x | 后端 | 模块化架构，TypeScript 原生 |
| Database | PostgreSQL | 16.x | 后端 | 事务支持，JSON 查询能力 |
| ORM | Prisma | 7.x | 后端 | 类型安全，迁移方便 |
| State Management | Zustand | 5.x | 前端 | 轻量简洁，学习成本低 |
| Charts | AntV G2Plot | 2.x | 前端 | 与 Ant Design 风格统一 |
| API Style | REST | - | 全部 | 简单直观，符合政务系统 |
| Auth | JWT + RBAC | - | 全部 | 无状态，支持多租户 |
| Package Manager | pnpm | 9.x | 全部 | 磁盘效率高，Monorepo 支持好 |

---
