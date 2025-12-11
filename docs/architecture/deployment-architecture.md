# Deployment Architecture

## 部署拓扑

```
┌─────────────────────────────────────────────────┐
│                  内网环境                        │
│                                                 │
│   ┌─────────┐    ┌─────────┐    ┌─────────┐   │
│   │ Browser │───►│  Nginx  │───►│ Node.js │   │
│   │  (PC)   │    │ :80/443 │    │ :3000   │   │
│   └─────────┘    └─────────┘    └────┬────┘   │
│                                      │         │
│                                      ▼         │
│                               ┌─────────┐      │
│                               │PostgreSQL│     │
│                               │  :5432   │     │
│                               └─────────┘      │
│                                                 │
│   ┌─────────────────────────────────────────┐  │
│   │           文件存储 (NAS/本地)             │  │
│   └─────────────────────────────────────────┘  │
│                                                 │
└─────────────────────────────────────────────────┘
```

## 服务器配置要求

| 组件 | 最低配置 | 推荐配置 |
|------|----------|----------|
| 应用服务器 | 4核 8G | 8核 16G |
| 数据库服务器 | 4核 8G | 8核 32G |
| 存储空间 | 100GB | 500GB |

## Docker 部署 (可选)

```yaml
# docker-compose.yml
version: '3.8'
services:
  web:
    build: ./apps/web
    ports:
      - "80:80"
    depends_on:
      - api

  api:
    build: ./apps/api
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=postgresql://user:pass@db:5432/minyisuqiu
    depends_on:
      - db

  db:
    image: postgres:16
    volumes:
      - postgres_data:/var/lib/postgresql/data
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=pass
      - POSTGRES_DB=minyisuqiu

volumes:
  postgres_data:
```

---
