# Epic to Architecture Mapping

| Epic | 主要模块 | 数据库表 | 关键组件 |
|------|----------|----------|----------|
| 用户认证与账号管理 | auth, user | users, sessions | LoginPage, UserManagement |
| 组织架构管理 | organization | organizations | OrgTree, DepartmentForm |
| 投诉登记 | complaint | complaints | ComplaintForm, ChannelTabs |
| 投诉派发 | complaint, workflow | complaints, workflow_logs | DispatchModal, UnitSelector |
| 督办管理 | workflow | complaints, holidays | SlaIndicator, OverdueList |
| 投诉办理与反馈 | complaint, file | complaints, attachments | FeedbackForm, AttachmentPanel |
| 审核与办结 | complaint, workflow | complaints, workflow_logs | ReviewDrawer, CompleteModal |
| 移交流程 | complaint | complaints | TransferForm |
| 统计报表 | statistics | (聚合查询) | ReportTable, ExportButton |
| 数据可视化 | statistics | (聚合查询) | TrendChart, PieChart, BarChart |
| 消息通知 | notification | notifications | NotificationCenter, MessageBadge |
| 系统审计 | audit | audit_logs | AuditLogList |

---
