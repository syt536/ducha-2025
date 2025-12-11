import { ComplaintStatus } from '@prisma/client';

/**
 * Complaint workflow state machine definition.
 * Keeps all allowed transitions centralized so services can validate
 * state changes consistently.
 */
export const STATE_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  [ComplaintStatus.REGISTERED]: [
    ComplaintStatus.ACCEPTED,
    ComplaintStatus.TRANSFERRED,
  ],
  [ComplaintStatus.ACCEPTED]: [ComplaintStatus.DISPATCHED],
  [ComplaintStatus.DISPATCHED]: [ComplaintStatus.PROCESSING],
  [ComplaintStatus.PROCESSING]: [
    ComplaintStatus.FEEDBACK_SUBMITTED,
    ComplaintStatus.EXTENSION_PENDING,
  ],
  [ComplaintStatus.EXTENSION_PENDING]: [ComplaintStatus.PROCESSING],
  [ComplaintStatus.FEEDBACK_SUBMITTED]: [
    ComplaintStatus.REVIEW_APPROVED,
    ComplaintStatus.RETURNED,
  ],
  [ComplaintStatus.RETURNED]: [ComplaintStatus.PROCESSING],
  [ComplaintStatus.REVIEW_APPROVED]: [ComplaintStatus.COMPLETED],
  [ComplaintStatus.COMPLETED]: [],
  [ComplaintStatus.TRANSFERRED]: [ComplaintStatus.TRANSFER_PROCESSING],
  [ComplaintStatus.TRANSFER_PROCESSING]: [ComplaintStatus.TRANSFER_FEEDBACK],
  [ComplaintStatus.TRANSFER_FEEDBACK]: [ComplaintStatus.TRANSFER_COMPLETED],
  [ComplaintStatus.TRANSFER_COMPLETED]: [],
};

export const getTransitionKey = (
  from: ComplaintStatus,
  to: ComplaintStatus,
): string => `${from}->${to}`;
