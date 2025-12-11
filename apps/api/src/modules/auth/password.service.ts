import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PASSWORD_COMPLEXITY_REGEX, PASSWORD_REQUIREMENTS } from '@minyisuqiu/shared';

/**
 * 密码复杂度验证结果接口
 * 定义验证方法的返回类型，包含有效性状态和错误信息列表
 */
export interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * bcrypt 加盐轮数
 * 按照 architecture.md 规范使用 10 轮
 */
const BCRYPT_SALT_ROUNDS = 10;

/**
 * 密码服务
 * 提供密码复杂度验证、哈希和验证功能
 *
 * AC1: 密码复杂度验证规则实现
 * AC4: 密码哈希存储
 */
@Injectable()
export class PasswordService {
  /**
   * 验证密码复杂度
   * AC1: 密码最少8位，最多32位，必须包含大小写字母和数字
   *
   * @param password 待验证的密码
   * @returns 验证结果对象，包含 isValid 状态和错误列表
   */
  validatePasswordStrength(password: string): PasswordValidationResult {
    const errors: string[] = [];

    if (!password || typeof password !== 'string') {
      return {
        isValid: false,
        errors: ['密码不能为空'],
      };
    }

    if (password.length < PASSWORD_REQUIREMENTS.MIN_LENGTH) {
      errors.push(`密码长度至少${PASSWORD_REQUIREMENTS.MIN_LENGTH}位`);
    }

    if (password.length > PASSWORD_REQUIREMENTS.MAX_LENGTH) {
      errors.push(`密码长度不能超过${PASSWORD_REQUIREMENTS.MAX_LENGTH}位`);
    }

    if (!/[a-z]/.test(password)) {
      errors.push('密码必须包含至少一个小写字母');
    }

    if (!/[A-Z]/.test(password)) {
      errors.push('密码必须包含至少一个大写字母');
    }

    if (!/\d/.test(password)) {
      errors.push('密码必须包含至少一个数字');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * 使用 bcrypt 哈希密码
   * AC4: 使用 bcrypt 算法，salt rounds = 10
   *
   * @param password 明文密码
   * @returns 哈希后的密码字符串
   */
  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  }

  /**
   * 验证密码与哈希值是否匹配
   *
   * @param password 明文密码
   * @param hash 存储的哈希值
   * @returns 是否匹配
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}

export { PASSWORD_REQUIREMENTS, PASSWORD_COMPLEXITY_REGEX };
