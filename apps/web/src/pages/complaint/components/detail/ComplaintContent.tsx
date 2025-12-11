import { Card, Descriptions } from 'antd';
import type { Complaint } from '@minyisuqiu/shared';

interface ComplaintContentProps {
  complaint: Complaint;
}

export const ComplaintContent: React.FC<ComplaintContentProps> = ({ complaint }) => {
  return (
    <Card title="投诉内容" size="small">
      <Descriptions column={1} size="small">
        <Descriptions.Item label="事发地点">
          {complaint.location || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="投诉详情">
          <div
            style={{
              whiteSpace: 'pre-wrap',
              maxHeight: 400,
              overflowY: 'auto',
              lineHeight: 1.6,
            }}
          >
            {complaint.content || '-'}
          </div>
        </Descriptions.Item>
      </Descriptions>
    </Card>
  );
};
