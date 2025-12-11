export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,32}$/;
export const PASSWORD_REQUIREMENTS = {
    MIN_LENGTH: 8,
    MAX_LENGTH: 32,
    ERROR_MESSAGE: '密码必须至少8位，包含大小写字母和数字',
    HINT_TEXT: '密码要求：8-32位，包含大写字母、小写字母和数字',
};
//# sourceMappingURL=password.js.map