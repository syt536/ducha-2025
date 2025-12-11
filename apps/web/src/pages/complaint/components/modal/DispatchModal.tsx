import { useEffect, useMemo, useState } from 'react';
import { Alert, Form, Modal, Spin, Typography, message } from 'antd';
import type { Complaint } from '@minyisuqiu/shared';
import { UnitSelector } from '../../../../components/business/selector';
import { batchDispatchComplaints, getRecommendedOrg } from '../../../../services/complaint';

const { Text } = Typography;

interface DispatchModalProps {
  visible: boolean;
  onClose: () => void;
  complaintIds: string[];
  complaints: Array<Pick<Complaint, 'id' | 'complaintNo' | 'content'>>;
  onSuccess: () => void;
}

export const DispatchModal: React.FC<DispatchModalProps> = ({
  visible,
  onClose,
  complaintIds,
  complaints,
  onSuccess,
}) => {
  const [loadingRecommendation, setLoadingRecommendation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [recommendedOrgId, setRecommendedOrgId] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<Map<string, string>>(new Map());

  const isBatch = complaintIds.length > 1;

  useEffect(() => {
    if (!visible) {
      setSelectedOrgId(null);
      setRecommendedOrgId(null);
      setRecommendations(new Map());
      return;
    }

    let cancelled = false;
    const loadRecommendations = async () => {
      setLoadingRecommendation(true);
      const recMap = new Map<string, string>();

      await Promise.all(
        complaintIds.map(async (id) => {
          try {
            const result = await getRecommendedOrg(id);
            if (result.recommendedOrgId) {
              recMap.set(id, result.recommendedOrgId);
            }
          } catch (error) {
            // 推荐失败不阻断流程，仅记录日志
            // eslint-disable-next-line no-console
            console.error(`加载投诉${id}推荐单位失败:`, error);
          }
        }),
      );

      if (cancelled) {
        return;
      }

      setRecommendations(recMap);
      const uniqueOrgIds = Array.from(new Set(recMap.values()));
      if (uniqueOrgIds.length === 1 && recMap.size === complaintIds.length) {
        setRecommendedOrgId(uniqueOrgIds[0]);
        setSelectedOrgId(uniqueOrgIds[0]);
      } else {
        setRecommendedOrgId(null);
        setSelectedOrgId(null);
      }
      setLoadingRecommendation(false);
    };

    loadRecommendations();

    return () => {
      cancelled = true;
    };
  }, [visible, complaintIds]);

  const hasConsistentRecommendation =
    recommendedOrgId !== null && recommendations.size === complaintIds.length;

  const complaintSummaries = useMemo(
    () =>
      complaints.map((complaint) => ({
        id: complaint.id,
        label: complaint.complaintNo ?? complaint.id,
        content: complaint.content ?? '',
      })),
    [complaints],
  );

  const handleConfirm = async () => {
    if (!selectedOrgId) {
      message.error('请选择责任单位');
      return;
    }

    try {
      setSubmitting(true);
      const result = await batchDispatchComplaints({
        complaintIds,
        organizationId: selectedOrgId,
      });

      if (result.failedCount > 0) {
        message.warning(
          `派发完成: 成功 ${result.successCount} 件, 失败 ${result.failedCount} 件`,
        );
      } else {
        message.success(`成功派发 ${result.successCount} 件投诉`);
      }

      onSuccess();
    } catch (error) {
      const errMsg =
        error instanceof Error ? error.message : '派发失败,请稍后重试';
      message.error(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle = isBatch
    ? `批量派发 ${complaintIds.length} 件投诉至责任单位`
    : '派发投诉至责任单位';

  return (
    <Modal
      title={modalTitle}
      open={visible}
      onCancel={onClose}
      onOk={handleConfirm}
      okText="确认派发"
      cancelText="取消"
      width={560}
      confirmLoading={submitting}
      destroyOnClose
    >
      <div style={{ marginBottom: 12 }}>
        {loadingRecommendation ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Spin size="small" />
            <Text>正在加载推荐单位...</Text>
          </div>
        ) : hasConsistentRecommendation ? (
          <Text type="success">系统已为您推荐责任单位，可直接确认派发。</Text>
        ) : (
          <Text type="secondary">
            请手动选择责任单位，系统会根据投诉地点为单个投诉提供推荐。
          </Text>
        )}
      </div>

      {isBatch && !hasConsistentRecommendation && (
        <Alert
          message="所选投诉推荐单位不一致,请手动选择责任单位"
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Form layout="vertical">
        <Form.Item
          label="责任单位"
          required
          help={hasConsistentRecommendation ? '系统已预选推荐单位' : undefined}
        >
          <UnitSelector
            value={selectedOrgId ?? undefined}
            onChange={(value) => setSelectedOrgId(value ?? null)}
            recommendedOrgId={recommendedOrgId}
            excludeTransferDept
            placeholder="请选择责任单位"
          />
        </Form.Item>

        {isBatch && (
          <Form.Item label="投诉列表">
            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
              {complaintSummaries.slice(0, 5).map((complaint) => (
                <div key={complaint.id}>
                  {complaint.label} {complaint.content ? ` - ${complaint.content.slice(0, 40)}...` : ''}
                </div>
              ))}
              {complaintSummaries.length > 5 && (
                <div>...共 {complaintSummaries.length} 件</div>
              )}
            </div>
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

export default DispatchModal;
