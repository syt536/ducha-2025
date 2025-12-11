import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { OrganizationQueryDto } from './dto/organization-query.dto';
import { OrganizationType, OrgStatus } from '@minyisuqiu/shared';
import type { Organization } from '@prisma/client';
import { OrganizationUserBridgeService } from './organization-user-bridge.service';
import {
  CHINESE_CHAR_RANGE,
  PINYIN_LETTERS,
  PINYIN_DIVISOR,
} from '../../common/constants/chinese-characters';

export interface OrganizationTreeNode {
  id: string;
  name: string;
  code: string;
  type: OrganizationType;
  status: OrgStatus;
  parentId: string | null;
  policeCount: number | null;
  sortOrder: number;
  children: OrganizationTreeNode[];
}

/** 区县简码映射表 */
const DISTRICT_CODE_MAP: Record<string, string> = {
  '铁东区': 'TD',
  '铁西区': 'TX',
  '立山区': 'LS',
  '千山区': 'QS',
  '海城市': 'HC',
  '台安县': 'TA',
  '岫岩县': 'XY',
  '高新区': 'GX',
  '经开区': 'JK',
  '千山景区': 'QJ',
  '交警支队': 'JJ',
  '特警支队': 'TJ',
  '督察部门': 'DC',
  '法制部门': 'FZ',
  '纪检部门': 'JJ2',
  '鞍钢分局': 'AG',
};

@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userBridgeService: OrganizationUserBridgeService,
  ) {}

  async findAll(query?: OrganizationQueryDto): Promise<Organization[]> {
    const where: Record<string, unknown> = {};

    if (query?.type) {
      where.type = query.type;
    }
    if (query?.status) {
      where.status = query.status;
    }
    if (query?.parentId) {
      where.parentId = query.parentId;
    }
    // AC2: Support activeOnly parameter for dispatch unit selection
    if (query?.activeOnly) {
      where.status = OrgStatus.ACTIVE;
    }

    return this.prisma.organization.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async findTree(): Promise<OrganizationTreeNode[]> {
    const organizations = await this.prisma.organization.findMany({
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    return this.buildTree(organizations, null);
  }

  async findOne(id: string): Promise<Organization> {
    const organization = await this.prisma.organization.findUnique({
      where: { id },
    });

    if (!organization) {
      throw new NotFoundException('部门不存在');
    }

    return organization;
  }

  async create(dto: CreateOrganizationDto): Promise<Organization> {
    if (dto.parentId) {
      const parent = await this.prisma.organization.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent) {
        throw new BadRequestException('上级部门不存在');
      }
    }

    const code = await this.generateCode(dto.type, dto.name, dto.parentId);

    return this.prisma.organization.create({
      data: {
        name: dto.name,
        code,
        type: dto.type,
        parentId: dto.parentId ?? null,
        policeCount: dto.policeCount ?? null,
        sortOrder: dto.sortOrder ?? 0,
      },
    });
  }

  async update(id: string, dto: UpdateOrganizationDto): Promise<Organization> {
    const existing = await this.findOne(id);

    if (dto.parentId && dto.parentId !== existing.parentId) {
      const parent = await this.prisma.organization.findUnique({
        where: { id: dto.parentId },
        select: { id: true, parentId: true },
      });
      if (!parent) {
        throw new BadRequestException('上级部门不存在');
      }
      if (dto.parentId === id) {
        throw new BadRequestException('不能将部门设为自己的上级');
      }
      const createsCycle = await this.isDescendantOf(dto.parentId, id);
      if (createsCycle) {
        throw new BadRequestException('不能将部门设为其子部门的上级');
      }
    }

    if (dto.status === OrgStatus.DISABLED) {
      const hasChildren = await this.hasChildren(id);
      if (hasChildren) {
        throw new BadRequestException('请先处理子部门');
      }
    }

    return this.prisma.organization.update({
      where: { id },
      data: {
        name: dto.name,
        parentId: dto.parentId,
        policeCount: dto.policeCount,
        sortOrder: dto.sortOrder,
        status: dto.status,
      },
    });
  }

  async hasChildren(id: string): Promise<boolean> {
    const count = await this.prisma.organization.count({
      where: { parentId: id },
    });
    return count > 0;
  }

  /**
   * AC1, AC4, AC8: Disable organization (soft delete) and cascade disable users
   * Prevents disabling city bureau root node (parentId = null)
   */
  async disable(id: string): Promise<{ organization: Organization; disabledUserIds: string[] }> {
    const organization = await this.findOne(id);

    // AC8: City bureau root node cannot be disabled
    if (organization.parentId === null) {
      throw new BadRequestException('市局根节点不可停用');
    }

    const hasChildren = await this.hasChildren(id);
    if (hasChildren) {
      throw new BadRequestException('请先处理子部门');
    }

    // AC4: Cascade disable users in this organization
    const disabledUserIds = await this.userBridgeService.disableUsersByOrganization(id);

    // Update organization status to DISABLED
    const updated = await this.prisma.organization.update({
      where: { id },
      data: { status: OrgStatus.DISABLED },
    });

    return { organization: updated, disabledUserIds };
  }

  /**
   * AC5: Enable organization (does NOT auto-enable users)
   */
  async enable(id: string): Promise<Organization> {
    // Verify organization exists
    await this.findOne(id);

    // Update organization status to ACTIVE
    const updated = await this.prisma.organization.update({
      where: { id },
      data: { status: OrgStatus.ACTIVE },
    });

    return updated;
  }

  private buildTree(orgs: Organization[], parentId: string | null): OrganizationTreeNode[] {
    return orgs
      .filter((org) => org.parentId === parentId)
      .map((org) => ({
        id: org.id,
        name: org.name,
        code: org.code,
        type: org.type as OrganizationType,
        status: org.status as OrgStatus,
        parentId: org.parentId,
        policeCount: org.policeCount,
        sortOrder: org.sortOrder,
        children: this.buildTree(orgs, org.id),
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }

  private async generateCode(
    type: OrganizationType,
    name: string,
    parentId?: string,
  ): Promise<string> {
    if (type === OrganizationType.CITY) {
      return 'AS001';
    }

    let parentCode = 'AS001';
    if (parentId) {
      const parent = await this.prisma.organization.findUnique({
        where: { id: parentId },
      });
      if (parent) {
        parentCode = parent.code;
      }
    }

    const districtCode = DISTRICT_CODE_MAP[name] ?? this.generateDistrictCode(name);
    const siblings = await this.prisma.organization.findMany({
      where: { parentId: parentId ?? null },
      select: { code: true },
    });

    const maxSeq = this.extractMaxSequence(siblings.map((s) => s.code), `${parentCode}-${districtCode}`);
    const seq = String(maxSeq + 1).padStart(2, '0');

    return `${parentCode}-${districtCode}${seq}`;
  }

  private generateDistrictCode(name: string): string {
    const pinyin = name
      .slice(0, 2)
      .split('')
      .map((char) => this.getFirstLetter(char))
      .join('')
      .toUpperCase();
    return pinyin || 'XX';
  }

  private getFirstLetter(char: string): string {
    const code = char.charCodeAt(0);
    if (code >= CHINESE_CHAR_RANGE.MIN && code <= CHINESE_CHAR_RANGE.MAX) {
      const index = code - CHINESE_CHAR_RANGE.MIN;
      const letters = PINYIN_LETTERS;
      return letters[Math.floor(index / PINYIN_DIVISOR) % letters.length];
    }
    return char;
  }

  private extractMaxSequence(codes: string[], prefix: string): number {
    let max = 0;
    for (const code of codes) {
      if (code.startsWith(prefix)) {
        const suffix = code.slice(prefix.length);
        const num = parseInt(suffix, 10);
        if (!isNaN(num) && num > max) {
          max = num;
        }
      }
    }
    return max;
  }

  private async isDescendantOf(candidateId: string, ancestorId: string): Promise<boolean> {
    let currentId: string | null | undefined = candidateId;

    while (currentId) {
      if (currentId === ancestorId) {
        return true;
      }

      const node: { parentId: string | null } | null = await this.prisma.organization.findUnique({
        where: { id: currentId },
        select: { parentId: true },
      });

      currentId = node?.parentId ?? null;
    }

    return false;
  }
}
