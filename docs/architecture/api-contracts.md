# API Contracts

## 统一响应格式

```typescript
// 成功响应
{
  "success": true,
  "data": { ... },
  "message": "操作成功"
}

// 分页响应
{
  "success": true,
  "data": {
    "items": [ ... ],
    "total": 100,
    "page": 1,
    "pageSize": 20
  }
}

// 错误响应
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "投诉内容不能为空",
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

## 核心 API 端点

| 方法 | 路径 | 描述 | 权限 |
|------|------|------|------|
| POST | /auth/login | 用户登录 | 公开 |
| POST | /auth/logout | 退出登录 | 已认证 |
| GET | /users | 用户列表 | 管理员 |
| POST | /users | 创建用户 | 管理员 |
| GET | /organizations | 组织列表 | 已认证 |
| POST | /organizations | 创建组织 | 系统管理员 |
| GET | /complaints | 投诉列表 | 已认证（数据隔离） |
| POST | /complaints | 创建投诉 | 市局 |
| GET | /complaints/:id | 投诉详情 | 已认证（数据隔离） |
| PUT | /complaints/:id/accept | 受理投诉 | 市局 |
| PUT | /complaints/:id/dispatch | 派发投诉 | 市局 |
| PUT | /complaints/:id/feedback | 提交反馈 | 分县局 |
| PUT | /complaints/:id/review | 审核反馈 | 市局 |
| PUT | /complaints/:id/complete | 办结投诉 | 市局 |
| PUT | /complaints/:id/transfer | 移交投诉 | 市局 |
| POST | /complaints/:id/extension | 申请延期 | 分县局 |
| GET | /statistics/overview | 统计概览 | 已认证 |
| GET | /statistics/trend | 趋势统计 | 已认证 |
| GET | /statistics/export | 导出报表 | 市局/分县局管理员 |
| GET | /notifications | 通知列表 | 已认证 |
| PUT | /notifications/:id/read | 标记已读 | 已认证 |
| GET | /audit-logs | 审计日志 | 管理员 |

---
