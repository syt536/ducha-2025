import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

const createContext = (token = 'token-1', userId = 'user-1'): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({
        headers: { authorization: `Bearer ${token}` },
        user: { userId },
      }),
    }),
  }) as unknown as ExecutionContext;

describe(JwtAuthGuard.name, () => {
  const createGuard = () => {
    const tokenBlacklistService = {
      isBlacklisted: jest.fn().mockReturnValue(false),
      isUserBlacklisted: jest.fn().mockReturnValue(false),
      add: jest.fn(),
      getDefaultExpirationDate: jest.fn().mockReturnValue(new Date(Date.now() + 1_000)),
    };
    return {
      guard: new JwtAuthGuard(tokenBlacklistService as any),
      service: tokenBlacklistService,
    };
  };

  it('passes validation when token is not revoked', async () => {
    const { guard } = createGuard();
    await expect(guard['validateSession'](createContext())).resolves.toBe(true);
  });

  it('throws when token is directly blacklisted', async () => {
    const { guard, service } = createGuard();
    service.isBlacklisted.mockReturnValueOnce(true);
    await expect(guard['validateSession'](createContext())).rejects.toThrow(UnauthorizedException);
  });

  it('blacklists token when user is flagged and throws', async () => {
    const { guard, service } = createGuard();
    service.isUserBlacklisted.mockReturnValueOnce(true);

    await expect(
      guard['validateSession'](createContext('token-2', 'locked-user')),
    ).rejects.toThrow(UnauthorizedException);
    const expiresAt = service.getDefaultExpirationDate.mock.results[0]?.value;
    expect(service.add).toHaveBeenCalledWith('token-2', 'locked-user', expiresAt);
  });
});
