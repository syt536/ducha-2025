import { useEffect } from 'react';
import { Form, Row, Col, Input, Select, DatePicker, Button, Space, Collapse } from 'antd';
import { SearchOutlined, ReloadOutlined, FilterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import type { ComplaintFilters, UserRole } from '@minyisuqiu/shared';
import { ComplaintStatus, ComplaintCategory, ComplaintChannel } from '@minyisuqiu/shared';

const { RangePicker } = DatePicker;
const { Panel } = Collapse;

/**
 * 投诉筛选面板组件
 *
 * AC2: 高级筛选功能
 * - 时间范围选择器 (快捷选项)
 * - 单位选择下拉 (市局用户可见)
 * - 类别多选
 * - 状态多选
 * - 关键词搜索
 * AC3: 根据角色控制单位筛选字段显示
 */

interface ComplaintFilterPanelProps {
  filters: ComplaintFilters;
  userRole?: UserRole;
  onFilterChange: (filters: ComplaintFilters) => void;
  onKeywordChange?: (keyword?: string) => void;
  onReset: () => void;
}

// 状态选项
export const STATUS_OPTIONS: { label: string; value: ComplaintStatus }[] = [
  { label: '已登记', value: ComplaintStatus.REGISTERED },
  { label: '已受理', value: ComplaintStatus.ACCEPTED },
  { label: '已移交', value: ComplaintStatus.TRANSFERRED },
  { label: '移交办理中', value: ComplaintStatus.TRANSFER_PROCESSING },
  { label: '移交待审核', value: ComplaintStatus.TRANSFER_FEEDBACK },
  { label: '移交已办结', value: ComplaintStatus.TRANSFER_COMPLETED },
  { label: '已派发', value: ComplaintStatus.DISPATCHED },
  { label: '办理中', value: ComplaintStatus.PROCESSING },
  { label: '延期待审批', value: ComplaintStatus.EXTENSION_PENDING },
  { label: '已提交反馈', value: ComplaintStatus.FEEDBACK_SUBMITTED },
  { label: '审核通过', value: ComplaintStatus.REVIEW_APPROVED },
  { label: '退回重办', value: ComplaintStatus.RETURNED },
  { label: '已办结', value: ComplaintStatus.COMPLETED },
];

// 类别选项
export const CATEGORY_OPTIONS: { label: string; value: ComplaintCategory }[] = [
  { label: '执法办案', value: ComplaintCategory.LAW_ENFORCEMENT },
  { label: '交通管理', value: ComplaintCategory.TRAFFIC },
  { label: '窗口服务', value: ComplaintCategory.SERVICE_WINDOW },
  { label: '噪音扰民', value: ComplaintCategory.NOISE },
  { label: '犬只管理', value: ComplaintCategory.DOG_MANAGEMENT },
  { label: '消防', value: ComplaintCategory.FIRE_SAFETY },
  { label: '其他', value: ComplaintCategory.OTHER },
];

// 渠道选项
export const CHANNEL_OPTIONS: { label: string; value: ComplaintChannel }[] = [
  { label: '来电', value: ComplaintChannel.PHONE },
  { label: '来信', value: ComplaintChannel.LETTER },
  { label: '来访', value: ComplaintChannel.VISIT },
  { label: '网络留言', value: ComplaintChannel.ONLINE },
];

export const ComplaintFilterPanel: React.FC<ComplaintFilterPanelProps> = ({
  filters,
  userRole,
  onFilterChange,
  onKeywordChange,
  onReset,
}) => {
  const [form] = Form.useForm();

  // 市局用户显示单位筛选
  const showOrgFilter = userRole === 'CITY_ADMIN' || userRole === 'CITY_OPERATOR';

  useEffect(() => {
    const formValues: any = {
      ...filters,
    };
    if (filters.startDate || filters.endDate) {
      formValues.dateRange = [
        filters.startDate ? dayjs(filters.startDate) : null,
        filters.endDate ? dayjs(filters.endDate) : null,
      ];
    } else {
      formValues.dateRange = undefined;
    }
    form.setFieldsValue(formValues);
  }, [filters, form]);

  const handleFinish = (values: any) => {
    const { dateRange, ...rest } = values;
    const newFilters: ComplaintFilters = {
      ...rest,
      startDate: dateRange?.[0] ? dayjs(dateRange[0]).format('YYYY-MM-DD') : undefined,
      endDate: dateRange?.[1] ? dayjs(dateRange[1]).format('YYYY-MM-DD') : undefined,
    };
    onFilterChange(newFilters);
  };

  const handleReset = () => {
    form.resetFields();
    onReset();
  };

  return (
    <Collapse defaultActiveKey={['1']}>
      <Panel header={<><FilterOutlined /> 高级筛选</>} key="1">
        <Form form={form} layout="vertical" onFinish={handleFinish} initialValues={filters}>
          <Row gutter={16}>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item label="关键词搜索" name="keyword">
                <Input.Search
                  placeholder="投诉编号、投诉人、内容"
                  allowClear
                  enterButton={<SearchOutlined />}
                  onChange={(event) => onKeywordChange?.(event.target.value)}
                  onSearch={() => form.submit()}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item label="时间范围" name="dateRange">
                <RangePicker
                  style={{ width: '100%' }}
                  format="YYYY-MM-DD"
                  presets={[
                    { label: '今天', value: [dayjs().startOf('day'), dayjs().endOf('day')] },
                    { label: '本周', value: [dayjs().startOf('week'), dayjs().endOf('week')] },
                    { label: '本月', value: [dayjs().startOf('month'), dayjs().endOf('month')] },
                    { label: '本年度', value: [dayjs().startOf('year'), dayjs().endOf('year')] },
                  ]}
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item label="投诉类别" name="category">
                <Select
                  placeholder="请选择类别"
                  options={CATEGORY_OPTIONS}
                  allowClear
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item label="投诉状态" name="status">
                <Select
                  placeholder="请选择状态"
                  options={STATUS_OPTIONS}
                  allowClear
                />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8} lg={6}>
              <Form.Item label="投诉渠道" name="channel">
                <Select
                  placeholder="请选择渠道"
                  options={CHANNEL_OPTIONS}
                  allowClear
                />
              </Form.Item>
            </Col>

            {showOrgFilter && (
              <Col xs={24} sm={12} md={8} lg={6}>
                <Form.Item label="责任单位" name="organizationId">
                  <Select placeholder="请选择单位" allowClear>
                    {/* TODO: Epic 2 组织树数据集成 */}
                    <Select.Option value="placeholder">待集成</Select.Option>
                  </Select>
                </Form.Item>
              </Col>
            )}
          </Row>

          <Row>
            <Col span={24}>
              <Space>
                <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
                  查询
                </Button>
                <Button onClick={handleReset} icon={<ReloadOutlined />}>
                  重置
                </Button>
              </Space>
            </Col>
          </Row>
        </Form>
      </Panel>
    </Collapse>
  );
};
