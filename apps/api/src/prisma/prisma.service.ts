import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      this.logger.log('Skipping Prisma connection in test environment');
      return;
    }

    await this.$connect();
    this.logger.log('Prisma connection established');
  }

  async onModuleDestroy(): Promise<void> {
    if (process.env.NODE_ENV === 'test') {
      return;
    }

    await this.$disconnect();
    this.logger.log('Prisma connection closed');
  }
}
