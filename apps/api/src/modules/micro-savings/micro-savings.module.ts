import { Module } from '@nestjs/common';
import { MicroSavingsController } from './micro-savings.controller.js';
import { MicroSavingsService } from './micro-savings.service.js';
import { MicroSavingsRepository } from './micro-savings.repository.js';

@Module({
  controllers: [MicroSavingsController],
  providers: [MicroSavingsService, MicroSavingsRepository],
  exports: [MicroSavingsService],
})
export class MicroSavingsModule {}
