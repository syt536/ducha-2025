/**
 * TransferCompleteModal - 移交投诉办结模态框
 *
 * Story 6.2: 市局审核移交反馈并办结
 * AC4: 点击办结按钮，状态转为 TRANSFER_COMPLETED
 * AC5: 向移交部门发送站内消息通知
 */
import { useState } from 'react';
import { Modal, Form, Input, message, Button, Space, Typography } from 'antd';
import { completeTransfer } from '../../../../services/complaint';

const { TextArea } = Input;
const { Text } = Typography;

interface TransferCompleteModalProps {
  visible: boolean;
  complaintId: string;
  complaintNo: string;
  transferFeedbackContent?: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormValues {
  comment?: string;
}

export const TransferCompleteModal: React.FC<TransferCompleteModalProps> = ({
  visible,
  complaintId,
  complaintNo,
  transferFeedbackContent,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      await completeTransfer(complaintId, {
        comment: values.comment,
      });

      message.success('移交投诉已办结');
      form.resetFields();
      onSuccess();
    } catch (error) {
      if ((error as any)?.errorFields) {
        return;
      }
      message.error((error as Error).message || '办结失败,请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title={`办结移交投诉 - ${complaintNo}`}
      open={visible}
      onCancel={handleCancel}
      footer={
        <Space>
          <Button onClick={handleCancel}>取消</Button>
          <Button type="primary" loading={submitting} onClick={handleSubmit}>
            确认办结
          </Button>
        </Space>
      }
      width={640}
      destroyOnClose
    >
      {/* AC3: 显示移交反馈内容 */}
      {transferFeedbackContent && (
        <div style={{ marginBottom: 16 }}>
          <Text strong>移交部门反馈：</Text>
          <div
            style={{
              marginTop: 8,
              padding: 12,
              background: '#f5f5f5',
              borderRadius: 6,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {transferFeedbackContent}
          </div>
        </div>
      )}

      <Form form={form} layout="vertical">
        <Form.Item
          name="comment"
          label="审核意见（可选）"
          rules={[{ max: 500, message: '审核意见最多500字' }]}
        >
          <TextArea
            rows={4}
            placeholder="请输入审核意见..."
            showCount
            maxLength={500}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
