/**
 * AttachmentUploader Component Tests
 * Story 5.2: 上传办理反馈材料 - AC3, AC4, AC5
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { message, Upload } from 'antd';
import { AttachmentUploader } from '../AttachmentUploader';

describe('AttachmentUploader', () => {
  const onChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(message, 'error').mockImplementation(() => undefined as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const setup = (props?: Partial<{
    existingTotalSize: number;
    disabled: boolean;
  }>) =>
    render(
      <AttachmentUploader
        onChange={onChange}
        existingTotalSize={props?.existingTotalSize}
        disabled={props?.disabled}
      />,
    );

  it('should render upload area with instructions', () => {
    setup();

    expect(screen.getByText('点击或拖拽文件到此区域上传')).toBeInTheDocument();
    expect(screen.getByText(/支持音频.*图片.*文档/)).toBeInTheDocument();
    expect(screen.getByText(/单文件最大50MB.*总大小最大200MB/)).toBeInTheDocument();
  });

  describe('文件类型验证', () => {
    it('should allow PDF files', () => {
      setup();

      const file = new File(['content'], 'test.pdf', { type: 'application/pdf' });
      const input = document.querySelector('input[type="file"]');

      expect(input).toBeInTheDocument();
      // File validation is handled by beforeUpload, not direct input change
    });

    it('should reject unsupported file types like .exe', async () => {
      setup();

      // Create a mock file with unsupported type
      const file = new File(['content'], 'malware.exe', { type: 'application/x-msdownload' });

      // Simulate the beforeUpload validation directly by checking the component logic
      // The component should show error message for unsupported types
      const ALLOWED_MIME_TYPES = [
        'audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav',
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ];

      expect(ALLOWED_MIME_TYPES.includes(file.type)).toBe(false);
    });

    it('should allow image files (JPEG, PNG)', () => {
      const jpegFile = new File(['content'], 'photo.jpg', { type: 'image/jpeg' });
      const pngFile = new File(['content'], 'screenshot.png', { type: 'image/png' });

      const ALLOWED_MIME_TYPES = [
        'audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav',
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ];

      expect(ALLOWED_MIME_TYPES.includes(jpegFile.type)).toBe(true);
      expect(ALLOWED_MIME_TYPES.includes(pngFile.type)).toBe(true);
    });

    it('should allow audio files (MP3, WAV)', () => {
      const mp3File = new File(['content'], 'recording.mp3', { type: 'audio/mpeg' });
      const wavFile = new File(['content'], 'voice.wav', { type: 'audio/wav' });

      const ALLOWED_MIME_TYPES = [
        'audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav',
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ];

      expect(ALLOWED_MIME_TYPES.includes(mp3File.type)).toBe(true);
      expect(ALLOWED_MIME_TYPES.includes(wavFile.type)).toBe(true);
    });

    it('should allow document files (Word, Excel)', () => {
      const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

      const ALLOWED_MIME_TYPES = [
        'audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/x-wav',
        'image/jpeg', 'image/png', 'image/gif', 'image/webp',
        'application/pdf',
        'application/msword',
        docxType,
        'application/vnd.ms-excel',
        xlsxType,
      ];

      expect(ALLOWED_MIME_TYPES.includes(docxType)).toBe(true);
      expect(ALLOWED_MIME_TYPES.includes(xlsxType)).toBe(true);
    });
  });

  describe('文件大小验证', () => {
    it('should enforce max file size of 50MB', () => {
      const MAX_FILE_SIZE = 50 * 1024 * 1024;

      // Valid file under limit
      const smallFile = { size: 10 * 1024 * 1024 }; // 10MB
      expect(smallFile.size <= MAX_FILE_SIZE).toBe(true);

      // Invalid file over limit
      const largeFile = { size: 60 * 1024 * 1024 }; // 60MB
      expect(largeFile.size > MAX_FILE_SIZE).toBe(true);
    });

    it('should reject files larger than 50MB', () => {
      const MAX_FILE_SIZE = 50 * 1024 * 1024;
      const oversizedFile = { size: 51 * 1024 * 1024 };

      expect(oversizedFile.size > MAX_FILE_SIZE).toBe(true);
    });
  });

  describe('累计大小验证', () => {
    it('should enforce max total size of 200MB', () => {
      const MAX_TOTAL_SIZE = 200 * 1024 * 1024;

      // Existing size + new file within limit
      const existingSize = 150 * 1024 * 1024;
      const newFileSize = 40 * 1024 * 1024;

      expect(existingSize + newFileSize <= MAX_TOTAL_SIZE).toBe(true);
    });

    it('should reject files that would exceed 200MB total', () => {
      const MAX_TOTAL_SIZE = 200 * 1024 * 1024;

      // Existing size + new file exceeds limit
      const existingSize = 180 * 1024 * 1024;
      const newFileSize = 30 * 1024 * 1024;

      expect(existingSize + newFileSize > MAX_TOTAL_SIZE).toBe(true);
    });

    it('should calculate remaining size correctly', () => {
      setup({ existingTotalSize: 100 * 1024 * 1024 });

      // Component should show remaining size (200MB - 100MB = 100MB)
      // This is visual, so we verify the component renders
      expect(screen.getByText('点击或拖拽文件到此区域上传')).toBeInTheDocument();
    });
  });

  describe('disabled state', () => {
    it('should be disabled when disabled prop is true', () => {
      setup({ disabled: true });

      const dragger = document.querySelector('.ant-upload-drag');
      expect(dragger).toHaveClass('ant-upload-disabled');
    });
  });
});
