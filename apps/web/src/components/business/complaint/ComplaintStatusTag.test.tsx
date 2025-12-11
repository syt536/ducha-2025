import { render, screen } from '@testing-library/react';
import { ComplaintStatusTag } from './ComplaintStatusTag';
import { ComplaintStatus } from '@minyisuqiu/shared';

describe('ComplaintStatusTag', () => {
  it('renders localized label for known status', () => {
    render(<ComplaintStatusTag status={ComplaintStatus.REGISTERED} />);

    expect(screen.getByText('已登记')).toBeInTheDocument();
  });

  it('falls back to default label for unknown status', () => {
    render(<ComplaintStatusTag status={'UNKNOWN' as ComplaintStatus} />);

    expect(screen.getByText('未知')).toBeInTheDocument();
  });
});
