import type {
  Complaint,
  ComplaintListResponse,
  ComplaintQueryParams,
  CreateComplaintPayload,
  RecommendationResult,
  BatchDispatchResult,
  SlaStatusCounts,
} from '@minyisuqiu/shared';
import axios from 'axios';
import { apiClient } from './http';
import { ApiError, type ApiResponse } from './types';

export const createComplaint = async (
  payload: CreateComplaintPayload,
): Promise<Complaint> => {
  const { data } = await apiClient.post<ApiResponse<Complaint>>('/complaints', payload);
  return data.data;
};

export const fetchComplaints = async (
  params?: ComplaintQueryParams,
): Promise<ComplaintListResponse> => {
  const { data } = await apiClient.get<ApiResponse<ComplaintListResponse>>('/complaints', {
    params,
  });
  return data.data;
};

export const fetchComplaintDetail = async (complaintId: string): Promise<Complaint> => {
  const { data } = await apiClient.get<ApiResponse<Complaint>>(`/complaints/${complaintId}`);
  return data.data;
};

export const acceptComplaint = async (complaintId: string): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/accept`,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '受理失败,请稍后重试');
  }
};

/**
 * 开始办理投诉 (分县局用户)
 * PUT /api/complaints/:id/start-processing
 */
export const startProcessing = async (complaintId: string): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/start-processing`,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '开始办理失败,请稍后重试');
  }
};

export interface TransferComplaintParams {
  transferredOrgId: string;
  reason: string;
}

export const transferComplaint = async (
  complaintId: string,
  params: TransferComplaintParams,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/transfer`,
      params,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '移交失败,请稍后重试');
  }
};

export const getRecommendedOrg = async (
  complaintId: string,
): Promise<RecommendationResult> => {
  try {
    const { data } = await apiClient.get<ApiResponse<RecommendationResult>>(
      `/complaints/${complaintId}/recommend-org`,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '获取推荐单位失败,请稍后重试');
  }
};

const toApiError = (error: unknown, fallbackMessage: string): ApiError => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const payload = error.response?.data;
    const message =
      payload?.error?.message ?? payload?.message ?? fallbackMessage;
    const code = payload?.error?.code ?? payload?.code;
    return new ApiError(message, {
      status,
      code,
      details: payload,
    });
  }
  return new ApiError(fallbackMessage);
};

export interface BatchDispatchDto {
  complaintIds: string[];
  organizationId: string;
  notes?: string;
}

export const batchDispatchComplaints = async (
  dto: BatchDispatchDto,
): Promise<BatchDispatchResult> => {
  try {
    const { data } = await apiClient.put<ApiResponse<BatchDispatchResult>>(
      '/complaints/batch-dispatch',
      dto,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '派发失败,请稍后重试');
  }
};

/**
 * 获取SLA状态数量统计
 * 用于投诉列表Tab徽标显示
 */
export const getSlaStatusCounts = async (): Promise<SlaStatusCounts> => {
  try {
    const { data } = await apiClient.get<ApiResponse<SlaStatusCounts>>(
      '/complaints/sla-counts',
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '获取SLA统计失败');
  }
};

export interface SubmitFeedbackParams {
  handlingProcess: string;
  conclusion: string;
  satisfactionSuggestion?: 'SATISFIED' | 'UNSATISFIED' | 'UNKNOWN';
  files?: File[];
}

/**
 * 提交办理反馈 (分县局用户)
 * PUT /api/complaints/:id/feedback
 */
export const submitFeedback = async (
  complaintId: string,
  params: SubmitFeedbackParams,
): Promise<Complaint> => {
  try {
    const formData = new FormData();
    formData.append('handlingProcess', params.handlingProcess);
    formData.append('conclusion', params.conclusion);
    if (params.satisfactionSuggestion) {
      formData.append('satisfactionSuggestion', params.satisfactionSuggestion);
    }
    if (params.files) {
      params.files.forEach((file) => {
        formData.append('files', file);
      });
    }

    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/feedback`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '提交反馈失败,请稍后重试');
  }
};

// ============================================
// Extension Request APIs (延期申请相关)
// ============================================

export interface ExtensionRequest {
  id: string;
  complaintId: string;
  reason: string;
  expectedDeadline: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  requesterId: string;
  approverId?: string;
  createdAt: string;
  updatedAt: string;
  requester?: {
    id: string;
    realName: string;
    organizationId: string;
  };
}

export interface CreateExtensionParams {
  reason: string;
  expectedDeadline: string;
}

export interface RejectExtensionParams {
  reason: string;
}

/**
 * 申请延期 (分县局用户)
 * POST /api/complaints/:id/extension
 * AC8
 */
export const requestExtension = async (
  complaintId: string,
  params: CreateExtensionParams,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.post<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/extension`,
      params,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '申请延期失败,请稍后重试');
  }
};

/**
 * 获取待审批的延期申请 (AC5)
 * GET /api/complaints/:id/extension/pending
 */
export const getPendingExtension = async (
  complaintId: string,
): Promise<ExtensionRequest | null> => {
  try {
    const { data } = await apiClient.get<ApiResponse<ExtensionRequest | null>>(
      `/complaints/${complaintId}/extension/pending`,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '获取延期申请信息失败');
  }
};

/**
 * 同意延期申请 (市局用户)
 * PUT /api/complaints/:id/extension/approve
 * AC9
 */
export const approveExtension = async (complaintId: string): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/extension/approve`,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '同意延期失败,请稍后重试');
  }
};

/**
 * 拒绝延期申请 (市局用户)
 * PUT /api/complaints/:id/extension/reject
 * AC10
 */
export const rejectExtension = async (
  complaintId: string,
  params: RejectExtensionParams,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/extension/reject`,
      params,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '拒绝延期失败,请稍后重试');
  }
};

// ============================================
// Review Complaint APIs (审核反馈相关)
// ============================================

export interface ReviewComplaintParams {
  approved: boolean;
  comment?: string;
  returnReason?: string;
}

/**
 * 审核反馈 (市局用户)
 * PUT /api/complaints/:id/review
 * AC8
 */
export const reviewComplaint = async (
  complaintId: string,
  params: ReviewComplaintParams,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/review`,
      params,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, params.approved ? '审核通过失败,请稍后重试' : '退回失败,请稍后重试');
  }
};

// ============================================
// Complete Complaint APIs (办结投诉相关)
// ============================================

export interface CompleteComplaintParams {
  satisfaction: 'SATISFIED' | 'UNSATISFIED';
  comment?: string;
}

/**
 * 办结投诉 (市局用户)
 * PUT /api/complaints/:id/complete
 * AC8
 */
export const completeComplaint = async (
  complaintId: string,
  params: CompleteComplaintParams,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/complete`,
      params,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '办结失败,请稍后重试');
  }
};

// ============================================
// Transfer Handling APIs (移交办理相关)
// Story 6.1: 移交部门办理流程
// ============================================

export interface TransferFeedbackParams {
  feedbackContent: string;
  attachmentIds?: string[];
}

/**
 * 获取移交投诉列表 (移交部门用户)
 * GET /api/complaints/transfer
 * AC7
 */
export const fetchTransferComplaints = async (
  params?: ComplaintQueryParams,
): Promise<ComplaintListResponse> => {
  try {
    const { data } = await apiClient.get<ApiResponse<ComplaintListResponse>>(
      '/complaints/transfer',
      { params },
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '获取移交投诉列表失败');
  }
};

/**
 * 获取移交待办数量 (移交部门用户)
 * GET /api/complaints/transfer-count
 * AC1: 工作台移交待办卡片
 */
export const getTransferPendingCount = async (): Promise<{ count: number }> => {
  try {
    const { data } = await apiClient.get<ApiResponse<{ count: number }>>(
      '/complaints/transfer-count',
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '获取移交待办数量失败');
  }
};

/**
 * 开始移交办理 (移交部门用户)
 * PUT /api/complaints/:id/transfer-start
 * AC8
 */
export const startTransferProcessing = async (
  complaintId: string,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/transfer-start`,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '开始办理失败,请稍后重试');
  }
};

/**
 * 提交移交反馈 (移交部门用户)
 * PUT /api/complaints/:id/transfer-feedback
 * AC9
 */
export const submitTransferFeedback = async (
  complaintId: string,
  params: TransferFeedbackParams,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/transfer-feedback`,
      params,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '提交反馈失败,请稍后重试');
  }
};

// ============================================
// Story 6.2: 市局审核移交反馈并办结
// ============================================

export interface TransferCompleteParams {
  comment?: string;
}

/**
 * 办结移交投诉 (市局用户)
 * PUT /api/complaints/:id/transfer-complete
 * AC4, AC5, AC6, AC7, AC8
 */
export const completeTransfer = async (
  complaintId: string,
  params: TransferCompleteParams,
): Promise<Complaint> => {
  try {
    const { data } = await apiClient.put<ApiResponse<Complaint>>(
      `/complaints/${complaintId}/transfer-complete`,
      params,
    );
    return data.data;
  } catch (error) {
    throw toApiError(error, '办结移交投诉失败,请稍后重试');
  }
};
