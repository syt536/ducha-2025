import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { StatisticsService } from './statistics.service';
import { StatisticsController } from './statistics.controller';
import { CacheService } from './cache.service';
import { ReportService } from './services/report.service';

@Module({
  imports: [PrismaModule, AuditModule],
  providers: [StatisticsService, CacheService, ReportService],
  controllers: [StatisticsController],
  exports: [StatisticsService, CacheService, ReportService],
})
export class StatisticsModule {}
