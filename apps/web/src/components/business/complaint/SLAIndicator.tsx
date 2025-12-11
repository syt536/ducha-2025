import { Tag, Tooltip } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { type SlaInfo, SlaStatus } from '@minyisuqiu/shared';

/**
 * SLA 指示器组件
 *
 * Story 4.4: 使用后端计算的SLA信息
 * 颜色逻辑:
 * - NORMAL (>2天): 绿色
 * - WARNING (≤2天): 黄色/橙色
 * - OVERDUE: 红色
 * - COMPLETED (按期办结): 绿色
 * - OVERDUE_COMPLETED (超期办结): 橙色
 */

interface SLAIndicatorProps {
  slaInfo?: SlaInfo | null;
  size?: 'small' | 'default';
}

export const SLAIndicator: React.FC<SLAIndicatorProps> = ({
  slaInfo,
  size = 'default',
}) => {
  // AC8: 未派发投诉不显示
  if (!slaInfo) {
    return <span style={{ color: '#999' }}>-</span>;
  }

  const { status, remainingDays, deadline } = slaInfo;
  const fontSize = size === 'small' ? 12 : 14;

  // AC4: 根据status渲染不同颜色和文案
  const renderTag = () => {
    switch (status) {
      case SlaStatus.NORMAL:
        return (
          <Tag
            icon={<ClockCircleOutlined />}
            color="success"
            style={{ fontSize }}
          >
            剩余 {remainingDays} 工作日
          </Tag>
        );

      case SlaStatus.WARNING:
        return (
          <Tag
            icon={<WarningOutlined />}
            color="warning"
            style={{ fontSize }}
          >
            剩余 {remainingDays} 工作日
          </Tag>
        );

      case SlaStatus.OVERDUE:
        const overdueDays = Math.abs(remainingDays);
        return (
          <Tag icon={<WarningOutlined />} color="error" style={{ fontSize }}>
            已超期 {overdueDays} 工作日
          </Tag>
        );

      case SlaStatus.COMPLETED:
        return (
          <Tag
            icon={<CheckCircleOutlined />}
            color="success"
            style={{ fontSize }}
          >
            已按期办结
          </Tag>
        );

      case SlaStatus.OVERDUE_COMPLETED:
        return (
          <Tag
            icon={<CheckCircleOutlined />}
            color="orange"
            style={{ fontSize }}
          >
            超期办结
          </Tag>
        );

      default:
        return null;
    }
  };

  return (
    <Tooltip
      title={`截止时间: ${new Date(deadline).toLocaleString('zh-CN')}`}
    >
      {renderTag()}
    </Tooltip>
  );
};
