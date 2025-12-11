import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import OrganizationForm from './OrganizationForm';
import { OrganizationType, OrgStatus } from '@minyisuqiu/shared';
import type { OrganizationTreeNode } from '../../../services/organization';

vi.mock('../../../services/organization', () => ({
  createOrganization: vi.fn().mockResolvedValue({ id: '1', name: 'Test', code: 'TEST01' }),
  updateOrganization: vi.fn().mockResolvedValue({ id: '1', name: 'Updated', code: 'TEST01' }),
}));

vi.mock('antd', async () => {
  const actual = await vi.importActual('antd');
  return {
    ...actual,
    message: {
      success: vi.fn(),
      error: vi.fn(),
    },
  };
});

const mockTreeData: OrganizationTreeNode[] = [
  {
    id: '1',
    name: '市局',
    code: 'AS001',
    type: OrganizationType.CITY,
    status: OrgStatus.ACTIVE,
    parentId: null,
    policeCount: null,
    sortOrder: 0,
    createdAt: '2024-01-01',
    updatedAt: '2024-01-01',
    children: [],
  },
];

describe('OrganizationForm', () => {
  const defaultProps = {
    visible: true,
    editingOrg: null,
    treeData: mockTreeData,
    onClose: vi.fn(),
    onSuccess: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders create form title', () => {
    render(<OrganizationForm {...defaultProps} />);
    expect(screen.getByText('新建部门')).toBeInTheDocument();
  });

  it('renders edit form title when editing', () => {
    const editingOrg = mockTreeData[0];
    render(<OrganizationForm {...defaultProps} editingOrg={editingOrg} />);
    expect(screen.getByText('编辑部门')).toBeInTheDocument();
  });

  it('renders modal wrapper', () => {
    const { baseElement } = render(<OrganizationForm {...defaultProps} />);
    expect(baseElement.querySelector('.ant-modal')).toBeTruthy();
  });
});
