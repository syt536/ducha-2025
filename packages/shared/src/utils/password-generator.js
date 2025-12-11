const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghjkmnpqrstuvwxyz';
const DIGITS = '23456789';
const ALL_CHARS = UPPERCASE + LOWERCASE + DIGITS;
export function generateRandomPassword(length = 8) {
    if (length < 8) {
        throw new Error('密码长度至少为 8 位');
    }
    const password = [];
    password.push(UPPERCASE[Math.floor(Math.random() * UPPERCASE.length)]);
    password.push(LOWERCASE[Math.floor(Math.random() * LOWERCASE.length)]);
    password.push(DIGITS[Math.floor(Math.random() * DIGITS.length)]);
    for (let i = password.length; i < length; i++) {
        password.push(ALL_CHARS[Math.floor(Math.random() * ALL_CHARS.length)]);
    }
    for (let i = password.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [password[i], password[j]] = [password[j], password[i]];
    }
    return password.join('');
}
//# sourceMappingURL=password-generator.js.map