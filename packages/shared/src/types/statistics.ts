/**
 * Statistics Overview Data Transfer Object
 * Contains 13 core statistical metrics for complaint analysis
 */
export interface StatisticsOverviewDto {
  // Basic metrics
  totalComplaints: number; // Total complaint count
  overdueCount: number; // Number of overdue complaints
  overdueRate: number; // Overdue rate (%)

  // Return metrics
  returnCount: number; // Number of returned complaints
  returnRate: number; // Return rate (%)

  // Satisfaction metrics
  satisfiedCount: number; // Number of satisfied complaints
  unsatisfiedCount: number; // Number of unsatisfied complaints
  satisfactionRate: number; // Satisfaction rate (%)

  // Repeat complaints
  repeatComplaintCount: number; // Number of repeat complaints

  // Time comparison
  momChange: number; // Month-over-month change (%)
  yoyChange: number; // Year-over-year change (%)

  // Other metrics
  proportion: number; // Proportion to total (%)
  complaintsPerHundredOfficers: number; // Complaints per 100 officers
}

/**
 * Query parameters for statistics API
 */
export interface StatisticsQueryParams {
  startDate: string; // ISO 8601 format (YYYY-MM-DD)
  endDate: string; // ISO 8601 format (YYYY-MM-DD)
  organizationId?: string; // Optional: specific organization ID
  category?: string; // Optional: complaint category
}

/**
 * API response wrapper for statistics
 */
export interface StatisticsApiResponse<T = StatisticsOverviewDto> {
  success: boolean;
  data?: T;
  message?: string;
  code?: string;
}

/**
 * Status distribution statistics (Story 7.5)
 */
export interface StatusDistribution {
  notAccepted: number;
  accepted: number;
  notStarted: number;
  started: number;
  notCompleted: number;
  completed: number;
  notOverdueNotCompleted: number;
  overdueNotCompleted: number;
  overdueCompleted: number;
  transferred: number;
  transferredCompleted: number;
}

export interface StatusDistributionResponse {
  distribution: StatusDistribution;
  total: number;
  period: {
    startDate: string;
    endDate: string;
  };
}
