/**
 * 综合统计响应 DTO
 * 响应格式：current (当前期指标) + comparison (环比同比) + period (查询时间段)
 */

// 当前期核心指标（11项，不含环比同比）
export class CurrentPeriodStatsDto {
  totalComplaints: number = 0; // 投诉总量
  overdueCount: number = 0; // 超期件数
  overdueRate: number = 0; // 超期率 (%)
  returnCount: number = 0; // 退回件数
  returnRate: number = 0; // 退回率 (%)
  satisfiedCount: number = 0; // 满意件数
  unsatisfiedCount: number = 0; // 不满意件数
  satisfactionRate: number = 0; // 满意率 (%)
  repeatComplaintCount: number = 0; // 重复投诉次数
  proportion: number = 0; // 比重 (%)
  complaintsPerHundredOfficers: number | null = null; // 百警投诉数（null 表示 N/A）
}

// 时间对比指标
export class ComparisonStatsDto {
  mom: number | null = null; // 环比 (%) - null 表示上期数据不足
  yoy: number | null = null; // 同比 (%) - null 表示去年同期数据不足
}

// 查询时间段信息
export class PeriodInfoDto {
  startDate: string = '';
  endDate: string = '';
}

// 综合统计响应主体
export class ComprehensiveStatisticsResponseDto {
  current: CurrentPeriodStatsDto = new CurrentPeriodStatsDto();
  comparison: ComparisonStatsDto = new ComparisonStatsDto();
  period: PeriodInfoDto = new PeriodInfoDto();
}
