import { UserRole } from '../types/prisma-enums.js';
export type PermissionKey = 'MANAGE_ORGANIZATIONS' | 'MANAGE_USERS' | 'VIEW_AUDIT_LOGS' | 'REGISTER_COMPLAINT' | 'DISPATCH_COMPLAINT' | 'PROCESS_COMPLAINT' | 'TRANSFER_COMPLAINT' | 'REVIEW_COMPLAINT' | 'VIEW_REPORTS';
export interface PermissionDefinition {
    description: string;
    apis: string[];
    menus: string[];
}
export declare const PERMISSIONS: Record<PermissionKey, PermissionDefinition>;
export interface RolePermissionDetail {
    description: string;
    permissions: PermissionKey[];
}
export declare const ROLE_PERMISSIONS: Record<UserRole, RolePermissionDetail>;
export declare const FORBIDDEN_MESSAGE_PREFIX = "\u6743\u9650\u4E0D\u8DB3\uFF1A\u9700\u8981\u89D2\u8272";
