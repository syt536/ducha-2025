import { useCallback, useMemo, useState } from 'react';
import { Table, Button, Tooltip, Empty, Popover, Checkbox } from 'antd';
import type { ColumnsType } from 'antd/es/table';
// Note: CheckboxValueType was removed in newer antd versions, using string[] instead
import { EyeOutlined, SettingOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { ComplaintStatus } from '@minyisuqiu/shared';
import dayjs from 'dayjs';
import type { Complaint, ComplaintSortField, ComplaintSortOrder } from '@minyisuqiu/shared';
import { SlaStatus } from '@minyisuqiu/shared';
import { ComplaintStatusTag, SLAIndicator } from '../../../../components/business/complaint';
import { Resizable } from 'react-resizable';
import type { ResizeCallbackData } from 'react-resizable';
import type { ColumnType } from 'antd/es/table';
import './ComplaintTable.css';

type ColumnKey =
  | 'complaintNo'
  | 'complainantName'
  | 'content'
  | 'status'
  | 'assignedOrg'
  | 'remainingDays'
  | 'createdAt'
  | 'action';

const COLUMN_CONFIGS: Array<{
  key: ColumnKey;
  title: string;
  defaultWidth: number;
  lock?: boolean;
}> = [
  { key: 'complaintNo', title: '投诉编号', defaultWidth: 150, lock: true },
  { key: 'complainantName', title: '投诉人姓名', defaultWidth: 120 },
  { key: 'content', title: '投诉内容', defaultWidth: 320 },
  { key: 'status', title: '状态', defaultWidth: 120 },
  { key: 'assignedOrg', title: '责任单位', defaultWidth: 160 },
  { key: 'remainingDays', title: '剩余工作日', defaultWidth: 140 },
  { key: 'createdAt', title: '登记时间', defaultWidth: 180 },
  { key: 'action', title: '操作', defaultWidth: 120, lock: true },
];

const LOCKED_COLUMN_KEYS = COLUMN_CONFIGS.filter((col) => col.lock).map((col) => col.key);

const ResizableHeaderCell = ({
  onResize,
  width,
  ...restProps
}: {
  onResize?: (e: React.SyntheticEvent<Element>, data: ResizeCallbackData) => void;
  width?: number;
}) => {
  if (!width || !onResize) {
    return <th {...restProps} />;
  }
  return (
    <Resizable
      width={width}
      height={0}
      handle={
        <span
          className="react-resizable-handle"
          onClick={(event) => {
            event.stopPropagation();
          }}
        />
      }
      onResize={onResize}
      draggableOpts={{ enableUserSelectHack: false }}
    >
      <th {...restProps} />
    </Resizable>
  );
};

/**
 * 投诉列表表格组件
 *
 * AC1: 显示投诉编号、投诉人、内容摘要、状态、责任单位、剩余工作日、登记时间、操作列
 * AC1: 默认按登记时间倒序排列
 * AC1: 支持分页 (10/20/50/100)
 * AC4: 列表加载时显示 loading 状态
 */

interface ComplaintTableProps {
  dataSource: Complaint[];
  total: number;
  current: number;
  pageSize: number;
  loading: boolean;
  sortBy?: ComplaintSortField;
  sortOrder?: ComplaintSortOrder;
  onPaginate: (page: number, pageSize?: number) => void;
  onSortChange: (sortBy?: ComplaintSortField, sortOrder?: ComplaintSortOrder) => void;
  onViewComplaint: (complaintId: string) => void;
  selectedRowKeys?: string[];
  onSelectionChange?: (selectedRowKeys: string[]) => void;
  /** Story 6.1: 移交模式 - 显示移交部门而非责任单位 */
  isTransferMode?: boolean;
  /** Story 6.1: 开始移交办理回调 */
  onStartTransferProcessing?: (complaintId: string) => void;
}

export const ComplaintTable: React.FC<ComplaintTableProps> = ({
  dataSource,
  total,
  current,
  pageSize,
  loading,
  sortBy,
  sortOrder,
  onPaginate,
  onSortChange,
  onViewComplaint,
  selectedRowKeys,
  onSelectionChange,
  isTransferMode = false,
  onStartTransferProcessing,
}) => {
  const [columnWidths, setColumnWidths] = useState<Record<ColumnKey, number>>(
    COLUMN_CONFIGS.reduce(
      (acc, column) => {
        acc[column.key] = column.defaultWidth;
        return acc;
      },
      {} as Record<ColumnKey, number>,
    ),
  );
  const [visibleColumns, setVisibleColumns] = useState<ColumnKey[]>(
    COLUMN_CONFIGS.map((column) => column.key),
  );

  const handleResize = useCallback(
    (key: ColumnKey) =>
      (_: React.SyntheticEvent<Element>, data: ResizeCallbackData) => {
        setColumnWidths((prev) => ({
          ...prev,
          [key]: Math.max(data.size.width, 80),
        }));
      },
    [],
  );

  const handleColumnToggle = (values: (string | number | boolean)[]) => {
    const nextVisible = new Set<ColumnKey>([...LOCKED_COLUMN_KEYS]);
    (values as ColumnKey[]).forEach((value) => nextVisible.add(value));
    const orderedVisible = COLUMN_CONFIGS.map((column) => column.key).filter((key) =>
      nextVisible.has(key),
    );
    setVisibleColumns(orderedVisible);
  };

  const toggleableColumns = useMemo(
    () => COLUMN_CONFIGS.filter((column) => !column.lock),
    [],
  );

  const activeSortOrder = sortOrder === 'asc' ? 'ascend' : 'descend';

  const tableColumns: ColumnsType<Complaint> = useMemo(() => {
    const baseColumns: ColumnsType<Complaint> = [
      {
        title: '投诉编号',
        dataIndex: 'complaintNo',
        key: 'complaintNo',
        width: columnWidths.complaintNo,
        fixed: 'left',
        sorter: true,
        sortOrder: sortBy === 'complaintNo' ? (activeSortOrder as ColumnType<Complaint>['sortOrder']) : undefined,
        render: (text: string, record) => (
          <Button type="link" style={{ padding: 0 }} onClick={() => onViewComplaint(record.id)}>
            {text}
          </Button>
        ),
      },
      {
        title: '投诉人姓名',
        dataIndex: 'complainantName',
        key: 'complainantName',
        width: columnWidths.complainantName,
      },
      {
        title: '投诉内容',
        dataIndex: 'content',
        key: 'content',
        width: columnWidths.content,
        ellipsis: { showTitle: false },
        render: (text: string) => (
          <Tooltip placement="topLeft" title={text}>
            {text.length > 50 ? `${text.substring(0, 50)}...` : text}
          </Tooltip>
        ),
      },
      {
        title: '状态',
        dataIndex: 'status',
        key: 'status',
        width: columnWidths.status,
        render: (status) => <ComplaintStatusTag status={status} />,
      },
      {
        title: '责任单位',
        key: 'assignedOrg',
        width: columnWidths.assignedOrg,
        render: (_, record) => record.assignedOrg?.name ?? '-',
      },
      {
        title: '剩余工作日',
        key: 'remainingDays',
        width: columnWidths.remainingDays,
        render: (_, record) => <SLAIndicator slaInfo={record.slaInfo} size="small" />,
      },
      {
        title: '登记时间',
        dataIndex: 'createdAt',
        key: 'createdAt',
        width: columnWidths.createdAt,
        sorter: true,
        sortOrder: sortBy === 'createdAt' ? (activeSortOrder as ColumnType<Complaint>['sortOrder']) : undefined,
        render: (text: string) => dayjs(text).format('YYYY-MM-DD HH:mm'),
      },
      {
        title: '操作',
        key: 'action',
        width: columnWidths.action,
        fixed: 'right',
        render: (_, record) => (
          <div style={{ display: 'flex', gap: 4 }}>
            <Button type="link" icon={<EyeOutlined />} size="small" onClick={() => onViewComplaint(record.id)}>
              查看
            </Button>
            {/* Story 6.1: 移交模式下显示开始办理按钮 */}
            {isTransferMode && onStartTransferProcessing && record.status === ComplaintStatus.TRANSFERRED && (
              <Button
                type="link"
                icon={<PlayCircleOutlined />}
                size="small"
                onClick={() => onStartTransferProcessing(record.id)}
              >
                开始办理
              </Button>
            )}
          </div>
        ),
      },
    ];

    return baseColumns
      .filter((column) => visibleColumns.includes(column.key as ColumnKey))
      .map((column) => ({
        ...column,
        onHeaderCell: (col: any) => ({
          width: col.width,
          onResize: handleResize(column.key as ColumnKey),
        }),
      }));
  }, [columnWidths, visibleColumns, sortBy, activeSortOrder, onViewComplaint, handleResize, isTransferMode, onStartTransferProcessing]);

  const visibleToggleValues = visibleColumns.filter(
    (key) => !LOCKED_COLUMN_KEYS.includes(key),
  );

  /**
   * AC8: 根据SLA状态返回行高亮CSS类名
   */
  const getRowClassName = useCallback((record: Complaint) => {
    if (!record.slaInfo) return '';

    switch (record.slaInfo.status) {
      case SlaStatus.WARNING:
        return 'sla-warning-row';
      case SlaStatus.OVERDUE:
        return 'sla-overdue-row';
      default:
        return '';
    }
  }, []);

  return (
    <div>
      <div className="complaint-table-settings">
        <Popover
          trigger="click"
          placement="bottomRight"
          content={
            <Checkbox.Group
              value={visibleToggleValues}
              onChange={handleColumnToggle}
              className="complaint-table-checkboxes"
            >
              {toggleableColumns.map((column) => (
                <div key={column.key} className="complaint-table-checkbox-item">
                  <Checkbox value={column.key}>{column.title}</Checkbox>
                </div>
              ))}
            </Checkbox.Group>
          }
        >
          <Button icon={<SettingOutlined />}>列设置</Button>
        </Popover>
      </div>
      <Table<Complaint>
        components={{
          header: {
            cell: ResizableHeaderCell,
          },
        }}
        columns={tableColumns}
        dataSource={dataSource}
        rowKey="id"
        loading={loading}
        rowClassName={getRowClassName}
        rowSelection={
          onSelectionChange
            ? {
                selectedRowKeys: selectedRowKeys ?? [],
                onChange: (keys) => onSelectionChange(keys as string[]),
              }
            : undefined
        }
        onChange={(_, __, sorter) => {
          if (!Array.isArray(sorter)) {
            if (sorter.order) {
              onSortChange(
                sorter.field as ComplaintSortField,
                sorter.order === 'ascend' ? 'asc' : 'desc',
              );
            } else {
              onSortChange(undefined, undefined);
            }
          }
        }}
        pagination={{
          current,
          pageSize,
          total,
          showSizeChanger: true,
          showQuickJumper: true,
          pageSizeOptions: ['10', '20', '50', '100'],
          showTotal: (value) => `共 ${value} 条`,
          onChange: onPaginate,
        }}
        scroll={{ x: 1200 }}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="暂无投诉数据"
            />
          ),
        }}
      />
    </div>
  );
};
