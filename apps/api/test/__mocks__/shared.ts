export enum UserRole {
  SYSTEM_ADMIN = 'SYSTEM_ADMIN',
  CITY_ADMIN = 'CITY_ADMIN',
  CITY_OPERATOR = 'CITY_OPERATOR',
  DISTRICT_ADMIN = 'DISTRICT_ADMIN',
  DISTRICT_HANDLER = 'DISTRICT_HANDLER',
  TRANSFER_HANDLER = 'TRANSFER_HANDLER',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  DISABLED = 'DISABLED',
}

export enum OrganizationType {
  CITY = 'CITY',
  DISTRICT = 'DISTRICT',
  TRAFFIC = 'TRAFFIC',
  SPECIAL_UNIT = 'SPECIAL_UNIT',
  TRANSFER = 'TRANSFER',
}

export enum ComplaintChannel {
  PHONE = 'PHONE',
  LETTER = 'LETTER',
  VISIT = 'VISIT',
  ONLINE = 'ONLINE',
}

export enum ComplaintCategory {
  LAW_ENFORCEMENT = 'LAW_ENFORCEMENT',
  TRAFFIC = 'TRAFFIC',
  SERVICE_WINDOW = 'SERVICE_WINDOW',
  NOISE = 'NOISE',
  DOG_MANAGEMENT = 'DOG_MANAGEMENT',
  FIRE_SAFETY = 'FIRE_SAFETY',
  OTHER = 'OTHER',
}

export enum ComplaintStatus {
  REGISTERED = 'REGISTERED',
  ACCEPTED = 'ACCEPTED',
  DISPATCHED = 'DISPATCHED',
  PROCESSING = 'PROCESSING',
  FEEDBACK_SUBMITTED = 'FEEDBACK_SUBMITTED',
  REVIEW_APPROVED = 'REVIEW_APPROVED',
  RETURNED = 'RETURNED',
  COMPLETED = 'COMPLETED',
  TRANSFERRED = 'TRANSFERRED',
  TRANSFER_PROCESSING = 'TRANSFER_PROCESSING',
  TRANSFER_FEEDBACK = 'TRANSFER_FEEDBACK',
  TRANSFER_COMPLETED = 'TRANSFER_COMPLETED',
  EXTENSION_PENDING = 'EXTENSION_PENDING',
}

export enum OrgStatus {
  ACTIVE = 'ACTIVE',
  DISABLED = 'DISABLED',
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SYSTEM_ADMIN]: '系统管理员',
  [UserRole.CITY_ADMIN]: '市局管理员',
  [UserRole.CITY_OPERATOR]: '市局操作员',
  [UserRole.DISTRICT_ADMIN]: '分县局管理员',
  [UserRole.DISTRICT_HANDLER]: '分县局经办人',
  [UserRole.TRANSFER_HANDLER]: '移交部门经办人',
};

export const ROLE_SCOPE: Record<
  UserRole,
  'system' | 'city' | 'district' | 'transfer'
> = {
  [UserRole.SYSTEM_ADMIN]: 'system',
  [UserRole.CITY_ADMIN]: 'city',
  [UserRole.CITY_OPERATOR]: 'city',
  [UserRole.DISTRICT_ADMIN]: 'district',
  [UserRole.DISTRICT_HANDLER]: 'district',
  [UserRole.TRANSFER_HANDLER]: 'transfer',
};

export const ASSIGNABLE_ROLES: Record<UserRole, UserRole[]> = {
  [UserRole.SYSTEM_ADMIN]: [
    UserRole.SYSTEM_ADMIN,
    UserRole.CITY_ADMIN,
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
    UserRole.TRANSFER_HANDLER,
  ],
  [UserRole.CITY_ADMIN]: [
    UserRole.CITY_OPERATOR,
    UserRole.DISTRICT_ADMIN,
    UserRole.DISTRICT_HANDLER,
    UserRole.TRANSFER_HANDLER,
  ],
  [UserRole.CITY_OPERATOR]: [],
  [UserRole.DISTRICT_ADMIN]: [UserRole.DISTRICT_HANDLER],
  [UserRole.DISTRICT_HANDLER]: [],
  [UserRole.TRANSFER_HANDLER]: [],
};

export const PRIVILEGED_ROLES: UserRole[] = [
  UserRole.SYSTEM_ADMIN,
  UserRole.CITY_ADMIN,
];

export const DISTRICT_LEVEL_ROLES: UserRole[] = [
  UserRole.DISTRICT_ADMIN,
  UserRole.DISTRICT_HANDLER,
];

export const ALL_USER_ROLES: UserRole[] = Object.values(UserRole);

export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,32}$/;

export const PASSWORD_REQUIREMENTS = {
  MIN_LENGTH: 8,
  MAX_LENGTH: 32,
  ERROR_MESSAGE: '密码必须至少8位，包含大小写字母和数字',
  HINT_TEXT: '密码要求：8-32位，包含大写字母、小写字母和数字',
} as const;

export type PermissionKey =
  | 'MANAGE_ORGANIZATIONS'
  | 'MANAGE_USERS'
  | 'VIEW_AUDIT_LOGS'
  | 'REGISTER_COMPLAINT'
  | 'DISPATCH_COMPLAINT'
  | 'PROCESS_COMPLAINT'
  | 'TRANSFER_COMPLAINT'
  | 'REVIEW_COMPLAINT'
  | 'VIEW_REPORTS';

export interface PermissionDefinition {
  description: string;
  apis: string[];
  menus: string[];
}

export const PERMISSIONS: Record<PermissionKey, PermissionDefinition> = {
  MANAGE_ORGANIZATIONS: {
    description: '创建、更新、禁用组织架构节点',
    apis: ['/api/organizations*'],
    menus: ['/system/organizations'],
  },
  MANAGE_USERS: {
    description: '创建、更新用户并分配角色',
    apis: ['/api/users*'],
    menus: ['/system/users'],
  },
  VIEW_AUDIT_LOGS: {
    description: '查询安全审计日志',
    apis: ['/api/audit-logs*'],
    menus: ['/system/audit-logs'],
  },
  REGISTER_COMPLAINT: {
    description: '登记新的投诉记录',
    apis: ['/api/complaints (POST)'],
    menus: ['/complaints/create'],
  },
  DISPATCH_COMPLAINT: {
    description: '派发投诉并调整责任单位',
    apis: ['/api/complaints/:id/dispatch'],
    menus: ['/complaints/dispatch'],
  },
  PROCESS_COMPLAINT: {
    description: '受理投诉并提交办理反馈',
    apis: ['/api/complaints/:id/process'],
    menus: ['/complaints/process'],
  },
  TRANSFER_COMPLAINT: {
    description: '处理移交流程相关操作',
    apis: ['/api/complaints/:id/transfer'],
    menus: ['/complaints/transfer'],
  },
  REVIEW_COMPLAINT: {
    description: '审核结案并给出市局反馈',
    apis: ['/api/complaints/:id/review'],
    menus: ['/complaints/review'],
  },
  VIEW_REPORTS: {
    description: '查看可视化统计报表',
    apis: ['/api/reports*'],
    menus: ['/reports/*'],
  },
};

export interface RolePermissionDetail {
  description: string;
  permissions: PermissionKey[];
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissionDetail> = {
  [UserRole.SYSTEM_ADMIN]: {
    description: '系统级用户，可访问所有功能与配置。',
    permissions: Object.keys(PERMISSIONS) as PermissionKey[],
  },
  [UserRole.CITY_ADMIN]: {
    description: '市局管理员，可管理市级及下级单位��无系统配置权。',
    permissions: [
      'MANAGE_ORGANIZATIONS',
      'MANAGE_USERS',
      'VIEW_AUDIT_LOGS',
      'REGISTER_COMPLAINT',
      'DISPATCH_COMPLAINT',
      'REVIEW_COMPLAINT',
      'VIEW_REPORTS',
    ],
  },
  [UserRole.CITY_OPERATOR]: {
    description: '市局操作员，负责投诉登记、派发与审核。',
    permissions: [
      'REGISTER_COMPLAINT',
      'DISPATCH_COMPLAINT',
      'REVIEW_COMPLAINT',
      'VIEW_REPORTS',
    ],
  },
  [UserRole.DISTRICT_ADMIN]: {
    description: '分县局管理员，只能管理本单位用户并办理本单位投诉。',
    permissions: [
      'MANAGE_USERS',
      'PROCESS_COMPLAINT',
      'REGISTER_COMPLAINT',
      'VIEW_REPORTS',
    ],
  },
  [UserRole.DISTRICT_HANDLER]: {
    description: '分县局经办人，处理本单位投诉。',
    permissions: ['PROCESS_COMPLAINT', 'REGISTER_COMPLAINT'],
  },
  [UserRole.TRANSFER_HANDLER]: {
    description: '移交流程经办人，处理移交流程相关任务。',
    permissions: ['TRANSFER_COMPLAINT'],
  },
};

export const FORBIDDEN_MESSAGE_PREFIX = '权限不足：需要角色';

export const isSystemAdmin = (role?: UserRole | null): role is UserRole =>
  role === UserRole.SYSTEM_ADMIN;

export const isCityLevel = (role?: UserRole | null): boolean =>
  role === UserRole.CITY_ADMIN || role === UserRole.CITY_OPERATOR;

export const isDistrictLevel = (role?: UserRole | null): boolean =>
  role === UserRole.DISTRICT_ADMIN || role === UserRole.DISTRICT_HANDLER;

export const isTransferLevel = (role?: UserRole | null): boolean =>
  role === UserRole.TRANSFER_HANDLER;

export const getAssignableRoles = (role: UserRole): UserRole[] =>
  ASSIGNABLE_ROLES[role] ?? [];

export const canAssignRole = (
  operatorRole: UserRole,
  targetRole: UserRole,
): boolean => getAssignableRoles(operatorRole).includes(targetRole);

export const getPermissionDefinition = (permission: PermissionKey) =>
  PERMISSIONS[permission];

export const hasPermission = (
  role: UserRole,
  permission: PermissionKey,
): boolean => ROLE_PERMISSIONS[role]?.permissions.includes(permission) ?? false;

export const formatRequiredRolesMessage = (requiredRoles: UserRole[]): string => {
  const readable = requiredRoles.map((role) => ROLE_LABELS[role] ?? role).join(' / ');
  return `权限不足：需要角色 [${readable}]`;
};

export const generateRandomPassword = (length: number = 8): string => {
  const seed = 'Abc12345';
  if (length <= seed.length) {
    return seed.slice(0, length);
  }
  return seed.padEnd(length, 'A');
};

export interface BatchDispatchError {
  complaintId: string;
  reason: string;
}

export interface BatchDispatchResult {
  successCount: number;
  failedCount: number;
  errors: BatchDispatchError[];
}

// SLA类型 - Story 4.4
export enum SlaStatus {
  NORMAL = 'NORMAL',
  WARNING = 'WARNING',
  OVERDUE = 'OVERDUE',
  COMPLETED = 'COMPLETED',
  OVERDUE_COMPLETED = 'OVERDUE_COMPLETED',
}

export interface SlaInfo {
  deadline: Date;
  remainingDays: number;
  status: SlaStatus;
}
