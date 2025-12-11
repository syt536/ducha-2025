import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export type AuditLogDetails = Record<string, any>;

export class CreateAuditLogDto {
  @IsString()
  action!: string;

  @IsString()
  resourceType!: string;

  @IsString()
  resourceId!: string;

  @IsOptional()
  @IsString()
  userId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  ipAddress?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  userAgent?: string | null;

  @IsOptional()
  @IsObject()
  details?: AuditLogDetails | null;
}
