# Requirements Document

## Introduction

This document specifies the requirements for the Processing Status Statistics Report (办理状态统计表) feature. The feature enables city bureau and district bureau users to view complaint processing status statistics through interactive charts and tables, supporting multi-dimensional filtering and data export capabilities.

## Glossary

- **Processing_Status_Report_System**: The system component responsible for calculating, displaying, and exporting complaint processing status statistics
- **City_Bureau_User**: A user with city-level administrative privileges who can view statistics across all organizational units
- **District_Bureau_User**: A user with district-level privileges who can only view statistics for their own organizational unit
- **Status_Distribution**: The breakdown of complaints across 11 defined processing status categories
- **Complaint**: A citizen feedback record tracked through the system lifecycle
- **Organization_Unit**: A department or bureau within the hierarchical organization structure
- **Data_Isolation**: The security mechanism ensuring users only access data within their authorized scope
- **Cache_TTL**: Time-to-live duration for cached statistical data (5 minutes)

## Requirements

### Requirement 1

**User Story:** As a city bureau user, I want to view complaint processing status statistics across all units, so that I can understand overall work progress.

#### Acceptance Criteria

1. WHEN a city bureau user navigates to the statistics analysis page and clicks the "Processing Status Statistics" tab, THEN the Processing_Status_Report_System SHALL display 11 status distribution metrics in both chart and table views.

2. WHEN the Processing_Status_Report_System calculates status distribution, THEN the Processing_Status_Report_System SHALL compute the following 11 metrics:
   - Not Accepted: complaints with status = 'REGISTERED'
   - Accepted: complaints with status IN ('ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED', 'TRANSFERRED')
   - Not Started: complaints with status = 'ASSIGNED'
   - Started: complaints with status IN ('IN_PROGRESS', 'COMPLETED', 'CLOSED')
   - Not Completed: complaints with status NOT IN ('COMPLETED', 'CLOSED')
   - Completed: complaints with status IN ('COMPLETED', 'CLOSED')
   - Not Overdue Not Completed: complaints where isOverdue = false AND status NOT IN ('COMPLETED', 'CLOSED')
   - Overdue Not Completed: complaints where isOverdue = true AND status NOT IN ('COMPLETED', 'CLOSED')
   - Overdue Completed: complaints where isOverdue = true AND status IN ('COMPLETED', 'CLOSED')
   - Transferred: complaints with status = 'TRANSFERRED' OR having transfer workflow log records
   - Transferred Completed: complaints with transfer records AND status IN ('COMPLETED', 'CLOSED')

3. WHEN the Processing_Status_Report_System displays status distribution data, THEN the Processing_Status_Report_System SHALL calculate percentage values based on total complaint count within the filtered scope.

### Requirement 2

**User Story:** As a user, I want to filter statistics by date range and organization unit, so that I can analyze specific time periods and departments.

#### Acceptance Criteria

1. WHEN a user accesses the processing status statistics page, THEN the Processing_Status_Report_System SHALL display filter controls for date range (start date, end date) and organization unit selection.

2. WHEN a user does not specify filter values, THEN the Processing_Status_Report_System SHALL apply default filters of the last 30 days and the current user's organization unit.

3. WHEN a user modifies filter values and clicks the "Query" button, THEN the Processing_Status_Report_System SHALL refresh statistics data based on the new filter criteria.

4. WHEN a user clicks the "Reset" button, THEN the Processing_Status_Report_System SHALL restore filter values to their defaults.

5. WHEN a city bureau user uses the organization filter, THEN the Processing_Status_Report_System SHALL display all organization units plus an "All Units" option.

### Requirement 3

**User Story:** As a user, I want to view statistics in a column chart format, so that I can quickly visualize the distribution of processing statuses.

#### Acceptance Criteria

1. WHEN the Processing_Status_Report_System renders the column chart, THEN the Processing_Status_Report_System SHALL display the X-axis with 8 status type labels and the Y-axis with complaint counts.

2. WHEN the Processing_Status_Report_System renders chart columns, THEN the Processing_Status_Report_System SHALL apply the following color scheme:
   - Normal status (not overdue): blue (#1890ff)
   - Warning status (overdue not completed): red (#ff4d4f)
   - Completed status: green (#52c41a)

3. WHEN a user hovers over a chart column, THEN the Processing_Status_Report_System SHALL display a tooltip showing the exact count value.

4. WHEN a user clicks the chart export button, THEN the Processing_Status_Report_System SHALL generate and download a PNG image of the current chart.

### Requirement 4

**User Story:** As a user, I want to view statistics in a table format with export capability, so that I can analyze detailed data and share reports.

#### Acceptance Criteria

1. WHEN a user switches to table view, THEN the Processing_Status_Report_System SHALL display a table with columns: Status Type, Count, and Percentage.

2. WHEN the Processing_Status_Report_System renders the table, THEN the Processing_Status_Report_System SHALL display all 11 status metrics as separate rows.

3. WHEN a user clicks the Excel export button, THEN the Processing_Status_Report_System SHALL generate and download an Excel file containing the current table data.

### Requirement 5

**User Story:** As a district bureau user, I want to view statistics only for my organization unit, so that data isolation policies are enforced.

#### Acceptance Criteria

1. WHEN a district bureau user accesses the processing status statistics page, THEN the Processing_Status_Report_System SHALL automatically set the organization filter to the user's own unit and disable the filter control.

2. WHILE a district bureau user views statistics, THEN the Processing_Status_Report_System SHALL calculate all metrics using only complaints belonging to the user's organization unit.

3. WHILE a district bureau user views statistics, THEN the Processing_Status_Report_System SHALL calculate percentage values based on the user's organization unit total complaint count.

### Requirement 6

**User Story:** As a system integrator, I want a well-defined API endpoint for status distribution data, so that the frontend can reliably fetch statistics.

#### Acceptance Criteria

1. WHEN a client sends a GET request to /api/statistics/status-distribution with valid startDate and endDate query parameters, THEN the Processing_Status_Report_System SHALL return a JSON response containing distribution metrics, total count, and period information.

2. WHEN a client sends a request with an end date earlier than the start date, THEN the Processing_Status_Report_System SHALL return HTTP 400 with error code 'INVALID_DATE_RANGE'.

3. WHEN a client sends a request with an invalid date format, THEN the Processing_Status_Report_System SHALL return HTTP 400 with error code 'INVALID_DATE_FORMAT'.

4. WHEN a client sends a request with a non-existent organization ID, THEN the Processing_Status_Report_System SHALL return HTTP 404 with error code 'ORGANIZATION_NOT_FOUND'.

5. WHEN a client sends a request for a period with no complaint data, THEN the Processing_Status_Report_System SHALL return HTTP 200 with all distribution metrics set to zero.

6. WHEN an unauthenticated client sends a request, THEN the Processing_Status_Report_System SHALL return HTTP 401.

### Requirement 7

**User Story:** As a user, I want fast response times when viewing statistics, so that I can efficiently analyze data without delays.

#### Acceptance Criteria

1. WHEN a user queries status distribution statistics, THEN the Processing_Status_Report_System SHALL return API responses within 2 seconds for 90% of requests.

2. WHEN the Processing_Status_Report_System receives a query with identical parameters within 5 minutes of a previous query, THEN the Processing_Status_Report_System SHALL serve the response from cache.

3. WHEN the Processing_Status_Report_System renders the chart after receiving data, THEN the Processing_Status_Report_System SHALL complete chart rendering within 1 second.

### Requirement 8

**User Story:** As a user, I want to switch between chart and table views, so that I can choose the most suitable visualization for my analysis needs.

#### Acceptance Criteria

1. WHEN a user clicks the view toggle control, THEN the Processing_Status_Report_System SHALL switch between chart view and table view while preserving the current filter state.

2. WHEN the page loads, THEN the Processing_Status_Report_System SHALL display the chart view as the default visualization.
