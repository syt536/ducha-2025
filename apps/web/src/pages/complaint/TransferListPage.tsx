/**
 * TransferListPage - 移交投诉列表页面
 *
 * Story 6.1: 移交部门办理流程
 * AC1: 工作台移交待办卡片
 * AC2: 移交投诉列表展示
 * AC3, AC4, AC5: 移交办理操作
 * AC6: 数据隔离 (仅显示本部门的移交投诉)
 * AC7: API 调用
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Space, Typography, message, Badge, Tabs } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import type { ComplaintQueryParams, ComplaintSortField, ComplaintSortOrder } from '@minyisuqiu/shared';
import { ComplaintStatus } from '@minyisuqiu/shared';
import { ComplaintTable } from './components';
import { ComplaintDetailDrawer } from './ComplaintDetailDrawer';
import {
  fetchTransferComplaints,
  getTransferPendingCount,
  startTransferProcessing,
} from '../../services/complaint';
import type { Complaint, ComplaintListResponse } from '@minyisuqiu/shared';

const { Title } = Typography;

type TransferTabType = 'pending' | 'processing' | 'completed';

export const TransferListPage: React.FC = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState<ComplaintSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<ComplaintSortOrder>('desc');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TransferTabType>('pending');
  const [pendingCount, setPendingCount] = useState(0);

  // 获取移交投诉列表
  const fetchList = useCallback(async (params?: Partial<ComplaintQueryParams>) => {
    setLoading(true);
    try {
      // 根据 Tab 过滤状态
      let statusFilter: string | undefined;
      switch (activeTab) {
        case 'pending':
          statusFilter = ComplaintStatus.TRANSFERRED;
          break;
        case 'processing':
          statusFilter = ComplaintStatus.TRANSFER_PROCESSING;
          break;
        case 'completed':
          statusFilter = ComplaintStatus.TRANSFER_COMPLETED;
          break;
      }

      const response: ComplaintListResponse = await fetchTransferComplaints({
        page: params?.page ?? page,
        pageSize: params?.pageSize ?? pageSize,
        sortBy: params?.sortBy ?? sortBy,
        sortOrder: params?.sortOrder ?? sortOrder,
        status: statusFilter as any,
      });

      setComplaints(response.items);
      setTotal(response.total);
      if (params?.page) setPage(params.page);
      if (params?.pageSize) setPageSize(params.pageSize);
    } catch {
      message.error('获取移交投诉列表失败');
    } finally {
      setLoading(false);
    }
  }, [activeTab, page, pageSize, sortBy, sortOrder]);

  // 获取待办数量
  const fetchPendingCount = useCallback(async () => {
    try {
      const { count } = await getTransferPendingCount();
      setPendingCount(count);
    } catch {
      // 静默失败
    }
  }, []);

  // 初始加载
  useEffect(() => {
    fetchList({ page: 1 });
    fetchPendingCount();
  }, [activeTab, fetchList, fetchPendingCount]);

  const handlePageChange = (newPage: number, newPageSize?: number) => {
    if (newPageSize && newPageSize !== pageSize) {
      fetchList({ page: 1, pageSize: newPageSize });
    } else {
      fetchList({ page: newPage });
    }
  };

  const handleSortChange = (nextSortBy?: ComplaintSortField, nextSortOrder?: ComplaintSortOrder) => {
    setSortBy(nextSortBy ?? 'createdAt');
    setSortOrder(nextSortOrder ?? 'desc');
    fetchList({
      page: 1,
      sortBy: nextSortBy ?? 'createdAt',
      sortOrder: nextSortOrder ?? 'desc',
    });
  };

  const handleViewComplaint = (complaintId: string) => {
    setSelectedComplaintId(complaintId);
  };

  const handleDrawerClose = () => {
    setSelectedComplaintId(null);
  };

  const handleRefresh = useCallback(() => {
    fetchList();
    fetchPendingCount();
  }, [fetchList, fetchPendingCount]);

  const handleTabChange = (key: string) => {
    setActiveTab(key as TransferTabType);
  };

  // AC4: 开始办理操作
  const handleStartProcessing = useCallback(async (complaintId: string) => {
    try {
      await startTransferProcessing(complaintId);
      message.success('已开始办理');
      handleRefresh();
    } catch (error) {
      message.error((error as Error).message || '开始办理失败');
    }
  }, [handleRefresh]);

  const tabItems = [
    {
      key: 'pending',
      label: (
        <Badge count={pendingCount} offset={[10, 0]} size="small">
          待办理
        </Badge>
      ),
    },
    {
      key: 'processing',
      label: '办理中',
    },
    {
      key: 'completed',
      label: '已完成',
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {/* 页面标题 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3} style={{ margin: 0 }}>
              移交投诉管理
            </Title>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleRefresh}
              loading={loading}
            >
              刷新
            </Button>
          </div>

          {/* Tab 切换 */}
          <Tabs
            activeKey={activeTab}
            items={tabItems}
            onChange={handleTabChange}
            style={{ marginBottom: 0 }}
          />

          {/* 投诉列表表格 */}
          <ComplaintTable
            dataSource={complaints}
            total={total}
            current={page}
            pageSize={pageSize}
            loading={loading}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onPaginate={handlePageChange}
            onSortChange={handleSortChange}
            onViewComplaint={handleViewComplaint}
            isTransferMode
            onStartTransferProcessing={
              activeTab === 'pending' ? handleStartProcessing : undefined
            }
          />
        </Space>
      </Card>

      {/* 投诉详情抽屉 */}
      <ComplaintDetailDrawer
        complaintId={selectedComplaintId}
        onClose={handleDrawerClose}
        onRefresh={handleRefresh}
      />
    </div>
  );
};
