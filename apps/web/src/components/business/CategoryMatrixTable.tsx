import React, { useState, useEffect } from 'react';
import { Card, Table, DatePicker, Button, Space, message, Spin, Tooltip, Empty } from 'antd';
import { DownloadOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { fetchCategoryMatrix, exportCategoryMatrix, type CategoryMatrixResponse } from '../../services/statistics';

/**
 * 分类统计矩阵表格组件
 * AC1: 显示交叉统计表
 * AC2: 支持时间范围筛选
 * AC4: 支持 Excel 导出
 * AC8: UI 交互细节（排序、tooltip）
 */

interface CategoryMatrixTableProps {
  organizationId?: string;
}

export const CategoryMatrixTable: React.FC<CategoryMatrixTableProps> = ({ organizationId }) => {
  const [data, setData] = useState<CategoryMatrixResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(30, 'days'),
    dayjs(),
  ]);

  // 获取分类矩阵数据
  const handleQuery = async () => {
    try {
      setLoading(true);
      const startDate = dateRange[0].toISOString();
      const endDate = dateRange[1].toISOString();

      const result = await fetchCategoryMatrix(startDate, endDate, organizationId);
      setData(result);
    } catch (error: any) {
      message.error(error.message || '数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  // 处理导出
  const handleExport = async () => {
    try {
      setExporting(true);
      const startDate = dateRange[0].toISOString();
      const endDate = dateRange[1].toISOString();

      await exportCategoryMatrix(startDate, endDate);
      message.success('数据导出成功');
    } catch (error: any) {
      message.error(error.message || '导出失败');
    } finally {
      setExporting(false);
    }
  };

  // 初始化加载
  useEffect(() => {
    handleQuery();
  }, []);

  // 如果没有数据
  if (!data) {
    return (
      <Spin spinning={loading}>
        <Card
          title="分类统计表"
          extra={
            <Space>
              <DatePicker.RangePicker
                value={dateRange}
                onChange={(dates) => {
                  if (dates && dates[0] && dates[1]) {
                    setDateRange([dates[0], dates[1]]);
                  }
                }}
                format="YYYY-MM-DD"
                style={{ marginRight: 8 }}
              />
              <Button
                type="primary"
                onClick={handleQuery}
                loading={loading}
              >
                查询
              </Button>
            </Space>
          }
        >
          <Empty description={loading ? '加载中...' : '无数据'} />
        </Card>
      </Spin>
    );
  }

  // 构建表格列定义
  const columns = [
    {
      title: '单位',
      dataIndex: 'organization',
      key: 'organization',
      fixed: 'left' as const,
      width: 150,
      sorter: (a: any, b: any) => a.organization.localeCompare(b.organization),
    },
    ...data.categories.map((category, categoryIndex) => ({
      title: category,
      dataIndex: `category-${categoryIndex}`,
      key: `category-${categoryIndex}`,
      width: 100,
      align: 'right' as const,
      render: (value: number) => {
        const percentage = data.totals.grand > 0
          ? ((value / data.totals.grand) * 100).toFixed(1)
          : '0.0';

        return (
          <Tooltip title={`${value} (${percentage}%)`}>
            <span>{value}</span>
          </Tooltip>
        );
      },
      sorter: (a: any, b: any) => (a[`category-${categoryIndex}`] || 0) - (b[`category-${categoryIndex}`] || 0),
    })),
    {
      title: '合计',
      dataIndex: 'total',
      key: 'total',
      fixed: 'right' as const,
      width: 100,
      align: 'right' as const,
      render: (value: number) => <strong>{value}</strong>,
    },
  ];

  // 构建表格数据
  const tableData = data.organizations.map((org, orgIndex) => {
    const row: any = {
      key: org,
      organization: org,
    };

    data.categories.forEach((_, categoryIndex) => {
      row[`category-${categoryIndex}`] = data.matrix[orgIndex]?.[categoryIndex] || 0;
    });

    row.total = data.totals.byOrganization[orgIndex] || 0;
    return row;
  });

  // 添加合计行
  const totalRow: any = {
    key: 'total',
    organization: '合计',
  };

  data.categories.forEach((_, categoryIndex) => {
    totalRow[`category-${categoryIndex}`] = data.totals.byCategory[categoryIndex] || 0;
  });

  totalRow.total = data.totals.grand;
  tableData.push(totalRow);

  return (
    <Spin spinning={loading || exporting}>
      <Card
        title="分类统计表"
        extra={
          <Space>
            <DatePicker.RangePicker
              value={dateRange}
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  setDateRange([dates[0], dates[1]]);
                }
              }}
              format="YYYY-MM-DD"
              style={{ marginRight: 8 }}
            />
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              onClick={handleQuery}
              loading={loading}
            >
              查询
            </Button>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExport}
              loading={exporting}
            >
              导出 Excel
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={tableData}
          pagination={false}
          bordered
          size="small"
          scroll={{ x: true }}
        />
        <div style={{ marginTop: 16, color: '#666', fontSize: '12px' }}>
          <p>数据说明：</p>
          <ul>
            <li>鼠标悬停单元格可查看投诉数及占比百分比</li>
            <li>点击列标题可按该列排序</li>
            <li>合计行为所有单位的汇总数据</li>
          </ul>
        </div>
      </Card>
    </Spin>
  );
};
