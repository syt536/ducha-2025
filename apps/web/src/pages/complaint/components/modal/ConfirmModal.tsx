import { Modal } from 'antd';

interface ConfirmModalProps {
  title: string;
  visible: boolean;
  onOk: () => void;
  onCancel: () => void;
  confirmLoading?: boolean;
  children: React.ReactNode;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  title,
  visible,
  onOk,
  onCancel,
  confirmLoading,
  children,
}) => (
  <Modal
    title={title}
    open={visible}
    onOk={onOk}
    onCancel={onCancel}
    okText="确定"
    cancelText="取消"
    confirmLoading={confirmLoading}
    destroyOnClose
  >
    {children}
  </Modal>
);
