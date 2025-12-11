import { ComplaintStatus, HolidayType } from '@prisma/client';
import { SlaStatus } from '@minyisuqiu/shared';
import { SlaService } from './sla.service';

const expectLocalEndOfDay = (date: Date, isoDate: string): void => {
  const [year, month, day] = isoDate.split('-').map((value) => Number(value));
  expect(date.getFullYear()).toBe(year);
  expect(date.getMonth() + 1).toBe(month);
  expect(date.getDate()).toBe(day);
  expect(date.getHours()).toBe(23);
  expect(date.getMinutes()).toBe(59);
  expect(date.getSeconds()).toBe(59);
};

describe('SlaService', () => {
  const prismaMock = {
    holiday: {
      findMany: jest.fn(),
    },
  };
  let service: SlaService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2025-11-27T00:00:00.000Z'));
    prismaMock.holiday.findMany.mockResolvedValue([]);
    service = new SlaService(prismaMock as any);
    service.clearCache();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('calculates deadline skipping weekends', async () => {
    const dispatchedAt = new Date('2025-11-27T14:00:00.000Z');

    const deadline = await service.calculateDeadline(dispatchedAt);

    expectLocalEndOfDay(deadline, '2025-12-04');
    expect(prismaMock.holiday.findMany).toHaveBeenCalledWith({
      where: { year: 2025 },
      select: { date: true, type: true },
      orderBy: { date: 'asc' },
    });
  });

  it('starts counting from the next business day when dispatched on Friday', async () => {
    const dispatchedAt = new Date('2025-11-28T09:00:00.000Z');

    const deadline = await service.calculateDeadline(dispatchedAt);

    expectLocalEndOfDay(deadline, '2025-12-05');
  });

  it('skips configured holidays and respects makeup workdays', async () => {
    prismaMock.holiday.findMany.mockImplementation(({ where }: any) => {
      if (where.year === 2025) {
        return Promise.resolve([
          { date: new Date('2025-12-02T00:00:00.000Z'), type: HolidayType.HOLIDAY },
          { date: new Date('2025-12-06T00:00:00.000Z'), type: HolidayType.WORKDAY },
        ]);
      }
      return Promise.resolve([]);
    });

    const dispatchedAt = new Date('2025-11-26T10:00:00.000Z');

    const deadline = await service.calculateDeadline(dispatchedAt);

    // 次日 27(周四) -> day1, 28(周五)->day2, 29-30周末跳过, 12/01->day3, 12/02假日跳过, 12/03->day4, 12/04->day5
    expectLocalEndOfDay(deadline, '2025-12-04');
  });

  it('AC2: 节假日跳过 - 遇到HOLIDAY类型日期时跳过', async () => {
    // Mock 2025-12-02和12-03为节假日
    prismaMock.holiday.findMany.mockResolvedValue([
      { date: new Date('2025-12-02'), type: HolidayType.HOLIDAY },
      { date: new Date('2025-12-03'), type: HolidayType.HOLIDAY },
    ]);

    const dispatchedAt = new Date('2025-11-27T14:00:00');
    const deadline = await service.calculateDeadline(dispatchedAt);

    // 11-27派发,11-28起算(周五)第1工作日,11-29/30周末跳过,
    // 12-02/03节假日跳过,12-04(周四)第2,12-05(周五)第3,
    // 12-06/07周末跳过,12-08(周一)第4,12-09(周二)第5
    // 实际实现：11-28第1,11-29/30跳过,12-01第2,12-02/03跳过,12-04第3,12-05第4,12-06/07跳过,12-08第5
    expectLocalEndOfDay(deadline, '2025-12-08');
  });

  it('AC3: 调休工作日 - type=WORKDAY的周六计入工作日', async () => {
    // Mock 2025-11-29(周六)为调休工作日
    prismaMock.holiday.findMany.mockResolvedValue([
      { date: new Date('2025-11-29'), type: HolidayType.WORKDAY },
    ]);

    const dispatchedAt = new Date('2025-11-27T14:00:00');
    const deadline = await service.calculateDeadline(dispatchedAt);

    // 11-28(周五)第1工作日, 11-29(周六但WORKDAY)第2工作日,
    // 11-30(周日)跳过, 12-01(周一)第3, 12-02(周二)第4, 12-03(周三)第5
    expectLocalEndOfDay(deadline, '2025-12-03');
  });

  it('AC5: 节假日缓存机制 - 同年第二次调用使用缓存', async () => {
    prismaMock.holiday.findMany.mockResolvedValue([
      { date: new Date('2025-12-02'), type: HolidayType.HOLIDAY },
    ]);

    const dispatchedAt = new Date('2025-11-27T14:00:00');

    // 第一次调用,加载节假日
    await service.calculateDeadline(dispatchedAt);
    expect(prismaMock.holiday.findMany).toHaveBeenCalledTimes(1);

    // 第二次调用,使用缓存
    await service.calculateDeadline(dispatchedAt);
    expect(prismaMock.holiday.findMany).toHaveBeenCalledTimes(1); // 仍为1次,未再次查询
  });

  it('AC7边界1: 派发于周五下午,跨周末计算', async () => {
    prismaMock.holiday.findMany.mockResolvedValue([]);

    const dispatchedAt = new Date('2025-11-28T17:00:00'); // 周五
    const deadline = await service.calculateDeadline(dispatchedAt);

    // 起算日11-29(周六),跳过周末,12-01(周一)第1,12-02第2,12-03第3,12-04第4,12-05第5
    expectLocalEndOfDay(deadline, '2025-12-05');
  });

  it('AC7边界2: 起算日落在节假日,向后推移', async () => {
    // Mock 2025-11-28至12-01为连续节假日
    prismaMock.holiday.findMany.mockResolvedValue([
      { date: new Date('2025-11-28'), type: HolidayType.HOLIDAY },
      { date: new Date('2025-11-29'), type: HolidayType.HOLIDAY },
      { date: new Date('2025-11-30'), type: HolidayType.HOLIDAY },
      { date: new Date('2025-12-01'), type: HolidayType.HOLIDAY },
    ]);

    const dispatchedAt = new Date('2025-11-27T14:00:00');
    const deadline = await service.calculateDeadline(dispatchedAt);

    // 起算日11-28为节假日,跳过至12-02(周一)为第1工作日,
    // 12-03第2,12-04第3,12-05第4,12-06/07周末跳过,12-08第5
    expectLocalEndOfDay(deadline, '2025-12-08');
  });

  it('清除指定年份的缓存 - clearCacheForYear', async () => {
    prismaMock.holiday.findMany.mockResolvedValue([]);

    // 触发缓存加载
    await service.calculateDeadline(new Date('2025-11-27'));
    expect(prismaMock.holiday.findMany).toHaveBeenCalledTimes(1);

    // 清除2025年缓存
    service.clearCacheForYear(2025);

    // 再次调用应重新加载
    await service.calculateDeadline(new Date('2025-11-27'));
    expect(prismaMock.holiday.findMany).toHaveBeenCalledTimes(2);
  });

  it('跨年场景: 派发于12月底,deadline在次年1月', async () => {
    // Mock 2025年和2026年节假日
    prismaMock.holiday.findMany.mockImplementation(({ where }: any) => {
      if (where.year === 2025) {
        return Promise.resolve([
          // 2025年最后一天是周三工作日，但设为假日
          { date: new Date('2025-12-31'), type: HolidayType.HOLIDAY },
        ]);
      }
      if (where.year === 2026) {
        return Promise.resolve([
          // 2026年1月1日元旦假期
          { date: new Date('2026-01-01'), type: HolidayType.HOLIDAY },
        ]);
      }
      return Promise.resolve([]);
    });

    // 派发于2025年12月29日(周一)
    const dispatchedAt = new Date('2025-12-29T14:00:00');
    const deadline = await service.calculateDeadline(dispatchedAt);

    // 起算日12-30(周二)第1工作日
    // 12-31(周三)节假日跳过
    // 1-01(周四)节假日跳过
    // 1-02(周五)第2工作日
    // 1-03/04周末跳过
    // 1-05(周一)第3, 1-06(周二)第4, 1-07(周三)第5
    expectLocalEndOfDay(deadline, '2026-01-07');

    // 验证同时加载了2025和2026年的节假日缓存
    expect(prismaMock.holiday.findMany).toHaveBeenCalledWith({
      where: { year: 2025 },
      select: { date: true, type: true },
      orderBy: { date: 'asc' },
    });
    expect(prismaMock.holiday.findMany).toHaveBeenCalledWith({
      where: { year: 2026 },
      select: { date: true, type: true },
      orderBy: { date: 'asc' },
    });
  });

  it('跨年场景: calculateRemainingDays从12月计算到次年1月', async () => {
    prismaMock.holiday.findMany.mockImplementation(({ where }: any) => {
      if (where.year === 2025) {
        return Promise.resolve([
          { date: new Date('2025-12-31'), type: HolidayType.HOLIDAY },
        ]);
      }
      if (where.year === 2026) {
        return Promise.resolve([
          { date: new Date('2026-01-01'), type: HolidayType.HOLIDAY },
        ]);
      }
      return Promise.resolve([]);
    });

    // 当前时间2025-12-30(周二)
    const now = new Date('2025-12-30T10:00:00');
    jest.useFakeTimers().setSystemTime(now);

    // deadline在2026-01-05(周一) 23:59:59
    const deadline = new Date('2026-01-05T23:59:59');

    const remainingDays = await service.calculateRemainingDays(deadline);

    // 从明天(12-31)开始计算:
    // 12-31(周三)节假日跳过, 1-01(周四)节假日跳过,
    // 1-02(周五)第1天, 1-03/04周末跳过,
    // 1-05(周一) < deadline(23:59:59), 进入循环计为第2天
    expect(remainingDays).toBe(2);
  });

  describe('calculateRemainingDays', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2025-12-01T10:00:00.000Z'));
      prismaMock.holiday.findMany.mockResolvedValue([]);
      service.clearCache();
    });

    it('AC1: 计算剩余3工作日', async () => {
      const now = new Date('2025-12-01T10:00:00'); // 周一
      const deadline = new Date('2025-12-04T23:59:59'); // 周四
      jest.useFakeTimers().setSystemTime(now);

      const remainingDays = await service.calculateRemainingDays(deadline);

      // 12-01(周一)第1天, 12-02(周二)第2天, 12-03(周三)第3天
      expect(remainingDays).toBe(3);
    });

    it('AC1: deadline已过,返回0', async () => {
      const now = new Date('2025-12-05T10:00:00');
      const deadline = new Date('2025-12-04T23:59:59');
      jest.useFakeTimers().setSystemTime(now);

      const remainingDays = await service.calculateRemainingDays(deadline);
      expect(remainingDays).toBe(0);
    });

    it('AC1: 跨周末计算', async () => {
      const now = new Date('2025-11-28T10:00:00'); // 周五
      const deadline = new Date('2025-12-02T23:59:59'); // 下周二
      jest.useFakeTimers().setSystemTime(now);

      const remainingDays = await service.calculateRemainingDays(deadline);

      // 从明天(11-29)开始计算，不包含今天
      // 11-29(周六)跳过, 11-30(周日)跳过, 12-01(周一)第1天, 12-02(周二)第2天
      expect(remainingDays).toBe(2);
    });

    it('AC1: 跨节假日计算', async () => {
      prismaMock.holiday.findMany.mockResolvedValue([
        { date: new Date('2025-12-02'), type: HolidayType.HOLIDAY },
      ]);

      const now = new Date('2025-12-01T10:00:00'); // 周一
      const deadline = new Date('2025-12-04T23:59:59'); // 周四
      jest.useFakeTimers().setSystemTime(now);

      const remainingDays = await service.calculateRemainingDays(deadline);

      // 从明天(12-02)开始计算，不包含今天
      // 12-02节假日跳过, 12-03(周三)第1天, 12-04(周四)第2天
      expect(remainingDays).toBe(2);
    });
  });

  describe('getSlaStatus', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2025-12-01T10:00:00.000Z'));
      prismaMock.holiday.findMany.mockResolvedValue([]);
      service.clearCache();
    });

    it('AC2: remainingDays=3 → NORMAL', async () => {
      const now = new Date('2025-12-01T10:00:00');
      const deadline = new Date('2025-12-04T23:59:59');
      jest.useFakeTimers().setSystemTime(now);

      const complaint = {
        status: ComplaintStatus.PROCESSING,
        deadline,
        completedAt: null,
      };

      const slaInfo = await service.getSlaStatus(complaint);

      expect(slaInfo?.status).toBe(SlaStatus.NORMAL);
      expect(slaInfo?.remainingDays).toBe(3);
    });

    it('AC2: remainingDays=2 → WARNING', async () => {
      const now = new Date('2025-12-02T10:00:00');
      const deadline = new Date('2025-12-04T23:59:59');
      jest.useFakeTimers().setSystemTime(now);

      const complaint = {
        status: ComplaintStatus.PROCESSING,
        deadline,
        completedAt: null,
      };

      const slaInfo = await service.getSlaStatus(complaint);

      expect(slaInfo?.status).toBe(SlaStatus.WARNING);
      expect(slaInfo?.remainingDays).toBe(2);
    });

    it('AC2: 已超期 → OVERDUE', async () => {
      const now = new Date('2025-12-05T10:00:00');
      const deadline = new Date('2025-12-04T23:59:59');
      jest.useFakeTimers().setSystemTime(now);

      const complaint = {
        status: ComplaintStatus.PROCESSING,
        deadline,
        completedAt: null,
      };

      const slaInfo = await service.getSlaStatus(complaint);

      expect(slaInfo?.status).toBe(SlaStatus.OVERDUE);
      expect(slaInfo?.remainingDays).toBe(0);
    });

    it('AC7: 已按期办结 → COMPLETED', async () => {
      const deadline = new Date('2025-12-04T23:59:59');
      const completedAt = new Date('2025-12-03T15:00:00');

      const complaint = {
        status: ComplaintStatus.COMPLETED,
        deadline,
        completedAt,
      };

      const slaInfo = await service.getSlaStatus(complaint);

      expect(slaInfo?.status).toBe(SlaStatus.COMPLETED);
      expect(slaInfo?.remainingDays).toBe(0); // 已办结不显示剩余天数
    });

    it('AC7: 超期办结 → OVERDUE_COMPLETED', async () => {
      const deadline = new Date('2025-12-04T23:59:59');
      const completedAt = new Date('2025-12-05T10:00:00');

      const complaint = {
        status: ComplaintStatus.COMPLETED,
        deadline,
        completedAt,
      };

      const slaInfo = await service.getSlaStatus(complaint);

      expect(slaInfo?.status).toBe(SlaStatus.OVERDUE_COMPLETED);
      expect(slaInfo?.remainingDays).toBe(0);
    });

    it('AC8: 未派发投诉(ACCEPTED)返回null', async () => {
      const complaint = {
        status: ComplaintStatus.ACCEPTED,
        deadline: null,
        completedAt: null,
      };

      const slaInfo = await service.getSlaStatus(complaint);

      expect(slaInfo).toBeNull();
    });

    it('AC8: 未派发投诉(REGISTERED)返回null', async () => {
      const complaint = {
        status: ComplaintStatus.REGISTERED,
        deadline: null,
        completedAt: null,
      };

      const slaInfo = await service.getSlaStatus(complaint);

      expect(slaInfo).toBeNull();
    });
  });
});
