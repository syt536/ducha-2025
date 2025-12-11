export class StatusDistributionDto {
  notAccepted: number = 0;
  accepted: number = 0;
  notStarted: number = 0;
  started: number = 0;
  notCompleted: number = 0;
  completed: number = 0;
  notOverdueNotCompleted: number = 0;
  overdueNotCompleted: number = 0;
  overdueCompleted: number = 0;
  transferred: number = 0;
  transferredCompleted: number = 0;
}

export class DistributionPeriodDto {
  startDate: string = '';
  endDate: string = '';
}

export class StatusDistributionResponseDto {
  distribution: StatusDistributionDto = new StatusDistributionDto();
  total: number = 0;
  period: DistributionPeriodDto = new DistributionPeriodDto();
}
