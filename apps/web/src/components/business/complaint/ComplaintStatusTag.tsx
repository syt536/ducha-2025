import { Tag } from 'antd';
import type { ComplaintStatus } from '@minyisuqiu/shared';

/**
 * 投诉状态标签组件
 *
 * 根据投诉状态渲染不同颜色的 Tag
 * 颜色遵循 UX Design 状态色系统
 */

interface ComplaintStatusTagProps {
  status: ComplaintStatus;
}

const STATUS_CONFIG: Record<
  ComplaintStatus,
  { label: string; color: string }
> = {
  REGISTERED: { label: '已登记', color: 'blue' },
  ACCEPTED: { label: '已受理', color: 'cyan' },
  TRANSFERRED: { label: '已移交', color: 'purple' },
  DISPATCHED: { label: '已派发', color: 'geekblue' },
  PROCESSING: { label: '办理中', color: 'orange' },
  FEEDBACK_SUBMITTED: { label: '已提交反馈', color: 'lime' },
  REVIEW_APPROVED: { label: '审核通过', color: 'green' },
  RETURNED: { label: '退回重办', color: 'volcano' },
  COMPLETED: { label: '已办结', color: 'default' },
  TRANSFER_PROCESSING: { label: '移交办理中', color: 'purple' },
  TRANSFER_FEEDBACK: { label: '移交反馈', color: 'purple' },
  TRANSFER_COMPLETED: { label: '移交已完成', color: 'purple' },
  EXTENSION_PENDING: { label: '延期申请中', color: 'gold' },
};

export const ComplaintStatusTag: React.FC<ComplaintStatusTagProps> = ({ status }) => {
  const config = STATUS_CONFIG[status] || { label: '未知', color: 'default' };

  return <Tag color={config.color}>{config.label}</Tag>;
};
