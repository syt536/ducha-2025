/**
 * ReviewPanel Component Tests
 * AC2, AC3, AC4, AC5: 测试审核反馈面板显示和交互
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { message } from 'antd';
import type { Complaint, ComplaintStatus, ComplaintChannel, ComplaintCategory } from '@minyisuqiu/shared';
import { ReviewPanel } from '../ReviewPanel';
import { reviewComplaint } from '../../../../services/complaint';

vi.mock('../../../../services/complaint', () => ({
  reviewComplaint: vi.fn(),
}));

// Mock ReturnReasonModal since it's a separate component
vi.mock('../ReturnReasonModal', () => ({
  ReturnReasonModal: ({ visible, onConfirm, onCancel }: any) =>
    visible ? (
      <div data-testid="return-reason-modal">
        <input
          data-testid="reason-input"
          placeholder="请输入退回原因"
        />
        <button onClick={() => onConfirm('退回原因测试文本')}>确认退回</button>
        <button onClick={onCancel}>取消</button>
      </div>
    ) : null,
}));

describe('ReviewPanel', () => {
  const mockComplaint: Complaint = {
    id: 'complaint-1',
    complaintNo: 'TS202512070001',
    complainantName: '张三',
    complainantPhone: '13800138000',
    channel: 'PHONE' as ComplaintChannel,
    category: 'LAW_ENFORCEMENT' as ComplaintCategory,
    content: '投诉内容详细描述',
    status: 'FEEDBACK_SUBMITTED' as ComplaintStatus,
    assignedOrg: { id: 'org-1', name: '铁东分局' },
    handlingProcess: '已与投诉人沟通，了解情况并进行调查',
    conclusion: '经调查核实，已妥善处理',
    satisfactionSuggestion: 'SATISFIED',
    createdAt: '2025-12-07T10:00:00Z',
  };

  const onSuccess = vi.fn();
  const mockedReview = vi.mocked(reviewComplaint);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(message, 'success').mockImplementation(() => undefined as any);
    vi.spyOn(message, 'error').mockImplementation(() => undefined as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const setup = (props?: Partial<{ complaint: Complaint }>) =>
    render(
      <ReviewPanel
        complaint={props?.complaint || mockComplaint}
        onSuccess={onSuccess}
      />,
    );

  it('should render review panel with complaint details', () => {
    setup();

    expect(screen.getByText('审核反馈')).toBeInTheDocument();
    expect(screen.getByText('原始投诉信息')).toBeInTheDocument();
    expect(screen.getByText('分县局反馈内容')).toBeInTheDocument();
    expect(screen.getByText('张三')).toBeInTheDocument();
    expect(screen.getByText('13800138000')).toBeInTheDocument();
    expect(screen.getByText('投诉内容详细描述')).toBeInTheDocument();
  });

  it('should display feedback content from district bureau', () => {
    setup();

    expect(screen.getByText('已与投诉人沟通，了解情况并进行调查')).toBeInTheDocument();
    expect(screen.getByText('经调查核实，已妥善处理')).toBeInTheDocument();
  });

  it('should show approve and return buttons', () => {
    setup();

    expect(screen.getByRole('button', { name: /审核通过/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /退回重办/i })).toBeInTheDocument();
  });

  it('should approve complaint and call onSuccess', async () => {
    mockedReview.mockResolvedValueOnce({} as any);
    setup();

    fireEvent.click(screen.getByRole('button', { name: /审核通过/i }));

    await waitFor(() => {
      expect(mockedReview).toHaveBeenCalledWith('complaint-1', {
        approved: true,
        comment: undefined,
      });
    });

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(message.success).toHaveBeenCalledWith('审核通过');
  });

  it('should include comment when provided', async () => {
    mockedReview.mockResolvedValueOnce({} as any);
    setup();

    const commentInput = screen.getByPlaceholderText(/请填写审核意见/);
    fireEvent.change(commentInput, { target: { value: '反馈内容完整，处理得当' } });

    fireEvent.click(screen.getByRole('button', { name: /审核通过/i }));

    await waitFor(() => {
      expect(mockedReview).toHaveBeenCalledWith('complaint-1', {
        approved: true,
        comment: '反馈内容完整，处理得当',
      });
    });
  });

  it('should open return modal when return button clicked', async () => {
    setup();

    fireEvent.click(screen.getByRole('button', { name: /退回重办/i }));

    await waitFor(() => {
      expect(screen.getByTestId('return-reason-modal')).toBeInTheDocument();
    });
  });

  it('should display error message on approval failure', async () => {
    mockedReview.mockRejectedValueOnce(new Error('审核失败'));
    setup();

    fireEvent.click(screen.getByRole('button', { name: /审核通过/i }));

    await waitFor(() => {
      expect(message.error).toHaveBeenCalledWith('审核失败');
    });
  });
});
