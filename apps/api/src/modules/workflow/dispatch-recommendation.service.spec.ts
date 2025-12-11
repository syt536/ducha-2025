import { NotFoundException } from '@nestjs/common';
import { DispatchRecommendationService } from './dispatch-recommendation.service';

describe('DispatchRecommendationService', () => {
  const prismaMock = {
    complaint: {
      findUnique: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
    systemConfig: {
      findUnique: jest.fn(),
    },
  };

  const auditServiceMock = {
    log: jest.fn().mockResolvedValue(undefined),
  };

  let service: DispatchRecommendationService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2025-12-04T08:00:00.000Z'));
    jest.clearAllMocks();
    service = new DispatchRecommendationService(
      prismaMock as any,
      auditServiceMock as any,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('throws NotFoundException when complaint does not exist', async () => {
    prismaMock.complaint.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.recommendOrganization('missing-id', 'user-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('returns empty recommendation and logs when location is empty', async () => {
    prismaMock.complaint.findUnique.mockResolvedValueOnce({
      location: '',
    });

    const result = await service.recommendOrganization('complaint-1', 'user-1');

    expect(result).toEqual({
      recommendedOrgId: null,
      matchedKeyword: null,
      confidence: 0,
    });
    expect(prismaMock.systemConfig.findUnique).not.toHaveBeenCalled();
    expect(auditServiceMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'RECOMMEND_DISPATCH_ORG',
        resourceType: 'complaint',
        resourceId: 'complaint-1',
        userId: 'user-1',
        details: expect.objectContaining({
          recommendedOrgId: null,
          matchedKeyword: null,
          reason: 'empty_location',
        }),
      }),
    );
  });

  it('returns recommended organization when keyword matches and logs audit entry', async () => {
    prismaMock.complaint.findUnique.mockResolvedValueOnce({
      location: '海城市中心广场',
    });
    prismaMock.systemConfig.findUnique.mockResolvedValueOnce({
      key: 'dispatch_recommendation_rules',
      value: JSON.stringify([
        { keyword: '海城', orgCode: 'AS001-HC01' },
        { keyword: '铁西', orgCode: 'AS001-TX01' },
      ]),
    });
    prismaMock.organization.findUnique.mockResolvedValueOnce({
      id: 'org-hc',
      name: '海城市分局',
    });

    const result = await service.recommendOrganization('complaint-1', 'user-1');

    expect(prismaMock.systemConfig.findUnique).toHaveBeenCalledWith({
      where: { key: 'dispatch_recommendation_rules' },
    });
    expect(prismaMock.organization.findUnique).toHaveBeenCalledWith({
      where: { code: 'AS001-HC01' },
      select: { id: true, name: true },
    });
    expect(result).toEqual({
      recommendedOrgId: 'org-hc',
      matchedKeyword: '海城',
      confidence: 100,
    });
    expect(auditServiceMock.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'RECOMMEND_DISPATCH_ORG',
        resourceType: 'complaint',
        resourceId: 'complaint-1',
        userId: 'user-1',
        details: expect.objectContaining({
          recommendedOrgId: 'org-hc',
          matchedKeyword: '海城',
          orgCode: 'AS001-HC01',
        }),
      }),
    );
  });

  it('returns first matching keyword when multiple match rules exist', async () => {
    prismaMock.complaint.findUnique.mockResolvedValueOnce({
      location: '海城与铁西交界处',
    });
    prismaMock.systemConfig.findUnique.mockResolvedValueOnce({
      key: 'dispatch_recommendation_rules',
      value: JSON.stringify([
        { keyword: '海城', orgCode: 'AS001-HC01' },
        { keyword: '铁西', orgCode: 'AS001-TX01' },
      ]),
    });
    prismaMock.organization.findUnique.mockResolvedValueOnce({
      id: 'org-hc',
      name: '海城市分局',
    });

    const result = await service.recommendOrganization('complaint-1', 'user-1');

    expect(result.matchedKeyword).toBe('海城');
    expect(result.recommendedOrgId).toBe('org-hc');
  });

  it('returns empty recommendation and logs when no keyword matches', async () => {
    prismaMock.complaint.findUnique.mockResolvedValueOnce({
      location: '未知区域',
    });
    prismaMock.systemConfig.findUnique.mockResolvedValueOnce({
      key: 'dispatch_recommendation_rules',
      value: JSON.stringify([
        { keyword: '海城', orgCode: 'AS001-HC01' },
      ]),
    });

    const result = await service.recommendOrganization('complaint-1', 'user-1');

    expect(result).toEqual({
      recommendedOrgId: null,
      matchedKeyword: null,
      confidence: 0,
    });
    expect(auditServiceMock.log).toHaveBeenLastCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({
          recommendedOrgId: null,
          matchedKeyword: null,
          reason: 'no_keyword_matched',
        }),
      }),
    );
  });

  it('caches rules between calls until TTL expires', async () => {
    prismaMock.complaint.findUnique.mockResolvedValue({
      location: '海城市中心广场',
    });
    prismaMock.systemConfig.findUnique.mockResolvedValue({
      key: 'dispatch_recommendation_rules',
      value: JSON.stringify([{ keyword: '海城', orgCode: 'AS001-HC01' }]),
    });
    prismaMock.organization.findUnique.mockResolvedValue({
      id: 'org-hc',
      name: '海城市分局',
    });

    await service.recommendOrganization('complaint-1', 'user-1');
    await service.recommendOrganization('complaint-2', 'user-2');

    expect(prismaMock.systemConfig.findUnique).toHaveBeenCalledTimes(1);
  });
});

