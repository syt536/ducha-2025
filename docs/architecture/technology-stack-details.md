# Technology Stack Details

## Core Technologies

### Frontend Stack

| 技术 | 版本 | 用途 |
|------|------|------|
| React | 19.x | UI 框架 |
| TypeScript | 5.x | 类型系统 |
| Vite | 7.x | 构建工具 |
| Ant Design | 6.x | UI 组件库 |
| AntV G2Plot | 2.x | 图表库 |
| Zustand | 5.x | 状态管理 |
| Axios | 1.x | HTTP 客户端 |
| React Router | 7.x | 路由 |
| Day.js | 1.x | 日期处理 |

### Backend Stack

| 技术 | 版本 | 用途 |
|------|------|------|
| Node.js | 22 LTS | 运行时 |
| NestJS | 11.x | 后端框架 |
| TypeScript | 5.x | 类型系统 |
| Prisma | 7.x | ORM |
| PostgreSQL | 16.x | 数据库 |
| bcrypt | 5.x | 密码加密 |
| jsonwebtoken | 9.x | JWT 处理 |
| class-validator | 0.14.x | 请求验证 |
| class-transformer | 0.5.x | 数据转换 |

## Integration Points

```
┌─────────────────┐     HTTP/REST      ┌─────────────────┐
│   Web Browser   │◄──────────────────►│   NestJS API    │
│   (React App)   │                    │   (Port 3000)   │
└─────────────────┘                    └────────┬────────┘
                                                │
                                                │ Prisma
                                                ▼
                                       ┌─────────────────┐
                                       │   PostgreSQL    │
                                       │   (Port 5432)   │
                                       └─────────────────┘

可选集成点（预留）：
- 邮件服务 (SMTP)
- 短信网关 (HTTP API)
- 文件存储 (本地/MinIO)
```

---
