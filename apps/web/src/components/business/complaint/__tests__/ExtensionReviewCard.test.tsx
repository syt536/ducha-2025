/**
 * ExtensionReviewCard Component Tests
 * AC5, AC6, AC7: 测试延期审批卡片显示和交互
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { message, Modal } from 'antd';
import { ExtensionReviewCard } from '../ExtensionReviewCard';
import { approveExtension, rejectExtension, type ExtensionRequest } from '../../../../services/complaint';

vi.mock('../../../../services/complaint', () => ({
  approveExtension: vi.fn(),
  rejectExtension: vi.fn(),
}));

describe('ExtensionReviewCard', () => {
  const mockExtensionRequest: ExtensionRequest = {
    id: 'ext-1',
    complaintId: 'complaint-1',
    reason: '由于现场调查复杂，需要更多时间处理',
    requestedDays: 3,
    expectedDeadline: '2025-12-15T17:00:00Z',
    status: 'PENDING',
    createdAt: '2025-12-07T10:00:00Z',
    requester: {
      id: 'user-1',
      realName: '张三',
    },
  };

  const onSuccess = vi.fn();
  const mockedApprove = vi.mocked(approveExtension);
  const mockedReject = vi.mocked(rejectExtension);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(message, 'success').mockImplementation(() => undefined as any);
    vi.spyOn(message, 'error').mockImplementation(() => undefined as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Modal.destroyAll();
  });

  const setup = (props?: Partial<{ currentDeadline: string }>) =>
    render(
      <ExtensionReviewCard
        complaintId="complaint-1"
        extensionRequest={mockExtensionRequest}
        currentDeadline={props?.currentDeadline || '2025-12-12T17:00:00Z'}
        onSuccess={onSuccess}
      />,
    );

  it('should render extension review card with request details', () => {
    setup();

    expect(screen.getByText('延期申请待审批')).toBeInTheDocument();
    expect(screen.getByText('张三')).toBeInTheDocument();
    expect(screen.getByText('由于现场调查复杂，需要更多时间处理')).toBeInTheDocument();
    expect(screen.getByText('同意')).toBeInTheDocument();
    expect(screen.getByText('拒绝')).toBeInTheDocument();
  });

  it('should show approve and reject buttons', () => {
    setup();

    const approveBtn = screen.getByRole('button', { name: /同意/i });
    const rejectBtn = screen.getByRole('button', { name: /拒绝/i });

    expect(approveBtn).toBeInTheDocument();
    expect(rejectBtn).toBeInTheDocument();
  });

  it('should open reject modal when reject button clicked', async () => {
    setup();

    fireEvent.click(screen.getByRole('button', { name: /拒绝/i }));

    await waitFor(() => {
      expect(screen.getByText('拒绝延期申请')).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/请说明拒绝原因/)).toBeInTheDocument();
    });
  });

  it('should validate rejection reason (min 10 characters)', async () => {
    setup();

    fireEvent.click(screen.getByRole('button', { name: /拒绝/i }));

    await waitFor(() => {
      expect(screen.getByText('拒绝延期申请')).toBeInTheDocument();
    });

    // Try to submit with short reason
    const textarea = screen.getByPlaceholderText(/请说明拒绝原因/);
    fireEvent.change(textarea, { target: { value: '太短' } });
    fireEvent.click(screen.getByText('确认拒绝'));

    await waitFor(() => {
      expect(screen.getByText('拒绝原因至少10字')).toBeInTheDocument();
    });
  });

  it('should reject extension request with valid reason', async () => {
    mockedReject.mockResolvedValueOnce({} as any);
    setup();

    fireEvent.click(screen.getByRole('button', { name: /拒绝/i }));

    await waitFor(() => {
      expect(screen.getByText('拒绝延期申请')).toBeInTheDocument();
    });

    const textarea = screen.getByPlaceholderText(/请说明拒绝原因/);
    fireEvent.change(textarea, { target: { value: '经审核，本次延期申请理由不充分' } });
    fireEvent.click(screen.getByText('确认拒绝'));

    await waitFor(() => {
      expect(mockedReject).toHaveBeenCalledWith('complaint-1', {
        reason: '经审核，本次延期申请理由不充分',
      });
    });

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
  });

  it('should display error message on rejection failure', async () => {
    mockedReject.mockRejectedValueOnce(new Error('拒绝失败'));
    setup();

    fireEvent.click(screen.getByRole('button', { name: /拒绝/i }));

    await waitFor(() => {
      expect(screen.getByText('拒绝延期申请')).toBeInTheDocument();
    });

    const textarea = screen.getByPlaceholderText(/请说明拒绝原因/);
    fireEvent.change(textarea, { target: { value: '经审核，本次延期申请理由不充分' } });
    fireEvent.click(screen.getByText('确认拒绝'));

    await waitFor(() => {
      expect(message.error).toHaveBeenCalledWith('拒绝失败');
    });
  });
});
