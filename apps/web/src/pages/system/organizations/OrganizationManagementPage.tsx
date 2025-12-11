import React, { useEffect, useState } from 'react';
import { Button, Card, Col, Descriptions, Row, Space, Tag, message, Modal } from 'antd';
import { PlusOutlined, EditOutlined, ReloadOutlined, StopOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { OrganizationType, OrgStatus, UserRole } from '@minyisuqiu/shared';
import { OrgTree, OrganizationForm } from '../../../components/business/organization';
import { useOrganizationStore } from '../../../stores/organization.store';
import { useAuthStore } from '../../../stores/auth.store';
import { disableOrganization, enableOrganization } from '../../../services/organization';
import type { OrganizationTreeNode } from '../../../services/organization';

const TYPE_LABEL_MAP: Record<OrganizationType, string> = {
  [OrganizationType.CITY]: '市局',
  [OrganizationType.DISTRICT]: '分县局',
  [OrganizationType.TRAFFIC]: '交警单位',
  [OrganizationType.SPECIAL_UNIT]: '警种支队',
  [OrganizationType.TRANSFER]: '移交部门',
};

const OrganizationManagementPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const { tree, loading, fetchTree, refreshTree, expandedKeys, setExpandedKeys } =
    useOrganizationStore();

  const [selectedNode, setSelectedNode] = useState<OrganizationTreeNode | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [editingOrg, setEditingOrg] = useState<OrganizationTreeNode | null>(null);

  const canManageOrganizations =
    user?.role === UserRole.SYSTEM_ADMIN || user?.role === UserRole.CITY_ADMIN;
  const isSystemAdmin = user?.role === UserRole.SYSTEM_ADMIN;

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  const handleSelect = (_keys: string[], node: OrganizationTreeNode | null) => {
    setSelectedNode(node);
  };

  const handleCreate = () => {
    setEditingOrg(null);
    setFormVisible(true);
  };

  const handleEdit = () => {
    if (!selectedNode) {
      message.warning('请先选择一个部门');
      return;
    }
    setEditingOrg(selectedNode);
    setFormVisible(true);
  };

  const handleFormSuccess = () => {
    refreshTree();
    setSelectedNode(null);
  };

  /**
   * AC1: Disable organization with confirmation dialog
   */
  const handleDisable = () => {
    if (!selectedNode) {
      message.warning('请先选择一个部门');
      return;
    }

    // AC8: Cannot disable city bureau root node
    if (!selectedNode.parentId) {
      message.error('市局根节点不可停用');
      return;
    }

    Modal.confirm({
      title: '确认停用部门',
      content: '停用后该部门用户将无法登录,历史数据将保留。确认停用?',
      onOk: async () => {
        try {
          await disableOrganization(selectedNode.id);
          message.success('部门已停用');
          refreshTree();
          setSelectedNode(null);
        } catch (error: any) {
          message.error(error.response?.data?.message || '停用失败');
        }
      },
    });
  };

  /**
   * AC5: Enable organization with confirmation dialog
   */
  const handleEnable = () => {
    if (!selectedNode) {
      message.warning('请先选择一个部门');
      return;
    }

    Modal.confirm({
      title: '确认启用部门',
      content: '启用部门后,仍需手动启用该部门的用户账号。确认启用?',
      onOk: async () => {
        try {
          await enableOrganization(selectedNode.id);
          message.success('部门已启用');
          refreshTree();
          setSelectedNode(null);
        } catch (error: any) {
          message.error(error.response?.data?.message || '启用失败');
        }
      },
    });
  };

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={16}>
        <Col span={10}>
          <Card
            title="组织架构"
            extra={
              <Space>
                <Button icon={<ReloadOutlined />} onClick={() => refreshTree()}>
                  刷新
                </Button>
                {canManageOrganizations && (
                  <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
                    新建部门
                  </Button>
                )}
              </Space>
            }
          >
            <OrgTree
              data={tree}
              loading={loading}
              selectedKeys={selectedNode ? [selectedNode.id] : []}
              expandedKeys={expandedKeys}
              onSelect={handleSelect}
              onExpand={setExpandedKeys}
            />
          </Card>
        </Col>

        <Col span={14}>
          <Card
            title="部门详情"
            extra={
              selectedNode && (
                <Space>
                  {canManageOrganizations && (
                    <Button icon={<EditOutlined />} onClick={handleEdit}>
                      编辑
                    </Button>
                  )}
                  {/* AC6: Only SYSTEM_ADMIN can disable/enable organizations */}
                  {isSystemAdmin && selectedNode.status === OrgStatus.ACTIVE && (
                    <Button
                      danger
                      icon={<StopOutlined />}
                      onClick={handleDisable}
                      disabled={!selectedNode.parentId} // AC8: Disable button hidden for root node
                    >
                      停用
                    </Button>
                  )}
                  {isSystemAdmin && selectedNode.status === OrgStatus.DISABLED && (
                    <Button
                      type="primary"
                      icon={<CheckCircleOutlined />}
                      onClick={handleEnable}
                    >
                      启用
                    </Button>
                  )}
                </Space>
              )
            }
          >
            {selectedNode ? (
              <Descriptions column={2} bordered>
                <Descriptions.Item label="部门名称">{selectedNode.name}</Descriptions.Item>
                <Descriptions.Item label="部门编码">{selectedNode.code}</Descriptions.Item>
                <Descriptions.Item label="组织类型">
                  {TYPE_LABEL_MAP[selectedNode.type]}
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  <Tag color={selectedNode.status === OrgStatus.ACTIVE ? 'green' : 'red'}>
                    {selectedNode.status === OrgStatus.ACTIVE ? '正常' : '禁用'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="警力人数">
                  {selectedNode.policeCount ?? '-'}
                </Descriptions.Item>
                <Descriptions.Item label="排序号">{selectedNode.sortOrder}</Descriptions.Item>
              </Descriptions>
            ) : (
              <div style={{ textAlign: 'center', color: '#999', padding: 40 }}>
                请在左侧选择一个部门查看详情
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <OrganizationForm
        visible={formVisible}
        editingOrg={editingOrg}
        treeData={tree}
        onClose={() => setFormVisible(false)}
        onSuccess={handleFormSuccess}
      />
    </div>
  );
};

export default OrganizationManagementPage;
