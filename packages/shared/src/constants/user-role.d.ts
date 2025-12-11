import { UserRole } from '../types/prisma-enums.js';
export declare const ROLE_LABELS: Record<UserRole, string>;
export declare const ROLE_SCOPE: Record<UserRole, 'system' | 'city' | 'district' | 'transfer'>;
export declare const ASSIGNABLE_ROLES: Record<UserRole, UserRole[]>;
export declare const PRIVILEGED_ROLES: UserRole[];
export declare const DISTRICT_LEVEL_ROLES: UserRole[];
export declare const ALL_USER_ROLES: UserRole[];
