import { Card, Timeline, Empty } from 'antd';
import dayjs from 'dayjs';
import type { WorkflowLog } from '@minyisuqiu/shared';
import { ComplaintStatus } from '@minyisuqiu/shared';

interface ComplaintWorkflowTimelineProps {
  workflowLogs: WorkflowLog[];
}

const STATUS_LABEL_MAP: Record<ComplaintStatus, string> = {
  [ComplaintStatus.REGISTERED]: '已登记',
  [ComplaintStatus.ACCEPTED]: '已受理',
  [ComplaintStatus.TRANSFERRED]: '已移交',
  [ComplaintStatus.DISPATCHED]: '已派发',
  [ComplaintStatus.PROCESSING]: '办理中',
  [ComplaintStatus.FEEDBACK_SUBMITTED]: '已提交反馈',
  [ComplaintStatus.REVIEW_APPROVED]: '审核通过',
  [ComplaintStatus.RETURNED]: '退回重办',
  [ComplaintStatus.COMPLETED]: '已办结',
  [ComplaintStatus.TRANSFER_PROCESSING]: '移交办理中',
  [ComplaintStatus.TRANSFER_FEEDBACK]: '移交反馈',
  [ComplaintStatus.TRANSFER_COMPLETED]: '移交已完成',
  [ComplaintStatus.EXTENSION_PENDING]: '延期申请中',
};

const getTimelineColor = (log: WorkflowLog): string => {
  if (
    log.toStatus === ComplaintStatus.COMPLETED ||
    log.toStatus === ComplaintStatus.REVIEW_APPROVED
  ) {
    return 'green';
  }
  if (log.toStatus === ComplaintStatus.RETURNED) {
    return 'red';
  }
  if (log.action?.includes('超期') || log.action?.includes('预警')) {
    return 'orange';
  }
  return 'blue';
};

const getOperatorDisplay = (log: WorkflowLog) => {
  if (!log.operator) {
    return '系统';
  }
  if (log.operator.organizationName) {
    return `${log.operator.realName} (${log.operator.organizationName})`;
  }
  return log.operator.realName;
};

const describeTransition = (log: WorkflowLog) => {
  const from = STATUS_LABEL_MAP[log.fromStatus];
  const to = STATUS_LABEL_MAP[log.toStatus];
  const transition = `${from} → ${to}`;
  return log.action ? `${transition}（${log.action}）` : transition;
};

export const ComplaintWorkflowTimeline: React.FC<ComplaintWorkflowTimelineProps> = ({
  workflowLogs,
}) => {
  const formatDateTime = (dateStr: string) => {
    return dayjs(dateStr).format('YYYY-MM-DD HH:mm');
  };

  if (!workflowLogs || workflowLogs.length === 0) {
    return (
      <Card title="流转历史" size="small">
        <Empty description="暂无流转记录" />
      </Card>
    );
  }

  return (
    <Card title="流转历史" size="small">
      <Timeline>
        {workflowLogs.map((log) => (
          <Timeline.Item key={log.id} color={getTimelineColor(log)}>
            <div>
              <div style={{ fontWeight: 500, marginBottom: 4 }}>
                {formatDateTime(log.createdAt)}
              </div>
              <div style={{ marginBottom: 4 }}>{getOperatorDisplay(log)}</div>
              <div style={{ marginBottom: 4 }}>{describeTransition(log)}</div>
              {log.comment && (
                <div style={{ color: '#666', fontSize: 12 }}>
                  备注: {log.comment}
                </div>
              )}
            </div>
          </Timeline.Item>
        ))}
      </Timeline>
    </Card>
  );
};
