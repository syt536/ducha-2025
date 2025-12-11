import { Injectable, Logger } from '@nestjs/common';
import { ComplaintStatus, HolidayType } from '@prisma/client';
import { addDays, endOfDay } from 'date-fns';
import { SlaInfo, SlaStatus } from '@minyisuqiu/shared';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * 节假日缓存Map: key = 日期字符串(yyyy-MM-dd), value = HolidayType
 * 使用Map结构实现O(1)查找复杂度
 */
type HolidayMap = Map<string, HolidayType>;

@Injectable()
export class SlaService {
  private readonly logger = new Logger(SlaService.name);
  private readonly holidayCache = new Map<number, HolidayMap>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 计算派发截止时间：派发次日起算第5个工作日的23:59:59
   * 优化: 将缓存加载移到循环外部，仅在年份切换时重新加载
   */
  async calculateDeadline(dispatchedAt: Date): Promise<Date> {
    const startDate = addDays(dispatchedAt, 1);
    let workingDays = 0;
    let currentDate = startDate;

    // 优化: 预加载起始年份的节假日缓存
    let currentYear = startDate.getFullYear();
    let holidays = await this.loadHolidayCache(currentYear);

    while (workingDays < 5) {
      // 优化: 仅在跨年时重新加载缓存
      if (currentDate.getFullYear() !== currentYear) {
        currentYear = currentDate.getFullYear();
        holidays = await this.loadHolidayCache(currentYear);
      }

      if (this.isWorkingDay(currentDate, holidays)) {
        workingDays += 1;
      }

      if (workingDays < 5) {
        currentDate = addDays(currentDate, 1);
      }
    }

    return endOfDay(currentDate);
  }

  /**
   * 计算从当前时间到deadline之间的剩余工作日数
   * @param deadline SLA截止时间
   * @returns 剩余工作日数(0表示今天是deadline或已超期)
   */
  async calculateRemainingDays(deadline: Date): Promise<number> {
    const now = new Date();
    if (now >= deadline) {
      return 0; // 已超期或deadline是今天
    }

    // 从明天开始计算(不包含今天)
    let currentDate = addDays(now, 1);

    // 优化: 预加载起始年份的节假日缓存
    let currentYear = currentDate.getFullYear();
    let holidays = await this.loadHolidayCache(currentYear);

    let workingDaysCount = 0;

    while (currentDate < deadline) {
      // 优化: 仅在跨年时重新加载缓存
      if (currentDate.getFullYear() !== currentYear) {
        currentYear = currentDate.getFullYear();
        holidays = await this.loadHolidayCache(currentYear);
      }

      if (this.isWorkingDay(currentDate, holidays)) {
        workingDaysCount++;
      }
      currentDate = addDays(currentDate, 1);
    }

    return workingDaysCount;
  }

  /**
   * 计算投诉的SLA状态
   * @param complaint 投诉对象(需包含status, deadline, completedAt字段)
   * @returns SLA信息对象{deadline, remainingDays, status}或null(未派发)
   */
  async getSlaStatus(complaint: {
    status: ComplaintStatus;
    deadline?: Date | null;
    completedAt?: Date | null;
  }): Promise<SlaInfo | null> {
    // AC8: 未派发投诉返回null
    // REGISTERED = 已登记(未受理), ACCEPTED = 已受理(未派发)
    if (
      !complaint.deadline ||
      complaint.status === ComplaintStatus.REGISTERED ||
      complaint.status === ComplaintStatus.ACCEPTED
    ) {
      return null;
    }

    const deadline = complaint.deadline;
    const remainingDays = await this.calculateRemainingDays(deadline);
    const now = new Date();

    // AC7: 已办结投诉特殊处理
    if (complaint.status === ComplaintStatus.COMPLETED) {
      const completedAt = complaint.completedAt!;
      const status =
        completedAt < deadline ? SlaStatus.COMPLETED : SlaStatus.OVERDUE_COMPLETED;

      return {
        deadline,
        remainingDays: 0, // 已办结不显示剩余天数
        status,
      };
    }

    // AC2: 未办结投诉状态判断
    let status: SlaStatus;
    if (now >= deadline) {
      status = SlaStatus.OVERDUE; // 已超期
    } else if (remainingDays <= 2) {
      status = SlaStatus.WARNING; // 即将超期(≤2工作日)
    } else {
      status = SlaStatus.NORMAL; // 正常
    }

    return {
      deadline,
      remainingDays,
      status,
    };
  }

  /**
   * 清除所有年份的节假日缓存
   */
  clearCache(): void {
    this.holidayCache.clear();
  }

  /**
   * 清除指定年份的节假日缓存(用于跨年或数据更新后)
   */
  clearCacheForYear(year: number): void {
    this.holidayCache.delete(year);
    this.logger.log(`已清除${year}年节假日缓存`);
  }

  /**
   * 加载并缓存指定年份的节假日数据
   * 使用Map结构实现O(1)查找复杂度
   */
  private async loadHolidayCache(year: number): Promise<HolidayMap> {
    if (this.holidayCache.has(year)) {
      return this.holidayCache.get(year)!;
    }

    const records = await this.prisma.holiday.findMany({
      where: { year },
      select: {
        date: true,
        type: true,
      },
      orderBy: { date: 'asc' },
    });

    if (records.length === 0) {
      this.logger.log(
        `未配置 ${year} 年节假日数据，默认使用周一至周五为工作日`,
      );
    }

    // 优化: 使用Map结构存储，实现O(1)查找复杂度
    const holidayMap: HolidayMap = new Map();
    for (const record of records) {
      const dateKey = record.date.toISOString().slice(0, 10);
      holidayMap.set(dateKey, record.type);
    }

    this.holidayCache.set(year, holidayMap);
    return holidayMap;
  }

  /**
   * 判断某日期是否为工作日
   * 优先级:
   * 1. 节假日表中type=HOLIDAY → false
   * 2. 节假日表中type=WORKDAY → true(调休工作日)
   * 3. 否则: 周一至周五=true,周六日=false
   * 使用Map.get()实现O(1)查找复杂度
   */
  private isWorkingDay(date: Date, holidays: HolidayMap): boolean {
    const dateKey = date.toISOString().slice(0, 10);
    const holidayType = holidays.get(dateKey);

    if (holidayType !== undefined) {
      // HOLIDAY → false(非工作日), WORKDAY → true(调休工作日)
      return holidayType === HolidayType.WORKDAY;
    }

    // 默认: 周一至周五为工作日
    const day = date.getDay();
    return day !== 0 && day !== 6;
  }
}
