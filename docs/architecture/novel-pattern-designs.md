# Novel Pattern Designs

## 1. 投诉状态机 (Complaint State Machine)

投诉件的生命周期通过状态机管理，确保状态转换的合法性和可追溯性。

### 状态定义

```typescript
// packages/shared/src/constants/complaint-status.ts
export enum ComplaintStatus {
  // 主流程状态
  REGISTERED = 'registered',           // 已登记
  ACCEPTED = 'accepted',               // 已受理
  DISPATCHED = 'dispatched',           // 已派发
  PROCESSING = 'processing',           // 办理中
  FEEDBACK_SUBMITTED = 'feedback_submitted', // 已反馈
  REVIEW_APPROVED = 'review_approved', // 审核通过
  COMPLETED = 'completed',             // 已办结
  RETURNED = 'returned',               // 已退回

  // 移交流程状态
  TRANSFERRED = 'transferred',         // 已移交
  TRANSFER_PROCESSING = 'transfer_processing', // 移交办理中
  TRANSFER_FEEDBACK = 'transfer_feedback',     // 移交已反馈
  TRANSFER_COMPLETED = 'transfer_completed',   // 移交已办结

  // 特殊状态
  EXTENSION_PENDING = 'extension_pending' // 延期审批中
}
```

### 状态转换规则

```typescript
// apps/api/src/modules/workflow/state-machine.ts
export const STATE_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  [ComplaintStatus.REGISTERED]: [
    ComplaintStatus.ACCEPTED,
    ComplaintStatus.TRANSFERRED
  ],
  [ComplaintStatus.ACCEPTED]: [
    ComplaintStatus.DISPATCHED
  ],
  [ComplaintStatus.DISPATCHED]: [
    ComplaintStatus.PROCESSING
  ],
  [ComplaintStatus.PROCESSING]: [
    ComplaintStatus.FEEDBACK_SUBMITTED,
    ComplaintStatus.EXTENSION_PENDING
  ],
  [ComplaintStatus.EXTENSION_PENDING]: [
    ComplaintStatus.PROCESSING
  ],
  [ComplaintStatus.FEEDBACK_SUBMITTED]: [
    ComplaintStatus.REVIEW_APPROVED,
    ComplaintStatus.RETURNED
  ],
  [ComplaintStatus.RETURNED]: [
    ComplaintStatus.PROCESSING
  ],
  [ComplaintStatus.REVIEW_APPROVED]: [
    ComplaintStatus.COMPLETED
  ],
  [ComplaintStatus.COMPLETED]: [],

  // 移交流程
  [ComplaintStatus.TRANSFERRED]: [
    ComplaintStatus.TRANSFER_PROCESSING
  ],
  [ComplaintStatus.TRANSFER_PROCESSING]: [
    ComplaintStatus.TRANSFER_FEEDBACK
  ],
  [ComplaintStatus.TRANSFER_FEEDBACK]: [
    ComplaintStatus.TRANSFER_COMPLETED
  ],
  [ComplaintStatus.TRANSFER_COMPLETED]: []
};

// 状态转换权限
export const TRANSITION_PERMISSIONS: Record<string, Role[]> = {
  'registered->accepted': [Role.CITY_ADMIN, Role.CITY_OPERATOR],
  'accepted->dispatched': [Role.CITY_ADMIN, Role.CITY_OPERATOR],
  'dispatched->processing': [Role.DISTRICT_ADMIN, Role.DISTRICT_OPERATOR],
  'processing->feedback_submitted': [Role.DISTRICT_ADMIN, Role.DISTRICT_OPERATOR],
  'feedback_submitted->review_approved': [Role.CITY_ADMIN, Role.CITY_OPERATOR],
  'feedback_submitted->returned': [Role.CITY_ADMIN, Role.CITY_OPERATOR],
  'review_approved->completed': [Role.CITY_ADMIN, Role.CITY_OPERATOR],
  // ...
};
```

## 2. SLA 计算引擎 (SLA Calculation Engine)

计算投诉件的办理时限，自动跳过周末和节假日。

### 节假日表结构

```prisma
// apps/api/src/prisma/schema.prisma
model Holiday {
  id        String   @id @default(uuid())
  date      DateTime @db.Date
  name      String
  type      HolidayType // HOLIDAY(休息) | WORKDAY(调休上班)
  year      Int
  createdAt DateTime @default(now()) @map("created_at")

  @@unique([date])
  @@index([year])
  @@map("holidays")
}

enum HolidayType {
  HOLIDAY  // 节假日休息
  WORKDAY  // 调休工作日
}
```

### SLA 计算服务

```typescript
// apps/api/src/modules/workflow/sla.service.ts
@Injectable()
export class SlaService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 计算截止时间（派发次日起算，第5个工作日24:00）
   */
  async calculateDeadline(dispatchDate: Date): Promise<Date> {
    const year = dispatchDate.getFullYear();
    const holidays = await this.getHolidayMap(year);

    let currentDate = addDays(dispatchDate, 1); // 从次日开始
    let workingDays = 0;

    while (workingDays < 5) {
      if (this.isWorkingDay(currentDate, holidays)) {
        workingDays++;
      }
      if (workingDays < 5) {
        currentDate = addDays(currentDate, 1);
      }
    }

    // 返回第5工作日的24:00
    return endOfDay(currentDate);
  }

  /**
   * 计算剩余工作日
   */
  async calculateRemainingDays(deadline: Date): Promise<number> {
    const now = new Date();
    if (now >= deadline) return 0;

    const holidays = await this.getHolidayMap(now.getFullYear());
    let count = 0;
    let current = now;

    while (current < deadline) {
      if (this.isWorkingDay(current, holidays)) {
        count++;
      }
      current = addDays(current, 1);
    }

    return count;
  }

  /**
   * 判断是否为工作日
   */
  private isWorkingDay(date: Date, holidays: Map<string, HolidayType>): boolean {
    const dateKey = format(date, 'yyyy-MM-dd');
    const holidayType = holidays.get(dateKey);

    if (holidayType === HolidayType.HOLIDAY) {
      return false; // 节假日
    }
    if (holidayType === HolidayType.WORKDAY) {
      return true; // 调休工作日
    }

    // 默认：周一至周五为工作日
    const dayOfWeek = date.getDay();
    return dayOfWeek >= 1 && dayOfWeek <= 5;
  }

  private async getHolidayMap(year: number): Promise<Map<string, HolidayType>> {
    const holidays = await this.prisma.holiday.findMany({
      where: { year }
    });

    const map = new Map<string, HolidayType>();
    holidays.forEach(h => {
      map.set(format(h.date, 'yyyy-MM-dd'), h.type);
    });

    return map;
  }
}
```

### SLA 状态标识

```typescript
// packages/shared/src/types/sla.ts
export enum SlaStatus {
  NORMAL = 'normal',           // 正常（>2工作日）
  WARNING = 'warning',         // 即将超期（≤2工作日）
  OVERDUE = 'overdue',         // 已超期
  COMPLETED = 'completed',     // 已办结
  OVERDUE_COMPLETED = 'overdue_completed' // 超期后办结
}

export interface SlaInfo {
  deadline: Date;
  remainingDays: number;
  status: SlaStatus;
}
```

### 节假日数据初始化

节假日数据是 SLA 计算的核心依赖，必须在系统上线前完成初始化。

#### 1. 数据来源与获取

```typescript
// apps/api/src/modules/workflow/holiday-init.service.ts
@Injectable()
export class HolidayInitService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 初始化指定年份的节假日数据
   * 数据来源：国务院办公厅发布的节假日安排通知
   */
  async initializeHolidays(year: number): Promise<void> {
    // 检查是否已初始化
    const existingCount = await this.prisma.holiday.count({
      where: { year }
    });

    if (existingCount > 0) {
      this.logger.warn(`${year}年节假日数据已存在，跳过初始化`);
      return;
    }

    // 获取节假日配置（可从配置文件或API获取）
    const holidays = this.getHolidayConfig(year);

    await this.prisma.holiday.createMany({
      data: holidays
    });

    this.logger.log('INFO', `${year}年节假日数据初始化完成，共 ${holidays.length} 条`);
  }

  /**
   * 2025年节假日配置示例
   * 实际数据需根据国务院通知更新
   */
  private getHolidayConfig(year: number): HolidayData[] {
    if (year === 2025) {
      return [
        // 元旦 (1月1日)
        { date: new Date('2025-01-01'), name: '元旦', type: 'HOLIDAY', year },

        // 春节 (1月28日-2月4日)
        { date: new Date('2025-01-26'), name: '春节调休', type: 'WORKDAY', year },
        { date: new Date('2025-01-28'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-01-29'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-01-30'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-01-31'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-02-01'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-02-02'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-02-03'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-02-04'), name: '春节', type: 'HOLIDAY', year },
        { date: new Date('2025-02-08'), name: '春节调休', type: 'WORKDAY', year },

        // 清明节 (4月4日-6日)
        { date: new Date('2025-04-04'), name: '清明节', type: 'HOLIDAY', year },
        { date: new Date('2025-04-05'), name: '清明节', type: 'HOLIDAY', year },
        { date: new Date('2025-04-06'), name: '清明节', type: 'HOLIDAY', year },

        // 劳动节 (5月1日-5日)
        { date: new Date('2025-04-27'), name: '劳动节调休', type: 'WORKDAY', year },
        { date: new Date('2025-05-01'), name: '劳动节', type: 'HOLIDAY', year },
        { date: new Date('2025-05-02'), name: '劳动节', type: 'HOLIDAY', year },
        { date: new Date('2025-05-03'), name: '劳动节', type: 'HOLIDAY', year },
        { date: new Date('2025-05-04'), name: '劳动节', type: 'HOLIDAY', year },
        { date: new Date('2025-05-05'), name: '劳动节', type: 'HOLIDAY', year },

        // 端午节 (5月31日-6月2日)
        { date: new Date('2025-05-31'), name: '端午节', type: 'HOLIDAY', year },
        { date: new Date('2025-06-01'), name: '端午节', type: 'HOLIDAY', year },
        { date: new Date('2025-06-02'), name: '端午节', type: 'HOLIDAY', year },

        // 中秋节+国庆节 (10月1日-8日)
        { date: new Date('2025-09-28'), name: '国庆节调休', type: 'WORKDAY', year },
        { date: new Date('2025-10-01'), name: '国庆节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-02'), name: '国庆节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-03'), name: '国庆节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-04'), name: '国庆节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-05'), name: '国庆节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-06'), name: '中秋节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-07'), name: '国庆节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-08'), name: '国庆节', type: 'HOLIDAY', year },
        { date: new Date('2025-10-11'), name: '国庆节调休', type: 'WORKDAY', year },
      ];
    }

    throw new Error(`${year}年节假日配置尚未添加，请联系管理员`);
  }
}
```

#### 2. 数据库 Seed 脚本

```typescript
// apps/api/prisma/seed.ts
async function seedHolidays() {
  const currentYear = new Date().getFullYear();
  const nextYear = currentYear + 1;

  // 初始化当年和下一年的节假日数据
  await holidayInitService.initializeHolidays(currentYear);
  await holidayInitService.initializeHolidays(nextYear);
}
```

#### 3. 节假日管理界面

系统管理员可通过管理界面：
- 查看/编辑节假日配置
- 批量导入节假日数据（Excel 格式）
- 手动添加/删除特定日期

| 功能 | 权限 | 说明 |
|------|------|------|
| 查看节假日 | 所有用户 | 日历形式展示 |
| 编辑节假日 | SYSTEM_ADMIN | 修改类型/名称 |
| 批量导入 | SYSTEM_ADMIN | 支持 Excel 导入 |
| 年度初始化 | SYSTEM_ADMIN | 一键初始化新年度 |

#### 4. 年度提醒机制

```typescript
// 定时任务：每年11月1日检查下一年数据
@Cron('0 9 1 11 *')
async remindHolidayInit(): Promise<void> {
  const nextYear = new Date().getFullYear() + 1;
  const count = await this.prisma.holiday.count({
    where: { year: nextYear }
  });

  if (count === 0) {
    await this.notificationService.send({
      type: NotificationType.SYSTEM_ALERT,
      targetRole: Role.SYSTEM_ADMIN,
      title: '节假日数据提醒',
      content: `${nextYear}年节假日数据尚未初始化，请尽快配置以确保SLA计算准确`
    });
  }
}
```

## 3. 多租户数据隔离 (Multi-Tenant Data Isolation)

实现市局看全局、分县局仅看本单位数据的隔离策略。

### 租户上下文

```typescript
// apps/api/src/common/decorators/tenant.decorator.ts
export const CurrentTenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): TenantContext => {
    const request = ctx.switchToHttp().getRequest();
    return request.tenant;
  },
);

export interface TenantContext {
  userId: string;
  organizationId: string;
  organizationType: OrganizationType; // CITY | DISTRICT | TRANSFER
  roles: Role[];
}
```

### 租户拦截器

```typescript
// apps/api/src/common/interceptors/tenant.interceptor.ts
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // 设置租户上下文
    request.tenant = {
      userId: user.id,
      organizationId: user.organizationId,
      organizationType: user.organization.type,
      roles: user.roles
    };

    return next.handle();
  }
}
```

### 数据过滤服务

```typescript
// apps/api/src/modules/complaint/complaint.service.ts
@Injectable()
export class ComplaintService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(tenant: TenantContext, query: ComplaintQueryDto) {
    const where: Prisma.ComplaintWhereInput = {
      ...this.buildQueryFilter(query)
    };

    // 数据隔离：非市局只能看本单位数据
    if (tenant.organizationType !== OrganizationType.CITY) {
      where.OR = [
        { assignedOrgId: tenant.organizationId },
        { transferredOrgId: tenant.organizationId }
      ];
    }

    return this.prisma.complaint.findMany({
      where,
      include: {
        assignedOrg: true,
        createdBy: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}
```

---
