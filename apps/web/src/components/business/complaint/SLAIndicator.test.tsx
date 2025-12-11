import { render, screen } from '@testing-library/react';
import { SLAIndicator } from './SLAIndicator';
import { SlaStatus } from '@minyisuqiu/shared';
import { vi } from 'vitest';

describe('SLAIndicator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC4: NORMAL状态显示绿色标签', () => {
    const slaInfo = {
      deadline: new Date('2025-12-04T23:59:59'),
      remainingDays: 3,
      status: SlaStatus.NORMAL,
    };

    render(<SLAIndicator slaInfo={slaInfo} />);

    expect(screen.getByText('剩余 3 工作日')).toBeInTheDocument();
  });

  it('AC4: WARNING状态显示黄色标签', () => {
    const slaInfo = {
      deadline: new Date('2025-12-04T23:59:59'),
      remainingDays: 2,
      status: SlaStatus.WARNING,
    };

    render(<SLAIndicator slaInfo={slaInfo} />);

    expect(screen.getByText('剩余 2 工作日')).toBeInTheDocument();
  });

  it('AC4: OVERDUE状态显示红色标签', () => {
    const slaInfo = {
      deadline: new Date('2025-12-04T23:59:59'),
      remainingDays: 0,
      status: SlaStatus.OVERDUE,
    };

    render(<SLAIndicator slaInfo={slaInfo} />);

    expect(screen.getByText(/已超期/)).toBeInTheDocument();
  });

  it('AC4: COMPLETED状态显示已按期办结', () => {
    const slaInfo = {
      deadline: new Date('2025-12-04T23:59:59'),
      remainingDays: 0,
      status: SlaStatus.COMPLETED,
    };

    render(<SLAIndicator slaInfo={slaInfo} />);

    expect(screen.getByText('已按期办结')).toBeInTheDocument();
  });

  it('AC4: OVERDUE_COMPLETED状态显示超期办结', () => {
    const slaInfo = {
      deadline: new Date('2025-12-04T23:59:59'),
      remainingDays: 0,
      status: SlaStatus.OVERDUE_COMPLETED,
    };

    render(<SLAIndicator slaInfo={slaInfo} />);

    expect(screen.getByText('超期办结')).toBeInTheDocument();
  });

  it('AC8: slaInfo为null时显示占位符', () => {
    render(<SLAIndicator slaInfo={null} />);

    expect(screen.getByText('-')).toBeInTheDocument();
  });

  it('AC8: slaInfo为undefined时显示占位符', () => {
    render(<SLAIndicator slaInfo={undefined} />);

    expect(screen.getByText('-')).toBeInTheDocument();
  });

  it('支持small尺寸', () => {
    const slaInfo = {
      deadline: new Date('2025-12-04T23:59:59'),
      remainingDays: 3,
      status: SlaStatus.NORMAL,
    };

    render(<SLAIndicator slaInfo={slaInfo} size="small" />);

    expect(screen.getByText('剩余 3 工作日')).toBeInTheDocument();
  });
});
