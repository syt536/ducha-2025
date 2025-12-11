import { BadRequestException, Injectable } from '@nestjs/common';
import { ComplaintStatus } from '@prisma/client';
import { STATE_TRANSITIONS } from './state-machine';

@Injectable()
export class WorkflowService {
  /**
     * Returns the list of statuses allowed for the provided origin state.
     */
  getNextStatuses(status: ComplaintStatus): ComplaintStatus[] {
    return STATE_TRANSITIONS[status] ?? [];
  }

  /**
     * Checks whether a transition is allowed within the state machine.
     */
  canTransition(from: ComplaintStatus, to: ComplaintStatus): boolean {
    return this.getNextStatuses(from).includes(to);
  }

  /**
     * Ensures a transition is valid. Throws BadRequestException if not.
     */
  ensureTransitionAllowed(
    from: ComplaintStatus,
    to: ComplaintStatus,
    errorMessage = '非法的状态转换',
  ): void {
    if (!this.canTransition(from, to)) {
      throw new BadRequestException(errorMessage);
    }
  }
}
