import React from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { TablePaginationConfig } from 'antd/es/table';
import dayjs, { type Dayjs } from 'dayjs';
import {
  fetchAuditLogs,
  type AuditLogListItem,
  type AuditLogQueryParams,
} from '../../services/audit';
import { extractErrorMessage } from '../../services/auth';

const { RangePicker } = DatePicker;
const DEFAULT_PAGE_SIZE = 20;

interface FilterFormValues {
  dateRange?: Dayjs[];
  username?: string;
  action?: string;
}

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  LOGIN_SUCCESS: { label: '登录成功', color: 'green' },
  LOGIN_FAILED: { label: '登录失败', color: 'red' },
};

const AuditLogPage: React.FC = () => {
  const [form] = Form.useForm<FilterFormValues>();
  const [logs, setLogs] = React.useState<AuditLogListItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [pagination, setPagination] = React.useState({
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    total: 0,
  });

  const buildQueryParams = React.useCallback(
    (page: number, pageSize: number): AuditLogQueryParams => {
      const values = form.getFieldsValue();
      const params: AuditLogQueryParams = {
        username: values.username || undefined,
        action: values.action || undefined,
        page,
        pageSize,
      };

      if (values.dateRange && values.dateRange.length === 2) {
        params.startDate = values.dateRange[0]?.startOf('day').toISOString();
        params.endDate = values.dateRange[1]?.endOf('day').toISOString();
      }

      return params;
    },
    [form],
  );

  const loadLogs = React.useCallback(
    async (page: number, pageSize: number) => {
      setLoading(true);
      try {
        const result = await fetchAuditLogs(buildQueryParams(page, pageSize));
        setLogs(result.items);
        setPagination({
          page: result.page,
          pageSize: result.pageSize,
          total: result.total,
        });
      } catch (error) {
        message.error(extractErrorMessage(error) || '获取登录日志失败');
      } finally {
        setLoading(false);
      }
    },
    [buildQueryParams],
  );

  React.useEffect(() => {
    loadLogs(1, DEFAULT_PAGE_SIZE);
  }, [loadLogs]);

  const handleFilter = async () => {
    await loadLogs(1, pagination.pageSize);
  };

  const handleReset = async () => {
    form.resetFields();
    await loadLogs(1, DEFAULT_PAGE_SIZE);
  };

  const handleTableChange = (next: TablePaginationConfig) => {
    const nextPage = next.current ?? 1;
    const nextSize = next.pageSize ?? DEFAULT_PAGE_SIZE;
    loadLogs(nextPage, nextSize);
  };

  return (
    <div style={{ padding: 24 }}>
      <Card
        title="登录审计日志"
        extra={
          <Typography.Text type="secondary">管理员可按条件检索最近6个月记录</Typography.Text>
        }
      >
        <Form form={form} layout="inline" onFinish={handleFilter} style={{ marginBottom: 16 }}>
          <Form.Item name="dateRange" label="时间范围">
            <RangePicker allowEmpty={[true, true]} />
          </Form.Item>
          <Form.Item name="username" label="用户名">
            <Input placeholder="输入用户名" allowClear style={{ width: 200 }} />
          </Form.Item>
          <Form.Item name="action" label="操作类型">
            <Select
              allowClear
              placeholder="全部"
              options={[
                { label: '登录成功', value: 'LOGIN_SUCCESS' },
                { label: '登录失败', value: 'LOGIN_FAILED' },
              ]}
              style={{ width: 160 }}
            />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" loading={loading}>
                查询
              </Button>
              <Button onClick={handleReset}>重置</Button>
            </Space>
          </Form.Item>
        </Form>

        <Table<AuditLogListItem>
          rowKey="id"
          loading={loading}
          dataSource={logs}
          onChange={handleTableChange}
          pagination={{
            current: pagination.page,
            pageSize: pagination.pageSize,
            total: pagination.total,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
          }}
          columns={[
            {
              title: '操作时间',
              dataIndex: 'createdAt',
              key: 'createdAt',
              render: (value: string) => dayjs(value).format('YYYY-MM-DD HH:mm:ss'),
            },
            {
              title: '用户名',
              dataIndex: 'username',
              key: 'username',
              render: (value: string | null) => value || '-',
            },
            {
              title: '操作类型',
              dataIndex: 'action',
              key: 'action',
              render: (action: string) => {
                const meta = ACTION_LABELS[action];
                if (!meta) {
                  return action;
                }
                return <Tag color={meta.color}>{meta.label}</Tag>;
              },
            },
            {
              title: 'IP 地址',
              dataIndex: 'ipAddress',
              key: 'ipAddress',
              render: (value: string | null) => value || '-',
            },
            {
              title: 'User-Agent',
              dataIndex: 'userAgent',
              key: 'userAgent',
              ellipsis: true,
              render: (value: string | null) => value || '-',
            },
          ]}
        />
      </Card>
    </div>
  );
};

export default AuditLogPage;
