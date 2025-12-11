-- 手动插入派发推荐规则配置到 system_configs 表
-- 如果 seed 脚本执行失败,可以直接运行此SQL

INSERT INTO system_configs (id, key, value, description, category, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'dispatch_recommendation_rules',
  '[
    {"keyword":"海城","orgCode":"AS001-HC01"},
    {"keyword":"台安","orgCode":"AS001-TA01"},
    {"keyword":"铁东","orgCode":"AS001-TD01"},
    {"keyword":"铁西","orgCode":"AS001-TX01"},
    {"keyword":"立山","orgCode":"AS001-LS01"},
    {"keyword":"千山","orgCode":"AS001-QS01"},
    {"keyword":"岫岩","orgCode":"AS001-XY01"},
    {"keyword":"高新","orgCode":"AS001-GX01"}
  ]'::text,
  '派发推荐规则:地点关键词与责任单位编码映射',
  'WORKFLOW',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT (key)
DO UPDATE SET
  value = EXCLUDED.value,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  updated_at = CURRENT_TIMESTAMP;

-- 验证插入结果
SELECT
  id,
  key,
  description,
  category,
  length(value) as value_length,
  created_at
FROM system_configs
WHERE key = 'dispatch_recommendation_rules';
