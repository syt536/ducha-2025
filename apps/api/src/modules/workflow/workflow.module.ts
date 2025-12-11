import { Module } from '@nestjs/common';
import { WorkflowService } from './workflow.service';
import { DispatchRecommendationService } from './dispatch-recommendation.service';
import { SlaService } from './sla.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [PrismaModule, AuditModule],
  providers: [WorkflowService, DispatchRecommendationService, SlaService],
  exports: [WorkflowService, DispatchRecommendationService, SlaService],
})
export class WorkflowModule {}
