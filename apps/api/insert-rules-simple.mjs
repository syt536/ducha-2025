import pkg from '@prisma/client';
const { PrismaClient } = pkg;

async function main() {
  const prisma = new PrismaClient({
    log: ['query', 'info', 'warn', 'error'],
  });

  try {
    console.log('🔄 开始插入派发推荐规则配置...');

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

    const result = await prisma.systemConfig.upsert({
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

    console.log('✅ 派发推荐规则配置插入成功!');
    console.log('   配置ID:', result.id);
    console.log('   配置key:', result.key);
    console.log('   配置描述:', result.description);
  } catch (error) {
    console.error('❌ 插入失败:', error.message);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
