import { ComplaintStatus } from '@prisma/client';
import { WorkflowService } from './workflow.service';

describe('WorkflowService', () => {
  let service: WorkflowService;

  beforeEach(() => {
    service = new WorkflowService();
  });

  it('returns configured transitions for REGISTERED complaints', () => {
    const nextStatuses = service.getNextStatuses(ComplaintStatus.REGISTERED);

    expect(nextStatuses).toContain(ComplaintStatus.ACCEPTED);
    expect(nextStatuses).toContain(ComplaintStatus.TRANSFERRED);
  });

  it('allows REGISTERED -> ACCEPTED transition', () => {
    expect(
      service.canTransition(ComplaintStatus.REGISTERED, ComplaintStatus.ACCEPTED),
    ).toBe(true);
  });

  it('blocks ACCEPTED -> REGISTERED transition', () => {
    expect(
      service.canTransition(ComplaintStatus.ACCEPTED, ComplaintStatus.REGISTERED),
    ).toBe(false);
  });

  it('throws helpful error when transition invalid', () => {
    expect(() =>
      service.ensureTransitionAllowed(
        ComplaintStatus.ACCEPTED,
        ComplaintStatus.REGISTERED,
        '投诉状态不允许受理',
      ),
    ).toThrow('投诉状态不允许受理');
  });
});
