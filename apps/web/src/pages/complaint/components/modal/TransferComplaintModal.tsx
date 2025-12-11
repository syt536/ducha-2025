import { useState, useEffect } from 'react';
import { Modal, Form, Select, Input, message } from 'antd';
import type { Organization } from '../../../../services/organization';
import { getTransferDepartments } from '../../../../services/organization';
import type { TransferComplaintParams } from '../../../../services/complaint';

const { TextArea } = Input;

interface TransferComplaintModalProps {
  visible: boolean;
  complaintNo: string;
  onCancel: () => void;
  onConfirm: (params: TransferComplaintParams) => Promise<void>;
  loading?: boolean;
}

export const TransferComplaintModal: React.FC<TransferComplaintModalProps> = ({
  visible,
  complaintNo,
  onCancel,
  onConfirm,
  loading = false,
}) => {
  const [form] = Form.useForm<TransferComplaintParams>();
  const [transferDepartments, setTransferDepartments] = useState<Organization[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);

  // AC4: 移交部门下拉动态加载
  useEffect(() => {
    if (visible) {
      loadTransferDepartments();
      form.resetFields();
    }
  }, [visible, form]);

  const loadTransferDepartments = async () => {
    setDepartmentsLoading(true);
    try {
      const depts = await getTransferDepartments();
      setTransferDepartments(depts);
    } catch (error) {
      message.error('加载移交部门失败');
      console.error('Failed to load transfer departments:', error);
    } finally {
      setDepartmentsLoading(false);
    }
  };

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      await onConfirm(values);
      form.resetFields();
    } catch (error) {
      // 表单验证失败,不做任何操作
      console.log('Form validation failed:', error);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      title="移交投诉"
      open={visible}
      onOk={handleOk}
      onCancel={handleCancel}
      okText="确认移交"
      cancelText="取消"
      width={480}
      confirmLoading={loading}
      destroyOnClose
    >
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 14, color: '#666' }}>投诉编号:</div>
        <div style={{ fontSize: 16, fontWeight: 500 }}>{complaintNo}</div>
      </div>

      <Form form={form} layout="vertical" autoComplete="off">
        {/* AC3: 移交部门选择下拉 */}
        <Form.Item
          name="transferredOrgId"
          label="移交部门"
          rules={[{ required: true, message: '请选择移交部门' }]}
        >
          <Select
            placeholder="请选择移交部门"
            loading={departmentsLoading}
            options={transferDepartments.map((dept) => ({
              label: dept.name,
              value: dept.id,
            }))}
          />
        </Form.Item>

        {/* AC3, AC4: 移交原因文本域 */}
        <Form.Item
          name="reason"
          label="移交原因"
          rules={[
            { required: true, message: '请填写移交原因' },
            { min: 10, message: '移交原因至少10字' },
            { max: 500, message: '移交原因不能超过500字' },
          ]}
        >
          <TextArea
            rows={4}
            placeholder="请输入移交原因(至少10字)"
            maxLength={500}
            showCount
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
