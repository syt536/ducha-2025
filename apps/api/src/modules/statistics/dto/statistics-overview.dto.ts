export class StatisticsOverviewDto {
  // 基础指标
  totalComplaints: number = 0; // 投诉总量
  overdueCount: number = 0; // 超期件数
  overdueRate: number = 0; // 超期率 (%)

  // 退回相关
  returnCount: number = 0; // 退回件数
  returnRate: number = 0; // 退回率 (%)

  // 满意度指标
  satisfiedCount: number = 0; // 满意件数
  unsatisfiedCount: number = 0; // 不满意件数
  satisfactionRate: number = 0; // 满意率 (%)

  // 重复投诉
  repeatComplaintCount: number = 0; // 重复投诉次数

  // 时间对比
  momChange: number = 0; // 环比 (%)
  yoyChange: number = 0; // 同比 (%)

  // 其他指标
  proportion: number = 0; // 比重 (%)
  complaintsPerHundredOfficers: number = 0; // 百警投诉数
}
