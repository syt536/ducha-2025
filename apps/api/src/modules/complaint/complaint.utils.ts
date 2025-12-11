/**
 * 投诉模块工具函数和常量
 */
import { Prisma } from '@prisma/client';

export const ATTACHMENT_ENDPOINT = '/api/attachments';

export const isAbsoluteUrl = (value: string | null | undefined): boolean =>
  !!value && /^https?:\/\//i.test(value);

export const buildPreviewUrl = (attachment: {
  id: string;
  filePath: string | null;
}): string => {
  if (isAbsoluteUrl(attachment.filePath)) {
    return attachment.filePath!;
  }
  return `${ATTACHMENT_ENDPOINT}/${attachment.id}`;
};

export const buildDownloadUrl = (attachment: {
  id: string;
  filePath: string | null;
}): string => {
  if (isAbsoluteUrl(attachment.filePath)) {
    return attachment.filePath!;
  }
  return `${ATTACHMENT_ENDPOINT}/${attachment.id}/download`;
};

export const CREATED_COMPLAINT_SELECT = {
  id: true,
  complaintNo: true,
  complainantName: true,
  complainantPhone: true,
  complainantIdCard: true,
  channel: true,
  category: true,
  location: true,
  content: true,
  status: true,
  assignedOrgId: true,
  transferredOrgId: true,
  deadline: true,
  completedAt: true,
  satisfaction: true,
  isOverdue: true,
  createdAt: true,
} satisfies Prisma.ComplaintSelect;

export interface DispatchAuditEntry {
  complaintId: string;
  complaintNo: string;
  deadline: Date;
}

export interface NotificationJob {
  complaintId: string;
  organizationId: string;
  deadline: Date;
}
