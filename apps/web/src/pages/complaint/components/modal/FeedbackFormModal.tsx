/**
 * FeedbackFormModal - 提交办理反馈表单Modal
 *
 * 包含: 办理经过(≥50字)、处理结论、满意度建议、附件上传
 */
import React, { useState, useEffect } from 'react';
import { Modal, Form, Input, Select, message } from 'antd';
import type { UploadFile } from 'antd/es/upload/interface';
import { AttachmentUploader } from '../../../../components/business/AttachmentUploader';

const { TextArea } = Input;

export interface FeedbackFormValues {
  handlingProcess: string;
  conclusion: string;
  satisfactionSuggestion?: 'SATISFIED' | 'UNSATISFIED' | 'UNKNOWN';
  files: UploadFile[];
}

interface FeedbackFormModalProps {
  visible: boolean;
  complaintNo: string;
  existingAttachmentSize?: number;
  loading?: boolean;
  onConfirm: (values: FeedbackFormValues) => Promise<void>;
  onCancel: () => void;
}

const MIN_HANDLING_PROCESS_LENGTH = 50;

const satisfactionOptions = [
  { value: 'SATISFIED', label: '满意' },
  { value: 'UNSATISFIED', label: '不满意' },
  { value: 'UNKNOWN', label: '无法判断' },
];

export const FeedbackFormModal: React.FC<FeedbackFormModalProps> = ({
  visible,
  complaintNo,
  existingAttachmentSize = 0,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const [form] = Form.useForm<FeedbackFormValues>();
  const [handlingProcessLength, setHandlingProcessLength] = useState(0);
  const [files, setFiles] = useState<UploadFile[]>([]);

  useEffect(() => {
    if (visible) {
      form.resetFields();
      setHandlingProcessLength(0);
      setFiles([]);
    }
  }, [visible, form]);

  const handleHandlingProcessChange = (
    e: React.ChangeEvent<HTMLTextAreaElement>,
  ) => {
    setHandlingProcessLength(e.target.value.length);
  };

  const handleFilesChange = (newFiles: UploadFile[]) => {
    setFiles(newFiles);
    form.setFieldValue('files', newFiles);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      values.files = files;
      await onConfirm(values);
    } catch (error) {
      if ((error as any).errorFields) {
        message.error('请检查表单填写是否完整');
      }
    }
  };

  const remainingChars = MIN_HANDLING_PROCESS_LENGTH - handlingProcessLength;

  return (
    <Modal
      title={`提交办理反馈 - ${complaintNo}`}
      open={visible}
      onOk={handleSubmit}
      onCancel={onCancel}
      okText="提交反馈"
      cancelText="取消"
      confirmLoading={loading}
      width={640}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{ files: [] }}
      >
        <Form.Item
          name="handlingProcess"
          label="办理经过"
          rules={[
            { required: true, message: '请填写办理经过' },
            {
              min: MIN_HANDLING_PROCESS_LENGTH,
              message: `办理经过至少需要${MIN_HANDLING_PROCESS_LENGTH}字`,
            },
          ]}
          extra={
            remainingChars > 0 ? (
              <span style={{ color: '#ff4d4f' }}>
                还需输入 {remainingChars} 字
              </span>
            ) : (
              <span style={{ color: '#52c41a' }}>
                已满足最少字数要求 ({handlingProcessLength}字)
              </span>
            )
          }
        >
          <TextArea
            rows={4}
            placeholder="请详细描述办理经过，包括调查核实情况、处理措施等（至少50字）"
            onChange={handleHandlingProcessChange}
            showCount
            maxLength={2000}
          />
        </Form.Item>

        <Form.Item
          name="conclusion"
          label="处理结论"
          rules={[{ required: true, message: '请填写处理结论' }]}
        >
          <TextArea
            rows={3}
            placeholder="请填写处理结论"
            showCount
            maxLength={500}
          />
        </Form.Item>

        <Form.Item
          name="satisfactionSuggestion"
          label="满意度建议"
        >
          <Select
            placeholder="请选择满意度建议（可选）"
            options={satisfactionOptions}
            allowClear
          />
        </Form.Item>

        <Form.Item
          name="files"
          label="附件上传"
        >
          <AttachmentUploader
            value={files}
            onChange={handleFilesChange}
            existingTotalSize={existingAttachmentSize}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
