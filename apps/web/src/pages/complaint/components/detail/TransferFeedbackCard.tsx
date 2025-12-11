/**
 * TransferFeedbackCard - 移交反馈卡片组件
 *
 * Story 6.2: 市局审核移交反馈并办结
 * AC3: 展示移交部门提交的反馈内容
 *
 * 显示条件：
 * - 状态为 TRANSFERRED、TRANSFER_PROCESSING、TRANSFER_FEEDBACK 或 TRANSFER_COMPLETED
 * - 有移交原因或移交反馈内容
 */
import { Card, Descriptions, Empty } from 'antd';
import type { Complaint } from '@minyisuqiu/shared';
import { ComplaintStatus } from '@minyisuqiu/shared';

interface TransferFeedbackCardProps {
  complaint: Complaint;
}

const TRANSFER_STATUSES = [
  ComplaintStatus.TRANSFERRED,
  ComplaintStatus.TRANSFER_PROCESSING,
  ComplaintStatus.TRANSFER_FEEDBACK,
  ComplaintStatus.TRANSFER_COMPLETED,
];

export const TransferFeedbackCard: React.FC<TransferFeedbackCardProps> = ({
  complaint,
}) => {
  // 只有移交相关状态才显示此卡片
  if (!TRANSFER_STATUSES.includes(complaint.status)) {
    return null;
  }

  // 没有移交相关信息则不显示
  if (!complaint.transferReason && !complaint.transferFeedbackContent) {
    return null;
  }

  return (
    <Card title="移交信息" size="small">
      <Descriptions column={1} size="small">
        {/* 移交原因 */}
        {complaint.transferReason && (
          <Descriptions.Item label="移交原因">
            <div
              style={{
                whiteSpace: 'pre-wrap',
                lineHeight: 1.6,
                wordBreak: 'break-word',
              }}
            >
              {complaint.transferReason}
            </div>
          </Descriptions.Item>
        )}

        {/* 移交部门名称 */}
        {complaint.transferredOrg && (
          <Descriptions.Item label="移交部门">
            {complaint.transferredOrg.name}
          </Descriptions.Item>
        )}

        {/* AC3: 移交部门反馈内容 */}
        {complaint.transferFeedbackContent ? (
          <Descriptions.Item label="移交部门反馈">
            <div
              style={{
                whiteSpace: 'pre-wrap',
                lineHeight: 1.6,
                wordBreak: 'break-word',
                padding: '8px 12px',
                background: '#f5f5f5',
                borderRadius: 4,
              }}
            >
              {complaint.transferFeedbackContent}
            </div>
          </Descriptions.Item>
        ) : (
          // 移交中但尚未提交反馈
          complaint.status === ComplaintStatus.TRANSFER_PROCESSING && (
            <Descriptions.Item label="移交部门反馈">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂无反馈，办理中..."
              />
            </Descriptions.Item>
          )
        )}
      </Descriptions>
    </Card>
  );
};
