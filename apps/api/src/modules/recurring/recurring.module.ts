import { Module } from '@nestjs/common';
import { RecurringController } from './recurring.controller.js';
import { RecurringService } from './recurring.service.js';
import { RecurringRepository } from './recurring.repository.js';

@Module({
  controllers: [RecurringController],
  providers: [RecurringService, RecurringRepository],
  exports: [RecurringService],
})
export class RecurringModule {}
