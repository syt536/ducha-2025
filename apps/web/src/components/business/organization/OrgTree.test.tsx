import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import OrgTree from './OrgTree';
import { OrganizationType, OrgStatus } from '@minyisuqiu/shared';
import type { OrganizationTreeNode } from '../../services/organization';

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
    children: [
      {
        id: '2',
        name: '铁东区分局',
        code: 'AS001-TD01',
        type: OrganizationType.DISTRICT,
        status: OrgStatus.ACTIVE,
        parentId: '1',
        policeCount: 50,
        sortOrder: 1,
        createdAt: '2024-01-01',
        updatedAt: '2024-01-01',
        children: [],
      },
    ],
  },
];

describe('OrgTree', () => {
  it('renders without crashing', () => {
    const { container } = render(<OrgTree data={mockTreeData} />);
    expect(container).toBeTruthy();
    expect(container.querySelector('.ant-tree')).toBeTruthy();
  });

  it('renders with empty data', () => {
    const { container } = render(<OrgTree data={[]} />);
    expect(container).toBeTruthy();
  });

  it('renders loading state', () => {
    const { container } = render(<OrgTree data={[]} loading={true} />);
    expect(container.querySelector('.ant-spin')).toBeTruthy();
  });

  it('accepts onSelect callback', () => {
    const onSelect = vi.fn();
    const { container } = render(<OrgTree data={mockTreeData} onSelect={onSelect} />);
    expect(container).toBeTruthy();
  });
});
