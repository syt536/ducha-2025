/**
 * ReturnReasonModal Component Tests
 * Story 5.5: 市局审核反馈 - AC5
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { message } from 'antd';
import { ReturnReasonModal } from '../ReturnReasonModal';

describe('ReturnReasonModal', () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(message, 'error').mockImplementation(() => undefined as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const setup = (props?: Partial<{ visible: boolean; loading: boolean }>) =>
    render(
      <ReturnReasonModal
        visible={props?.visible ?? true}
        onConfirm={onConfirm}
        onCancel={onCancel}
        loading={props?.loading}
      />,
    );

  it('should render modal when visible', () => {
    setup({ visible: true });

    expect(screen.getByText('退回重办')).toBeInTheDocument();
    expect(screen.getByText('退回原因')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/请详细说明退回原因/)).toBeInTheDocument();
    expect(screen.getByText('确认退回')).toBeInTheDocument();
    // Ant Design renders "取消" as "取 消" with space, use role selector
    expect(screen.getByRole('button', { name: /取.*消/ })).toBeInTheDocument();
  });

  it('should not render modal when not visible', () => {
    setup({ visible: false });

    expect(screen.queryByText('退回重办')).not.toBeInTheDocument();
  });

  it('should require return reason', async () => {
    setup();

    fireEvent.click(screen.getByText('确认退回'));

    await waitFor(() => {
      expect(screen.getByText('请输入退回原因')).toBeInTheDocument();
    });

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('should validate min length (10 characters)', async () => {
    setup();

    const textarea = screen.getByPlaceholderText(/请详细说明退回原因/);
    fireEvent.change(textarea, { target: { value: '太短了' } });

    fireEvent.click(screen.getByText('确认退回'));

    await waitFor(() => {
      expect(screen.getByText('退回原因至少10字')).toBeInTheDocument();
    });

    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('should call onConfirm with reason when valid', async () => {
    onConfirm.mockResolvedValueOnce(undefined);
    setup();

    const textarea = screen.getByPlaceholderText(/请详细说明退回原因/);
    fireEvent.change(textarea, { target: { value: '反馈内容不完整，请补充相关证据材料和处理说明' } });

    fireEvent.click(screen.getByText('确认退回'));

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledWith('反馈内容不完整，请补充相关证据材料和处理说明');
    });
  });

  it('should call onCancel when clicking cancel button', () => {
    setup();

    // Ant Design renders "取消" as "取 消" with space
    fireEvent.click(screen.getByRole('button', { name: /取.*消/ }));

    expect(onCancel).toHaveBeenCalled();
  });

  it('should show loading state when submitting', async () => {
    onConfirm.mockImplementation(() => new Promise(() => {})); // Never resolves
    setup();

    const textarea = screen.getByPlaceholderText(/请详细说明退回原因/);
    fireEvent.change(textarea, { target: { value: '退回原因测试内容，长度超过十个字符' } });

    fireEvent.click(screen.getByText('确认退回'));

    await waitFor(() => {
      const submitButton = screen.getByText('确认退回').closest('button');
      expect(submitButton).toHaveClass('ant-btn-loading');
    });
  });

  it('should show error message on submission failure', async () => {
    onConfirm.mockRejectedValueOnce(new Error('提交失败'));
    setup();

    const textarea = screen.getByPlaceholderText(/请详细说明退回原因/);
    fireEvent.change(textarea, { target: { value: '退回原因测试内容，长度超过十个字符' } });

    fireEvent.click(screen.getByText('确认退回'));

    await waitFor(() => {
      expect(message.error).toHaveBeenCalledWith('提交失败');
    });
  });
});
