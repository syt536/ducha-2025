import { act, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import UnitSelector from './UnitSelector';
import { useOrganizationStore } from '../../../stores/organization.store';
import { useAuthStore } from '../../../stores/auth.store';
import { OrganizationType, OrgStatus, UserRole } from '@minyisuqiu/shared';
import type { OrganizationTreeNode } from '../../../services/organization';
import type { TreeSelectProps } from 'antd/es/tree-select';

vi.mock('antd', async () => {
  const actual = await vi.importActual<typeof import('antd')>('antd');
  const renderNodes = (treeData?: NonNullable<TreeSelectProps<string>['treeData']>) =>
    treeData?.map((node) => (
      <div key={String(node.key)}>
        {node.title}
        {node.children && <div>{renderNodes(node.children)}</div>}
      </div>
    ));
  const MockTreeSelect: React.FC<TreeSelectProps<string>> = ({ treeData }) => (
    <div data-testid="mock-tree-select">{renderNodes(treeData)}</div>
  );
  return { ...actual, TreeSelect: MockTreeSelect };
});

const organizationStoreState = {
  tree: [] as OrganizationTreeNode[],
  loading: false,
  error: null as string | null,
  selectedId: null as string | null,
  expandedKeys: [] as string[],
  fetchTree: vi.fn(),
  refreshTree: vi.fn(),
  setSelectedId: vi.fn(),
  setExpandedKeys: vi.fn(),
};

vi.mock('../../../stores/organization.store', () => {
  const useOrganizationStoreMock = <T,>(selector?: (state: typeof organizationStoreState) => T): T =>
    selector ? selector(organizationStoreState) : (organizationStoreState as unknown as T);

  (useOrganizationStoreMock as any).setState = (partial: any) => {
    const nextState = typeof partial === 'function' ? partial(organizationStoreState) : partial;
    Object.assign(organizationStoreState, nextState);
  };

  return { useOrganizationStore: useOrganizationStoreMock };
});

const baseTree: OrganizationTreeNode[] = [
  {
    id: 'org-root',
    name: '市局',
    code: '001',
    type: OrganizationType.CITY,
    status: OrgStatus.ACTIVE,
    parentId: null,
    policeCount: null,
    sortOrder: 0,
    createdAt: '',
    updatedAt: '',
    children: [
      {
        id: 'org-child',
        name: '分县局A',
        code: '002',
        type: OrganizationType.DISTRICT,
        status: OrgStatus.ACTIVE,
        parentId: 'org-root',
        policeCount: null,
        sortOrder: 0,
        createdAt: '',
        updatedAt: '',
        children: [],
      },
    ],
  },
  {
    id: 'org-other',
    name: '交警支队',
    code: '003',
    type: OrganizationType.TRAFFIC,
    status: OrgStatus.ACTIVE,
    parentId: null,
    policeCount: null,
    sortOrder: 1,
    createdAt: '',
    updatedAt: '',
    children: [],
  },
];

const setupStore = () => {
  act(() => {
    useOrganizationStore.setState({
      tree: baseTree,
      loading: false,
      error: null,
      selectedId: null,
      expandedKeys: [],
    });
  });
};

describe('UnitSelector', () => {
  beforeEach(() => {
    setupStore();
  });

  afterEach(() => {
    useAuthStore.setState({ user: null });
  });

  it('shows all organizations for system admin', async () => {
    useAuthStore.setState({
      user: { userId: '1', organizationId: 'org-root', role: UserRole.SYSTEM_ADMIN },
    });

    await act(async () => {
      render(<UnitSelector />);
    });
    expect(screen.getByText('市局')).toBeInTheDocument();
    expect(screen.getByText('分县局A')).toBeInTheDocument();
    expect(screen.getByText('交警支队')).toBeInTheDocument();
  });

  it('limits district admin to own subtree', async () => {
    useAuthStore.setState({
      user: { userId: '2', organizationId: 'org-child', role: UserRole.DISTRICT_ADMIN },
    });

    await act(async () => {
      render(<UnitSelector />);
    });
    expect(screen.getByText('分县局A')).toBeInTheDocument();
    expect(screen.queryByText('交警支队')).not.toBeInTheDocument();
  });

  it('marks recommended organization with star prefix when provided', async () => {
    useAuthStore.setState({
      user: { userId: '1', organizationId: 'org-root', role: UserRole.SYSTEM_ADMIN },
    });

    await act(async () => {
      render(<UnitSelector recommendedOrgId="org-child" />);
    });

    expect(screen.getByText('⭐ 推荐 分县局A')).toBeInTheDocument();
  });
});
