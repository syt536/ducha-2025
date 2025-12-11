import { useCallback, useEffect, useRef, useState } from 'react';
import { Drawer, Spin, message, Button, Space, Modal } from 'antd';
import type { Complaint } from '@minyisuqiu/shared';
import { UserRole, ComplaintStatus } from '@minyisuqiu/shared';
import {
  fetchComplaintDetail,
  getPendingExtension,
  startTransferProcessing,
  type TransferComplaintParams,
  type ExtensionRequest,
} from '../../services/complaint';
import { ComplaintStatusTag } from '../../components/business/complaint';
import { ExtensionRequestForm } from '../../components/business/complaint/ExtensionRequestForm';
import { ExtensionReviewCard } from '../../components/business/complaint/ExtensionReviewCard';
import { ReviewPanel } from '../../components/business/complaint/ReviewPanel';
import { CompleteModal } from '../../components/business/complaint/CompleteModal';
import { AttachmentPreview } from '../../components/business/AttachmentPreview';
import {
  ComplaintBasicInfo,
  ComplaintContent,
  ComplaintWorkflowTimeline,
  TransferComplaintModal,
  FeedbackFormModal,
  TransferFeedbackModal,
  TransferCompleteModal,
  TransferFeedbackCard,
  type FeedbackFormValues,
} from './components';
import { useAuthStore } from '../../stores/auth.store';
import { useComplaintActions } from '../../hooks/useComplaintActions';

interface ComplaintDetailDrawerProps {
  complaintId: string | null;
  onClose: () => void;
  onRefresh?: () => void;
}

export const ComplaintDetailDrawer: React.FC<ComplaintDetailDrawerProps> = ({
  complaintId,
  onClose,
  onRefresh,
}) => {
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(false);
  const [acceptModalVisible, setAcceptModalVisible] = useState(false);
  const [transferModalVisible, setTransferModalVisible] = useState(false);
  const [startProcessingModalVisible, setStartProcessingModalVisible] = useState(false);
  const [feedbackModalVisible, setFeedbackModalVisible] = useState(false);
  const [extensionFormVisible, setExtensionFormVisible] = useState(false);
  const [completeModalVisible, setCompleteModalVisible] = useState(false);
  // Story 6.1: 移交反馈模态框状态
  const [transferFeedbackModalVisible, setTransferFeedbackModalVisible] = useState(false);
  const [transferStartModalVisible, setTransferStartModalVisible] = useState(false);
  // Story 6.2: 移交办结模态框状态
  const [transferCompleteModalVisible, setTransferCompleteModalVisible] = useState(false);
  const [pendingExtension, setPendingExtension] = useState<ExtensionRequest | null>(null);
  const user = useAuthStore((state) => state.user);
  const onCloseRef = useRef(onClose);

  const loadComplaintDetail = useCallback(async () => {
    if (!complaintId) {
      setComplaint(null);
      setPendingExtension(null);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchComplaintDetail(complaintId);
      setComplaint(data);

      // AC5: 如果状态为 EXTENSION_PENDING，加载待审批的延期申请
      if (data.status === ComplaintStatus.EXTENSION_PENDING) {
        try {
          const extension = await getPendingExtension(complaintId);
          setPendingExtension(extension);
        } catch (error) {
          console.error('Failed to fetch pending extension:', error);
        }
      } else {
        setPendingExtension(null);
      }
    } catch (error) {
      message.error('加载投诉详情失败,请重试');
      console.error('Failed to fetch complaint detail:', error);
      onCloseRef.current?.();
    } finally {
      setLoading(false);
    }
  }, [complaintId]);

  const handleRefresh = useCallback(async () => {
    await loadComplaintDetail();
    onRefresh?.();
  }, [loadComplaintDetail, onRefresh]);

  const {
    acceptLoading,
    transferLoading,
    startProcessingLoading,
    submitFeedbackLoading,
    handleAccept,
    handleTransfer,
    handleStartProcessing,
    handleSubmitFeedback,
  } = useComplaintActions({ onSuccess: handleRefresh });

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    loadComplaintDetail();
  }, [loadComplaintDetail]);

  // 判断是否显示受理和移交按钮 (市局用户，状态为REGISTERED)
  const showActionButtons =
    complaint?.status === ComplaintStatus.REGISTERED &&
    user &&
    (user.role === UserRole.CITY_ADMIN || user.role === UserRole.CITY_OPERATOR);

  // 判断是否显示"开始办理"按钮 (分县局用户 + DISPATCHED + 本单位)
  const showStartProcessingButton =
    (complaint?.status === ComplaintStatus.DISPATCHED ||
      complaint?.status === ComplaintStatus.RETURNED) &&
    user &&
    (user.role === UserRole.DISTRICT_ADMIN || user.role === UserRole.DISTRICT_HANDLER) &&
    complaint?.assignedOrgId === user.organizationId;

  // 判断是否显示"提交反馈"按钮 (分县局用户 + PROCESSING + 本单位)
  const showSubmitFeedbackButton =
    complaint?.status === ComplaintStatus.PROCESSING &&
    user &&
    (user.role === UserRole.DISTRICT_ADMIN || user.role === UserRole.DISTRICT_HANDLER) &&
    complaint?.assignedOrgId === user.organizationId;

  // AC1: 判断是否显示"申请延期"按钮 (分县局用户 + PROCESSING + 本单位)
  const showExtensionRequestButton =
    complaint?.status === ComplaintStatus.PROCESSING &&
    user &&
    (user.role === UserRole.DISTRICT_ADMIN || user.role === UserRole.DISTRICT_HANDLER) &&
    complaint?.assignedOrgId === user.organizationId;

  // AC5: 判断是否显示延期审批卡片 (市局用户 + EXTENSION_PENDING)
  const showExtensionReviewCard =
    complaint?.status === ComplaintStatus.EXTENSION_PENDING &&
    pendingExtension &&
    user &&
    (user.role === UserRole.CITY_ADMIN || user.role === UserRole.CITY_OPERATOR);

  // AC3: 判断是否显示审核反馈面板 (市局用户 + FEEDBACK_SUBMITTED)
  const showReviewPanel =
    complaint?.status === ComplaintStatus.FEEDBACK_SUBMITTED &&
    user &&
    (user.role === UserRole.CITY_ADMIN || user.role === UserRole.CITY_OPERATOR);

  // AC1: 判断是否显示"办结"按钮 (市局用户 + REVIEW_APPROVED)
  const showCompleteButton =
    complaint?.status === ComplaintStatus.REVIEW_APPROVED &&
    user &&
    (user.role === UserRole.CITY_ADMIN || user.role === UserRole.CITY_OPERATOR);

  // Story 6.1: 判断是否显示移交部门"开始办理"按钮 (移交部门用户 + TRANSFERRED + 本部门)
  const showTransferStartButton =
    complaint?.status === ComplaintStatus.TRANSFERRED &&
    user &&
    user.role === UserRole.TRANSFER_HANDLER &&
    complaint?.transferredOrgId === user.organizationId;

  // Story 6.1: 判断是否显示移交部门"提交反馈"按钮 (移交部门用户 + TRANSFER_PROCESSING + 本部门)
  const showTransferFeedbackButton =
    complaint?.status === ComplaintStatus.TRANSFER_PROCESSING &&
    user &&
    user.role === UserRole.TRANSFER_HANDLER &&
    complaint?.transferredOrgId === user.organizationId;

  // Story 6.2 AC1, AC2: 判断是否显示移交办结按钮 (市局用户 + TRANSFER_FEEDBACK)
  const showTransferCompleteButton =
    complaint?.status === ComplaintStatus.TRANSFER_FEEDBACK &&
    user &&
    (user.role === UserRole.CITY_ADMIN || user.role === UserRole.CITY_OPERATOR);

  const handleAcceptConfirm = async () => {
    if (complaint && (await handleAccept(complaint))) setAcceptModalVisible(false);
  };

  const handleTransferConfirm = async (params: TransferComplaintParams) => {
    if (complaint && (await handleTransfer(complaint, params))) setTransferModalVisible(false);
  };

  const handleStartProcessingConfirm = async () => {
    if (complaint && (await handleStartProcessing(complaint))) setStartProcessingModalVisible(false);
  };

  const handleSubmitFeedbackConfirm = async (values: FeedbackFormValues) => {
    if (!complaint) return;
    const files = values.files
      ?.filter((f) => f.originFileObj)
      .map((f) => f.originFileObj as File);
    const success = await handleSubmitFeedback(complaint, {
      handlingProcess: values.handlingProcess,
      conclusion: values.conclusion,
      satisfactionSuggestion: values.satisfactionSuggestion,
      files,
    });
    if (success) setFeedbackModalVisible(false);
  };

  // Story 6.1: 移交部门开始办理
  const handleTransferStartConfirm = async () => {
    if (!complaint) return;
    try {
      await startTransferProcessing(complaint.id);
      message.success('已开始办理');
      setTransferStartModalVisible(false);
      handleRefresh();
    } catch (error) {
      message.error((error as Error).message || '开始办理失败');
    }
  };

  // 计算已有附件大小
  const existingAttachmentSize = complaint?.attachments?.reduce(
    (sum, att) => sum + (att.fileSize || 0),
    0,
  ) || 0;

  return (
    <Drawer
      title={complaint && (
        <span>{complaint.complaintNo} <ComplaintStatusTag status={complaint.status} /></span>
      )}
      placement="right"
      width={720}
      open={complaintId !== null}
      onClose={onClose}
      destroyOnClose
      extra={
        <Space>
          {showActionButtons && (
            <>
              <Button
                onClick={() => setAcceptModalVisible(true)}
                type="primary"
                loading={acceptLoading}
                style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
              >
                受理
              </Button>
              <Button onClick={() => setTransferModalVisible(true)} type="default">
                移交
              </Button>
            </>
          )}
          {showStartProcessingButton && (
            <Button
              onClick={() => setStartProcessingModalVisible(true)}
              type="primary"
              loading={startProcessingLoading}
              style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
            >
              开始办理
            </Button>
          )}
          {showSubmitFeedbackButton && (
            <Button
              onClick={() => setFeedbackModalVisible(true)}
              type="primary"
              loading={submitFeedbackLoading}
              style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
            >
              提交反馈
            </Button>
          )}
          {showExtensionRequestButton && (
            <Button
              onClick={() => setExtensionFormVisible(true)}
              type="default"
            >
              申请延期
            </Button>
          )}
          {showCompleteButton && (
            <Button
              onClick={() => setCompleteModalVisible(true)}
              type="primary"
              style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
            >
              办结
            </Button>
          )}
          {/* Story 6.1: 移交部门开始办理按钮 */}
          {showTransferStartButton && (
            <Button
              onClick={() => setTransferStartModalVisible(true)}
              type="primary"
              style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
            >
              开始办理
            </Button>
          )}
          {/* Story 6.1: 移交部门提交反馈按钮 */}
          {showTransferFeedbackButton && (
            <Button
              onClick={() => setTransferFeedbackModalVisible(true)}
              type="primary"
              style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
            >
              提交反馈
            </Button>
          )}
          {/* Story 6.2 AC1, AC2: 移交办结按钮 */}
          {showTransferCompleteButton && (
            <Button
              onClick={() => setTransferCompleteModalVisible(true)}
              type="primary"
              style={{ backgroundColor: '#1E3A5F', borderColor: '#1E3A5F' }}
            >
              办结
            </Button>
          )}
        </Space>
      }
    >
      {loading && (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin size="large" tip="加载中..." />
        </div>
      )}

      {!loading && complaint && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <ComplaintBasicInfo complaint={complaint} />
          <ComplaintContent complaint={complaint} />

          {/* Story 6.2 AC3: 移交反馈卡片 (移交相关状态时展示) */}
          <TransferFeedbackCard complaint={complaint} />

          {/* AC5: 显示延期审批卡片 (市局用户 + EXTENSION_PENDING) */}
          {showExtensionReviewCard && pendingExtension && (
            <ExtensionReviewCard
              complaintId={complaint.id}
              extensionRequest={pendingExtension}
              currentDeadline={complaint.deadline ?? undefined}
              onSuccess={handleRefresh}
            />
          )}

          {/* AC2, AC3: 显示审核反馈面板 (市局用户 + FEEDBACK_SUBMITTED) */}
          {showReviewPanel && (
            <ReviewPanel
              complaint={complaint}
              onSuccess={handleRefresh}
            />
          )}

          <ComplaintWorkflowTimeline workflowLogs={complaint.workflowLogs || []} />
          {complaint.attachments && complaint.attachments.length > 0 && (
            <AttachmentPreview attachments={complaint.attachments} />
          )}
        </div>
      )}

      {complaint && (
        <TransferComplaintModal
          visible={transferModalVisible}
          complaintNo={complaint.complaintNo}
          onConfirm={handleTransferConfirm}
          onCancel={() => setTransferModalVisible(false)}
          loading={transferLoading}
        />
      )}

      {complaint && (
        <Modal
          title="确认受理投诉"
          open={acceptModalVisible}
          onOk={handleAcceptConfirm}
          onCancel={() => setAcceptModalVisible(false)}
          okText="确定"
          cancelText="取消"
          confirmLoading={acceptLoading}
          destroyOnClose
        >
          <p>确认受理投诉编号 {complaint.complaintNo}？</p>
        </Modal>
      )}

      {complaint && (
        <Modal
          title="确认开始办理"
          open={startProcessingModalVisible}
          onOk={handleStartProcessingConfirm}
          onCancel={() => setStartProcessingModalVisible(false)}
          okText="确定"
          cancelText="取消"
          confirmLoading={startProcessingLoading}
          destroyOnClose
        >
          <p>确认开始办理此投诉？</p>
          <p style={{ color: '#666', fontSize: 12 }}>投诉编号：{complaint.complaintNo}</p>
        </Modal>
      )}

      {complaint && (
        <FeedbackFormModal
          visible={feedbackModalVisible}
          complaintNo={complaint.complaintNo}
          existingAttachmentSize={existingAttachmentSize}
          loading={submitFeedbackLoading}
          onConfirm={handleSubmitFeedbackConfirm}
          onCancel={() => setFeedbackModalVisible(false)}
        />
      )}

      {/* AC1, AC2: 延期申请表单 */}
      {complaint && (
        <ExtensionRequestForm
          complaint={complaint}
          open={extensionFormVisible}
          onClose={() => setExtensionFormVisible(false)}
          onSuccess={handleRefresh}
        />
      )}

      {/* AC2, AC3, AC4: 办结确认对话框 */}
      {complaint && (
        <CompleteModal
          visible={completeModalVisible}
          complaintId={complaint.id}
          onSuccess={() => {
            setCompleteModalVisible(false);
            handleRefresh();
          }}
          onCancel={() => setCompleteModalVisible(false)}
        />
      )}

      {/* Story 6.1: 移交部门开始办理确认对话框 */}
      {complaint && (
        <Modal
          title="确认开始办理"
          open={transferStartModalVisible}
          onOk={handleTransferStartConfirm}
          onCancel={() => setTransferStartModalVisible(false)}
          okText="确定"
          cancelText="取消"
          destroyOnClose
        >
          <p>确认开始办理此移交投诉？</p>
          <p style={{ color: '#666', fontSize: 12 }}>投诉编号：{complaint.complaintNo}</p>
        </Modal>
      )}

      {/* Story 6.1: 移交部门提交反馈对话框 */}
      {complaint && (
        <TransferFeedbackModal
          visible={transferFeedbackModalVisible}
          complaintId={complaint.id}
          complaintNo={complaint.complaintNo}
          onClose={() => setTransferFeedbackModalVisible(false)}
          onSuccess={() => {
            setTransferFeedbackModalVisible(false);
            handleRefresh();
          }}
        />
      )}

      {/* Story 6.2 AC3, AC4: 移交办结对话框 */}
      {complaint && (
        <TransferCompleteModal
          visible={transferCompleteModalVisible}
          complaintId={complaint.id}
          complaintNo={complaint.complaintNo}
          transferFeedbackContent={complaint.transferFeedbackContent ?? undefined}
          onClose={() => setTransferCompleteModalVisible(false)}
          onSuccess={() => {
            setTransferCompleteModalVisible(false);
            handleRefresh();
          }}
        />
      )}
    </Drawer>
  );
};
