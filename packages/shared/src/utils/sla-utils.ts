/**
 * SLA 工作日计算工具
 *
 * 根据派发时间和完成时间计算剩余工作日
 * - 5个工作日SLA (周一至周五)
 * - 跳过周末
 * - 跳过节假日 (暂未实现,Epic 4 完善)
 */

/**
 * 判断是否为周末
 */
export const isWeekend = (date: Date): boolean => {
  const day = date.getDay();
  return day === 0 || day === 6; // 0 = 周日, 6 = 周六
};

/**
 * 计算两个日期之间的工作日天数
 *
 * @param startDate - 开始日期
 * @param endDate - 结束日期
 * @param holidays - 节假日列表 (可选, 未来扩展)
 * @returns 工作日天数
 */
export const calculateWorkingDays = (
  startDate: Date,
  endDate: Date,
  _holidays: Date[] = [],
): number => {
  let workingDays = 0;
  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);

  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  while (current <= end) {
    if (!isWeekend(current)) {
      // TODO: Epic 8 添加节假日判断
      // const isHoliday = holidays.some(h => isSameDay(h, current));
      // if (!isHoliday) {
      workingDays++;
      // }
    }
    current.setDate(current.getDate() + 1);
  }

  return workingDays;
};

/**
 * 计算剩余工作日
 *
 * @param dispatchedAt - 派发时间
 * @param completedAt - 完成时间 (可选)
 * @param slaWorkingDays - SLA 工作日标准 (默认 5 天)
 * @returns 剩余工作日 (正数表示剩余, 负数表示超期, 0 表示今天到期)
 */
export const calculateRemainingDays = (
  dispatchedAt: string | Date | null | undefined,
  completedAt: string | Date | null | undefined,
  slaWorkingDays = 5,
): number => {
  if (!dispatchedAt) {
    return slaWorkingDays; // 未派发,返回默认SLA
  }

  const dispatchDate = typeof dispatchedAt === 'string' ? new Date(dispatchedAt) : dispatchedAt;

  // 如果已完成,不需要计算剩余天数
  if (completedAt) {
    return 0;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const usedDays = calculateWorkingDays(dispatchDate, today);
  return slaWorkingDays - usedDays;
};

/**
 * 获取 SLA 状态
 *
 * @param remainingDays - 剩余工作日
 * @returns 状态: 'normal' | 'warning' | 'overdue'
 */
export const getSLAStatus = (remainingDays: number): 'normal' | 'warning' | 'overdue' => {
  if (remainingDays > 2) {
    return 'normal'; // 绿色
  }
  if (remainingDays > 0) {
    return 'warning'; // 橙色/黄色
  }
  return 'overdue'; // 红色
};
