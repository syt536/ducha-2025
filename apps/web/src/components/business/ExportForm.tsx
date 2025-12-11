import React, { useState } from 'react';
import { Card, Form, Button, DatePicker, Select, Space, message, Spin } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { exportAllComplaints } from '../../services/statistics';

/**
 * 全量数据统计导出表单组件
 * AC1, AC3, AC7: 支持日期范围选择和导出格式选择
 */

interface ExportFormProps {
  onExportSuccess?: () => void;
}

interface FormValues {
  dateRange: [Dayjs, Dayjs];
  format: 'xlsx' | 'csv';
}

export const ExportForm: React.FC<ExportFormProps> = ({ onExportSuccess }) => {
  const [form] = Form.useForm<FormValues>();
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    try {
      const values = await form.validateFields();
      setLoading(true);

      const startDate = values.dateRange[0].toISOString();
      const endDate = values.dateRange[1].toISOString();
      const format = values.format;

      await exportAllComplaints(startDate, endDate, format);

      message.success('数据导出成功');
      form.resetFields();
      onExportSuccess?.();
    } catch (error: any) {
      if (error.errorFields) {
        // 表单验证错误，已由 Form 组件处理
        return;
      }
      message.error(error.message || '导出失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Spin spinning={loading}>
      <Card
        title="全量数据导出"
        size="small"
        style={{ marginBottom: 24 }}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            format: 'xlsx',
            dateRange: [
              dayjs().subtract(30, 'days'),
              dayjs(),
            ],
          }}
        >
          <Form.Item
            label="选择日期范围"
            name="dateRange"
            rules={[
              { required: true, message: '请选择日期范围' },
            ]}
          >
            <DatePicker.RangePicker
              style={{ width: '100%' }}
              format="YYYY-MM-DD"
              placeholder={['开始日期', '结束日期']}
            />
          </Form.Item>

          <Form.Item
            label="导出格式"
            name="format"
            rules={[
              { required: true, message: '请选择导出格式' },
            ]}
          >
            <Select
              options={[
                { label: 'Excel (.xlsx)', value: 'xlsx' },
                { label: 'CSV (.csv)', value: 'csv' },
              ]}
            />
          </Form.Item>

          <Form.Item>
            <Space>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={handleExport}
                loading={loading}
              >
                导出全量数据
              </Button>
              <span style={{ color: '#999', fontSize: '12px' }}>
                文件大小 &lt; 10MB（约5000条记录）
              </span>
            </Space>
          </Form.Item>
        </Form>
      </Card>
    </Spin>
  );
};
