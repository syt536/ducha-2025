import React from 'react';
import { Modal, Button, Typography } from 'antd';
import { CopyOutlined } from '@ant-design/icons';

const { Paragraph, Text } = Typography;

interface CreatePasswordModalProps {
  visible: boolean;
  username: string;
  password: string;
  onClose: () => void;
  onCopy: () => void;
}

export const CreatePasswordModal: React.FC<CreatePasswordModalProps> = ({
  visible,
  username,
  password,
  onClose,
  onCopy,
}) => {
  return (
    <Modal
      title="用户创建成功"
      open={visible}
      onOk={onClose}
      onCancel={onClose}
      footer={[
        <Button key="copy" type="primary" icon={<CopyOutlined />} onClick={onCopy}>
          复制密码
        </Button>,
        <Button key="close" onClick={onClose}>
          关闭
        </Button>,
      ]}
      centered
    >
      <div style={{ padding: '16px 0' }}>
        <Paragraph>
          <Text strong>用户名：</Text>
          <Text code>{username}</Text>
        </Paragraph>
        <Paragraph>
          <Text strong>初始密码：</Text>
          <Text code copyable>
            {password}
          </Text>
        </Paragraph>
        <Paragraph type="warning">
          请将密码告知用户并提醒其首次登录后修改密码
        </Paragraph>
      </div>
    </Modal>
  );
};

interface ResetPasswordModalProps {
  visible: boolean;
  username: string;
  realName: string;
  newPassword: string;
  message?: string;
  onClose: () => void;
  onCopy: () => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  visible,
  username,
  realName,
  newPassword,
  message: resultMessage,
  onClose,
  onCopy,
}) => {
  return (
    <Modal
      title="密码重置成功"
      open={visible}
      onOk={onClose}
      onCancel={onClose}
      footer={[
        <Button key="copy" type="primary" icon={<CopyOutlined />} onClick={onCopy}>
          复制密码
        </Button>,
        <Button key="close" onClick={onClose}>
          我已记录密码
        </Button>,
      ]}
      centered
      destroyOnClose
    >
      <div style={{ padding: '16px 0' }}>
        <Paragraph>
          <Text strong>用户：</Text>
          <Text code>
            {realName} ({username})
          </Text>
        </Paragraph>
        <Paragraph>
          <Text strong>新密码：</Text>
          <Text code copyable>
            {newPassword}
          </Text>
        </Paragraph>
        {resultMessage && <Paragraph>{resultMessage}</Paragraph>}
        <Paragraph type="warning">请将新密码告知用户, 此密码仅显示一次</Paragraph>
      </div>
    </Modal>
  );
};
