import { Module } from '@nestjs/common';
import { AssistantController } from './assistant.controller.js';
import { AssistantService } from './assistant.service.js';
import { AssistantRepository } from './assistant.repository.js';

@Module({
  controllers: [AssistantController],
  providers: [AssistantService, AssistantRepository],
  exports: [AssistantService],
})
export class AssistantModule {}
