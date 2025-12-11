import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi, type MockedFunction } from 'vitest';
import { message, Modal } from 'antd';
import ComplaintCreatePage from './ComplaintCreatePage';
import { createComplaint } from '../../services/complaint';
import { useAuthStore } from '../../stores/auth.store';
import { useComplaintStore, buildDraftKey } from '../../stores/complaint.store';
import { ComplaintChannel, ComplaintCategory } from '@minyisuqiu/shared';

vi.mock('../../services/complaint', () => ({
  createComplaint: vi.fn(),
  fetchComplaints: vi.fn(),
  fetchComplaintDetail: vi.fn(),
}));

// Mock child components to avoid Ant Design rendering issues in jsdom
vi.mock('./components', () => ({
  ComplaintChannelTabs: ({ value, onChange }: any) => (
    <div data-testid="channel-tabs">
      <button role="tab" aria-selected={value === 'PHONE'} onClick={() => onChange('PHONE')}>来电</button>
      <button role="tab" aria-selected={value === 'LETTER'} onClick={() => onChange('LETTER')}>来信</button>
      <button role="tab" aria-selected={value === 'VISIT'} onClick={() => onChange('VISIT')}>来访</button>
      <button role="tab" aria-selected={value === 'ONLINE'} onClick={() => onChange('ONLINE')}>网络</button>
    </div>
  ),
  ComplainerInfoSection: () => (
    <div data-testid="complainer-info">
      <label htmlFor="complainantName">姓名</label>
      <input id="complainantName" name="complainantName" />
    </div>
  ),
  ComplaintContentSection: () => (
    <div data-testid="complaint-content">
      <label htmlFor="content">投诉详情</label>
      <textarea id="content" name="content" />
      <label htmlFor="category">请选择投诉类别</label>
      <select id="category" name="category">
        <option value="">请选择投诉类别</option>
        <option value="TRAFFIC">交通管理</option>
      </select>
    </div>
  ),
  ComplaintMetaCard: ({ channel }: any) => (
    <div data-testid="meta-card">
      <span>分类信息</span>
      <span>{channel === 'PHONE' ? '来电' : channel === 'LETTER' ? '来信' : channel}</span>
    </div>
  ),
}));

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockedCreateComplaint = createComplaint as MockedFunction<typeof createComplaint>;

describe('ComplaintCreatePage', () => {
  beforeEach(() => {
    mockedCreateComplaint.mockReset();
    mockNavigate.mockReset();
    vi.spyOn(message, 'success').mockReturnValue(undefined as any);
    vi.spyOn(message, 'error').mockReturnValue(undefined as any);
    useAuthStore.setState({
      token: 'test-token',
      user: { userId: 'tester', organizationId: 'org-city', role: 'CITY_ADMIN' },
      isHydrated: true,
      lastActivityAt: Date.now(),
      persistStrategy: 'local',
      setToken: vi.fn(),
      setUser: vi.fn(),
      logout: vi.fn(),
      hydrate: vi.fn(),
      updateLastActivity: vi.fn(),
      extendSession: vi.fn(),
      checkSessionValidity: vi.fn(),
      handleUnauthorized: vi.fn(),
    });
    const complaintStore = useComplaintStore.getState();
    complaintStore.clearAllDrafts();
    localStorage.clear();
  });

  it('renders default channel tab and switches channel value when selecting', () => {
    render(<ComplaintCreatePage />);
    const phoneTab = screen.getByRole('tab', { name: '来电' });
    expect(phoneTab).toHaveAttribute('aria-selected', 'true');

    const letterTab = screen.getByRole('tab', { name: '来信' });
    fireEvent.click(letterTab);

    // After clicking letter tab, meta card should show "来信"
    const metaCard = screen.getByTestId('meta-card');
    expect(metaCard.textContent).toContain('来信');
  });

  it('renders all main sections', () => {
    render(<ComplaintCreatePage />);

    // Verify all sections render
    expect(screen.getByTestId('channel-tabs')).toBeInTheDocument();
    expect(screen.getByTestId('complainer-info')).toBeInTheDocument();
    expect(screen.getByTestId('complaint-content')).toBeInTheDocument();
    expect(screen.getByTestId('meta-card')).toBeInTheDocument();
    // Ant Design buttons may have spaces between characters
    expect(screen.getByRole('button', { name: /保\s*存/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /重\s*置/ })).toBeInTheDocument();
  });

  it('detects draft from localStorage and shows confirm modal', async () => {
    const complaintStore = useComplaintStore.getState();
    const key = buildDraftKey('tester', ComplaintChannel.PHONE);
    complaintStore.saveDraft(key, ComplaintChannel.PHONE, {
      complainantName: '李四',
      content: '之前保存的投诉详情',
      category: ComplaintCategory.NOISE,
    });

    const modalSpy = vi
      .spyOn(Modal, 'confirm')
      .mockImplementation(({ onOk }) => {
        onOk?.();
        return {} as any;
      });

    render(<ComplaintCreatePage />);

    await waitFor(() => expect(modalSpy).toHaveBeenCalled());
    modalSpy.mockRestore();
  });
});
