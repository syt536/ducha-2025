import { ASSIGNABLE_ROLES, ROLE_LABELS } from '../constants/user-role.js';
import { PERMISSIONS, ROLE_PERMISSIONS } from '../constants/permissions.js';
import { UserRole } from '../types/prisma-enums.js';
export const isSystemAdmin = (role) => role === UserRole.SYSTEM_ADMIN;
export const isCityLevel = (role) => role === UserRole.CITY_ADMIN || role === UserRole.CITY_OPERATOR;
export const isDistrictLevel = (role) => role === UserRole.DISTRICT_ADMIN || role === UserRole.DISTRICT_HANDLER;
export const isTransferLevel = (role) => role === UserRole.TRANSFER_HANDLER;
export const getAssignableRoles = (role) => ASSIGNABLE_ROLES[role] ?? [];
export const canAssignRole = (operatorRole, targetRole) => getAssignableRoles(operatorRole).includes(targetRole);
export const getPermissionDefinition = (permission) => PERMISSIONS[permission];
export const hasPermission = (role, permission) => ROLE_PERMISSIONS[role]?.permissions.includes(permission) ?? false;
export const formatRequiredRolesMessage = (requiredRoles) => {
    const readable = requiredRoles.map((role) => ROLE_LABELS[role] ?? role).join(' / ');
    return `权限不足：需要角色 [${readable}]`;
};
//# sourceMappingURL=role-helpers.js.map