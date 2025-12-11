import { ConfigService } from '@nestjs/config';
import { TokenBlacklistService } from './token-blacklist.service';

const createConfigService = (value?: string): ConfigService =>
  ({
    get: (key: string) => {
      if (key === 'JWT_EXPIRES_IN') {
        return value ?? '8h';
      }
      return undefined;
    },
  }) as unknown as ConfigService;

describe(TokenBlacklistService.name, () => {
  it('blacklists and verifies tokens', () => {
    const service = new TokenBlacklistService(createConfigService());
    const expires = new Date(Date.now() + 1_000);
    service.add('token-1', 'user-1', expires);

    expect(service.isBlacklisted('token-1')).toBe(true);
    expect(service.isBlacklisted('token-2')).toBe(false);
  });

  it('performs lazy cleanup once entries expire', () => {
    const service = new TokenBlacklistService(createConfigService('1s'));
    service.add('token-1', 'user-1', new Date(Date.now() - 5_000));

    expect(service.isBlacklisted('token-1')).toBe(false);
  });

  it('supports user-level blacklist entries', () => {
    const service = new TokenBlacklistService(createConfigService('1h'));
    const expires = new Date(Date.now() + 3_600_000);
    service.blacklistUser('user-99', expires);
    expect(service.isUserBlacklisted('user-99')).toBe(true);

    service.clearUser('user-99');
    expect(service.isUserBlacklisted('user-99')).toBe(false);
  });
});
