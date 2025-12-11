import React, { useState } from 'react';
import { Modal, Form, Input, message } from 'antd';

/**
 * ReturnReasonModal - 退回原因弹窗
 * Story 5.5: 市局审核反馈 - AC5
 *
 * 用途: 市局用户退回分县局反馈时输入退回原因
 * 验证: 退回原因必填,最少10字
 */

interface ReturnReasonModalProps {
  visible: boolean;
  onConfirm: (reason: string) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

export const ReturnReasonModal: React.FC<ReturnReasonModalProps> = ({
  visible,
  onConfirm,
  onCancel,
  loading = false,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      await onConfirm(values.returnReason);
      form.resetFields();
    } catch (error) {
      // 表单验证失败或API调用失败
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      title="退回重办"
      open={visible}
      onOk={handleOk}
      onCancel={handleCancel}
      okText="确认退回"
      cancelText="取消"
      confirmLoading={submitting || loading}
      okButtonProps={{ danger: true }}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        preserve={false}
      >
        <Form.Item
          name="returnReason"
          label="退回原因"
          rules={[
            { required: true, message: '请输入退回原因' },
            { min: 10, message: '退回原因至少10字' },
          ]}
        >
          <Input.TextArea
            rows={4}
            placeholder="请详细说明退回原因,例如:证据材料不足、办理结论不明确等(至少10字)"
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
