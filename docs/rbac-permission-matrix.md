# RBAC 权限矩阵

| 角色 | 描述 | 核心权限 |
| ---- | ---- | -------- |
| SYSTEM_ADMIN | 系统管理员，具备全局配置与用户管理能力 | 组织管理、用户管理、审计日志、投诉登记/派发/审核、统计报表 |
| CITY_ADMIN | 市局管理员，可管理市局及下级单位 | 组织管理、用户管理、投诉登记/派发/审核、统计报表 |
| CITY_OPERATOR | 市局操作员，侧重业务流程 | 投诉登记、派发、审核、统计报表 |
| DISTRICT_ADMIN | 分县局管理员，仅限本单位 | 本单位用户管理、投诉登记/办理、统计报表 |
| DISTRICT_HANDLER | 分县局经办人 | 投诉登记/办理 |
| TRANSFER_HANDLER | 移交流程经办人 | 移交流程处理 |

## 权限 → API / 页面映射

| 权限键 | 描述 | API 示例 | 前端入口 |
| ------ | ---- | -------- | -------- |
| `MANAGE_ORGANIZATIONS` | 创建/更新组织及结构同步 | `POST/PUT /api/organizations` | `/system/organizations` |
| `MANAGE_USERS` | 创建/更新用户、分配角色 | `POST /api/users` | `/system/users` |
| `VIEW_AUDIT_LOGS` | 查询安全审计 | `GET /api/audit-logs` | `/system/audit-logs` |
| `REGISTER_COMPLAINT` | 登记投诉 | `POST /api/complaints` | `/complaints/create` |
| `DISPATCH_COMPLAINT` | 派发投诉 | `POST /api/complaints/:id/dispatch` | `/complaints/dispatch` |
| `PROCESS_COMPLAINT` | 办理投诉、提交反馈 | `POST /api/complaints/:id/process` | `/complaints/process` |
| `TRANSFER_COMPLAINT` | 移交流程处理 | `POST /api/complaints/:id/transfer` | `/complaints/transfer` |
| `REVIEW_COMPLAINT` | 市局审核结案 | `POST /api/complaints/:id/review` | `/complaints/review` |
| `VIEW_REPORTS` | 查看统计与图表 | `GET /api/reports/*` | `/reports/*` |

> 最新权限实现参考 `packages/shared/src/constants/permissions.ts` 与 `packages/shared/src/utils/role-helpers.ts`。
