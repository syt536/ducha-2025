# Design Document: Processing Status Statistics Report

## Overview

The Processing Status Statistics Report feature provides city bureau and district bureau users with comprehensive visibility into complaint processing status distribution. The system calculates 11 distinct status metrics, presents them through interactive column charts and data tables, and supports multi-dimensional filtering by date range and organization unit.

This feature integrates with the existing StatisticsService infrastructure, leveraging established patterns for caching, multi-tenant data isolation, and API design from Stories 7.1-7.4.

## Architecture

### System Context

```mermaid
graph TB
    subgraph Frontend["Frontend (React + Ant Design)"]
        SP[StatusDistribution Page]
        CC[Column Chart Component]
        TC[Table Component]
        FS[Filter Section]
    end
    
    subgraph Backend["Backend (NestJS)"]
        SC[StatisticsController]
        SS[StatisticsService]
        CS[CacheService]
        PS[PrismaService]
    end
    
    subgraph Database["PostgreSQL"]
        CT[Complaint Table]
        WL[WorkflowLog Table]
        OT[Organization Table]
    end
    
    SP --> CC
    SP --> TC
    SP --> FS
    SP -->|GET /api/statistics/status-distribution| SC
    SC --> SS
    SS --> CS
    SS --> PS
    PS --> CT
    PS --> WL
    PS --> OT
```

### Data Flow

1. User applies filters (date range, organization) and clicks "Query"
2. Frontend calls `GET /api/statistics/status-distribution` with query parameters
3. Controller validates input and extracts tenant context
4. Service checks cache for existing result
5. On cache miss, service queries database and calculates 11 metrics
6. Result is cached with 5-minute TTL
7. Response returned to frontend
8. Frontend renders chart/table based on current view mode

## Components and Interfaces

### Backend Components

#### StatusDistributionQueryDto
```typescript
interface StatusDistributionQueryDto {
  startDate: string;    // ISO 8601 format, required
  endDate: string;      // ISO 8601 format, required
  organizationId?: string;  // UUID, optional (auto-filled for district users)
}
```

#### StatusDistributionResponseDto
```typescript
interface StatusDistributionResponseDto {
  success: boolean;
  data: {
    distribution: StatusDistributionDto;
    total: number;
    period: PeriodInfoDto;
  };
}

interface StatusDistributionDto {
  notAccepted: number;           // status = 'REGISTERED'
  accepted: number;              // status IN ('ACCEPTED', 'ASSIGNED', ...)
  notStarted: number;            // status = 'ASSIGNED'
  started: number;               // status IN ('IN_PROGRESS', 'COMPLETED', ...)
  notCompleted: number;          // status NOT IN ('COMPLETED', 'CLOSED')
  completed: number;             // status IN ('COMPLETED', 'CLOSED')
  notOverdueNotCompleted: number; // isOverdue=false AND not completed
  overdueNotCompleted: number;   // isOverdue=true AND not completed
  overdueCompleted: number;      // isOverdue=true AND completed
  transferred: number;           // has transfer record
  transferredCompleted: number;  // transferred AND completed
}

interface PeriodInfoDto {
  startDate: string;
  endDate: string;
}
```

#### StatisticsService Extension
```typescript
class StatisticsService {
  async getStatusDistribution(
    query: StatusDistributionQueryDto,
    tenantOrgId?: string
  ): Promise<StatusDistributionResponseDto>;
}
```

#### StatisticsController Extension
```typescript
@Controller('statistics')
class StatisticsController {
  @Get('status-distribution')
  @UseGuards(JwtAuthGuard)
  async getStatusDistribution(
    @Query() query: StatusDistributionQueryDto,
    @CurrentTenant() tenantOrgId: string
  ): Promise<StatusDistributionResponseDto>;
}
```

### Frontend Components

#### StatusDistribution Page
- Filter section with DatePicker.RangePicker, Select (organization), Query/Reset buttons
- View toggle using Ant Design Segmented component
- Chart view using @ant-design/charts Column component
- Table view using Ant Design Table component
- Export buttons for PNG (chart) and Excel (table)

#### Statistics Service Extension
```typescript
interface StatusDistributionResponse {
  distribution: StatusDistribution;
  total: number;
  period: { startDate: string; endDate: string };
}

function fetchStatusDistribution(
  startDate: string,
  endDate: string,
  organizationId?: string
): Promise<StatusDistributionResponse>;
```

## Data Models

### Complaint Status Enum (Existing)
```typescript
enum ComplaintStatus {
  REGISTERED = 'REGISTERED',
  ACCEPTED = 'ACCEPTED',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CLOSED = 'CLOSED',
  TRANSFERRED = 'TRANSFERRED',
}
```

### Status Calculation Logic
```sql
-- Not Accepted
SELECT COUNT(*) WHERE status = 'REGISTERED'

-- Accepted
SELECT COUNT(*) WHERE status IN ('ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED', 'TRANSFERRED')

-- Not Started
SELECT COUNT(*) WHERE status = 'ASSIGNED'

-- Started
SELECT COUNT(*) WHERE status IN ('IN_PROGRESS', 'COMPLETED', 'CLOSED')

-- Not Completed
SELECT COUNT(*) WHERE status NOT IN ('COMPLETED', 'CLOSED')

-- Completed
SELECT COUNT(*) WHERE status IN ('COMPLETED', 'CLOSED')

-- Not Overdue Not Completed
SELECT COUNT(*) WHERE isOverdue = false AND status NOT IN ('COMPLETED', 'CLOSED')

-- Overdue Not Completed
SELECT COUNT(*) WHERE isOverdue = true AND status NOT IN ('COMPLETED', 'CLOSED')

-- Overdue Completed
SELECT COUNT(*) WHERE isOverdue = true AND status IN ('COMPLETED', 'CLOSED')

-- Transferred (includes workflow log check)
SELECT COUNT(*) WHERE status = 'TRANSFERRED' 
  OR id IN (SELECT complaintId FROM WorkflowLog WHERE action = 'TRANSFERRED')

-- Transferred Completed
SELECT COUNT(*) WHERE (status = 'TRANSFERRED' OR hasTransferRecord) 
  AND status IN ('COMPLETED', 'CLOSED')
```

### Chart Color Mapping
```typescript
const statusColorMap: Record<string, string> = {
  notAccepted: '#1890ff',      // Blue - normal
  accepted: '#1890ff',          // Blue - normal
  notStarted: '#1890ff',        // Blue - normal
  started: '#1890ff',           // Blue - normal
  notCompleted: '#1890ff',      // Blue - normal
  completed: '#52c41a',         // Green - completed
  notOverdueNotCompleted: '#1890ff',  // Blue - normal
  overdueNotCompleted: '#ff4d4f',     // Red - warning
  overdueCompleted: '#52c41a',        // Green - completed
  transferred: '#1890ff',       // Blue - normal
  transferredCompleted: '#52c41a',    // Green - completed
};
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Status Distribution Calculation Correctness
*For any* set of complaints with various statuses and overdue flags, the status distribution calculation SHALL correctly categorize each complaint into exactly the expected status buckets according to the defined rules.

**Validates: Requirements 1.2**

### Property 2: Percentage Calculation Invariant
*For any* status distribution with a non-zero total, the sum of all individual metric counts SHALL equal the total, and each percentage SHALL equal (count / total * 100) rounded to one decimal place.

**Validates: Requirements 1.3**

### Property 3: Color Mapping Correctness
*For any* status type key, the color mapping function SHALL return the correct hex color code: blue (#1890ff) for normal statuses, red (#ff4d4f) for overdue-not-completed, and green (#52c41a) for completed statuses.

**Validates: Requirements 3.2**

### Property 4: Data Isolation for District Users
*For any* query executed by a district bureau user, all complaints included in the calculation SHALL belong to the user's organization unit, and no complaints from other organizations SHALL be included.

**Validates: Requirements 5.2, 5.3**

### Property 5: API Response Structure Validity
*For any* valid API request with proper date range parameters, the response SHALL contain a distribution object with all 11 metric fields, a total count, and a period object with startDate and endDate.

**Validates: Requirements 6.1**

### Property 6: Date Range Validation
*For any* date pair where endDate is chronologically before startDate, the API SHALL return HTTP 400 with error code 'INVALID_DATE_RANGE'.

**Validates: Requirements 6.2**

### Property 7: Date Format Validation
*For any* date string that does not conform to ISO 8601 format, the API SHALL return HTTP 400 with error code 'INVALID_DATE_FORMAT'.

**Validates: Requirements 6.3**

### Property 8: Cache Hit Behavior
*For any* query with identical parameters (startDate, endDate, organizationId) executed within 5 minutes of a previous query, the system SHALL return the cached result without re-querying the database.

**Validates: Requirements 7.2**

### Property 9: View Toggle State Preservation
*For any* filter state (date range, organization selection), toggling between chart and table views SHALL preserve the filter values and display data consistent with those filters.

**Validates: Requirements 8.1**

## Error Handling

### Backend Error Responses

| Error Code | HTTP Status | Condition |
|------------|-------------|-----------|
| INVALID_DATE_RANGE | 400 | endDate < startDate |
| INVALID_DATE_FORMAT | 400 | Date not ISO 8601 |
| ORGANIZATION_NOT_FOUND | 404 | organizationId doesn't exist |
| UNAUTHORIZED | 401 | No valid JWT token |
| FORBIDDEN | 403 | User lacks permission |

### Frontend Error Handling

1. Display error message using Ant Design message.error()
2. Preserve current filter state on error
3. Show Empty component with error description for data fetch failures
4. Retry button for transient errors

## Testing Strategy

### Property-Based Testing Library
- **Backend**: Use `fast-check` for TypeScript property-based testing
- **Frontend**: Use `fast-check` with React Testing Library

### Unit Tests
Unit tests verify specific examples and edge cases:

1. **Backend Service Tests**
   - Status distribution calculation with known complaint data
   - Empty data returns all zeros
   - Cache key generation correctness
   - Tenant context application

2. **Backend Controller Tests**
   - DTO validation (date format, range)
   - Authentication guard enforcement
   - Error response formatting

3. **Frontend Component Tests**
   - Filter default values on mount
   - View toggle behavior
   - Export button functionality

### Property-Based Tests
Property tests verify universal properties across all inputs:

1. **Property 1**: Generate random complaints with random statuses, verify categorization
2. **Property 2**: Generate random distributions, verify percentage math
3. **Property 3**: Generate all status keys, verify color mapping
4. **Property 4**: Generate queries with tenant context, verify isolation
5. **Property 5**: Generate valid date ranges, verify response structure
6. **Property 6**: Generate invalid date ranges (end < start), verify error
7. **Property 7**: Generate malformed date strings, verify error
8. **Property 8**: Execute duplicate queries, verify cache behavior
9. **Property 9**: Generate filter states, toggle views, verify preservation

### Test Configuration
- Property tests: minimum 100 iterations per property
- Each property test tagged with: `**Feature: report-processing-status, Property {N}: {description}**`
