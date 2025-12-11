import { UserRole } from '@minyisuqiu/shared';

export interface AuthenticatedUser {
  userId: string;
  organizationId: string;
  role: UserRole;
}
