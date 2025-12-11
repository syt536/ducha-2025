// 独立的节假日数据插入脚本(使用ESM和Prisma CLI直接执行SQL)
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const holidays = [
  // 元旦假期
  { date: '2025-01-01', name: '元旦', type: 'HOLIDAY', year: 2025 },

  // 春节假期(2025-01-28至02-03)
  { date: '2025-01-28', name: '春节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-01-29', name: '春节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-01-30', name: '春节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-01-31', name: '春节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-02-01', name: '春节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-02-02', name: '春节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-02-03', name: '春节', type: 'HOLIDAY', year: 2025 },

  // 清明假期
  { date: '2025-04-04', name: '清明节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-04-05', name: '清明节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-04-06', name: '清明节', type: 'HOLIDAY', year: 2025 },

  // 劳动节假期
  { date: '2025-05-01', name: '劳动节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-05-02', name: '劳动节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-05-03', name: '劳动节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-05-04', name: '劳动节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-05-05', name: '劳动节', type: 'HOLIDAY', year: 2025 },

  // 端午假期
  { date: '2025-05-31', name: '端午节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-06-01', name: '端午节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-06-02', name: '端午节', type: 'HOLIDAY', year: 2025 },

  // 中秋假期
  { date: '2025-10-06', name: '中秋节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-10-07', name: '中秋节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-10-08', name: '中秋节', type: 'HOLIDAY', year: 2025 },

  // 国庆假期
  { date: '2025-10-01', name: '国庆节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-10-02', name: '国庆节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-10-03', name: '国庆节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-10-04', name: '国庆节', type: 'HOLIDAY', year: 2025 },
  { date: '2025-10-05', name: '国庆节', type: 'HOLIDAY', year: 2025 },

  // 调休工作日
  { date: '2025-01-25', name: '调休', type: 'WORKDAY', year: 2025 },
  { date: '2025-10-12', name: '调休', type: 'WORKDAY', year: 2025 },
];

async function main() {
  console.log('开始加载2025年节假日数据...');

  // 删除已存在的2025年数据(如果有)
  await prisma.holiday.deleteMany({
    where: { year: 2025 },
  });

  // 插入节假日数据
  for (const holiday of holidays) {
    await prisma.holiday.create({
      data: {
        date: new Date(holiday.date),
        name: holiday.name,
        type: holiday.type,
        year: holiday.year,
      },
    });
  }

  console.log(`✅ 已加载2025年节假日数据: ${holidays.length}条`);
}

main()
  .catch((e) => {
    console.error('❌ 节假日数据加载失败:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
