// 使用原生SQL插入节假日数据(绕过Prisma Client bug)
import pg from 'pg';
import { randomUUID } from 'crypto';

const { Client } = pg;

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
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log('数据库连接成功');

    // 删除已存在的2025年数据(如果有)
    await client.query('DELETE FROM holidays WHERE year = 2025');
    console.log('清除现有2025年节假日数据');

    // 插入节假日数据
    let insertedCount = 0;
    for (const holiday of holidays) {
      await client.query(
        `INSERT INTO holidays (id, date, name, type, year, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          randomUUID(),
          holiday.date,
          holiday.name,
          holiday.type,
          holiday.year,
          new Date(),
        ]
      );
      insertedCount++;
    }

    console.log(`✅ 已加载2025年节假日数据: ${insertedCount}条`);
  } catch (error) {
    console.error('❌ 节假日数据加载失败:', error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
