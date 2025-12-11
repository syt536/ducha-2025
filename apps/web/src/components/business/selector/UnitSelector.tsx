import React, { useEffect, useMemo } from 'react';
import { TreeSelect } from 'antd';
import type { TreeSelectProps } from 'antd/es/tree-select';
import { useOrganizationStore } from '../../../stores/organization.store';
import { useAuthStore } from '../../../stores/auth.store';
import type { OrganizationTreeNode } from '../../../services/organization';
import { OrgStatus, OrganizationType, UserRole } from '@minyisuqiu/shared';

type TreeDataNode = NonNullable<TreeSelectProps<string>['treeData']>[number];

interface UnitSelectorProps {
  value?: string;
  onChange?: (value?: string) => void;
  disabled?: boolean;
  placeholder?: string;
  recommendedOrgId?: string | null;
  excludeTransferDept?: boolean;
}

function convertToTreeData(
  nodes: OrganizationTreeNode[],
  recommendedOrgId?: string | null,
): TreeDataNode[] {
  return nodes.map((node) => ({
    title:
      recommendedOrgId && node.id === recommendedOrgId
        ? `⭐ 推荐 ${node.name}`
        : node.name,
    value: node.id,
    key: node.id,
    children: convertToTreeData(node.children ?? [], recommendedOrgId),
    disabled: node.status === OrgStatus.DISABLED,
  }));
}

function findSubtree(nodes: OrganizationTreeNode[], targetId: string): OrganizationTreeNode | null {
  for (const node of nodes) {
    if (node.id === targetId) {
      return node;
    }
    const child = findSubtree(node.children ?? [], targetId);
    if (child) {
      return child;
    }
  }
  return null;
}

function filterOrganizations(
  nodes: OrganizationTreeNode[],
  excludeTransferDept: boolean,
): OrganizationTreeNode[] {
  if (!excludeTransferDept) {
    return nodes;
  }
  return nodes
    .filter((node) => node.type !== OrganizationType.TRANSFER)
    .map((node) => ({
      ...node,
      children: filterOrganizations(node.children ?? [], excludeTransferDept),
    }));
}

const UnitSelector: React.FC<UnitSelectorProps> = ({
  value,
  onChange,
  disabled = false,
  placeholder,
  recommendedOrgId,
  excludeTransferDept = false,
}) => {
  const { tree, loading, fetchTree } = useOrganizationStore((state) => ({
    tree: state.tree,
    loading: state.loading,
    fetchTree: state.fetchTree,
  }));
  const currentUser = useAuthStore((state) => state.user);

  useEffect(() => {
    if (tree.length === 0 && !loading) {
      fetchTree().catch(() => undefined);
    }
  }, [tree.length, loading, fetchTree]);

  const accessibleTree = useMemo(() => {
    if (!currentUser) {
      return tree;
    }

    if (currentUser.role === UserRole.DISTRICT_ADMIN) {
      const subtree = findSubtree(tree, currentUser.organizationId);
      return subtree ? [subtree] : [];
    }

    return tree;
  }, [tree, currentUser]);

  const filteredTree = useMemo(
    () => filterOrganizations(accessibleTree, excludeTransferDept),
    [accessibleTree, excludeTransferDept],
  );

  const treeData = useMemo(
    () => convertToTreeData(filteredTree, recommendedOrgId),
    [filteredTree, recommendedOrgId],
  );

  return (
    <TreeSelect
      style={{ width: '100%' }}
      value={value}
      onChange={(val) => onChange?.(typeof val === 'string' ? val : undefined)}
      treeData={treeData}
      treeDefaultExpandAll
      showSearch
      placeholder={placeholder ?? '请选择所属单位'}
      loading={loading && treeData.length === 0}
      disabled={disabled}
      allowClear
      fieldNames={{ label: 'title', value: 'value', children: 'children' }}
    />
  );
};

export default UnitSelector;
