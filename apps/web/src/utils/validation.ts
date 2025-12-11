import type { Rule } from 'antd/es/form';
import {
  PASSWORD_COMPLEXITY_REGEX as SHARED_PASSWORD_REGEX,
  PASSWORD_REQUIREMENTS as SHARED_PASSWORD_REQUIREMENTS,
} from '@minyisuqiu/shared';

export const PASSWORD_REQUIREMENTS =
  SHARED_PASSWORD_REQUIREMENTS ?? ({
    MIN_LENGTH: 8,
    MAX_LENGTH: 32,
    ERROR_MESSAGE: '密码必须至少8位，包含大小写字母和数字',
    HINT_TEXT: '密码要求：8-32位，包含大写字母、小写字母和数字',
  } as const);

const PASSWORD_REGEX =
  SHARED_PASSWORD_REGEX ?? /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,32}$/;

/**
 * 密码复杂度验证规则（Ant Design Form Rule）
 * AC3: 前端表单验证
 *
 * 使用方式:
 * ```tsx
 * <Form.Item
 *   name="password"
 *   label="密码"
 *   rules={passwordRules}
 *   extra={PASSWORD_REQUIREMENTS.HINT_TEXT}
 * >
 *   <Input.Password />
 * </Form.Item>
 * ```
 */
export const passwordRules: Rule[] = [
  {
    required: true,
    message: '请输入密码',
  },
  {
    min: PASSWORD_REQUIREMENTS.MIN_LENGTH,
    message: `密码长度至少${PASSWORD_REQUIREMENTS.MIN_LENGTH}位`,
  },
  {
    max: PASSWORD_REQUIREMENTS.MAX_LENGTH,
    message: `密码长度不能超过${PASSWORD_REQUIREMENTS.MAX_LENGTH}位`,
  },
  {
    pattern: PASSWORD_REGEX,
    message: PASSWORD_REQUIREMENTS.ERROR_MESSAGE,
  },
];

/**
 * 密码复杂度单条验证规则（简化版）
 * 适用于只需要一个规则对象的场景
 */
export const passwordComplexityRule: Rule = {
  pattern: PASSWORD_REGEX,
  message: PASSWORD_REQUIREMENTS.ERROR_MESSAGE,
};

/**
 * 确认密码验证规则工厂函数
 * AC3: 确认密码必须与新密码一致
 *
 * @param fieldName 要比较的密码字段名（默认为 'newPassword'）
 * @returns Ant Design Form Rule
 */
export const createConfirmPasswordRule = (fieldName = 'newPassword'): Rule => ({
  validator: (_, value, callback) => {
    const form = (callback as any)?.getFieldsValue?.();
    if (form && value !== form[fieldName]) {
      return Promise.reject(new Error('两次输入的密码不一致'));
    }
    return Promise.resolve();
  },
});

/**
 * 用户名验证规则
 */
export const usernameRules: Rule[] = [
  {
    required: true,
    message: '请输入用户名',
  },
  {
    min: 4,
    message: '用户名至少4个字符',
  },
  {
    max: 20,
    message: '用户名不能超过20个字符',
  },
];
