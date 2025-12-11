import React, { useEffect, useMemo } from 'react';
import { Form, Input, InputNumber, Modal, Select, TreeSelect, message } from 'antd';
import { OrganizationType, OrgStatus } from '@minyisuqiu/shared';
import type { OrganizationTreeNode, CreateOrganizationDto, UpdateOrganizationDto } from '../../../services/organization';
import { createOrganization, updateOrganization } from '../../../services/organization';

interface OrganizationFormProps {
  visible: boolean;
  editingOrg: OrganizationTreeNode | null;
  treeData: OrganizationTreeNode[];
  onClose: () => void;
  onSuccess: () => void;
}

const TYPE_OPTIONS = [
  { label: '市局', value: OrganizationType.CITY },
  { label: '分县局', value: OrganizationType.DISTRICT },
  { label: '交警单位', value: OrganizationType.TRAFFIC },
  { label: '警种支队', value: OrganizationType.SPECIAL_UNIT },
  { label: '移交部门', value: OrganizationType.TRANSFER },
];

const STATUS_OPTIONS = [
  { label: '正常', value: OrgStatus.ACTIVE },
  { label: '禁用', value: OrgStatus.DISABLED },
];

interface TreeSelectNode {
  title: string;
  value: string;
  children?: TreeSelectNode[];
}

function buildTreeSelectData(nodes: OrganizationTreeNode[], excludeId?: string): TreeSelectNode[] {
  return nodes.reduce<TreeSelectNode[]>((acc, node) => {
    if (excludeId && node.id === excludeId) {
      // 排除当前节点及其子树，避免形成循环引用
      return acc;
    }

    acc.push({
      title: node.name,
      value: node.id,
      children: buildTreeSelectData(node.children ?? [], excludeId),
    });

    return acc;
  }, []);
}

const OrganizationForm: React.FC<OrganizationFormProps> = ({
  visible,
  editingOrg,
  treeData,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = React.useState(false);

  const isEditing = !!editingOrg;

  const treeSelectData = useMemo(
    () => buildTreeSelectData(treeData, editingOrg?.id),
    [treeData, editingOrg?.id],
  );

  useEffect(() => {
    if (visible) {
      if (editingOrg) {
        form.setFieldsValue({
          name: editingOrg.name,
          type: editingOrg.type,
          parentId: editingOrg.parentId,
          policeCount: editingOrg.policeCount,
          sortOrder: editingOrg.sortOrder,
          status: editingOrg.status,
        });
      } else {
        form.resetFields();
      }
    }
  }, [visible, editingOrg, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      if (isEditing && editingOrg) {
        const dto: UpdateOrganizationDto = {
          name: values.name,
          parentId: values.parentId || undefined,
          policeCount: values.policeCount,
          sortOrder: values.sortOrder,
          status: values.status,
        };
        await updateOrganization(editingOrg.id, dto);
        message.success('部门更新成功');
      } else {
        const dto: CreateOrganizationDto = {
          name: values.name,
          type: values.type,
          parentId: values.parentId || undefined,
          policeCount: values.policeCount,
          sortOrder: values.sortOrder,
        };
        await createOrganization(dto);
        message.success('部门创建成功');
      }

      onSuccess();
      onClose();
    } catch (err) {
      if (err instanceof Error) {
        message.error(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={isEditing ? '编辑部门' : '新建部门'}
      open={visible}
      onOk={handleSubmit}
      onCancel={onClose}
      confirmLoading={submitting}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="部门名称"
          rules={[
            { required: true, message: '请输入部门名称' },
            { max: 100, message: '部门名称不能超过100个字符' },
          ]}
        >
          <Input placeholder="请输入部门名称" />
        </Form.Item>

        <Form.Item
          name="type"
          label="组织类型"
          rules={[{ required: true, message: '请选择组织类型' }]}
        >
          <Select
            placeholder="请选择组织类型"
            options={TYPE_OPTIONS}
            disabled={isEditing}
          />
        </Form.Item>

        <Form.Item name="parentId" label="上级部门">
          <TreeSelect
            placeholder="请选择上级部门（可选）"
            treeData={treeSelectData}
            allowClear
            treeDefaultExpandAll
          />
        </Form.Item>

        <Form.Item name="policeCount" label="警力人数">
          <InputNumber
            placeholder="请输入警力人数"
            min={0}
            style={{ width: '100%' }}
          />
        </Form.Item>

        <Form.Item name="sortOrder" label="排序号">
          <InputNumber
            placeholder="数值越小越靠前"
            min={0}
            style={{ width: '100%' }}
          />
        </Form.Item>

        {isEditing && (
          <Form.Item name="status" label="状态">
            <Select placeholder="请选择状态" options={STATUS_OPTIONS} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

export default OrganizationForm;
