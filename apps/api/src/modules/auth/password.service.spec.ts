import { Test, TestingModule } from '@nestjs/testing';
import {
  PasswordService,
  PASSWORD_REQUIREMENTS,
  PASSWORD_COMPLEXITY_REGEX,
} from './password.service';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validatePasswordStrength', () => {
    describe('长度验证', () => {
      it('密码过短（< 8 字符）应返回 isValid: false', () => {
        const result = service.validatePasswordStrength('Abc123');
        expect(result.isValid).toBe(false);
        expect(result.errors).toContain('密码长度至少8位');
      });

      it('密码过长（> 32 字符）应返回 isValid: false', () => {
        const longPassword = 'Abc123456789012345678901234567890';
        expect(longPassword.length).toBeGreaterThan(32);
        const result = service.validatePasswordStrength(longPassword);
        expect(result.isValid).toBe(false);
        expect(result.errors).toContain('密码长度不能超过32位');
      });

      it('8位密码应通过长度验证', () => {
        const result = service.validatePasswordStrength('Abcd1234');
        expect(result.errors).not.toContain('密码长度至少8位');
        expect(result.errors).not.toContain('密码长度不能超过32位');
      });

      it('32位密码应通过长度验证', () => {
        const password32 = 'Abcdefgh1234567890Abcdefgh123456';
        expect(password32.length).toBe(32);
        const result = service.validatePasswordStrength(password32);
        expect(result.isValid).toBe(true);
      });
    });

    describe('字符类型验证', () => {
      it('缺少小写字母应返回验证失败', () => {
        const result = service.validatePasswordStrength('ABC12345');
        expect(result.isValid).toBe(false);
        expect(result.errors).toContain('密码必须包含至少一个小写字母');
      });

      it('缺少大写字母应返回验证失败', () => {
        const result = service.validatePasswordStrength('abc12345');
        expect(result.isValid).toBe(false);
        expect(result.errors).toContain('密码必须包含至少一个大写字母');
      });

      it('缺少数字应返回验证失败', () => {
        const result = service.validatePasswordStrength('Abcdefgh');
        expect(result.isValid).toBe(false);
        expect(result.errors).toContain('密码必须包含至少一个数字');
      });
    });

    describe('符合要求的密码', () => {
      it('符合要求的密码应返回 isValid: true', () => {
        const result = service.validatePasswordStrength('Abc12345');
        expect(result.isValid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });

      it('包含特殊字符的复杂密码应通过', () => {
        const result = service.validatePasswordStrength('Abc123!@#');
        expect(result.isValid).toBe(true);
      });

      it('包含中文的密码应通过（只要满足基本要求）', () => {
        const result = service.validatePasswordStrength('Abc12345中文');
        expect(result.isValid).toBe(true);
      });
    });

    describe('边界条件', () => {
      it('空密码应返回验证失败', () => {
        const result = service.validatePasswordStrength('');
        expect(result.isValid).toBe(false);
        expect(result.errors).toContain('密码不能为空');
      });

      it('null/undefined 应返回验证失败', () => {
        const result1 = service.validatePasswordStrength(null as any);
        expect(result1.isValid).toBe(false);

        const result2 = service.validatePasswordStrength(undefined as any);
        expect(result2.isValid).toBe(false);
      });
    });
  });

  describe('hashPassword', () => {
    it('应返回与输入不同的哈希值', async () => {
      const password = 'Abc12345';
      const hash = await service.hashPassword(password);
      expect(hash).not.toBe(password);
      expect(hash.startsWith('$2b$')).toBe(true);
    });

    it('同一密码多次哈希应返回不同结果（salt 随机性）', async () => {
      const password = 'Abc12345';
      const hash1 = await service.hashPassword(password);
      const hash2 = await service.hashPassword(password);
      expect(hash1).not.toBe(hash2);
    });

    it('哈希值长度应为 60 字符（bcrypt 标准）', async () => {
      const hash = await service.hashPassword('Abc12345');
      expect(hash.length).toBe(60);
    });
  });

  describe('verifyPassword', () => {
    it('正确密码应验证通过', async () => {
      const password = 'Abc12345';
      const hash = await service.hashPassword(password);
      const result = await service.verifyPassword(password, hash);
      expect(result).toBe(true);
    });

    it('错误密码应验证失败', async () => {
      const password = 'Abc12345';
      const hash = await service.hashPassword(password);
      const result = await service.verifyPassword('WrongPassword1', hash);
      expect(result).toBe(false);
    });

    it('空密码应验证失败', async () => {
      const hash = await service.hashPassword('Abc12345');
      const result = await service.verifyPassword('', hash);
      expect(result).toBe(false);
    });
  });

  describe('PASSWORD_COMPLEXITY_REGEX', () => {
    it('正则表达式应正确验证符合要求的密码', () => {
      expect(PASSWORD_COMPLEXITY_REGEX.test('Abc12345')).toBe(true);
      expect(PASSWORD_COMPLEXITY_REGEX.test('Password1')).toBe(true);
    });

    it('正则表达式应拒绝不符合要求的密码', () => {
      expect(PASSWORD_COMPLEXITY_REGEX.test('abc12345')).toBe(false);
      expect(PASSWORD_COMPLEXITY_REGEX.test('ABC12345')).toBe(false);
      expect(PASSWORD_COMPLEXITY_REGEX.test('Abcdefgh')).toBe(false);
      expect(PASSWORD_COMPLEXITY_REGEX.test('Abc123')).toBe(false);
    });
  });

  describe('PASSWORD_REQUIREMENTS 常量', () => {
    it('最小长度应为 8', () => {
      expect(PASSWORD_REQUIREMENTS.MIN_LENGTH).toBe(8);
    });

    it('最大长度应为 32', () => {
      expect(PASSWORD_REQUIREMENTS.MAX_LENGTH).toBe(32);
    });

    it('错误消息应为中文', () => {
      expect(PASSWORD_REQUIREMENTS.ERROR_MESSAGE).toBe(
        '密码必须至少8位，包含大小写字母和数字',
      );
    });
  });
});
