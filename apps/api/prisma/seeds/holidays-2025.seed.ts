import { PrismaClient, HolidayType } from '@prisma/client';

export async function seedHolidays2025(prismaClient?: PrismaClient) {
  const prisma = prismaClient || new PrismaClient();
  const holidays = [
    // 元旦假期(2025-01-01)
    {
      date: new Date('2025-01-01'),
      name: '元旦',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },

    // 春节假期(2025-01-28至02-03)
    {
      date: new Date('2025-01-28'),
      name: '春节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-01-29'),
      name: '春节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-01-30'),
      name: '春节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-01-31'),
      name: '春节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-02-01'),
      name: '春节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-02-02'),
      name: '春节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-02-03'),
      name: '春节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },

    // 清明假期(2025-04-04至04-06)
    {
      date: new Date('2025-04-04'),
      name: '清明节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-04-05'),
      name: '清明节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-04-06'),
      name: '清明节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },

    // 劳动节假期(2025-05-01至05-05)
    {
      date: new Date('2025-05-01'),
      name: '劳动节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-05-02'),
      name: '劳动节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-05-03'),
      name: '劳动节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-05-04'),
      name: '劳动节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-05-05'),
      name: '劳动节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },

    // 端午假期(2025-05-31至06-02)
    {
      date: new Date('2025-05-31'),
      name: '端午节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-06-01'),
      name: '端午节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-06-02'),
      name: '端午节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },

    // 中秋假期(2025-10-06至10-08)
    {
      date: new Date('2025-10-06'),
      name: '中秋节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-10-07'),
      name: '中秋节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-10-08'),
      name: '中秋节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },

    // 国庆假期(2025-10-01至10-07)
    {
      date: new Date('2025-10-01'),
      name: '国庆节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-10-02'),
      name: '国庆节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-10-03'),
      name: '国庆节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-10-04'),
      name: '国庆节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },
    {
      date: new Date('2025-10-05'),
      name: '国庆节',
      type: HolidayType.HOLIDAY,
      year: 2025,
    },

    // 调休工作日示例(2025年实际调休安排待国务院公布,此处为示例)
    // 假设春节前周六(2025-01-25)调休上班
    {
      date: new Date('2025-01-25'),
      name: '调休',
      type: HolidayType.WORKDAY,
      year: 2025,
    },
    // 假设国庆后周日(2025-10-12)调休上班
    {
      date: new Date('2025-10-12'),
      name: '调休',
      type: HolidayType.WORKDAY,
      year: 2025,
    },
  ];

  await prisma.holiday.createMany({
    data: holidays,
    skipDuplicates: true,
  });

  console.log(`✅ 已加载2025年节假日数据: ${holidays.length}条`);
}

// 如果直接运行此脚本
if (require.main === module) {
  const prisma = new PrismaClient();
  seedHolidays2025(prisma)
    .catch((e) => {
      console.error('❌ 节假日数据加载失败:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
