import { Tabs } from 'antd';
import type { TabsProps } from 'antd';
import type { ComplaintChannel } from '@minyisuqiu/shared';

const CHANNEL_LABELS: Record<ComplaintChannel, string> = {
  PHONE: '来电',
  LETTER: '来信',
  VISIT: '来访',
  ONLINE: '网络留言',
};

const tabItems: TabsProps['items'] = (Object.keys(CHANNEL_LABELS) as ComplaintChannel[]).map(
  (channel) => ({
    key: channel,
    label: CHANNEL_LABELS[channel],
  }),
);

interface ComplaintChannelTabsProps {
  value: ComplaintChannel;
  onChange: (channel: ComplaintChannel) => void;
}

export const ComplaintChannelTabs: React.FC<ComplaintChannelTabsProps> = ({
  value,
  onChange,
}) => {
  return (
    <Tabs
      activeKey={value}
      size="large"
      items={tabItems}
      onChange={(key) => onChange(key as ComplaintChannel)}
    />
  );
};
