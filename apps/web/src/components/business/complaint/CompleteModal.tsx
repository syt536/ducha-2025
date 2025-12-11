import React, { useState } from 'react';
import { Modal, Form, Radio, Input, Typography, message, Space } from 'antd';
import { SmileOutlined, FrownOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { completeComplaint, type CompleteComplaintParams } from '../../../services/complaint';

/**
 * CompleteModal - 办结确认对话框
 * Story 5.6: 投诉办结与满意度记录 - AC2, AC3, AC4
 *
 * 功能:
 * 1. 满意度选择(必填): 满意/不满意 带图标
 * 2. 办结备注(可选): 最多500字
 * 3. 确认提示: "办结后将无法修改，请确认"
 * 4. 确认办结/取消按钮
 */

interface CompleteModalProps {
  visible: boolean;
  complaintId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const { TextArea } = Input;
const { Text } = Typography;

export const CompleteModal: React.FC<CompleteModalProps> = ({
  visible,
  complaintId,
  onSuccess,
  onCancel,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const params: CompleteComplaintParams = {
        satisfaction: values.satisfaction,
        comment: values.comment?.trim() || undefined,
      };

      await completeComplaint(complaintId, params);
      message.success('办结成功');
      form.resetFields();
      onSuccess();
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'message' in error) {
        message.error((error as { message: string }).message || '办结失败,请稍后重试');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      title="办结投诉"
      open={visible}
      onOk={handleOk}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="确认办结"
      cancelText="取消"
      okButtonProps={{ style: { backgroundColor: '#1E3A5F' } }}
      destroyOnClose
    >
      <div style={{ marginBottom: 16 }}>
        <Space>
          <ExclamationCircleOutlined style={{ color: '#faad14' }} />
          <Text type="warning">办结后将无法修改，请确认</Text>
        </Space>
      </div>

      <Form
        form={form}
        layout="vertical"
        preserve={false}
      >
        <Form.Item
          name="satisfaction"
          label="满意度"
          rules={[{ required: true, message: '请选择满意度' }]}
        >
          <Radio.Group>
            <Radio value="SATISFIED">
              <Space>
                <SmileOutlined style={{ color: '#52c41a', fontSize: 18 }} />
                <span>满意</span>
              </Space>
            </Radio>
            <Radio value="UNSATISFIED">
              <Space>
                <FrownOutlined style={{ color: '#ff4d4f', fontSize: 18 }} />
                <span>不满意</span>
              </Space>
            </Radio>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          name="comment"
          label="办结备注（可选）"
        >
          <TextArea
            rows={4}
            placeholder="请填写办结备注（可选，最多500字）"
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
