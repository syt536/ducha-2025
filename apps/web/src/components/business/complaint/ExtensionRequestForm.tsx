import React, { useState } from 'react';
import { Modal, Form, Input, DatePicker, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import type { Complaint } from '@minyisuqiu/shared';
import { requestExtension } from '../../../services/complaint';

/**
 * 延期申请表单组件
 * AC1, AC2, AC4: 延期原因最少20字，预计完成时间必须晚于当前deadline
 */

interface ExtensionRequestFormProps {
  complaint: Complaint;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface FormValues {
  reason: string;
  expectedDeadline: Dayjs;
}

export const ExtensionRequestForm: React.FC<ExtensionRequestFormProps> = ({
  complaint,
  open,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      await requestExtension(complaint.id, {
        reason: values.reason,
        expectedDeadline: values.expectedDeadline.toISOString(),
      });

      message.success('延期申请已提交，等待审批');
      form.resetFields();
      onSuccess();
      onClose();
    } catch (error: any) {
      if (error.errorFields) {
        // 表单验证错误，已由 Form 组件处理
        return;
      }
      message.error(error.message || '申请延期失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onClose();
  };

  // AC4: 预计完成时间必须晚于当前deadline
  const disabledDate = (current: Dayjs) => {
    if (!complaint.deadline) {
      return current && current < dayjs().startOf('day');
    }
    const deadline = dayjs(complaint.deadline);
    // 允许同一天，但不允许选择截止日之前的日期
    return current && current < deadline.startOf('day');
  };

  // 同一天时禁用截止时间及之前的时间，确保“晚于当前截止时间”
  const disabledTime = (current: Dayjs | null) => {
    if (!current || !complaint.deadline) return {};
    const deadline = dayjs(complaint.deadline);
    if (!current.isSame(deadline, 'day')) return {};

    const disabledHours = Array.from({ length: deadline.hour() }, (_, i) => i);
    const disabledMinutes =
      current.hour() === deadline.hour()
        ? Array.from({ length: deadline.minute() + 1 }, (_, i) => i)
        : [];
    const disabledSeconds =
      current.hour() === deadline.hour() && current.minute() === deadline.minute()
        ? Array.from({ length: deadline.second() + 1 }, (_, i) => i)
        : [];

    return {
      disabledHours: () => disabledHours,
      disabledMinutes: () => disabledMinutes,
      disabledSeconds: () => disabledSeconds,
    };
  };

  return (
    <Modal
      title="申请延期"
      open={open}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="提交申请"
      cancelText="取消"
      width={600}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        preserve={false}
      >
        <Form.Item
          label="当前截止日期"
        >
          <Input
            value={complaint.deadline ? dayjs(complaint.deadline).format('YYYY-MM-DD HH:mm') : '无'}
            disabled
          />
        </Form.Item>

        <Form.Item
          label="延期原因"
          name="reason"
          rules={[
            { required: true, message: '请填写延期原因' },
            { min: 20, message: '延期原因至少20字' },
          ]}
        >
          <Input.TextArea
            rows={4}
            placeholder="请详细说明延期原因（至少20字）"
            maxLength={500}
            showCount
          />
        </Form.Item>

        <Form.Item
          label="预计完成时间"
          name="expectedDeadline"
          rules={[
            { required: true, message: '请选择预计完成时间' },
          ]}
        >
          <DatePicker
            showTime
            format="YYYY-MM-DD HH:mm"
            disabledDate={disabledDate}
            disabledTime={disabledTime}
            placeholder="请选择预计完成时间"
            style={{ width: '100%' }}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
