import React, { useState, useEffect } from 'react';
import { Card, Row, Col, DatePicker, Select, Button, Space, Spin, Empty, message } from 'antd';
import { SearchOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { KpiCard } from '../../components/business/KpiCard';
import {
  fetchComprehensiveStatistics,
  type ComprehensiveStatisticsResponse,
} from '../../services/statistics';

/**
 * 综合统计页面 (Story 7.4)
 * AC1: 13 项核心指标卡片展示
 * AC2: 多维度筛选支持
 * AC10: UI 交互细节
 */

const categoryOptions = [
  { value: '', label: '全部类别' },
  { value: 'LAW_ENFORCEMENT', label: '执法办案' },
  { value: 'TRAFFIC', label: '交通管理' },
  { value: 'SERVICE_WINDOW', label: '窗口服务' },
  { value: 'NOISE', label: '噪音扰民' },
  { value: 'DOG_MANAGEMENT', label: '犬只管理' },
  { value: 'FIRE_SAFETY', label: '消防' },
  { value: 'OTHER', label: '其他' },
];

const getTrend = (value: number | null): 'up' | 'down' | 'flat' => {
  if (value === null) return 'flat';
  if (value > 0) return 'up';
  if (value < 0) return 'down';
  return 'flat';
};

export const ComprehensiveStatistics: React.FC = () => {
  const [data, setData] = useState<ComprehensiveStatisticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(30, 'days'),
    dayjs(),
  ]);
  const [category, setCategory] = useState<string>('');

  const handleQuery = async () => {
    try {
      setLoading(true);
      const startDate = dateRange[0].format('YYYY-MM-DD');
      const endDate = dateRange[1].format('YYYY-MM-DD');

      const result = await fetchComprehensiveStatistics(
        startDate,
        endDate,
        undefined, // organizationId (auto-filled for district users)
        category || undefined,
      );
      setData(result);
    } catch (error: any) {
      message.error(error.message || '数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setDateRange([dayjs().subtract(30, 'days'), dayjs()]);
    setCategory('');
  };

  useEffect(() => {
    handleQuery();
  }, []);

  // 13 项指标配置
  const kpiConfigs = data ? [
    { title: '投诉总量', value: data.current.totalComplaints, unit: '件' },
    { title: '超期件数', value: data.current.overdueCount, unit: '件' },
    { title: '超期率', value: data.current.overdueRate, unit: '%' },
    { title: '退回件数', value: data.current.returnCount, unit: '件' },
    { title: '退回率', value: data.current.returnRate, unit: '%' },
    { title: '满意件数', value: data.current.satisfiedCount, unit: '件' },
    { title: '不满意件数', value: data.current.unsatisfiedCount, unit: '件' },
    { title: '满意率', value: data.current.satisfactionRate, unit: '%' },
    { title: '重复投诉次数', value: data.current.repeatComplaintCount, unit: '次' },
    { title: '比重', value: data.current.proportion, unit: '%' },
    { title: '百警投诉数', value: data.current.complaintsPerHundredOfficers },
    { title: '环比', value: data.comparison.mom, unit: '%', isTrend: true },
    { title: '同比', value: data.comparison.yoy, unit: '%', isTrend: true },
  ] : [];

  return (
    <div style={{ padding: 24 }}>
      {/* 筛选区域 */}
      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(dates) => {
              if (dates && dates[0] && dates[1]) {
                setDateRange([dates[0], dates[1]]);
              }
            }}
            format="YYYY-MM-DD"
          />
          <Select
            value={category}
            onChange={setCategory}
            options={categoryOptions}
            style={{ width: 150 }}
            placeholder="选择类别"
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={handleQuery} loading={loading}>
            查询
          </Button>
          <Button icon={<ReloadOutlined />} onClick={handleReset}>
            重置
          </Button>
        </Space>
      </Card>

      {/* KPI 卡片区域 */}
      <Spin spinning={loading}>
        {data ? (
          <Row gutter={[16, 16]}>
            {kpiConfigs.map((kpi, index) => (
              <Col key={index} xs={24} sm={12} lg={8}>
                <KpiCard
                  title={kpi.title}
                  value={kpi.value}
                  unit={kpi.unit}
                  trend={kpi.isTrend ? getTrend(kpi.value as number | null) : undefined}
                  trendValue={kpi.isTrend ? (kpi.value as number | null) : undefined}
                  loading={loading}
                />
              </Col>
            ))}
          </Row>
        ) : (
          <Card>
            <Empty description={loading ? '加载中...' : '暂无数据'} />
          </Card>
        )}
      </Spin>
    </div>
  );
};

export default ComprehensiveStatistics;
