import { OrganizationType, UserRole } from './prisma-enums.js';
export { OrganizationType, UserRole } from './prisma-enums.js';
export interface TenantContext {
    userId: string;
    organizationId: string;
    organizationType: OrganizationType;
    roles: UserRole[];
}
export type DataScopeField = 'assignedOrgId' | 'transferredOrgId' | 'organizationId';
export interface DataScopeOptions {
    field?: DataScopeField;
}
export interface SlaComputationResult {
    deadline: Date;
    remainingWorkingDays: number;
}
