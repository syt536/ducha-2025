import React, { useState } from 'react';
import { Card, Button, Descriptions, Space, Input, message, Row, Col, Divider } from 'antd';
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import type { Complaint } from '@minyisuqiu/shared';
import { reviewComplaint } from '../../../services/complaint';
import { ReturnReasonModal } from './ReturnReasonModal';

/**
 * ReviewPanel - 审核反馈面板
 * Story 5.5: 市局审核反馈 - AC2, AC3, AC4, AC5
 *
 * 功能:
 * 1. 左右分栏展示原始投诉和反馈内容
 * 2. 审核意见输入(可选,最多500字)
 * 3. 审核通过按钮(Primary)
 * 4. 退回重办按钮(Danger,弹出退回原因Modal)
 */

interface ReviewPanelProps {
  complaint: Complaint;
  onSuccess: () => void;
}

const { TextArea } = Input;

export const ReviewPanel: React.FC<ReviewPanelProps> = ({
  complaint,
  onSuccess,
}) => {
  const [comment, setComment] = useState('');
  const [approving, setApproving] = useState(false);
  const [returnModalVisible, setReturnModalVisible] = useState(false);

  const handleApprove = async () => {
    try {
      setApproving(true);
      await reviewComplaint(complaint.id, {
        approved: true,
        comment: comment.trim() || undefined,
      });
      message.success('审核通过');
      onSuccess();
    } catch (error: any) {
      message.error(error.message || '审核通过失败,请稍后重试');
    } finally {
      setApproving(false);
    }
  };

  const handleReturn = async (returnReason: string) => {
    await reviewComplaint(complaint.id, {
      approved: false,
      returnReason,
    });
    message.success('已退回');
    setReturnModalVisible(false);
    onSuccess();
  };

  return (
    <>
      <Card
        title="审核反馈"
        type="inner"
        style={{ marginBottom: 16 }}
      >
        <Row gutter={16}>
          {/* 左侧: 原始投诉信息 */}
          <Col span={12}>
            <Descriptions
              title="原始投诉信息"
              column={1}
              bordered
              size="small"
            >
              <Descriptions.Item label="投诉人">
                {complaint.complainantName}
              </Descriptions.Item>
              <Descriptions.Item label="联系方式">
                {complaint.complainantPhone || '未提供'}
              </Descriptions.Item>
              <Descriptions.Item label="投诉类别">
                {complaint.category}
              </Descriptions.Item>
              <Descriptions.Item label="涉及单位">
                {complaint.assignedOrg?.name || '未知'}
              </Descriptions.Item>
              <Descriptions.Item label="投诉内容">
                <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {complaint.content}
                </div>
              </Descriptions.Item>
            </Descriptions>
          </Col>

          {/* 右侧: 反馈内容 */}
          <Col span={12}>
            <Descriptions
              title="分县局反馈内容"
              column={1}
              bordered
              size="small"
            >
              <Descriptions.Item label="办理经过">
                <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {complaint.handlingProcess || '暂无'}
                </div>
              </Descriptions.Item>
              <Descriptions.Item label="处理结论">
                <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {complaint.conclusion || '暂无'}
                </div>
              </Descriptions.Item>
              <Descriptions.Item label="满意度建议">
                {complaint.satisfactionSuggestion || '未填写'}
              </Descriptions.Item>
            </Descriptions>
          </Col>
        </Row>

        <Divider />

        {/* 审核操作区 */}
        <div style={{ marginTop: 16 }}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>
              审核意见(可选)
            </label>
            <TextArea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="请填写审核意见(可选,最多500字)"
              maxLength={500}
              showCount
            />
          </div>

          <Space>
            <Button
              type="primary"
              icon={<CheckOutlined />}
              loading={approving}
              onClick={handleApprove}
            >
              审核通过
            </Button>
            <Button
              danger
              icon={<CloseOutlined />}
              onClick={() => setReturnModalVisible(true)}
            >
              退回重办
            </Button>
          </Space>
        </div>
      </Card>

      <ReturnReasonModal
        visible={returnModalVisible}
        onConfirm={handleReturn}
        onCancel={() => setReturnModalVisible(false)}
      />
    </>
  );
};
