import React, { useMemo } from 'react';
import { Tree, Tag, Spin } from 'antd';
import {
  BankOutlined,
  HomeOutlined,
  CarOutlined,
  TeamOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import type { DataNode } from 'antd/es/tree';
import { OrganizationType, OrgStatus } from '@minyisuqiu/shared';
import type { OrganizationTreeNode } from '../../../services/organization';

interface OrgTreeProps {
  data: OrganizationTreeNode[];
  loading?: boolean;
  selectedKeys?: string[];
  expandedKeys?: string[];
  onSelect?: (selectedKeys: string[], node: OrganizationTreeNode | null) => void;
  onExpand?: (expandedKeys: string[]) => void;
}

const TYPE_ICON_MAP: Record<OrganizationType, React.ReactNode> = {
  [OrganizationType.CITY]: <BankOutlined style={{ color: '#1890ff' }} />,
  [OrganizationType.DISTRICT]: <HomeOutlined style={{ color: '#52c41a' }} />,
  [OrganizationType.TRAFFIC]: <CarOutlined style={{ color: '#faad14' }} />,
  [OrganizationType.SPECIAL_UNIT]: <TeamOutlined style={{ color: '#722ed1' }} />,
  [OrganizationType.TRANSFER]: <SwapOutlined style={{ color: '#eb2f96' }} />,
};

const TYPE_LABEL_MAP: Record<OrganizationType, string> = {
  [OrganizationType.CITY]: '市局',
  [OrganizationType.DISTRICT]: '分县局',
  [OrganizationType.TRAFFIC]: '交警',
  [OrganizationType.SPECIAL_UNIT]: '警种支队',
  [OrganizationType.TRANSFER]: '移交部门',
};

function convertToDataNode(
  nodes: OrganizationTreeNode[],
  nodeMap: Map<string, OrganizationTreeNode>,
): DataNode[] {
  return nodes.map((node: OrganizationTreeNode) => {
    nodeMap.set(node.id, node);
    const isDisabled = node.status === OrgStatus.DISABLED;
    const nodeType = node.type as OrganizationType;

    return {
      key: node.id,
      icon: TYPE_ICON_MAP[nodeType],
      title: (
        <span style={{ color: isDisabled ? '#999' : 'inherit' }}>
          {node.name}
          <Tag
            color={isDisabled ? 'default' : 'blue'}
            style={{ marginLeft: 8, fontSize: 10 }}
          >
            {TYPE_LABEL_MAP[nodeType]}
          </Tag>
          {isDisabled && (
            <Tag color="red" style={{ fontSize: 10 }}>
              已禁用
            </Tag>
          )}
        </span>
      ),
      children: convertToDataNode(node.children, nodeMap),
    };
  });
}

const OrgTree: React.FC<OrgTreeProps> = ({
  data,
  loading = false,
  selectedKeys = [],
  expandedKeys = [],
  onSelect,
  onExpand,
}) => {
  const nodeMap = useMemo(() => new Map<string, OrganizationTreeNode>(), []);

  const treeData = useMemo(() => {
    nodeMap.clear();
    return convertToDataNode(data, nodeMap);
  }, [data, nodeMap]);

  const handleSelect = (keys: React.Key[]) => {
    const stringKeys = keys.map(String);
    const selectedNode = stringKeys.length > 0 ? nodeMap.get(stringKeys[0]) ?? null : null;
    onSelect?.(stringKeys, selectedNode);
  };

  const handleExpand = (keys: React.Key[]) => {
    onExpand?.(keys.map(String));
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 40 }}>
        <Spin />
      </div>
    );
  }

  return (
    <Tree
      showIcon
      defaultExpandAll
      treeData={treeData}
      selectedKeys={selectedKeys}
      expandedKeys={expandedKeys}
      onSelect={handleSelect}
      onExpand={handleExpand}
    />
  );
};

export default OrgTree;
