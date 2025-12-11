import { Card, Descriptions, Tag, Space } from 'antd';
import { SmileOutlined, FrownOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { Complaint, ComplaintChannel, ComplaintCategory } from '@minyisuqiu/shared';
import { ComplaintStatus } from '@minyisuqiu/shared';
import { ComplaintStatusTag, SLAIndicator } from '../../../../components/business/complaint';

interface ComplaintBasicInfoProps {
  complaint: Complaint;
}

const CHANNEL_LABELS: Record<ComplaintChannel, string> = {
  PHONE: '来电',
  LETTER: '来信',
  VISIT: '来访',
  ONLINE: '网络留言',
};

const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  LAW_ENFORCEMENT: '执法办案',
  TRAFFIC: '交通管理',
  SERVICE_WINDOW: '窗口服务',
  NOISE: '噪音扰民',
  DOG_MANAGEMENT: '犬只管理',
  FIRE_SAFETY: '消防',
  OTHER: '其他',
};

export const ComplaintBasicInfo: React.FC<ComplaintBasicInfoProps> = ({ complaint }) => {
  const formatDateTime = (dateStr: string | null | undefined) => {
    if (!dateStr) return '-';
    return dayjs(dateStr).format('YYYY-MM-DD HH:mm');
  };

  const isCompleted = complaint.status === ComplaintStatus.COMPLETED;

  const renderSatisfaction = () => {
    if (!complaint.satisfaction) return '-';
    if (complaint.satisfaction === 'SATISFIED') {
      return (
        <Space>
          <Tag color="success" icon={<SmileOutlined />}>满意</Tag>
        </Space>
      );
    }
    return (
      <Space>
        <Tag color="error" icon={<FrownOutlined />}>不满意</Tag>
      </Space>
    );
  };

  return (
    <Card title="基础信息" size="small">
      <Descriptions column={2} size="small">
        <Descriptions.Item label="投诉编号" span={2}>
          {complaint.complaintNo || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="登记时间">
          {formatDateTime(complaint.createdAt)}
        </Descriptions.Item>
        <Descriptions.Item label="当前状态">
          <ComplaintStatusTag status={complaint.status} />
        </Descriptions.Item>
        {/* AC7: 显示办结时间和满意度（已办结状态） */}
        {isCompleted && (
          <>
            <Descriptions.Item label="办结时间">
              {formatDateTime(complaint.completedAt)}
            </Descriptions.Item>
            <Descriptions.Item label="满意度">
              {renderSatisfaction()}
            </Descriptions.Item>
          </>
        )}
        {/* 非办结状态显示SLA信息 */}
        {!isCompleted && (
          <Descriptions.Item label="剩余工作日" span={2}>
            <SLAIndicator slaInfo={complaint.slaInfo} />
          </Descriptions.Item>
        )}
        <Descriptions.Item label="投诉人姓名">
          {complaint.complainantName || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="联系电话">
          {complaint.complainantPhone || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="身份证号" span={2}>
          {complaint.complainantIdCard || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="投诉渠道">
          {CHANNEL_LABELS[complaint.channel] || '-'}
        </Descriptions.Item>
        <Descriptions.Item label="投诉类别">
          {CATEGORY_LABELS[complaint.category] || '-'}
        </Descriptions.Item>
      </Descriptions>
    </Card>
  );
};
