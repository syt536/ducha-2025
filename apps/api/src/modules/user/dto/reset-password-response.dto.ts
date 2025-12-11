/**
 * 密码重置响应 DTO
 * 向前端返回一次性的明文新密码与提示信息
 */
export class ResetPasswordResponseDto {
  constructor(init?: Partial<ResetPasswordResponseDto>) {
    Object.assign(this, init);
  }

  /**
   * 仅返回一次的明文新密码
   */
  newPassword!: string;

  /**
   * 提示管理员尽快通知用户
   */
  message!: string;
}

