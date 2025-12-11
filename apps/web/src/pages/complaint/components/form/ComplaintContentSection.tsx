import { Card, Form, Input, Select } from 'antd';
import type { ComplaintCategory } from '@minyisuqiu/shared';

const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  LAW_ENFORCEMENT: '执法办案',
  TRAFFIC: '交通管理',
  SERVICE_WINDOW: '窗口服务',
  NOISE: '噪音扰民',
  DOG_MANAGEMENT: '犬只管理',
  FIRE_SAFETY: '消防',
  OTHER: '其他',
};

const categoryOptions = (Object.keys(CATEGORY_LABELS) as ComplaintCategory[]).map((category) => ({
  value: category,
  label: CATEGORY_LABELS[category],
}));

export const ComplaintContentSection: React.FC = () => {
  return (
    <Card title="投诉内容" bordered={false}>
      <Form.Item
        label="投诉类别"
        name="category"
        rules={[{ required: true, message: '请选择投诉类别' }]}
      >
        <Select placeholder="请选择投诉类别" options={categoryOptions} />
      </Form.Item>

      <Form.Item
        label="事发地点"
        name="location"
        rules={[{ max: 200, message: '地点描述不超过 200 字' }]}
      >
        <Input placeholder="可选，例如：铁东区胜利路 88 号" maxLength={200} />
      </Form.Item>

      <Form.Item
        label="投诉详情"
        name="content"
        rules={[
          { required: true, message: '请填写投诉详情' },
          { min: 10, message: '投诉详情至少 10 个字符' },
        ]}
      >
        <Input.TextArea
          placeholder="请详细描述投诉内容，支持 5000 字内"
          autoSize={{ minRows: 5, maxRows: 10 }}
          maxLength={5000}
          showCount
        />
      </Form.Item>
    </Card>
  );
};
