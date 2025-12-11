import {
  PrismaClient,
  OrganizationType,
  OrgStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { seedHolidays2025 } from './seeds/holidays-2025.seed';

// 加载环境变量
dotenv.config();

const prisma = new PrismaClient();

interface OrgSeedData {
  name: string;
  code: string;
  type: OrganizationType;
  parentCode?: string;
  sortOrder: number;
}

interface UserSeedData {
  username: string;
  realName: string;
  role: UserRole;
  organizationCode: string;
}

const organizations: OrgSeedData[] = [
  // 市局 (根节点)
  { name: '鞍山市公安局民意感知中心', code: 'AS001', type: OrganizationType.CITY, sortOrder: 0 },

  // 分县局
  { name: '铁东区分局', code: 'AS001-TD01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 1 },
  { name: '铁西区分局', code: 'AS001-TX01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 2 },
  { name: '立山区分局', code: 'AS001-LS01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 3 },
  { name: '千山区分局', code: 'AS001-QS01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 4 },
  { name: '海城市分局', code: 'AS001-HC01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 5 },
  { name: '台安县分局', code: 'AS001-TA01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 6 },
  { name: '岫岩县分局', code: 'AS001-XY01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 7 },
  { name: '高新区分局', code: 'AS001-GX01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 8 },
  { name: '经开区分局', code: 'AS001-JK01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 9 },
  { name: '千山景区分局', code: 'AS001-QJ01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 10 },
  { name: '鞍钢分局', code: 'AS001-AG01', type: OrganizationType.DISTRICT, parentCode: 'AS001', sortOrder: 11 },

  // 交警单位
  { name: '交警支队', code: 'AS001-JJ01', type: OrganizationType.TRAFFIC, parentCode: 'AS001', sortOrder: 20 },

  // 警种支队
  { name: '特警支队', code: 'AS001-TJ01', type: OrganizationType.SPECIAL_UNIT, parentCode: 'AS001', sortOrder: 30 },

  // 移交部门
  { name: '督察部门', code: 'AS001-DC01', type: OrganizationType.TRANSFER, parentCode: 'AS001', sortOrder: 40 },
  { name: '法制部门', code: 'AS001-FZ01', type: OrganizationType.TRANSFER, parentCode: 'AS001', sortOrder: 41 },
  { name: '纪检部门', code: 'AS001-JJ201', type: OrganizationType.TRANSFER, parentCode: 'AS001', sortOrder: 42 },
];

const seedUsers: UserSeedData[] = [
  {
    username: 'system-admin',
    realName: '系统管理员',
    role: UserRole.SYSTEM_ADMIN,
    organizationCode: 'AS001',
  },
  {
    username: 'city-admin',
    realName: '市局管理员',
    role: UserRole.CITY_ADMIN,
    organizationCode: 'AS001',
  },
  {
    username: 'city-operator',
    realName: '市局操作员',
    role: UserRole.CITY_OPERATOR,
    organizationCode: 'AS001',
  },
  {
    username: 'district-admin',
    realName: '分县局管理员',
    role: UserRole.DISTRICT_ADMIN,
    organizationCode: 'AS001-TD01',
  },
  {
    username: 'district-handler',
    realName: '分县局经办人',
    role: UserRole.DISTRICT_HANDLER,
    organizationCode: 'AS001-TD01',
  },
  {
    username: 'transfer-handler',
    realName: '移交流程经办人',
    role: UserRole.TRANSFER_HANDLER,
    organizationCode: 'AS001-DC01',
  },
];

async function seedOrganizationsAndUsers() {
  console.log('开始创建组织架构种子数据...');

  const codeToIdMap = new Map<string, string>();

  for (const org of organizations) {
    const parentId = org.parentCode ? codeToIdMap.get(org.parentCode) : null;

    const existing = await prisma.organization.findUnique({
      where: { code: org.code },
    });

    if (existing) {
      console.log(`组织已存在，跳过: ${org.name} (${org.code})`);
      codeToIdMap.set(org.code, existing.id);
      continue;
    }

    const created = await prisma.organization.create({
      data: {
        name: org.name,
        code: org.code,
        type: org.type,
        parentId,
        sortOrder: org.sortOrder,
        status: OrgStatus.ACTIVE,
      },
    });

    codeToIdMap.set(org.code, created.id);
    console.log(`创建组织: ${org.name} (${org.code})`);
  }

  console.log(`组织架构种子数据创建完成，共 ${codeToIdMap.size} 个组织`);

  await seedUserAccounts(codeToIdMap);
}

async function seedUserAccounts(codeToIdMap: Map<string, string>) {
  console.log('开始创建基础用户账号...');
  const password = await bcrypt.hash('ChangeMe123!', 10);

  for (const userSeed of seedUsers) {
    const existing = await prisma.user.findUnique({
      where: { username: userSeed.username },
    });
    if (existing) {
      console.log(`用户已存在，跳过: ${userSeed.username}`);
      continue;
    }

    const organizationId = codeToIdMap.get(userSeed.organizationCode);
    if (!organizationId) {
      console.warn(
        `未找到组织编码 ${userSeed.organizationCode}，跳过用户 ${userSeed.username}`,
      );
      continue;
    }

    await prisma.user.create({
      data: {
        username: userSeed.username,
        realName: userSeed.realName,
        password,
        organizationId,
        role: userSeed.role,
        status: UserStatus.ACTIVE,
      },
    });
    console.log(`创建用户: ${userSeed.username} (${userSeed.role})`);
  }
  console.log('基础用户账号创建完成');
}

async function seedDispatchRecommendationRules() {
  console.log('开始初始化派发推荐规则配置...');

  const rules = [
    { keyword: '海城', orgCode: 'AS001-HC01' },
    { keyword: '台安', orgCode: 'AS001-TA01' },
    { keyword: '铁东', orgCode: 'AS001-TD01' },
    { keyword: '铁西', orgCode: 'AS001-TX01' },
    { keyword: '立山', orgCode: 'AS001-LS01' },
    { keyword: '千山', orgCode: 'AS001-QS01' },
    { keyword: '岫岩', orgCode: 'AS001-XY01' },
    { keyword: '高新', orgCode: 'AS001-GX01' },
  ];

  await prisma.systemConfig.upsert({
    where: { key: 'dispatch_recommendation_rules' },
    update: {
      value: JSON.stringify(rules),
      description: '派发推荐规则:地点关键词与责任单位编码映射',
      category: 'WORKFLOW',
    },
    create: {
      key: 'dispatch_recommendation_rules',
      value: JSON.stringify(rules),
      description: '派发推荐规则:地点关键词与责任单位编码映射',
      category: 'WORKFLOW',
    },
  });

  console.log('派发推荐规则配置初始化完成');
}

async function main() {
  await seedOrganizationsAndUsers();
  await seedDispatchRecommendationRules();
  await seedHolidays2025(prisma);
}

main()
  .catch((e) => {
    console.error('种子数据创建失败:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
