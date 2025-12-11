/**
 * SLA 状态枚举
 * 用于标识投诉的时效状态
 */
export enum SlaStatus {
  /** 正常 - 剩余工作日 > 2天 (绿色) */
  NORMAL = 'NORMAL',
  /** 即将超期 - 剩余工作日 ≤ 2天 (黄色) */
  WARNING = 'WARNING',
  /** 已超期 - 当前时间 >= deadline (红色) */
  OVERDUE = 'OVERDUE',
  /** 已按期办结 - completedAt < deadline (绿色) */
  COMPLETED = 'COMPLETED',
  /** 超期办结 - completedAt >= deadline (橙色) */
  OVERDUE_COMPLETED = 'OVERDUE_COMPLETED',
}

/**
 * SLA 信息对象
 * 包含投诉的截止时间、剩余工作日和状态
 */
export interface SlaInfo {
  /** 截止时间 (23:59:59) */
  deadline: Date;
  /** 剩余工作日数 (0表示今天是deadline或已超期) */
  remainingDays: number;
  /** SLA状态 */
  status: SlaStatus;
}

/**
 * SLA 状态数量统计
 * 用于投诉列表Tab徽标显示
 */
export interface SlaStatusCounts {
  /** 即将超期数量 (WARNING状态) */
  warning: number;
  /** 已超期数量 (OVERDUE状态) */
  overdue: number;
  /** 正常状态数量 (NORMAL状态) */
  normal: number;
  /** 已办结数量 (COMPLETED + OVERDUE_COMPLETED状态) */
  completed: number;
}
