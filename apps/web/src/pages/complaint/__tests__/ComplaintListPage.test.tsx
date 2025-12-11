import { MemoryRouter } from 'react-router-dom';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, type MockedFunction } from 'vitest';
import { UserRole, SlaStatus } from '@minyisuqiu/shared';
import { ComplaintListPage } from '../ComplaintListPage';
import { useComplaintStore } from '../../../stores/complaint.store';
import { useAuthStore } from '../../../stores/auth.store';
import { fetchComplaints, getSlaStatusCounts } from '../../../services/complaint';

vi.mock('../../../services/complaint', () => ({
  fetchComplaints: vi.fn(),
  createComplaint: vi.fn(),
  fetchComplaintDetail: vi.fn(),
  getSlaStatusCounts: vi.fn(),
}));

const fetchComplaintsMock = fetchComplaints as MockedFunction<typeof fetchComplaints>;
const getSlaStatusCountsMock = getSlaStatusCounts as MockedFunction<typeof getSlaStatusCounts>;

vi.mock('../components/filter/ComplaintFilterPanel', () => {
  const STATUS_OPTIONS = [{ label: '已登记', value: 'REGISTERED' }];
  const CATEGORY_OPTIONS = [{ label: '交通管理', value: 'TRAFFIC' }];
  const CHANNEL_OPTIONS = [{ label: '来电', value: 'PHONE' }];
  return {
    STATUS_OPTIONS,
    CATEGORY_OPTIONS,
    CHANNEL_OPTIONS,
    ComplaintFilterPanel: ({
      filters,
      userRole,
      onFilterChange,
      onKeywordChange,
      onReset,
    }: any) => (
      <div data-testid="filter-panel">
        <span data-testid="filter-user-role">{userRole}</span>
        <button type="button" onClick={() => onFilterChange({ ...filters, status: 'REGISTERED' })}>
          apply-filter
        </button>
        <button type="button" onClick={onReset}>
          reset-filter
        </button>
        <button type="button" onClick={() => onKeywordChange?.('TS2025')}>
          type-keyword
        </button>
      </div>
    ),
  };
});

vi.mock('../components/table/ComplaintTable', () => ({
  ComplaintTable: ({
    dataSource,
    onPaginate,
    onSortChange,
    onViewComplaint,
    onSelectionChange,
  }: any) => (
    <div data-testid="complaint-table">
      <span data-testid="row-count">{dataSource.length}</span>
      {dataSource.length === 0 && <p>暂无投诉数据</p>}
      <button type="button" onClick={() => onPaginate(2)}>
        next-page
      </button>
      <button type="button" onClick={() => onPaginate(1, 50)}>
        change-page-size
      </button>
      <button type="button" onClick={() => onSortChange('complaintNo', 'asc')}>
        sort-by-no
      </button>
      <button
        type="button"
        onClick={() =>
          onViewComplaint((dataSource[0] && dataSource[0].id) || 'fallback-id')
        }
      >
        view-detail
      </button>
      <button
        type="button"
        onClick={() =>
          onSelectionChange?.(
            dataSource[0]?.id ? [dataSource[0].id] : [],
          )
        }
      >
        select-first
      </button>
      <button
        type="button"
        onClick={() =>
          onSelectionChange?.(dataSource.map((item: any) => item.id))
        }
      >
        select-all
      </button>
    </div>
  ),
}));

vi.mock('../components/modal/DispatchModal', () => ({
  DispatchModal: ({
    complaintIds,
    onSuccess,
  }: {
    complaintIds: string[];
    onSuccess: () => void;
  }) => (
    <div data-testid="dispatch-modal">
      <span data-testid="dispatch-modal-count">{complaintIds.length}</span>
      <button type="button" onClick={onSuccess}>
        complete-dispatch
      </button>
    </div>
  ),
}));

vi.mock('../ComplaintDetailDrawer', () => ({
  ComplaintDetailDrawer: () => null,
}));

const renderPage = (initialEntry = '/complaints') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ComplaintListPage />
    </MemoryRouter>,
  );

const resetAuthStore = (role: UserRole = UserRole.CITY_ADMIN) => {
  useAuthStore.setState((state) => ({
    ...state,
    user: {
      userId: 'user-1',
      organizationId: 'org-1',
      role,
    },
  }));
};

const resetComplaintStore = () => {
  useComplaintStore.setState({
    complaints: [],
    total: 0,
    page: 1,
    pageSize: 20,
    totalPages: 0,
    filters: {},
    loading: false,
    error: null,
    sortBy: 'createdAt',
    sortOrder: 'desc',
    activeTab: 'all',
    slaCounts: { warning: 0, overdue: 0, normal: 0, completed: 0 },
    slaCountsLoading: false,
  });
};

describe('ComplaintListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchComplaintsMock.mockReset();
    getSlaStatusCountsMock.mockReset();
    getSlaStatusCountsMock.mockResolvedValue({
      warning: 3,
      overdue: 2,
      normal: 10,
      completed: 5,
    });
    resetComplaintStore();
    resetAuthStore();
    vi.useRealTimers();
  });

  it('loads complaints using URL query params and shows create button for city roles', async () => {
    const mockResponse = {
      items: [
        { id: '1', complaintNo: 'TS202512030001', complainantName: '张三', status: 'REGISTERED' },
        { id: '2', complaintNo: 'TS202512030002', complainantName: '李四', status: 'REGISTERED' },
      ],
      total: 2,
      page: 2,
      pageSize: 10,
      totalPages: 1,
    };
    fetchComplaintsMock.mockResolvedValue(mockResponse);

    renderPage('/complaints?page=2&pageSize=10&status=REGISTERED');

    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());
    expect(fetchComplaintsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 2,
        pageSize: 10,
        status: 'REGISTERED',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      }),
    );

    await waitFor(() => expect(screen.getByTestId('row-count').textContent).toBe('2'));
    const createButton = await screen.findByText('新建投诉');
    expect(createButton).toBeInTheDocument();
  });

  it('applies filters and resets to reload the list', async () => {
    fetchComplaintsMock.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });
    renderPage();

    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());
    fetchComplaintsMock.mockClear();

    fireEvent.click(screen.getByText('apply-filter'));
    await waitFor(() =>
      expect(fetchComplaintsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          status: 'REGISTERED',
        }),
      ),
    );
    expect(useComplaintStore.getState().filters.status).toBe('REGISTERED');

    fetchComplaintsMock.mockClear();
    fireEvent.click(screen.getByText('reset-filter'));
    await waitFor(() =>
      expect(fetchComplaintsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
        }),
      ),
    );
    expect(useComplaintStore.getState().filters).toEqual({});
  });

  it('handles pagination and page size changes', async () => {
    fetchComplaintsMock.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });
    renderPage();
    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());

    fetchComplaintsMock.mockClear();
    fireEvent.click(screen.getByText('next-page'));
    await waitFor(() =>
      expect(fetchComplaintsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
        }),
      ),
    );
    fetchComplaintsMock.mockClear();

    fireEvent.click(screen.getByText('change-page-size'));
    await waitFor(() =>
      expect(fetchComplaintsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 50,
        }),
      ),
    );
  });

  it('shows active filter tags and allows removing them', async () => {
    fetchComplaintsMock.mockResolvedValue({
      items: [{ id: 'complaint-1', complaintNo: 'TS', complainantName: '张三', status: 'REGISTERED' }],
      total: 1,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });
    renderPage('/complaints?keyword=TS&status=REGISTERED&startDate=2025-12-01&endDate=2025-12-02');

    await waitFor(() => {
      expect(screen.getByTestId('filter-tag-keyword')).toBeInTheDocument();
      expect(screen.getByTestId('filter-tag-status')).toBeInTheDocument();
      expect(screen.getByTestId('filter-tag-dateRange')).toBeInTheDocument();
    });
    fetchComplaintsMock.mockClear();
    const closeIcon = screen
      .getByTestId('filter-tag-keyword')
      .querySelector('.ant-tag-close-icon') as HTMLElement;
    fireEvent.click(closeIcon);
    await waitFor(() =>
      expect(fetchComplaintsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
        }),
      ),
    );
  });

  it('debounces keyword filtering to avoid rapid requests', async () => {
    fetchComplaintsMock.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });
    renderPage();
    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalledTimes(1));
    fetchComplaintsMock.mockClear();

    fireEvent.click(screen.getByText('type-keyword'));
    expect(fetchComplaintsMock).not.toHaveBeenCalled();

    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalledTimes(1), { timeout: 1500 });
  });

  it('forwards sorting interactions to the store and API', async () => {
    fetchComplaintsMock.mockResolvedValue({
      items: [{ id: 'complaint-1', complaintNo: 'TS', complainantName: '张三', status: 'REGISTERED' }],
      total: 1,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });
    renderPage();
    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());

    fetchComplaintsMock.mockClear();
    fireEvent.click(screen.getByText('sort-by-no'));
    await waitFor(() =>
      expect(fetchComplaintsMock).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          sortBy: 'complaintNo',
          sortOrder: 'asc',
        }),
      ),
    );
  });

  it('hides the create button for district users', () => {
    resetAuthStore(UserRole.DISTRICT_ADMIN);
    fetchComplaintsMock.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });

    renderPage();

    expect(screen.queryByRole('button', { name: '新建投诉' })).not.toBeInTheDocument();
  });

  it('displays empty state text when there are no complaints', async () => {
    fetchComplaintsMock.mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 20,
      totalPages: 0,
    });

    renderPage();

    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());
    expect(screen.getByText('暂无投诉数据')).toBeInTheDocument();
  });

  it('enables dispatch button only when selected complaints are accepted', async () => {
    fetchComplaintsMock.mockResolvedValue({
      items: [
        {
          id: 'complaint-1',
          complaintNo: 'TS01',
          complainantName: '张三',
          status: 'ACCEPTED',
        },
        {
          id: 'complaint-2',
          complaintNo: 'TS02',
          complainantName: '李四',
          status: 'REGISTERED',
        },
      ],
      total: 2,
      page: 1,
      pageSize: 20,
      totalPages: 1,
    });

    renderPage();
    await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());

    const dispatchButton = screen.getByRole('button', { name: /派发/ });
    expect(dispatchButton).toBeDisabled();

    fireEvent.click(screen.getByText('select-first'));
    await waitFor(() => expect(dispatchButton).not.toBeDisabled());
    expect(dispatchButton).toHaveTextContent('派发 (1)');

    fireEvent.click(screen.getByText('select-all'));
    await waitFor(() => expect(dispatchButton).toBeDisabled());

    fireEvent.click(screen.getByText('select-first'));
    await waitFor(() => expect(dispatchButton).not.toBeDisabled());
    fireEvent.click(dispatchButton);

    await waitFor(() =>
      expect(screen.getByTestId('dispatch-modal-count').textContent).toBe('1'),
    );

    fireEvent.click(screen.getByText('complete-dispatch'));
    await waitFor(() =>
      expect(screen.queryByTestId('dispatch-modal')).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(dispatchButton).toBeDisabled());
    expect(dispatchButton).toHaveTextContent('派发 (0)');
  });

  describe('SLA Tabs (AC1, AC7)', () => {
    it('AC1: renders 4 tabs with correct labels', async () => {
      fetchComplaintsMock.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
        totalPages: 0,
      });
      renderPage();

      await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());

      expect(screen.getByText('全部')).toBeInTheDocument();
      expect(screen.getByText('待办')).toBeInTheDocument();
      expect(screen.getByText('即将超期')).toBeInTheDocument();
      expect(screen.getByText('已超期')).toBeInTheDocument();
    });

    it('AC7: displays badge counts on tabs', async () => {
      getSlaStatusCountsMock.mockResolvedValue({
        warning: 5,
        overdue: 3,
        normal: 10,
        completed: 2,
      });

      fetchComplaintsMock.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
        totalPages: 0,
      });
      renderPage();

      await waitFor(() => expect(getSlaStatusCountsMock).toHaveBeenCalled());

      // Badge counts should be visible
      await waitFor(() => {
        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.getByText('3')).toBeInTheDocument();
      });
    });

    it('AC2: clicking "即将超期" tab triggers WARNING filter', async () => {
      fetchComplaintsMock.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
        totalPages: 0,
      });
      renderPage();
      await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());
      fetchComplaintsMock.mockClear();

      fireEvent.click(screen.getByText('即将超期'));

      await waitFor(() => {
        expect(useComplaintStore.getState().activeTab).toBe('warning');
        expect(useComplaintStore.getState().filters.slaStatus).toBe(SlaStatus.WARNING);
      });
    });

    it('AC3: clicking "已超期" tab triggers OVERDUE filter', async () => {
      fetchComplaintsMock.mockResolvedValue({
        items: [],
        total: 0,
        page: 1,
        pageSize: 20,
        totalPages: 0,
      });
      renderPage();
      await waitFor(() => expect(fetchComplaintsMock).toHaveBeenCalled());
      fetchComplaintsMock.mockClear();

      fireEvent.click(screen.getByText('已超期'));

      await waitFor(() => {
        expect(useComplaintStore.getState().activeTab).toBe('overdue');
        expect(useComplaintStore.getState().filters.slaStatus).toBe(SlaStatus.OVERDUE);
      });
    });
  });
});
