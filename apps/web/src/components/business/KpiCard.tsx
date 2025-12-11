import React from 'react';
import { Card, Statistic, Skeleton } from 'antd';
import { CaretUpOutlined, CaretDownOutlined, MinusOutlined } from '@ant-design/icons';

/**
 * KPI 卡片组件 (AC10)
 * 用于展示综合统计页面的 13 项核心指标
 */

export interface KpiCardProps {
  title: string;
  value: number | string | null;
  unit?: string;
  trend?: 'up' | 'down' | 'flat';
  trendValue?: number | null;
  trendLabel?: string; // 如 "环比" 或 "同比"
  loading?: boolean;
  precision?: number;
}

const getTrendColor = (trend?: 'up' | 'down' | 'flat'): string => {
  switch (trend) {
    case 'up': return '#52c41a'; // 绿色 - 上升
    case 'down': return '#ff4d4f'; // 红色 - 下降
    default: return '#8c8c8c'; // 灰色 - 持平/N/A
  }
};

const getTrendIcon = (trend?: 'up' | 'down' | 'flat') => {
  switch (trend) {
    case 'up': return <CaretUpOutlined style={{ color: '#52c41a' }} />;
    case 'down': return <CaretDownOutlined style={{ color: '#ff4d4f' }} />;
    default: return <MinusOutlined style={{ color: '#8c8c8c' }} />;
  }
};

const formatValue = (value: number | string | null, precision = 2): string => {
  if (value === null || value === undefined) return 'N/A';
  if (typeof value === 'string') return value;
  if (Number.isInteger(value)) return value.toString();
  return value.toFixed(precision);
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  unit,
  trend,
  trendValue,
  trendLabel,
  loading = false,
  precision = 2,
}) => {
  const displayValue = formatValue(value, precision);
  const displayTrend = trendValue !== null && trendValue !== undefined
    ? `${trendValue >= 0 ? '+' : ''}${trendValue.toFixed(2)}%`
    : 'N/A';

  return (
    <Card
      hoverable
      style={{
        borderRadius: 8,
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
      }}
      bodyStyle={{ padding: '16px 20px' }}
    >
      {loading ? (
        <Skeleton active paragraph={{ rows: 1 }} />
      ) : (
        <>
          <Statistic
            title={title}
            value={displayValue}
            suffix={unit}
            valueStyle={{
              fontSize: 32,
              fontWeight: 'bold',
              color: '#262626',
            }}
          />
          {(trend || trendLabel) && (
            <div style={{ marginTop: 8, fontSize: 14, display: 'flex', alignItems: 'center', gap: 4 }}>
              {trendLabel && <span style={{ color: '#8c8c8c' }}>{trendLabel}:</span>}
              {getTrendIcon(trend)}
              <span style={{ color: getTrendColor(trend) }}>{displayTrend}</span>
            </div>
          )}
        </>
      )}
    </Card>
  );
};

export default KpiCard;
