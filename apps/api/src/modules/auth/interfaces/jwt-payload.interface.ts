import { UserRole } from '@minyisuqiu/shared';

export interface JwtPayload {
  sub: string;
  userId: string;
  organizationId: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}
