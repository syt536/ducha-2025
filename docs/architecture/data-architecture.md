# Data Architecture

## 核心数据模型

```prisma
// apps/api/src/prisma/schema.prisma

// 用户表
model User {
  id             String        @id @default(uuid())
  username       String        @unique
  password       String
  realName       String        @map("real_name")
  phone          String?
  email          String?
  organizationId String        @map("organization_id")
  roles          Role[]
  status         UserStatus    @default(ACTIVE)
  createdAt      DateTime      @default(now()) @map("created_at")
  updatedAt      DateTime      @updatedAt @map("updated_at")

  organization   Organization  @relation(fields: [organizationId], references: [id])
  complaints     Complaint[]   @relation("CreatedComplaints")

  @@map("users")
}

// 组织架构表
model Organization {
  id        String           @id @default(uuid())
  name      String
  code      String           @unique
  type      OrganizationType
  parentId  String?          @map("parent_id")
  policeCount Int?           @map("police_count") // 警力人数（用于百警投诉数）
  status    OrgStatus        @default(ACTIVE)
  createdAt DateTime         @default(now()) @map("created_at")
  updatedAt DateTime         @updatedAt @map("updated_at")

  parent    Organization?    @relation("OrgHierarchy", fields: [parentId], references: [id])
  children  Organization[]   @relation("OrgHierarchy")
  users     User[]
  assignedComplaints  Complaint[] @relation("AssignedComplaints")
  transferredComplaints Complaint[] @relation("TransferredComplaints")

  @@map("organizations")
}

// 投诉表
model Complaint {
  id              String          @id @default(uuid())
  complaintNo     String          @unique @map("complaint_no")

  // 投诉人信息
  complainantName String          @map("complainant_name")
  complainantPhone String?        @map("complainant_phone")
  complainantIdCard String?       @map("complainant_id_card")

  // 投诉内容
  channel         ComplaintChannel // 来电/来信/来访/网络
  category        ComplaintCategory
  content         String          @db.Text
  location        String?

  // 状态与流程
  status          ComplaintStatus
  assignedOrgId   String?         @map("assigned_org_id")
  transferredOrgId String?        @map("transferred_org_id")

  // 时间节点
  dispatchedAt    DateTime?       @map("dispatched_at")
  deadline        DateTime?
  completedAt     DateTime?       @map("completed_at")

  // 结果
  satisfaction    Satisfaction?
  isOverdue       Boolean         @default(false) @map("is_overdue")

  // 审计字段
  createdById     String          @map("created_by_id")
  createdAt       DateTime        @default(now()) @map("created_at")
  updatedAt       DateTime        @updatedAt @map("updated_at")

  // 关联
  createdBy       User            @relation("CreatedComplaints", fields: [createdById], references: [id])
  assignedOrg     Organization?   @relation("AssignedComplaints", fields: [assignedOrgId], references: [id])
  transferredOrg  Organization?   @relation("TransferredComplaints", fields: [transferredOrgId], references: [id])
  workflowLogs    WorkflowLog[]
  attachments     Attachment[]

  @@index([status])
  @@index([assignedOrgId])
  @@index([createdAt])
  @@map("complaints")
}

// 工作流日志表
model WorkflowLog {
  id          String          @id @default(uuid())
  complaintId String          @map("complaint_id")
  fromStatus  ComplaintStatus @map("from_status")
  toStatus    ComplaintStatus @map("to_status")
  action      String
  comment     String?         @db.Text
  operatorId  String          @map("operator_id")
  createdAt   DateTime        @default(now()) @map("created_at")

  complaint   Complaint       @relation(fields: [complaintId], references: [id])

  @@index([complaintId])
  @@map("workflow_logs")
}

// 附件表
model Attachment {
  id          String          @id @default(uuid())
  complaintId String          @map("complaint_id")
  fileName    String          @map("file_name")
  fileType    String          @map("file_type")
  fileSize    Int             @map("file_size")
  filePath    String          @map("file_path")
  uploaderId  String          @map("uploader_id")
  createdAt   DateTime        @default(now()) @map("created_at")

  complaint   Complaint       @relation(fields: [complaintId], references: [id])

  @@map("attachments")
}

// 消息通知表
model Notification {
  id          String          @id @default(uuid())
  type        NotificationType
  title       String
  content     String          @db.Text
  targetUserId String?        @map("target_user_id")
  targetOrgId String?         @map("target_org_id")
  relatedId   String?         @map("related_id") // 关联的投诉ID
  isRead      Boolean         @default(false) @map("is_read")
  createdAt   DateTime        @default(now()) @map("created_at")

  @@index([targetUserId, isRead])
  @@index([targetOrgId])
  @@map("notifications")
}

// 审计日志表
model AuditLog {
  id          String          @id @default(uuid())
  action      String
  resourceType String         @map("resource_type")
  resourceId  String          @map("resource_id")
  userId      String          @map("user_id")
  ipAddress   String?         @map("ip_address")
  userAgent   String?         @map("user_agent")
  details     Json?
  createdAt   DateTime        @default(now()) @map("created_at")

  @@index([resourceType, resourceId])
  @@index([userId])
  @@index([createdAt])
  @@map("audit_logs")
}

// 节假日表
model Holiday {
  id        String      @id @default(uuid())
  date      DateTime    @db.Date
  name      String
  type      HolidayType
  year      Int
  createdAt DateTime    @default(now()) @map("created_at")

  @@unique([date])
  @@index([year])
  @@map("holidays")
}

// 枚举定义
enum Role {
  SYSTEM_ADMIN
  CITY_ADMIN
  CITY_OPERATOR
  DISTRICT_ADMIN
  DISTRICT_OPERATOR
  TRANSFER_OPERATOR
}

enum OrganizationType {
  CITY
  DISTRICT
  TRAFFIC
  SPECIAL_UNIT
  TRANSFER
}

enum ComplaintStatus {
  REGISTERED
  ACCEPTED
  DISPATCHED
  PROCESSING
  FEEDBACK_SUBMITTED
  REVIEW_APPROVED
  RETURNED
  COMPLETED
  TRANSFERRED
  TRANSFER_PROCESSING
  TRANSFER_FEEDBACK
  TRANSFER_COMPLETED
  EXTENSION_PENDING
}

enum ComplaintChannel {
  PHONE
  LETTER
  VISIT
  ONLINE
}

enum ComplaintCategory {
  LAW_ENFORCEMENT
  TRAFFIC
  SERVICE_WINDOW
  NOISE
  DOG_MANAGEMENT
  FIRE_SAFETY
  OTHER
}

enum Satisfaction {
  SATISFIED
  UNSATISFIED
}

enum HolidayType {
  HOLIDAY
  WORKDAY
}

enum UserStatus {
  ACTIVE
  DISABLED
}

enum OrgStatus {
  ACTIVE
  DISABLED
}

enum NotificationType {
  COMPLAINT_DISPATCHED       // 投诉已派发 - 通知分县局
  COMPLAINT_OVERDUE_WARNING  // 即将超期预警 - 通知承办单位
  COMPLAINT_OVERDUE          // 已超期 - 通知承办单位和市局
  FEEDBACK_SUBMITTED         // 反馈已提交 - 通知市局审核
  FEEDBACK_RETURNED          // 反馈被退回 - 通知分县局重新办理
  TRANSFER_RECEIVED          // 移交件已接收 - 通知移交部门
  EXTENSION_RESULT           // 延期审批结果 - 通知申请单位
  COMPLAINT_COMPLETED        // 投诉已办结 - 可选通知投诉人
}
```

---
