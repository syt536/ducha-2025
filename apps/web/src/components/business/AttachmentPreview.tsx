/**
 * AttachmentPreview - 附件预览组件
 *
 * AC1: 附件列表显示（文件名、类型图标、大小、上传时间）
 * AC2: 图片附件预览（Image.PreviewGroup，放大/缩小/旋转/切换）
 * AC3: PDF附件预览（新标签页打开）
 * AC4: 音频附件播放（自定义播放器）
 * AC5: 文档附件下载（Word/Excel）
 * AC6: 通用下载功能
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Card, Image, List, Button, Space, Typography, Spin, message } from 'antd';
import {
  DownloadOutlined,
  FileTextOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import type { Attachment } from '@minyisuqiu/shared';
import { AudioPlayer } from './AudioPlayer';
import {
  downloadAttachment,
  getAuthenticatedPreviewUrl,
  revokeBlobUrl,
  openPdfPreview,
} from '../../services/file';

interface AttachmentPreviewProps {
  attachments: Attachment[];
}

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getFileIcon = (fileType: string) => {
  const type = fileType.toLowerCase();
  if (type.includes('pdf')) return <FilePdfOutlined style={{ fontSize: 24 }} />;
  if (type.includes('word') || type.includes('doc'))
    return <FileWordOutlined style={{ fontSize: 24 }} />;
  if (type.includes('excel') || type.includes('sheet') || type.includes('xls'))
    return <FileExcelOutlined style={{ fontSize: 24 }} />;
  return <FileTextOutlined style={{ fontSize: 24 }} />;
};

const isImageType = (fileType: string) =>
  fileType.toLowerCase().includes('image');

const isAudioType = (fileType: string) =>
  fileType.toLowerCase().includes('audio');

const isPdfType = (fileType: string) =>
  fileType.toLowerCase().includes('pdf');

export const AttachmentPreview: React.FC<AttachmentPreviewProps> = ({
  attachments,
}) => {
  const [imageBlobUrls, setImageBlobUrls] = useState<Record<string, string>>({});
  const [audioBlobUrls, setAudioBlobUrls] = useState<Record<string, string>>({});
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());

  const imageAttachments = attachments.filter((a) => isImageType(a.fileType));
  const audioAttachments = attachments.filter((a) => isAudioType(a.fileType));
  const documentAttachments = attachments.filter(
    (a) => !isImageType(a.fileType) && !isAudioType(a.fileType),
  );

  // 加载图片预览 blob URL
  const loadImagePreview = useCallback(async (attachment: Attachment) => {
    if (imageBlobUrls[attachment.id]) return;

    setLoadingIds((prev) => new Set(prev).add(attachment.id));
    try {
      const blobUrl = await getAuthenticatedPreviewUrl(attachment.id);
      setImageBlobUrls((prev) => ({ ...prev, [attachment.id]: blobUrl }));
    } catch {
      message.error(`图片 ${attachment.fileName} 加载失败`);
    } finally {
      setLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(attachment.id);
        return next;
      });
    }
  }, [imageBlobUrls]);

  // 加载音频预览 blob URL
  const loadAudioPreview = useCallback(async (attachment: Attachment) => {
    if (audioBlobUrls[attachment.id]) return;

    setLoadingIds((prev) => new Set(prev).add(attachment.id));
    try {
      const blobUrl = await getAuthenticatedPreviewUrl(attachment.id);
      setAudioBlobUrls((prev) => ({ ...prev, [attachment.id]: blobUrl }));
    } catch {
      message.error(`音频 ${attachment.fileName} 加载失败`);
    } finally {
      setLoadingIds((prev) => {
        const next = new Set(prev);
        next.delete(attachment.id);
        return next;
      });
    }
  }, [audioBlobUrls]);

  // 组件挂载时预加载所有图片和音频
  useEffect(() => {
    imageAttachments.forEach((a) => loadImagePreview(a));
    audioAttachments.forEach((a) => loadAudioPreview(a));
  }, [imageAttachments, audioAttachments, loadImagePreview, loadAudioPreview]);

  // 清理 blob URLs
  useEffect(() => {
    return () => {
      Object.values(imageBlobUrls).forEach(revokeBlobUrl);
      Object.values(audioBlobUrls).forEach(revokeBlobUrl);
    };
  }, [imageBlobUrls, audioBlobUrls]);

  const handleDownload = async (attachment: Attachment) => {
    try {
      await downloadAttachment(attachment.id, attachment.fileName);
      message.success('下载成功');
    } catch {
      message.error('下载失败');
    }
  };

  const handlePdfPreview = async (attachment: Attachment) => {
    try {
      await openPdfPreview(attachment.id);
    } catch {
      message.error('PDF预览失败，请尝试下载');
    }
  };

  if (!attachments || attachments.length === 0) {
    return null;
  }

  return (
    <Card title={`附件列表 (共 ${attachments.length} 个)`} size="small">
      {/* 图片附件 - AC2 */}
      {imageAttachments.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>图片附件</div>
          <Image.PreviewGroup>
            <Space wrap>
              {imageAttachments.map((attachment) => (
                <div
                  key={attachment.id}
                  style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
                >
                  {loadingIds.has(attachment.id) ? (
                    <div
                      style={{
                        width: 150,
                        height: 150,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: '#f5f5f5',
                      }}
                    >
                      <Spin />
                    </div>
                  ) : (
                    <Image
                      src={imageBlobUrls[attachment.id] || ''}
                      alt={attachment.fileName}
                      width={150}
                      height={150}
                      style={{ objectFit: 'cover' }}
                      fallback="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMIAAADDCAYAAADQvc6UAAABRWlDQ1BJQ0MgUHJvZmlsZQAAKJFjYGASSSwoyGFhYGDIzSspCnJ3UoiIjFJgf8LAwSDCIMogwMCcmFxc4BgQ4ANUwgCjUcG3awyMIPqyLsis7PPOq3QdDFcvjV3jOD1boQVTPQrgSkktTgbSf4A4LbmgqISBgTEFyFYuLykAsTuAbJEioKOA7DkgdjqEvQHEToKwj4DVhAQ5A9k3gGyB5IxEoBmML4BsnSQk8XQkNtReEOBxcfXxUQg1Mjc0dyHgXNJBSWpFCYh2zi+oLMpMzyhRcASGUqqCZ16yno6CkYGRAQMDKMwhqj/fAIcloxgHQqxAjIHBEugw5sUIsSQpBobtQPdLciLEVJYzMPBHMDBsayhILEqEO4DxG0txmrERhM29nYGBddr//5/DGRjYNRkY/l7////39v///y4Dmn+LgesAN9IL1Pb6F7AAAACXZVhJZk1NACoAAAAIAAS"
                    />
                  )}
                  <div style={{ textAlign: 'center' }}>
                    <Typography.Text
                      ellipsis
                      style={{ fontSize: 12, maxWidth: 150, display: 'block' }}
                    >
                      {attachment.fileName}
                    </Typography.Text>
                    <Button
                      type="link"
                      icon={<DownloadOutlined />}
                      size="small"
                      onClick={() => handleDownload(attachment)}
                    >
                      下载
                    </Button>
                  </div>
                </div>
              ))}
            </Space>
          </Image.PreviewGroup>
        </div>
      )}

      {/* 音频附件 - AC4 */}
      {audioAttachments.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>音频附件</div>
          {audioAttachments.map((attachment) => (
            <div key={attachment.id} style={{ marginBottom: 12 }}>
              {loadingIds.has(attachment.id) ? (
                <div
                  style={{
                    padding: 24,
                    textAlign: 'center',
                    background: '#fafafa',
                  }}
                >
                  <Spin />
                </div>
              ) : audioBlobUrls[attachment.id] ? (
                <AudioPlayer
                  src={audioBlobUrls[attachment.id]}
                  fileName={`${attachment.fileName} (${formatFileSize(attachment.fileSize)})`}
                />
              ) : null}
              <Button
                type="link"
                icon={<DownloadOutlined />}
                size="small"
                onClick={() => handleDownload(attachment)}
                style={{ marginTop: 4 }}
              >
                下载
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* 文档附件 - AC3, AC5, AC6 */}
      {documentAttachments.length > 0 && (
        <div>
          <div style={{ marginBottom: 8, fontWeight: 500 }}>文档附件</div>
          <List
            size="small"
            dataSource={documentAttachments}
            renderItem={(attachment) => (
              <List.Item
                actions={[
                  isPdfType(attachment.fileType) && (
                    <Button
                      key="preview"
                      type="link"
                      icon={<EyeOutlined />}
                      onClick={() => handlePdfPreview(attachment)}
                    >
                      预览
                    </Button>
                  ),
                  <Button
                    key="download"
                    type="link"
                    icon={<DownloadOutlined />}
                    onClick={() => handleDownload(attachment)}
                  >
                    下载
                  </Button>,
                ].filter(Boolean)}
              >
                <List.Item.Meta
                  avatar={getFileIcon(attachment.fileType)}
                  title={attachment.fileName}
                  description={formatFileSize(attachment.fileSize)}
                />
                <Typography.Text type="secondary">
                  上传时间：
                  {attachment.uploadedAt
                    ? new Date(attachment.uploadedAt).toLocaleString()
                    : '-'}
                </Typography.Text>
              </List.Item>
            )}
          />
        </div>
      )}
    </Card>
  );
};
