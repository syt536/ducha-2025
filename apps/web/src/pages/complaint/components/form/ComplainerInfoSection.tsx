import { Card, Form, Input } from 'antd';

export const ComplainerInfoSection: React.FC = () => {
  return (
    <Card title="投诉人信息" bordered={false}>
      <Form.Item
        label="姓名"
        name="complainantName"
        rules={[
          { required: true, message: '请输入投诉人姓名' },
          { min: 2, message: '姓名长度至少 2 个字符' },
          { max: 50, message: '姓名长度不能超过 50 个字符' },
        ]}
      >
        <Input placeholder="请输入投诉人姓名" maxLength={50} />
      </Form.Item>

      <Form.Item
        label="联系电话"
        name="complainantPhone"
        rules={[
          {
            pattern: /^1[3-9]\d{9}$/,
            message: '请输入 11 位国内手机号',
          },
        ]}
      >
        <Input placeholder="可选，填写 11 位手机号" maxLength={11} />
      </Form.Item>

      <Form.Item
        label="身份证号"
        name="complainantIdCard"
        rules={[
          {
            pattern: /^(?:\d{15}|\d{18})$/,
            message: '请输入 15 或 18 位身份证号',
          },
        ]}
      >
        <Input placeholder="可选，15 或 18 位数字" maxLength={18} />
      </Form.Item>
    </Card>
  );
};
