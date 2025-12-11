/**
 * TransferFeedbackModal - 移交反馈提交模态框
 *
 * Story 6.1: 移交部门办理流程
 * AC5: 提交移交反馈
 */
import { useState } from 'react';
import { Modal, Form, Input, message, Button, Space } from 'antd';
import { submitTransferFeedback } from '../../../../services/complaint';

const { TextArea } = Input;

interface TransferFeedbackModalProps {
  visible: boolean;
  complaintId: string;
  complaintNo: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormValues {
  feedbackContent: string;
}

export const TransferFeedbackModal: React.FC<TransferFeedbackModalProps> = ({
  visible,
  complaintId,
  complaintNo,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      await submitTransferFeedback(complaintId, {
        feedbackContent: values.feedbackContent,
      });

      message.success('反馈提交成功');
      form.resetFields();
      onSuccess();
    } catch (error) {
      if ((error as any)?.errorFields) {
        // 表单验证错误
        return;
      }
      message.error((error as Error).message || '提交失败,请稍后重试');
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
      title={`提交移交反馈 - ${complaintNo}`}
      open={visible}
      onCancel={handleCancel}
      footer={
        <Space>
          <Button onClick={handleCancel}>取消</Button>
          <Button type="primary" loading={submitting} onClick={handleSubmit}>
            提交反馈
          </Button>
        </Space>
      }
      width={600}
      destroyOnClose
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="feedbackContent"
          label="处理结果"
          rules={[
            { required: true, message: '请填写处理结果' },
            { max: 2000, message: '处理结果最多2000字' },
          ]}
        >
          <TextArea
            rows={6}
            placeholder="请详细描述处理过程和结果..."
            showCount
            maxLength={2000}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
