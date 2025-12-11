import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card, DatePicker, Button, Space, Segmented, Spin, Empty, Table, message } from 'antd';
import { ReloadOutlined, SearchOutlined, DownloadOutlined, PictureOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import { Column } from '@ant-design/charts';
import { useAuthStore } from '../../stores/auth.store';
import { UnitSelector } from '../../components/business/selector';
import { UserRole, type StatusDistributionResponse } from '@minyisuqiu/shared';
import { fetchStatusDistribution } from '../../services/statistics';

type ViewMode = 'chart' | 'table';

interface StatusRow {
  key: keyof StatusDistributionResponse['distribution'];
  name: string;
  value: number;
  percent: string;
  color: string;
}

const STATUS_ITEMS: Omit<StatusRow, 'value' | 'percent'>[] = [
  { key: 'notAccepted', name: '未受理', color: '#1890ff' },
  { key: 'accepted', name: '已受理', color: '#1890ff' },
  { key: 'notStarted', name: '未开始办理', color: '#1890ff' },
  { key: 'started', name: '已开始办理', color: '#1890ff' },
  { key: 'notCompleted', name: '未办结', color: '#1890ff' },
  { key: 'completed', name: '已办结', color: '#52c41a' },
  { key: 'notOverdueNotCompleted', name: '未超期未办结', color: '#1890ff' },
  { key: 'overdueNotCompleted', name: '超期未办结', color: '#ff4d4f' },
  { key: 'overdueCompleted', name: '超期已办结', color: '#52c41a' },
  { key: 'transferred', name: '移交受理', color: '#1890ff' },
  { key: 'transferredCompleted', name: '移交已办结', color: '#52c41a' },
];

const isDistrictUser = (role?: UserRole) =>
  role === UserRole.DISTRICT_ADMIN || role === UserRole.DISTRICT_HANDLER || role === UserRole.TRANSFER_HANDLER;

export const StatusDistribution: React.FC = () => {
  const [view, setView] = useState<ViewMode>('chart');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(30, 'day'), dayjs()]);
  const [organizationId, setOrganizationId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<StatusDistributionResponse | null>(null);
  const chartRef = useRef<any>(null);

  const user = useAuthStore((state) => state.user);
  const lockedOrgId = useMemo(() => (isDistrictUser(user?.role) ? user?.organizationId : undefined), [user]);

  useEffect(() => {
    if (lockedOrgId) {
      setOrganizationId(lockedOrgId);
    }
  }, [lockedOrgId]);

  useEffect(() => {
    if (!lockedOrgId && user?.organizationId && !organizationId) {
      setOrganizationId(user.organizationId);
    }
  }, [lockedOrgId, organizationId, user]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [start, end] = dateRange;
      const result = await fetchStatusDistribution(
        start.format('YYYY-MM-DD'),
        end.format('YYYY-MM-DD'),
        lockedOrgId || organizationId,
      );
      setData(result);
    } catch (error: any) {
      message.error(error.message || '统计数据获取失败');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetFilters = () => {
    const defaultRange: [Dayjs, Dayjs] = [dayjs().subtract(30, 'day'), dayjs()];
    setDateRange(defaultRange);
    setOrganizationId(lockedOrgId);
  };

  const rows: StatusRow[] = useMemo(() => {
    if (!data) return [];
    const total = data.total || 1;
    return STATUS_ITEMS.map((item) => {
      const value = data.distribution[item.key] ?? 0;
      const percent = `${((value / total) * 100).toFixed(1)}%`;
      return { ...item, value, percent };
    });
  }, [data]);

  const tableColumns: ColumnsType<StatusRow> = [
    { title: '状态类型', dataIndex: 'name', key: 'name' },
    { title: '数量', dataIndex: 'value', key: 'value', width: 120 },
    { title: '占比', dataIndex: 'percent', key: 'percent', width: 120 },
  ];

  const exportTable = () => {
    if (!rows.length) return;
    const header = ['状态类型', '数量', '占比'].join(',');
    const body = rows.map((row) => [row.name, row.value, row.percent].join(',')).join('\n');
    const csv = `${header}\n${body}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `办理状态统计_${dateRange[0].format('YYYYMMDD')}-${dateRange[1].format('YYYYMMDD')}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const downloadChart = () => {
    if (chartRef.current?.downloadImage) {
      chartRef.current.downloadImage();
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <DatePicker.RangePicker
            value={dateRange}
            onChange={(range) => {
              if (range && range[0] && range[1]) {
                setDateRange([range[0], range[1]]);
              }
            }}
            format="YYYY-MM-DD"
          />
          <div style={{ width: 240 }}>
            <UnitSelector
              value={organizationId}
              onChange={setOrganizationId}
              disabled={!!lockedOrgId}
              placeholder="选择单位"
              excludeTransferDept
            />
          </div>
          <Button type="primary" icon={<SearchOutlined />} onClick={loadData} loading={loading}>
            查询
          </Button>
          <Button icon={<ReloadOutlined />} onClick={resetFilters} disabled={loading}>
            重置
          </Button>
          <Segmented
            options={[
              { label: '图表视图', value: 'chart' },
              { label: '表格视图', value: 'table' },
            ]}
            value={view}
            onChange={(val) => setView(val as ViewMode)}
          />
        </Space>
      </Card>

      <Card
        title="办理状态统计"
        extra={
          <Space>
            <Button icon={<PictureOutlined />} onClick={downloadChart} disabled={view !== 'chart' || !rows.length}>
              导出图表
            </Button>
            <Button icon={<DownloadOutlined />} onClick={exportTable} disabled={!rows.length}>
              导出表格
            </Button>
          </Space>
        }
      >
        <Spin spinning={loading}>
          {!rows.length ? (
            <Empty description={loading ? '加载中...' : '暂无数据'} />
          ) : view === 'chart' ? (
            <Column
              data={rows}
              xField="name"
              yField="value"
              colorField="name"
              color={(datum: StatusRow) => datum.color}
              tooltip={{ formatter: (datum: StatusRow) => ({ name: datum.name, value: datum.value }) }}
              columnStyle={{ radius: [4, 4, 0, 0] }}
              autoFit
              onReady={(plot) => {
                chartRef.current = plot;
              }}
            />
          ) : (
            <Table<StatusRow>
              rowKey="key"
              columns={tableColumns}
              dataSource={rows}
              pagination={false}
            />
          )}
        </Spin>
      </Card>
    </div>
  );
};

export default StatusDistribution;
