import { AuditService } from './audit.service';

describe('AuditService', () => {
  let service: AuditService;
  const prismaMock = {
    auditLog: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(() => {
    service = new AuditService(prismaMock as any);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('persists audit log entries', async () => {
    await service.log({
      action: 'LOGIN_SUCCESS',
      resourceType: 'user',
      resourceId: 'user-1',
      userId: 'user-1',
      ipAddress: '127.0.0.1',
      userAgent: 'jest',
      details: { username: 'city-admin' },
    });

    expect(prismaMock.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'LOGIN_SUCCESS',
        resourceType: 'user',
        resourceId: 'user-1',
        userId: 'user-1',
        ipAddress: '127.0.0.1',
        userAgent: 'jest',
      }),
    });
  });

  it('returns paginated logs with username filter applied', async () => {
    const createdAt = new Date('2025-01-01T00:00:00.000Z');
    prismaMock.auditLog.findMany.mockResolvedValue([
      {
        id: 'log-1',
        action: 'LOGIN_FAILED',
        resourceType: 'user',
        resourceId: 'admin-user',
        userId: null,
        ipAddress: '10.0.0.1',
        userAgent: 'jest',
        details: { username: 'admin-user', reason: '密码错误' },
        createdAt,
        user: null,
      },
    ]);
    prismaMock.auditLog.count.mockResolvedValue(1);

    const result = await service.findMany({
      username: 'admin',
      action: 'LOGIN_FAILED',
      page: 1,
      pageSize: 10,
    });

    expect(prismaMock.auditLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          action: 'LOGIN_FAILED',
        }),
        skip: 0,
        take: 10,
      }),
    );
    expect(prismaMock.auditLog.count).toHaveBeenCalled();
    expect(result).toEqual({
      items: [
        {
          id: 'log-1',
          action: 'LOGIN_FAILED',
          resourceType: 'user',
          resourceId: 'admin-user',
          userId: null,
          username: 'admin-user',
          ipAddress: '10.0.0.1',
          userAgent: 'jest',
          details: { username: 'admin-user', reason: '密码错误' },
          createdAt: createdAt.toISOString(),
        },
      ],
      total: 1,
      page: 1,
      pageSize: 10,
    });
  });
});
