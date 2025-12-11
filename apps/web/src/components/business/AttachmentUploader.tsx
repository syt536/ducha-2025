/**
 * AttachmentUploader - 附件上传组件
 *
 * 基于 Ant Design Upload.Dragger
 * 支持拖拽上传、文件类型/大小验证、累计大小限制
 */
import React, { useState, useCallback } from 'react';
import { Upload, message, Typography, Space } from 'antd';
import { InboxOutlined, FileOutlined, DeleteOutlined } from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd/es/upload/interface';

const { Dragger } = Upload;
const { Text } = Typography;

// 允许的MIME类型
const ALLOWED_MIME_TYPES = [
  'audio/mpeg',
  'audio/wav',
  'audio/mp3',
  'audio/x-wav',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const MAX_TOTAL_SIZE = 200 * 1024 * 1024; // 200MB

interface AttachmentUploaderProps {
  value?: UploadFile[];
  onChange?: (files: UploadFile[]) => void;
  existingTotalSize?: number; // 已有附件累计大小
  disabled?: boolean;
}

export const AttachmentUploader: React.FC<AttachmentUploaderProps> = ({
  value = [],
  onChange,
  existingTotalSize = 0,
  disabled = false,
}) => {
  const [fileList, setFileList] = useState<UploadFile[]>(value);

  const getCurrentTotalSize = useCallback(() => {
    const newFilesSize = fileList.reduce(
      (sum, f) => sum + (f.size || 0),
      0,
    );
    return existingTotalSize + newFilesSize;
  }, [fileList, existingTotalSize]);

  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    // 验证文件类型
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      message.error('不支持的文件类型，请上传音频/图片/文档');
      return Upload.LIST_IGNORE;
    }

    // 验证单文件大小
    if (file.size > MAX_FILE_SIZE) {
      message.error('单个文件不能超过50MB');
      return Upload.LIST_IGNORE;
    }

    // 验证累计大小
    const newTotalSize = getCurrentTotalSize() + file.size;
    if (newTotalSize > MAX_TOTAL_SIZE) {
      message.error('该投诉附件总大小不能超过200MB');
      return Upload.LIST_IGNORE;
    }

    return false; // 阻止自动上传，由父组件统一处理
  };

  const handleChange: UploadProps['onChange'] = ({ fileList: newFileList }) => {
    setFileList(newFileList);
    onChange?.(newFileList);
  };

  const handleRemove = (file: UploadFile) => {
    const newList = fileList.filter((f) => f.uid !== file.uid);
    setFileList(newList);
    onChange?.(newList);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const totalSize = getCurrentTotalSize();
  const remainingSize = MAX_TOTAL_SIZE - totalSize;

  return (
    <div>
      <Dragger
        name="files"
        multiple
        fileList={fileList}
        beforeUpload={beforeUpload}
        onChange={handleChange}
        onRemove={handleRemove}
        disabled={disabled}
        showUploadList={false}
        accept=".mp3,.wav,.jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx"
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>
        <p className="ant-upload-text">点击或拖拽文件到此区域上传</p>
        <p className="ant-upload-hint">
          支持音频(MP3/WAV)、图片(JPG/PNG)、文档(PDF/Word/Excel)
        </p>
        <p className="ant-upload-hint">
          单文件最大50MB，总大小最大200MB
        </p>
      </Dragger>

      {fileList.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">
            已选择 {fileList.length} 个文件，剩余可用空间: {formatFileSize(remainingSize)}
          </Text>
          <div style={{ marginTop: 8 }}>
            {fileList.map((file) => (
              <div
                key={file.uid}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  background: '#fafafa',
                  borderRadius: 4,
                  marginBottom: 4,
                }}
              >
                <Space>
                  <FileOutlined />
                  <Text ellipsis style={{ maxWidth: 300 }}>
                    {file.name}
                  </Text>
                  <Text type="secondary">
                    ({formatFileSize(file.size || 0)})
                  </Text>
                </Space>
                <DeleteOutlined
                  style={{ color: '#ff4d4f', cursor: 'pointer' }}
                  onClick={() => handleRemove(file)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
