import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import {
  ComplaintStatus,
  ComplaintChannel,
  ComplaintCategory,
} from '@minyisuqiu/shared';
import { ComplaintBasicInfo } from '../detail/ComplaintBasicInfo';
import { ComplaintWorkflowTimeline } from '../detail/ComplaintWorkflowTimeline';
import { ComplaintAttachmentList } from '../detail/ComplaintAttachmentList';

// Mock business components that ComplaintBasicInfo depends on
vi.mock('../../../../components/business/complaint', () => ({
  ComplaintStatusTag: ({ status }: any) => <span data-testid="status-tag">{status}</span>,
  SLAIndicator: ({ slaInfo }: any) => <span data-testid="sla-indicator">{slaInfo?.remainingDays ?? 'N/A'}</span>,
}));

const baseComplaint = {
  id: 'complaint-1',
  complaintNo: 'TS202512030001',
  complainantName: '张三',
  complainantPhone: '13800138000',
  complainantIdCard: '123456789012345',
  channel: ComplaintChannel.PHONE,
  category: ComplaintCategory.TRAFFIC,
  location: '铁东区',
  content: '测试投诉内容',
  status: ComplaintStatus.COMPLETED,
  assignedOrgId: 'org-city',
  transferredOrgId: null,
  assignedOrg: { id: 'org-city', name: '公安局' },
  transferredOrg: null,
  createdBy: { id: 'city-agent', realName: '王警官', organizationName: '市局' },
  workflowLogs: [],
  attachments: [],
  createdAt: '2025-12-03T08:00:00.000Z',
  dispatchedAt: '2025-12-03T09:00:00.000Z',
  completedAt: '2025-12-03T10:00:00.000Z',
};

describe('Complaint drawer components', () => {
  it('renders complaint basic info including SLA and status', () => {
    render(<ComplaintBasicInfo complaint={baseComplaint} />);
    expect(screen.getByText(/投诉编号/)).toBeInTheDocument();
    expect(screen.getByText('TS202512030001')).toBeInTheDocument();
    // Status is rendered via mocked ComplaintStatusTag
    expect(screen.getByTestId('status-tag')).toBeInTheDocument();
    expect(screen.getByTestId('status-tag').textContent).toBe('COMPLETED');
  });

  it('renders workflow timeline with operator organization and transition', () => {
    render(
      <ComplaintWorkflowTimeline
        workflowLogs={[
          {
            id: 'log-1',
            fromStatus: ComplaintStatus.REGISTERED,
            toStatus: ComplaintStatus.ACCEPTED,
            action: '受理',
            comment: '',
            operatorId: 'user-1',
            createdAt: '2025-12-03T08:10:00.000Z',
            operator: { id: 'user-1', realName: '李四', organizationName: '市局' },
          },
        ]}
      />,
    );

    expect(screen.getByText('李四 (市局)')).toBeInTheDocument();
    expect(screen.getByText('已登记 → 已受理（受理）')).toBeInTheDocument();
  });

  it('renders attachment list grouped by type with download links', () => {
    const attachments = [
      {
        id: 'att-image',
        fileName: '图片.jpg',
        fileType: 'image/jpeg',
        fileSize: 2048,
        filePath: '',
        uploaderId: 'user-1',
        createdAt: '2025-12-03T08:05:00.000Z',
        uploadedAt: '2025-12-03T08:05:00.000Z',
        downloadUrl: 'https://example.com/image.jpg',
        previewUrl: 'https://example.com/image.jpg',
      },
      {
        id: 'att-audio',
        fileName: '录音.mp3',
        fileType: 'audio/mpeg',
        fileSize: 4096,
        filePath: '',
        uploaderId: 'user-1',
        createdAt: '2025-12-03T08:06:00.000Z',
        uploadedAt: '2025-12-03T08:06:00.000Z',
        downloadUrl: 'https://example.com/audio.mp3',
        previewUrl: 'https://example.com/audio.mp3',
      },
      {
        id: 'att-doc',
        fileName: '材料.pdf',
        fileType: 'application/pdf',
        fileSize: 1024,
        filePath: '',
        uploaderId: 'user-1',
        createdAt: '2025-12-03T08:07:00.000Z',
        uploadedAt: '2025-12-03T08:07:00.000Z',
        downloadUrl: 'https://example.com/doc.pdf',
        previewUrl: 'https://example.com/doc.pdf',
      },
    ];

    render(<ComplaintAttachmentList attachments={attachments as any} />);

    expect(screen.getByText(/图片附件/)).toBeInTheDocument();
    expect(screen.getByText(/音频附件/)).toBeInTheDocument();
    expect(screen.getByText(/文档附件/)).toBeInTheDocument();
    expect(screen.getByText('材料.pdf')).toBeInTheDocument();
  });
});
