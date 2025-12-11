/**
 * 文件服务 - 附件下载与预览
 *
 * AC6, AC8: 通用下载功能
 * AC9: 预览端点URL生成
 */
import { useAuthStore } from '../stores/auth.store';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api';

/**
 * 获取附件下载URL
 */
export const getDownloadUrl = (attachmentId: string): string => {
  return `${baseURL}/files/${attachmentId}/download`;
};

/**
 * 获取附件预览URL
 */
export const getPreviewUrl = (attachmentId: string): string => {
  return `${baseURL}/files/${attachmentId}/preview`;
};

/**
 * 触发附件下载
 * 使用 fetch + blob 方式处理带认证的下载
 */
export const downloadAttachment = async (
  attachmentId: string,
  fileName: string,
): Promise<void> => {
  const { token } = useAuthStore.getState();
  const url = getDownloadUrl(attachmentId);

  const response = await fetch(url, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  if (!response.ok) {
    throw new Error('下载失败');
  }

  const blob = await response.blob();
  const blobUrl = window.URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(blobUrl);
};

/**
 * 获取带认证的预览URL（用于图片/音频等）
 * 返回一个 blob URL，需要调用者负责释放
 */
export const getAuthenticatedPreviewUrl = async (
  attachmentId: string,
): Promise<string> => {
  const { token } = useAuthStore.getState();
  const url = getPreviewUrl(attachmentId);

  const response = await fetch(url, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  if (!response.ok) {
    throw new Error('预览失败');
  }

  const blob = await response.blob();
  return window.URL.createObjectURL(blob);
};

/**
 * 释放 blob URL
 */
export const revokeBlobUrl = (blobUrl: string): void => {
  if (blobUrl.startsWith('blob:')) {
    window.URL.revokeObjectURL(blobUrl);
  }
};

/**
 * 在新标签页打开PDF预览
 */
export const openPdfPreview = async (attachmentId: string): Promise<void> => {
  const blobUrl = await getAuthenticatedPreviewUrl(attachmentId);
  window.open(blobUrl, '_blank');
  // 注意：新标签页关闭后blob URL会失效，但这是可接受的
};
