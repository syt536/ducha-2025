import React, { useState } from 'react';
import { Card, Button, Descriptions, Space, Modal, Form, Input, message } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ExtensionRequest } from '../../../services/complaint';
import { approveExtension, rejectExtension } from '../../../services/complaint';

/**
 * 延期审批卡片组件
 * AC5, AC6, AC7: 显示延期申请信息并提供同意/拒绝按钮
 */

interface ExtensionReviewCardProps {
  complaintId: string;
  extensionRequest: ExtensionRequest;
  currentDeadline?: string;
  onSuccess: () => void;
}

interface RejectFormValues {
  reason: string;
}

export const ExtensionReviewCard: React.FC<ExtensionReviewCardProps> = ({
  complaintId,
  extensionRequest,
  currentDeadline,
  onSuccess,
}) => {
  const [approving, setApproving] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectForm] = Form.useForm<RejectFormValues>();
  const [rejecting, setRejecting] = useState(false);

  const handleApprove = async () => {
    try {
      setApproving(true);
      await approveExtension(complaintId);
      message.success('已同意延期申请');
      onSuccess();
    } catch (error: any) {
      message.error(error.message || '同意延期失败，请稍后重试');
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    try {
      const values = await rejectForm.validateFields();
      setRejecting(true);

      await rejectExtension(complaintId, {
        reason: values.reason,
      });

      message.success('已拒绝延期申请');
      setRejectModalOpen(false);
      rejectForm.resetFields();
      onSuccess();
    } catch (error: any) {
      if (error.errorFields) {
        return;
      }
      message.error(error.message || '拒绝延期失败，请稍后重试');
    } finally {
      setRejecting(false);
    }
  };

  const handleRejectCancel = () => {
    setRejectModalOpen(false);
    rejectForm.resetFields();
  };

  const confirmApprove = () => {
    Modal.confirm({
      title: '确认同意延期申请？',
      content: '同意后将更新截止日期并恢复办理状态。',
      okText: '确认同意',
      cancelText: '取消',
      onOk: () => handleApprove(),
    });
  };

  return (
    <>
      <Card
        title="延期申请待审批"
        type="inner"
        style={{ marginBottom: 16 }}
      >
        <Descriptions column={2} bordered size="small">
          <Descriptions.Item label="申请人">
            {extensionRequest.requester?.realName || '未知'}
          </Descriptions.Item>
          <Descriptions.Item label="申请时间">
            {dayjs(extensionRequest.createdAt).format('YYYY-MM-DD HH:mm')}
          </Descriptions.Item>
          <Descriptions.Item label="当前截止日期">
            {currentDeadline ? dayjs(currentDeadline).format('YYYY-MM-DD HH:mm') : '无'}
          </Descriptions.Item>
          <Descriptions.Item label="预计完成时间">
            {dayjs(extensionRequest.expectedDeadline).format('YYYY-MM-DD HH:mm')}
          </Descriptions.Item>
          <Descriptions.Item label="延期原因" span={2}>
            {extensionRequest.reason}
          </Descriptions.Item>
        </Descriptions>

        <Space style={{ marginTop: 16 }}>
          <Button
            type="primary"
            icon={<CheckOutlined />}
            loading={approving}
            onClick={confirmApprove}
          >
            同意
          </Button>
          <Button
            danger
            icon={<CloseOutlined />}
            onClick={() => setRejectModalOpen(true)}
          >
            拒绝
          </Button>
        </Space>
      </Card>

      <Modal
        title="拒绝延期申请"
        open={rejectModalOpen}
        onOk={handleReject}
        onCancel={handleRejectCancel}
        confirmLoading={rejecting}
        okText="确认拒绝"
        cancelText="取消"
        okButtonProps={{ danger: true }}
      >
        <Form
          form={rejectForm}
          layout="vertical"
          preserve={false}
        >
          <Form.Item
            label="拒绝原因"
            name="reason"
            rules={[
              { required: true, message: '请填写拒绝原因' },
              { min: 10, message: '拒绝原因至少10字' },
            ]}
          >
            <Input.TextArea
              rows={4}
              placeholder="请说明拒绝原因（至少10字）"
              maxLength={200}
              showCount
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};
