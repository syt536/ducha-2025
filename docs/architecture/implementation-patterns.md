# Implementation Patterns

这些模式确保所有 AI Agent 实现代码时保持一致性。

## Controller Pattern (NestJS)

```typescript
// apps/api/src/modules/complaint/complaint.controller.ts
@Controller('complaints')
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(TenantInterceptor)
export class ComplaintController {
  constructor(private readonly complaintService: ComplaintService) {}

  @Get()
  @Roles(Role.CITY_ADMIN, Role.CITY_OPERATOR, Role.DISTRICT_ADMIN, Role.DISTRICT_OPERATOR)
  async findAll(
    @CurrentTenant() tenant: TenantContext,
    @Query() query: ComplaintQueryDto
  ): Promise<ApiResponse<ComplaintListVo>> {
    const data = await this.complaintService.findMany(tenant, query);
    return ApiResponse.success(data);
  }

  @Post()
  @Roles(Role.CITY_ADMIN, Role.CITY_OPERATOR)
  async create(
    @CurrentTenant() tenant: TenantContext,
    @Body() dto: CreateComplaintDto
  ): Promise<ApiResponse<ComplaintVo>> {
    const data = await this.complaintService.create(tenant, dto);
    return ApiResponse.success(data, '投诉登记成功');
  }

  @Put(':id/dispatch')
  @Roles(Role.CITY_ADMIN, Role.CITY_OPERATOR)
  async dispatch(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body() dto: DispatchComplaintDto
  ): Promise<ApiResponse<ComplaintVo>> {
    const data = await this.complaintService.dispatch(tenant, id, dto);
    return ApiResponse.success(data, '派发成功');
  }
}
```

## Service Pattern (NestJS)

```typescript
// apps/api/src/modules/complaint/complaint.service.ts
@Injectable()
export class ComplaintService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slaService: SlaService,
    private readonly auditService: AuditService,
    private readonly notificationService: NotificationService
  ) {}

  async create(tenant: TenantContext, dto: CreateComplaintDto): Promise<Complaint> {
    // 生成投诉编号
    const complaintNo = await this.generateComplaintNo();

    const complaint = await this.prisma.complaint.create({
      data: {
        complaintNo,
        ...dto,
        status: ComplaintStatus.REGISTERED,
        createdById: tenant.userId
      }
    });

    // 记录审计日志
    await this.auditService.log({
      action: 'COMPLAINT_CREATE',
      resourceType: 'complaint',
      resourceId: complaint.id,
      userId: tenant.userId,
      details: { complaintNo }
    });

    return complaint;
  }

  async dispatch(
    tenant: TenantContext,
    id: string,
    dto: DispatchComplaintDto
  ): Promise<Complaint> {
    const complaint = await this.findOneOrFail(id);

    // 验证状态转换
    this.validateStateTransition(complaint.status, ComplaintStatus.DISPATCHED);

    // 计算截止时间
    const deadline = await this.slaService.calculateDeadline(new Date());

    const updated = await this.prisma.complaint.update({
      where: { id },
      data: {
        status: ComplaintStatus.DISPATCHED,
        assignedOrgId: dto.organizationId,
        dispatchedAt: new Date(),
        deadline
      }
    });

    // 发送通知
    await this.notificationService.send({
      type: NotificationType.COMPLAINT_DISPATCHED,
      targetOrgId: dto.organizationId,
      complaintId: id
    });

    // 记录审计日志
    await this.auditService.log({
      action: 'COMPLAINT_DISPATCH',
      resourceType: 'complaint',
      resourceId: id,
      userId: tenant.userId,
      details: { assignedOrgId: dto.organizationId }
    });

    return updated;
  }
}
```

## React Component Pattern

```tsx
// apps/web/src/pages/complaint/ComplaintListPage.tsx
import { useState, useEffect } from 'react';
import { Table, Card, Space, Button, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { complaintService } from '@/services/complaint';
import { ComplaintStatusTag } from '@/components/business/ComplaintStatusTag';
import { SlaIndicator } from '@/components/business/SlaIndicator';
import { ComplaintQueryForm } from './components/ComplaintQueryForm';
import type { Complaint, ComplaintQuery } from '@/types/complaint';

export const ComplaintListPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Complaint[]>([]);
  const [query, setQuery] = useState<ComplaintQuery>({});

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await complaintService.getList(query);
      setData(res.data);
    } catch (error) {
      message.error('获取投诉列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [query]);

  const columns = [
    { title: '投诉编号', dataIndex: 'complaintNo', key: 'complaintNo' },
    { title: '投诉人', dataIndex: 'complainantName', key: 'complainantName' },
    { title: '投诉内容', dataIndex: 'content', key: 'content', ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => <ComplaintStatusTag status={status} />
    },
    {
      title: '剩余时间',
      key: 'sla',
      render: (_: unknown, record: Complaint) => (
        <SlaIndicator deadline={record.deadline} status={record.status} />
      )
    },
    { title: '责任单位', dataIndex: ['assignedOrg', 'name'], key: 'assignedOrg' },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: Complaint) => (
        <Button type="link" onClick={() => navigate(`/complaint/${record.id}`)}>
          查看
        </Button>
      )
    }
  ];

  return (
    <Card
      title="投诉管理"
      extra={
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate('/complaint/create')}
        >
          新建投诉
        </Button>
      }
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <ComplaintQueryForm onSearch={setQuery} />
        <Table
          columns={columns}
          dataSource={data}
          rowKey="id"
          loading={loading}
        />
      </Space>
    </Card>
  );
};
```

## API Service Pattern (Frontend)

```typescript
// apps/web/src/services/complaint.ts
import { http } from '@/utils/http';
import type {
  Complaint,
  ComplaintQuery,
  CreateComplaintDto,
  DispatchComplaintDto
} from '@/types/complaint';
import type { ApiResponse, PaginatedData } from '@/types/api';

export const complaintService = {
  getList: (params: ComplaintQuery) =>
    http.get<ApiResponse<PaginatedData<Complaint>>>('/complaints', { params }),

  getById: (id: string) =>
    http.get<ApiResponse<Complaint>>(`/complaints/${id}`),

  create: (data: CreateComplaintDto) =>
    http.post<ApiResponse<Complaint>>('/complaints', data),

  dispatch: (id: string, data: DispatchComplaintDto) =>
    http.put<ApiResponse<Complaint>>(`/complaints/${id}/dispatch`, data),

  submitFeedback: (id: string, data: FormData) =>
    http.put<ApiResponse<Complaint>>(`/complaints/${id}/feedback`, data),

  review: (id: string, data: { approved: boolean; comment?: string }) =>
    http.put<ApiResponse<Complaint>>(`/complaints/${id}/review`, data),

  complete: (id: string, data: { satisfaction: 'satisfied' | 'unsatisfied' }) =>
    http.put<ApiResponse<Complaint>>(`/complaints/${id}/complete`, data)
};
```

---
