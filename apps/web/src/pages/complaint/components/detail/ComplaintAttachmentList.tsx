import { Card, Image, List, Button, Space, Typography } from 'antd';
import { DownloadOutlined, FileTextOutlined, AudioOutlined } from '@ant-design/icons';
import type { Attachment } from '@minyisuqiu/shared';

interface ComplaintAttachmentListProps {
  attachments: Attachment[];
}

const getFileIcon = (fileType: string) => {
  if (fileType.includes('image')) {
    return null; // 图片不需要图标,直接显示缩略图
  }
  if (fileType.includes('audio')) {
    return <AudioOutlined style={{ fontSize: 24 }} />;
  }
  return <FileTextOutlined style={{ fontSize: 24 }} />;
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getPreviewUrl = (attachment: Attachment) =>
  attachment.previewUrl || attachment.downloadUrl || attachment.filePath;

export const ComplaintAttachmentList: React.FC<ComplaintAttachmentListProps> = ({
  attachments,
}) => {
  if (!attachments || attachments.length === 0) {
    return null;
  }

  const imageAttachments = attachments.filter((a) => a.fileType.includes('image'));
  const audioAttachments = attachments.filter((a) => a.fileType.includes('audio'));
  const documentAttachments = attachments.filter(
    (a) => !a.fileType.includes('image') && !a.fileType.includes('audio'),
  );

  return (
    <Card title={`附件列表 (共 ${attachments.length} 个)`} size="small">
      {/* 图片附件 */}
      {imageAttachments.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>图片附件</div>
          <Image.PreviewGroup>
            <Space wrap>
              {imageAttachments.map((attachment) => (
                <div key={attachment.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <Image
                    src={getPreviewUrl(attachment)}
                    alt={attachment.fileName}
                    width={150}
                    height={150}
                    style={{ objectFit: 'cover' }}
                  />
                  <Button
                    type="link"
                    icon={<DownloadOutlined />}
                    href={attachment.downloadUrl || getPreviewUrl(attachment)}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                  >
                    下载
                  </Button>
                </div>
              ))}
            </Space>
          </Image.PreviewGroup>
        </div>
      )}

      {/* 音频附件 */}
      {audioAttachments.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>音频附件</div>
          {audioAttachments.map((attachment) => (
            <div key={attachment.id} style={{ marginBottom: 8 }}>
              <audio controls style={{ width: '100%' }}>
                <source src={getPreviewUrl(attachment)} type={attachment.fileType} />
                您的浏览器不支持音频播放
              </audio>
              <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                {attachment.fileName} ({formatFileSize(attachment.fileSize)})
              </div>
              <Button
                type="link"
                icon={<DownloadOutlined />}
                href={attachment.downloadUrl || getPreviewUrl(attachment)}
                target="_blank"
                rel="noopener noreferrer"
                size="small"
              >
                下载
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* 文档附件 */}
      {documentAttachments.length > 0 && (
        <div>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>文档附件</div>
          <List
            size="small"
            dataSource={documentAttachments}
            renderItem={(attachment) => (
            <List.Item
              actions={[
                <Button
                  key="download"
                  type="link"
                  icon={<DownloadOutlined />}
                  href={attachment.downloadUrl || getPreviewUrl(attachment)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  下载
                </Button>,
              ]}
            >
                <List.Item.Meta
                  avatar={getFileIcon(attachment.fileType)}
                  title={attachment.fileName}
                  description={formatFileSize(attachment.fileSize)}
                />
                <Typography.Text type="secondary">
                  上传时间：{attachment.uploadedAt ? new Date(attachment.uploadedAt).toLocaleString() : '-'}
                </Typography.Text>
              </List.Item>
            )}
          />
        </div>
      )}

    </Card>
  );
};
