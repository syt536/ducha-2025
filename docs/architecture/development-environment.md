# Development Environment

## Prerequisites

| 工具 | 版本 | 说明 |
|------|------|------|
| Node.js | 22 LTS | 运行时 |
| pnpm | 9.x | 包管理器 |
| PostgreSQL | 16.x | 数据库 |
| Git | 最新 | 版本控制 |
| VSCode | 最新 | 推荐编辑器 |

## Setup Commands

```bash
# 1. 克隆代码
git clone <repository-url>
cd minyisuqiu-platform

# 2. 安装依赖
pnpm install

# 3. 配置环境变量
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
# 编辑 .env 文件配置数据库连接等

# 4. 初始化数据库
cd apps/api
pnpm prisma migrate dev
pnpm prisma db seed

# 5. 启动开发服务器
cd ../..
pnpm dev  # 同时启动前后端

# 6. 访问应用
# 前端: http://localhost:5173
# 后端: http://localhost:3000
# API 文档: http://localhost:3000/api-docs (如启用 Swagger)
```

## VSCode 推荐扩展

```json
{
  "recommendations": [
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode",
    "prisma.prisma",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-typescript-next"
  ]
}
```

---
