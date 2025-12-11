import { ComplaintCategory, ComplaintChannel, ComplaintStatus } from './prisma-enums.js';
import { type SlaInfo, SlaStatus } from './sla.js';
export { ComplaintCategory, ComplaintChannel, ComplaintStatus };
export interface OrganizationSummary {
    id: string;
    name: string;
}
export interface UserSummary {
    id: string;
    realName: string;
    organizationName?: string;
}
export interface WorkflowLog {
    id: string;
    fromStatus: ComplaintStatus;
    toStatus: ComplaintStatus;
    action: string;
    comment?: string | null;
    operatorId: string;
    operator?: UserSummary;
    createdAt: string;
}
export interface Attachment {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    filePath: string;
    uploaderId: string;
    createdAt: string;
    uploadedAt: string;
    downloadUrl: string;
    previewUrl?: string;
}
export interface Complaint {
    id: string;
    complaintNo: string;
    complainantName: string;
    complainantPhone?: string | null;
    complainantIdCard?: string | null;
    channel: ComplaintChannel;
    category: ComplaintCategory;
    location?: string | null;
    content: string;
    status: ComplaintStatus;
    assignedOrgId?: string | null;
    transferredOrgId?: string | null;
    assignedOrg?: OrganizationSummary | null;
    transferredOrg?: OrganizationSummary | null;
    createdBy?: UserSummary;
    dispatchedAt?: string | null;
    deadline?: string | null;
    completedAt?: string | null;
    satisfaction?: 'SATISFIED' | 'UNSATISFIED' | null;
    isOverdue?: boolean;
    handlingProcess?: string | null;
    conclusion?: string | null;
    satisfactionSuggestion?: 'SATISFIED' | 'UNSATISFIED' | 'UNKNOWN' | null;
    transferReason?: string | null;
    transferFeedbackContent?: string | null;
    workflowLogs?: WorkflowLog[];
    attachments?: Attachment[];
    createdAt: string;
    slaInfo?: SlaInfo | null;
}
export interface CreateComplaintPayload {
    complainantName: string;
    complainantPhone?: string;
    complainantIdCard?: string;
    channel: ComplaintChannel;
    category: ComplaintCategory;
    location?: string;
    content: string;
}
export interface ComplaintListResponse {
    items: Complaint[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}
export type ComplaintSortField = 'complaintNo' | 'createdAt';
export type ComplaintSortOrder = 'asc' | 'desc';
export interface ComplaintQueryParams {
    page?: number;
    pageSize?: number;
    status?: ComplaintStatus;
    category?: ComplaintCategory;
    channel?: ComplaintChannel;
    keyword?: string;
    startDate?: string;
    endDate?: string;
    organizationId?: string;
    sortBy?: ComplaintSortField;
    sortOrder?: ComplaintSortOrder;
    slaStatus?: SlaStatus;
}
export interface ComplaintFilters {
    status?: ComplaintStatus;
    category?: ComplaintCategory;
    channel?: ComplaintChannel;
    keyword?: string;
    startDate?: string;
    endDate?: string;
    organizationId?: string;
    sortBy?: ComplaintSortField;
    sortOrder?: ComplaintSortOrder;
    slaStatus?: SlaStatus;
}
export interface BatchDispatchError {
    complaintId: string;
    reason: string;
}
export interface BatchDispatchResult {
    successCount: number;
    failedCount: number;
    errors: BatchDispatchError[];
}
