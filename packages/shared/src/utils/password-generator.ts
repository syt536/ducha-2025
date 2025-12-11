/**
 * 密码生成工具
 * Task 5.2: 生成符合复杂度要求的随机密码
 */

const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ' // 排除 I,O
const LOWERCASE = 'abcdefghjkmnpqrstuvwxyz' // 排除 i,l,o
const DIGITS = '23456789' // 排除 0,1
const ALL_CHARS = UPPERCASE + LOWERCASE + DIGITS

/**
 * 生成随机密码
 * @param length 密码长度，默认 8 位
 * @returns 包含大小写字母和数字的随机密码
 */
export function generateRandomPassword(length: number = 8): string {
  if (length < 8) {
    throw new Error('密码长度至少为 8 位')
  }

  const password: string[] = []

  // 确保至少包含一个大写字母
  password.push(UPPERCASE[Math.floor(Math.random() * UPPERCASE.length)])

  // 确保至少包含一个小写字母
  password.push(LOWERCASE[Math.floor(Math.random() * LOWERCASE.length)])

  // 确保至少包含一个数字
  password.push(DIGITS[Math.floor(Math.random() * DIGITS.length)])

  // 填充剩余字符
  for (let i = password.length; i < length; i++) {
    password.push(ALL_CHARS[Math.floor(Math.random() * ALL_CHARS.length)])
  }

  // 随机打乱
  for (let i = password.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[password[i], password[j]] = [password[j], password[i]]
  }

  return password.join('')
}
