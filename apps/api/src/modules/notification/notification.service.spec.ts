import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  const prismaMock = {
    complaint: {
      findUnique: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    notification: {
      createMany: jest.fn(),
    },
  };
  let service: NotificationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new NotificationService(prismaMock as any);
  });

  it('logs warning when complaint is missing', async () => {
    prismaMock.complaint.findUnique.mockResolvedValue(null);

    await service.notifyComplaintDispatched(
      'missing-complaint',
      'org-1',
      new Date(),
    );

    expect(prismaMock.complaint.findUnique).toHaveBeenCalledWith({
      where: { id: 'missing-complaint' },
      select: { complaintNo: true, content: true },
    });
    expect(prismaMock.notification.createMany).not.toHaveBeenCalled();
  });

  it('creates notifications for active recipients', async () => {
    const deadline = new Date('2025-12-05T00:00:00.000Z');
    prismaMock.complaint.findUnique.mockResolvedValue({
      complaintNo: 'TS202512030001',
      content: '市民反映噪音扰民，需尽快处理。',
    });
    prismaMock.user.findMany.mockResolvedValue([
      { id: 'user-1' },
      { id: 'user-2' },
    ]);

    await service.notifyComplaintDispatched(
      'complaint-1',
      'org-district',
      deadline,
    );

    expect(prismaMock.user.findMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        organizationId: 'org-district',
      }),
      select: { id: true },
    });
    expect(prismaMock.notification.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          targetUserId: 'user-1',
          targetOrgId: 'org-district',
          relatedId: 'complaint-1',
          type: 'COMPLAINT_DISPATCHED',
        }),
      ]),
    });
  });
});
