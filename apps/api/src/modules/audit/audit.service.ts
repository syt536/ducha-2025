import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';
import { AuditLogDetails, CreateAuditLogDto } from './dto/create-audit-log.dto';

export interface AuditLogListItem {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string;
  userId: string | null;
  username: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  details: AuditLogDetails | null;
  createdAt: string;
}

export interface AuditLogListResult {
  items: AuditLogListItem[];
  total: number;
  page: number;
  pageSize: number;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: CreateAuditLogDto): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        userId: entry.userId ?? null,
        ipAddress: entry.ipAddress ?? null,
        userAgent: entry.userAgent ?? null,
        details: entry.details ?? undefined,
      },
    });
  }

  async findMany(query: AuditLogQueryDto): Promise<AuditLogListResult> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const where: Prisma.AuditLogWhereInput = {};

    if (query.action) {
      where.action = query.action;
    } else {
      where.action = { in: ['LOGIN_SUCCESS', 'LOGIN_FAILED'] };
    }

    if (query.startDate || query.endDate) {
      const createdAt: Prisma.DateTimeFilter = {};
      if (query.startDate) {
        createdAt.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        createdAt.lte = new Date(query.endDate);
      }
      where.createdAt = createdAt;
    }

    if (query.username) {
      where.OR = [
        {
          user: {
            username: {
              contains: query.username,
              mode: 'insensitive',
            },
          },
        },
        {
          resourceId: {
            contains: query.username,
            mode: 'insensitive',
          },
        },
      ];
    }

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: {
              username: true,
            },
          },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items: logs.map((log) => {
        const normalizedDetails = this.normalizeDetails(log.details);
        const fallbackUsername =
          normalizedDetails?.username ?? (log.userId ? undefined : log.resourceId);
        return {
          id: log.id,
          action: log.action,
          resourceType: log.resourceType,
          resourceId: log.resourceId,
          userId: log.userId ?? null,
          username: log.user?.username ?? fallbackUsername ?? null,
          ipAddress: log.ipAddress ?? null,
          userAgent: log.userAgent ?? null,
          details: normalizedDetails,
          createdAt: log.createdAt.toISOString(),
        };
      }),
      total,
      page,
      pageSize,
    };
  }

  private normalizeDetails(details: Prisma.JsonValue | null): AuditLogDetails | null {
    if (!details || typeof details !== 'object' || Array.isArray(details)) {
      return null;
    }
    return details as AuditLogDetails;
  }
}
