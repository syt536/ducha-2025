/**
 * CompleteModal Component Tests
 * Story 5.6: 投诉办结与满意度记录 - AC2, AC3, AC4
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { message } from 'antd';
import { CompleteModal } from '../CompleteModal';
import { completeComplaint } from '../../../../services/complaint';

vi.mock('../../../../services/complaint', () => ({
  completeComplaint: vi.fn(),
}));

describe('CompleteModal', () => {
  const onSuccess = vi.fn();
  const onCancel = vi.fn();
  const mockedCompleteComplaint = vi.mocked(completeComplaint);

  beforeEach(() => {
    vi.clearAllMocks();
    mockedCompleteComplaint.mockReset();
    vi.spyOn(message, 'success').mockImplementation(() => undefined as any);
    vi.spyOn(message, 'error').mockImplementation(() => undefined as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const setup = (props?: Partial<{ visible: boolean }>) =>
    render(
      <CompleteModal
        visible={props?.visible ?? true}
        complaintId="complaint-id"
        onSuccess={onSuccess}
        onCancel={onCancel}
      />,
    );

  it('should render modal with correct title and elements', () => {
    setup();

    expect(screen.getByText('办结投诉')).toBeInTheDocument();
    expect(screen.getByText('满意度')).toBeInTheDocument();
    expect(screen.getByText('满意')).toBeInTheDocument();
    expect(screen.getByText('不满意')).toBeInTheDocument();
    expect(screen.getByText('办结备注（可选）')).toBeInTheDocument();
    expect(screen.getByText('确认办结')).toBeInTheDocument();
    // Ant Design renders "取消" as "取 消" with space
    expect(screen.getByRole('button', { name: /取.*消/ })).toBeInTheDocument();
  });

  it('should display warning message', () => {
    setup();

    expect(screen.getByText('办结后将无法修改，请确认')).toBeInTheDocument();
  });

  it('should not render modal when not visible', () => {
    setup({ visible: false });

    expect(screen.queryByText('办结投诉')).not.toBeInTheDocument();
  });

  it('should require satisfaction selection before submit', async () => {
    setup();
    fireEvent.click(screen.getByText('确认办结'));

    expect(mockedCompleteComplaint).not.toHaveBeenCalled();
    await screen.findByText('请选择满意度');
  });

  it('should call completeComplaint with SATISFIED and trigger onSuccess', async () => {
    mockedCompleteComplaint.mockResolvedValueOnce({} as any);

    setup();
    fireEvent.click(screen.getByText('满意'));
    fireEvent.click(screen.getByText('确认办结'));

    await waitFor(() => {
      expect(mockedCompleteComplaint).toHaveBeenCalledWith('complaint-id', {
        satisfaction: 'SATISFIED',
        comment: undefined,
      });
    });

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(message.success).toHaveBeenCalledWith('办结成功');
  });

  it('should call completeComplaint with UNSATISFIED', async () => {
    mockedCompleteComplaint.mockResolvedValueOnce({} as any);

    setup();
    fireEvent.click(screen.getByText('不满意'));
    fireEvent.click(screen.getByText('确认办结'));

    await waitFor(() => {
      expect(mockedCompleteComplaint).toHaveBeenCalledWith('complaint-id', {
        satisfaction: 'UNSATISFIED',
        comment: undefined,
      });
    });
  });

  it('should include comment when provided', async () => {
    mockedCompleteComplaint.mockResolvedValueOnce({} as any);

    setup();
    fireEvent.click(screen.getByText('满意'));

    const commentInput = screen.getByPlaceholderText(/请填写办结备注/);
    fireEvent.change(commentInput, { target: { value: '处理得当，投诉人满意' } });

    fireEvent.click(screen.getByText('确认办结'));

    await waitFor(() => {
      expect(mockedCompleteComplaint).toHaveBeenCalledWith('complaint-id', {
        satisfaction: 'SATISFIED',
        comment: '处理得当，投诉人满意',
      });
    });
  });

  it('should call onCancel when clicking cancel button', () => {
    setup();

    // Ant Design renders "取消" as "取 消" with space
    fireEvent.click(screen.getByRole('button', { name: /取.*消/ }));

    expect(onCancel).toHaveBeenCalled();
  });

  it('should display error message on submission failure', async () => {
    mockedCompleteComplaint.mockRejectedValueOnce(new Error('办结失败'));

    setup();
    fireEvent.click(screen.getByText('满意'));
    fireEvent.click(screen.getByText('确认办结'));

    await waitFor(() => {
      expect(message.error).toHaveBeenCalledWith('办结失败');
    });

    expect(onSuccess).not.toHaveBeenCalled();
  });
});
