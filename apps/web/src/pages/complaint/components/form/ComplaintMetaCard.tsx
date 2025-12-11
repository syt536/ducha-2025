import { Card, Descriptions, Tag } from 'antd';
import type { ComplaintChannel } from '@minyisuqiu/shared';

const CHANNEL_LABELS: Record<ComplaintChannel, string> = {
  PHONE: '来电',
  LETTER: '来信',
  VISIT: '来访',
  ONLINE: '网络留言',
};

interface ComplaintMetaCardProps {
  channel: ComplaintChannel;
  registeredAt: string;
  assignedOrgName?: string;
}

export const ComplaintMetaCard: React.FC<ComplaintMetaCardProps> = ({
  channel,
  registeredAt,
  assignedOrgName,
}) => {
  return (
    <Card title="分类信息" bordered={false}>
      <Descriptions column={1} size="small" colon>
        <Descriptions.Item label="投诉渠道">
          <Tag color="blue">{CHANNEL_LABELS[channel]}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="登记时间">{registeredAt}</Descriptions.Item>
        <Descriptions.Item label="涉及单位">
          {assignedOrgName ?? '市局 · 民意感知中心'}
        </Descriptions.Item>
      </Descriptions>
    </Card>
  );
};
