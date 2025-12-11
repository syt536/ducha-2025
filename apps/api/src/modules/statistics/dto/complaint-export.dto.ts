export interface ComplaintExportDto {
  complaintNumber: string;       // 投诉编号
  complainantName: string;       // 投诉人姓名
  complainantPhone: string;      // 联系电话
  channel: string;               // 投诉渠道
  category: string;              // 投诉类别
  content: string;               // 投诉内容
  location: string;              // 事发地点
  assignedOrgName: string;       // 责任单位
  status: string;                // 状态
  registeredAt: string;          // 登记时间 (YYYY-MM-DD HH:mm:ss)
  dispatchedAt?: string;         // 派发时间 (YYYY-MM-DD HH:mm:ss)
  completedAt?: string;          // 办结时间 (YYYY-MM-DD HH:mm:ss)
  isOverdue: string;             // 是否超期 (是/否)
  satisfactionRating?: string;   // 满意度
}
