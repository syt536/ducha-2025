import { useState, useCallback } from 'react';
import { message } from 'antd';
import type { Complaint } from '@minyisuqiu/shared';
import {
  acceptComplaint,
  transferComplaint,
  startProcessing,
  submitFeedback,
  type TransferComplaintParams,
  type SubmitFeedbackParams,
} from '../services/complaint';
import { ApiError } from '../services/types';

const getErrorStatus = (error: unknown): number | undefined => {
  if (error instanceof ApiError) {
    return error.status;
  }
  return (error as any)?.response?.status;
};

const getErrorMessage = (error: unknown): string | undefined => {
  if (error instanceof ApiError) {
    return error.message;
  }
  return (
    (error as any)?.response?.data?.error?.message ??
    (error as any)?.response?.data?.message ??
    (error as any)?.message
  );
};

interface UseComplaintActionsOptions {
  onSuccess?: () => void;
}

export const useComplaintActions = (options: UseComplaintActionsOptions = {}) => {
  const [acceptLoading, setAcceptLoading] = useState(false);
  const [transferLoading, setTransferLoading] = useState(false);
  const [startProcessingLoading, setStartProcessingLoading] = useState(false);
  const [submitFeedbackLoading, setSubmitFeedbackLoading] = useState(false);

  const handleAccept = useCallback(async (complaint: Complaint) => {
    setAcceptLoading(true);
    try {
      await acceptComplaint(complaint.id);
      message.success('受理成功');
      options.onSuccess?.();
      return true;
    } catch (error) {
      const status = getErrorStatus(error);
      if (status === 403) {
        message.error('仅市局用户可以受理投诉');
      } else if (status === 400) {
        message.error('投诉状态不允许受理');
      } else {
        message.error(getErrorMessage(error) || '受理失败,请重试');
      }
      console.error('Failed to accept complaint:', error);
      return false;
    } finally {
      setAcceptLoading(false);
    }
  }, [options]);

  const handleTransfer = useCallback(async (
    complaint: Complaint,
    params: TransferComplaintParams,
  ) => {
    setTransferLoading(true);
    try {
      await transferComplaint(complaint.id, params);
      message.success('移交成功');
      options.onSuccess?.();
      return true;
    } catch (error) {
      const status = getErrorStatus(error);
      if (status === 403) {
        message.error('仅市局用户可以移交投诉');
      } else if (status === 400) {
        const msg = getErrorMessage(error) || '投诉状态不允许移交';
        message.error(msg);
      } else {
        message.error(getErrorMessage(error) || '移交失败,请重试');
      }
      console.error('Failed to transfer complaint:', error);
      return false;
    } finally {
      setTransferLoading(false);
    }
  }, [options]);

  const handleStartProcessing = useCallback(async (complaint: Complaint) => {
    setStartProcessingLoading(true);
    try {
      await startProcessing(complaint.id);
      message.success('已开始办理');
      options.onSuccess?.();
      return true;
    } catch (error) {
      const status = getErrorStatus(error);
      if (status === 404) {
        message.error('投诉记录不存在或无权限访问');
      } else if (status === 400) {
        message.error('非法的状态转换：仅已派发的投诉可开始办理');
      } else if (status === 403) {
        message.error('仅分县局用户可以开始办理投诉');
      } else {
        message.error(getErrorMessage(error) || '开始办理失败,请重试');
      }
      console.error('Failed to start processing complaint:', error);
      return false;
    } finally {
      setStartProcessingLoading(false);
    }
  }, [options]);

  const handleSubmitFeedback = useCallback(async (
    complaint: Complaint,
    params: SubmitFeedbackParams,
  ) => {
    setSubmitFeedbackLoading(true);
    try {
      await submitFeedback(complaint.id, params);
      message.success('反馈提交成功');
      options.onSuccess?.();
      return true;
    } catch (error) {
      const status = getErrorStatus(error);
      if (status === 404) {
        message.error('投诉记录不存在或无权限访问');
      } else if (status === 400) {
        const msg = getErrorMessage(error) || '提交反馈失败';
        message.error(msg);
      } else if (status === 403) {
        message.error('仅分县局用户可以提交办理反馈');
      } else {
        message.error(getErrorMessage(error) || '提交反馈失败,请重试');
      }
      console.error('Failed to submit feedback:', error);
      return false;
    } finally {
      setSubmitFeedbackLoading(false);
    }
  }, [options]);

  return {
    acceptLoading,
    transferLoading,
    startProcessingLoading,
    submitFeedbackLoading,
    handleAccept,
    handleTransfer,
    handleStartProcessing,
    handleSubmitFeedback,
  };
};
