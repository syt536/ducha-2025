/**
 * 中文字符相关常量
 * 用于拼音首字母提取算法
 */

/** CJK 统一汉字 Unicode 范围 */
export const CHINESE_CHAR_RANGE = {
  /** CJK Unified Ideographs 开始码位 */
  MIN: 0x4e00,

  /** CJK Unified Ideographs 结束码位 */
  MAX: 0x9fa5,
} as const;

/**
 * 拼音首字母映射表
 * 简化的拼音首字母对照 (不含 I, U, V)
 */
export const PINYIN_LETTERS = 'ABCDEFGHJKLMNOPQRSTWXYZ';

/**
 * 拼音区块划分系数
 * 用于将 Unicode 码位映射到拼音首字母
 *
 * 说明: CJK 统一汉字约 20,000+ 个,均匀划分到 23 个字母
 * 20000 / 23 ≈ 870,向上取整为 1500 确保覆盖全部字符
 */
export const PINYIN_DIVISOR = 1500;
