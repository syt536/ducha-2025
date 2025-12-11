import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Badge, Button, Card, Space, Tabs, Typography, Tag, message } from 'antd';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons';
import type { TabsProps } from 'antd';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useComplaintStore, type ComplaintTabType } from '../../stores/complaint.store';
import { useAuthStore } from '../../stores/auth.store';
import {
  ComplaintTable,
  ComplaintFilterPanel,
  STATUS_OPTIONS,
  CATEGORY_OPTIONS,
  CHANNEL_OPTIONS,
  DispatchModal,
} from './components';
import type {
  ComplaintFilters,
  ComplaintQueryParams,
  ComplaintSortField,
  ComplaintSortOrder,
} from '@minyisuqiu/shared';
import { UserRole, ComplaintStatus } from '@minyisuqiu/shared';
import { ComplaintDetailDrawer } from './ComplaintDetailDrawer';
import './ComplaintListPage.css';

const { Title } = Typography;

/**
 * 投诉列表页面
 *
 * AC1: 投诉列表表格呈现与默认排序
 * AC2: 高级筛选功能与条件组合
 * AC3: 数据隔离与权限控制
 * AC4: 列表交互与响应性能
 */
export const ComplaintListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(null);
  const [selectedComplaintIds, setSelectedComplaintIds] = useState<string[]>([]);
  const [dispatchModalVisible, setDispatchModalVisible] = useState(false);

  const {
    complaints,
    total,
    page,
    pageSize,
    loading,
    filters,
    sortBy,
    sortOrder,
    activeTab,
    slaCounts,
    fetchComplaintList,
    fetchSlaCounts,
    setActiveTab,
    setFilters,
    setPage,
    setPageSize,
    setSort,
    resetFilters,
  } = useComplaintStore();
  const keywordDebounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 市局用户可见新建按钮
  const canCreateComplaint =
    user?.role === UserRole.CITY_ADMIN || user?.role === UserRole.CITY_OPERATOR;
  const canDispatchComplaint = canCreateComplaint;

  const triggerFetch = useCallback(
    (params: ComplaintQueryParams, options?: { debounce?: boolean }) => {
      if (options?.debounce) {
        if (keywordDebounceTimer.current) {
          clearTimeout(keywordDebounceTimer.current);
        }
        keywordDebounceTimer.current = setTimeout(() => {
          fetchComplaintList(params);
        }, 300);
      } else {
        if (keywordDebounceTimer.current) {
          clearTimeout(keywordDebounceTimer.current);
          keywordDebounceTimer.current = null;
        }
        fetchComplaintList(params);
      }
    },
    [fetchComplaintList],
  );

  useEffect(() => {
    return () => {
      if (keywordDebounceTimer.current) {
        clearTimeout(keywordDebounceTimer.current);
      }
    };
  }, []);

  // 初始化:从 URL 读取筛选条件
  useEffect(() => {
    const urlFilters = {
      status: searchParams.get('status') as any,
      category: searchParams.get('category') as any,
      channel: searchParams.get('channel') as any,
      keyword: searchParams.get('keyword') || undefined,
      startDate: searchParams.get('startDate') || undefined,
      endDate: searchParams.get('endDate') || undefined,
      organizationId: searchParams.get('organizationId') || undefined,
    };
    const urlSortBy = (searchParams.get('sortBy') as ComplaintSortField) || 'createdAt';
    const urlSortOrder = (searchParams.get('sortOrder') as ComplaintSortOrder) || 'desc';

    // 清理空值
    Object.keys(urlFilters).forEach((key) => {
      if (!urlFilters[key as keyof typeof urlFilters]) {
        delete urlFilters[key as keyof typeof urlFilters];
      }
    });

    setFilters(urlFilters);
    setSort(urlSortBy, urlSortOrder);
    triggerFetch({
      page: Number(searchParams.get('page')) || 1,
      pageSize: Number(searchParams.get('pageSize')) || 20,
      ...urlFilters,
      sortBy: urlSortBy,
      sortOrder: urlSortOrder,
    });

    // 加载SLA状态统计
    fetchSlaCounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 筛选条件变更时更新 URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (page) params.set('page', String(page));
    if (pageSize) params.set('pageSize', String(pageSize));
    if (filters.status) params.set('status', filters.status);
    if (filters.category) params.set('category', filters.category);
    if (filters.channel) params.set('channel', filters.channel);
    if (filters.keyword) params.set('keyword', filters.keyword);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    if (filters.organizationId) params.set('organizationId', filters.organizationId);
    if (sortBy) params.set('sortBy', sortBy);
    if (sortOrder) params.set('sortOrder', sortOrder);

    setSearchParams(params, { replace: true });
  }, [filters, page, pageSize, sortBy, sortOrder, setSearchParams]);

  const handleFilterChange = (
    newFilters: ComplaintFilters,
    options?: { debounce?: boolean },
  ) => {
    const normalized: ComplaintFilters = { ...newFilters };
    Object.keys(normalized).forEach((key) => {
      if (normalized[key as keyof ComplaintFilters] === undefined) {
        delete normalized[key as keyof ComplaintFilters];
      }
    });
    setFilters(normalized);
    triggerFetch({ ...normalized, page: 1 }, options);
  };

  const handleFilterReset = () => {
    resetFilters();
    triggerFetch({ page: 1 });
  };

  const handleKeywordChange = (keyword?: string) => {
    handleFilterChange(
      {
        ...filters,
        keyword: keyword || undefined,
      },
      { debounce: true },
    );
  };

  const handlePageChange = (newPage: number, newPageSize?: number) => {
    if (newPageSize && newPageSize !== pageSize) {
      setPageSize(newPageSize);
      triggerFetch({ page: 1, pageSize: newPageSize });
    } else {
      setPage(newPage);
      triggerFetch({ page: newPage });
    }
  };

  const handleSortChange = (nextSortBy?: ComplaintSortField, nextSortOrder?: ComplaintSortOrder) => {
    setSort(nextSortBy, nextSortOrder);
    triggerFetch({
      page: 1,
      sortBy: nextSortBy ?? 'createdAt',
      sortOrder: nextSortOrder ?? 'desc',
    });
  };

  const refreshComplaintList = useCallback(() => {
    const query: ComplaintQueryParams = {
      page,
      pageSize,
      sortBy: sortBy ?? 'createdAt',
      sortOrder: sortOrder ?? 'desc',
      ...filters,
    };
    triggerFetch(query);
  }, [filters, page, pageSize, sortBy, sortOrder, triggerFetch]);

  // AC6: SLA状态动态更新机制 - 每5分钟自动刷新列表数据
  useEffect(() => {
    const AUTO_REFRESH_INTERVAL = 5 * 60 * 1000; // 5分钟
    const intervalId = setInterval(() => {
      refreshComplaintList();
    }, AUTO_REFRESH_INTERVAL);

    return () => clearInterval(intervalId);
  }, [refreshComplaintList]);

  const handleViewComplaint = (complaintId: string) => {
    setSelectedComplaintId(complaintId);
  };

  const handleDrawerClose = () => {
    setSelectedComplaintId(null);
  };

  const handleSelectionChange = (ids: string[]) => {
    setSelectedComplaintIds(ids);
  };

  const handleOpenDispatchModal = () => {
    if (selectedComplaintIds.length === 0) return;
    if (!allAccepted) {
      message.warning('只能派发已受理的投诉');
      return;
    }
    setDispatchModalVisible(true);
  };

  const handleCloseDispatchModal = () => {
    setDispatchModalVisible(false);
  };

  const selectedComplaints = useMemo(
    () => complaints.filter((c) => selectedComplaintIds.includes(c.id)),
    [complaints, selectedComplaintIds],
  );

  const allAccepted = useMemo(() => {
    if (selectedComplaints.length === 0) return false;
    return selectedComplaints.every((complaint) => complaint.status === ComplaintStatus.ACCEPTED);
  }, [selectedComplaints]);

  const handleDispatchSuccess = useCallback(() => {
    setDispatchModalVisible(false);
    setSelectedComplaintIds([]);
    refreshComplaintList();
  }, [refreshComplaintList]);

  const activeFilterTags = useMemo(() => {
    const tags: {
      key: string;
      label: string;
      value: string;
      removeKey: keyof ComplaintFilters | 'dateRange';
    }[] = [];

    if (filters.keyword) {
      tags.push({ key: 'keyword', label: '关键词', value: filters.keyword, removeKey: 'keyword' });
    }
    if (filters.status) {
      const label = STATUS_OPTIONS.find((option) => option.value === filters.status)?.label ?? filters.status;
      tags.push({ key: 'status', label: '状态', value: label, removeKey: 'status' });
    }
    if (filters.category) {
      const label =
        CATEGORY_OPTIONS.find((option) => option.value === filters.category)?.label ?? filters.category;
      tags.push({ key: 'category', label: '类别', value: label, removeKey: 'category' });
    }
    if (filters.channel) {
      const label =
        CHANNEL_OPTIONS.find((option) => option.value === filters.channel)?.label ?? filters.channel;
      tags.push({ key: 'channel', label: '渠道', value: label, removeKey: 'channel' });
    }
    if (filters.organizationId) {
      tags.push({
        key: 'organizationId',
        label: '责任单位',
        value: filters.organizationId,
        removeKey: 'organizationId',
      });
    }
    if (filters.startDate || filters.endDate) {
      const start = filters.startDate ?? '不限';
      const end = filters.endDate ?? '不限';
      tags.push({
        key: 'dateRange',
        label: '登记时间',
        value: `${start} ~ ${end}`,
        removeKey: 'dateRange',
      });
    }
    return tags;
  }, [filters]);

  const handleRemoveFilter = (key: keyof ComplaintFilters | 'dateRange') => {
    if (key === 'dateRange') {
      handleFilterChange({
        ...filters,
        startDate: undefined,
        endDate: undefined,
      });
      return;
    }
    const nextFilters = { ...filters };
    delete nextFilters[key];
    handleFilterChange(nextFilters);
  };

  // Tab切换处理
  const handleTabChange = (key: string) => {
    setActiveTab(key as ComplaintTabType);
    triggerFetch({ page: 1 });
    fetchSlaCounts();
  };

  // Tab项定义
  const tabItems: TabsProps['items'] = [
    {
      key: 'all',
      label: '全部',
    },
    {
      key: 'pending',
      label: '待办',
    },
    {
      key: 'warning',
      label: (
        <Badge count={slaCounts.warning} color="orange" offset={[10, 0]} size="small">
          即将超期
        </Badge>
      ),
    },
    {
      key: 'overdue',
      label: (
        <Badge count={slaCounts.overdue} color="red" offset={[10, 0]} size="small">
          已超期
        </Badge>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {/* 页面标题 + 操作按钮 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={3} style={{ margin: 0 }}>
              投诉管理
            </Title>
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={refreshComplaintList}
                loading={loading}
              >
                刷新
              </Button>
              {canCreateComplaint && (
                <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/complaints/create')}>
                  新建投诉
                </Button>
              )}
            </Space>
          </div>

          {/* Tab切换 */}
          <Tabs
            activeKey={activeTab}
            items={tabItems}
            onChange={handleTabChange}
            style={{ marginBottom: 0 }}
          />

          {/* SLA状态提示 */}
          {activeTab === 'warning' && slaCounts.warning > 0 && (
            <Alert
              type="warning"
              message={`即将超期 ${slaCounts.warning} 件投诉，请优先处理`}
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}
          {activeTab === 'overdue' && slaCounts.overdue > 0 && (
            <Alert
              type="error"
              message={`已超期 ${slaCounts.overdue} 件投诉，请立即处理`}
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}

          {/* 筛选面板 */}
          <ComplaintFilterPanel
            filters={filters}
            userRole={user?.role}
            onFilterChange={handleFilterChange}
            onKeywordChange={handleKeywordChange}
            onReset={handleFilterReset}
          />

          {activeFilterTags.length > 0 && (
            <div className="complaint-active-filters" data-testid="active-filter-tags">
              {activeFilterTags.map((tag) => (
                <Tag
                  data-testid={`filter-tag-${tag.key}`}
                  color="blue"
                  key={tag.key}
                  closable
                  onClose={(e) => {
                    e.preventDefault();
                    handleRemoveFilter(tag.removeKey);
                  }}
                >
                  {tag.label}: {tag.value}
                </Tag>
              ))}
            </div>
          )}

          {canDispatchComplaint && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="primary"
                disabled={selectedComplaintIds.length === 0 || !allAccepted}
                onClick={handleOpenDispatchModal}
              >
                派发 ({selectedComplaintIds.length})
              </Button>
            </div>
          )}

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
            selectedRowKeys={selectedComplaintIds}
            onSelectionChange={handleSelectionChange}
          />
        </Space>
      </Card>

      {/* 投诉详情抽屉 */}
      <ComplaintDetailDrawer
        complaintId={selectedComplaintId}
        onClose={handleDrawerClose}
        onRefresh={refreshComplaintList}
      />
      {dispatchModalVisible && selectedComplaints.length > 0 && (
        <DispatchModal
          visible={dispatchModalVisible}
          complaintIds={selectedComplaintIds}
          complaints={selectedComplaints}
          onClose={handleCloseDispatchModal}
          onSuccess={handleDispatchSuccess}
        />
      )}
    </div>
  );
};
