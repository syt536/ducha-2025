# Project Structure

```
minyisuqiu-platform/
├── apps/
│   ├── web/                          # 前端应用
│   │   ├── src/
│   │   │   ├── assets/               # 静态资源
│   │   │   ├── components/           # 通用组件
│   │   │   │   ├── common/           # 基础组件
│   │   │   │   └── business/         # 业务组件
│   │   │   ├── hooks/                # 自定义 Hooks
│   │   │   ├── layouts/              # 布局组件
│   │   │   ├── pages/                # 页面组件
│   │   │   │   ├── auth/             # 登录相关
│   │   │   │   ├── complaint/        # 投诉管理
│   │   │   │   ├── statistics/       # 统计分析
│   │   │   │   ├── dashboard/        # 工作台
│   │   │   │   └── system/           # 系统管理
│   │   │   ├── services/             # API 调用
│   │   │   ├── stores/               # Zustand 状态
│   │   │   ├── styles/               # 全局样式
│   │   │   ├── types/                # 类型定义
│   │   │   ├── utils/                # 工具函数
│   │   │   ├── App.tsx
│   │   │   └── main.tsx
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   └── api/                          # 后端应用
│       ├── src/
│       │   ├── modules/              # 业务模块
│       │   │   ├── auth/             # 认证模块
│       │   │   ├── user/             # 用户管理
│       │   │   ├── organization/     # 组织架构
│       │   │   ├── complaint/        # 投诉管理
│       │   │   ├── workflow/         # 工作流引擎
│       │   │   ├── statistics/       # 统计分析
│       │   │   ├── notification/     # 消息通知
│       │   │   ├── file/             # 文件管理
│       │   │   └── audit/            # 审计日志
│       │   ├── common/               # 公共模块
│       │   │   ├── decorators/       # 自定义装饰器
│       │   │   ├── filters/          # 异常过滤器
│       │   │   ├── guards/           # 守卫
│       │   │   ├── interceptors/     # 拦截器
│       │   │   ├── pipes/            # 管道
│       │   │   └── utils/            # 工具函数
│       │   ├── config/               # 配置
│       │   ├── prisma/               # Prisma 相关
│       │   │   ├── schema.prisma
│       │   │   └── seed.ts
│       │   ├── app.module.ts
│       │   └── main.ts
│       ├── test/                     # 测试
│       ├── tsconfig.json
│       └── package.json
│
├── packages/
│   └── shared/                       # 共享包
│       ├── src/
│       │   ├── types/                # 共享类型
│       │   │   ├── complaint.ts
│       │   │   ├── user.ts
│       │   │   └── api.ts
│       │   ├── constants/            # 共享常量
│       │   │   ├── complaint-status.ts
│       │   │   └── roles.ts
│       │   └── utils/                # 共享工具
│       │       └── date.ts
│       ├── tsconfig.json
│       └── package.json
│
├── docs/                             # 项目文档
├── scripts/                          # 脚本
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

---
